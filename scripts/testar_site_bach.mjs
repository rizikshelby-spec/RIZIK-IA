import { chromium } from "playwright";
import { readFileSync } from "node:fs";

const SITE = process.env.BACH_TEST_URL || "https://rizikshelby-spec.github.io/RIZIK-IA/";
const failures = [];
const pageErrors = [];
const failedLocalRequests = [];
const externalLLMRequests = [];
const consoleErrors = [];
const httpFailures = [];
const qwenRequests = [];

async function aguardarTextoEstavel(locator, timeout = 20000) {
  const inicio = Date.now();
  let anterior = null;
  let estavel = 0;
  while (Date.now() - inicio < timeout) {
    const atual = (await locator.innerText().catch(() => "")).trim();
    if (atual && atual === anterior) estavel++;
    else estavel = 0;
    if (estavel >= 4) return atual;
    anterior = atual;
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  throw new Error("A resposta não estabilizou dentro do prazo. Último texto: " + String(anterior || "").slice(0, 160));
}

const browser = await chromium.launch({ headless: true, args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] });
try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true
  });
  await context.grantPermissions(["microphone"], { origin: new URL(SITE).origin });
  const page = await context.newPage();

  // A prévia local não possui a origem CORS autorizada do site publicado.
  // Nela, simulamos o gateway para testar o adaptador e o roteamento; no GitHub Pages
  // a chamada permanece real e valida CORS + inferência do serviço Qwen3.
  const previewOrigin = new URL(SITE).origin;
  if (previewOrigin !== "https://rizikshelby-spec.github.io") {
    await page.addInitScript(() => {
      globalThis.BACH_QWEN3_CONFIG = {
        ...(globalThis.BACH_QWEN3_CONFIG || {}),
        apiBaseUrl: "https://harunexa-qwen3-rizik.onrender.com",
        allowTestOrigin: true
      };
    });
    await page.route("https://harunexa-qwen3-rizik.onrender.com/**", async route => {
      const url = route.request().url();
      if (url.endsWith("/health")) {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ ready: true, provider: "qwen3", generation_enabled: true })
        });
      }
      if (url.endsWith("/v1/chat/completions")) {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            choices: [{
              message: {
                content: (() => {
                  const request = route.request().postDataJSON();
                  const messages = request?.messages || [];
                  const context = messages.map(item => String(item.content || "")).join("\\n");
                  const prompt = String([...messages].reverse().find(item => item.role === "user")?.content || "");
                  if (!/luz e cores/i.test(prompt)) {
                    return "Olá! Estou aqui para ajudar. Pode me dizer o que precisa.";
                  }
                  const citation = context.match(/\\[(K\\d+)\\]/)?.[1] || "K1";
                  return "A luz interage com os materiais e influencia as cores percebidas. [" + citation + "]";
                })()
              },
              finish_reason: "stop"
            }]
          })
        });
      }
      return route.continue();
    });
  }

  page.on("pageerror", error => pageErrors.push(error.message));
  page.on("console", message => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  page.on("response", response => {
    if (response.status() >= 400) {
      const item = { url: response.url(), status: response.status() };
      httpFailures.push(item);
      if (response.url().startsWith(SITE)) {
        failedLocalRequests.push({ ...item, error: "HTTP " + response.status() });
      }
    }
  });
  page.on("requestfailed", request => {
    const url = request.url();
    if (url.startsWith(SITE)) failedLocalRequests.push({ url, error: request.failure()?.errorText });
  });
  page.on("request", request => {
    try {
      const host = new URL(request.url()).hostname.toLowerCase();
      if (host === "harunexa-qwen3-rizik.onrender.com") {
        qwenRequests.push({ url: request.url(), method: request.method() });
      }
      const forbiddenHosts = ["openai.com", "anthropic.com", "generativelanguage.googleapis.com", "groq.com", "mistral.ai", "cohere.ai"];
      if (forbiddenHosts.some(domain => host === domain || host.endsWith("." + domain))) {
        externalLLMRequests.push(request.url());
      }
    } catch {}
  });

  const response = await page.goto(SITE + "?bach-smoke=" + Date.now(), {
    waitUntil: "domcontentloaded",
    timeout: 60000
  });
  if (!response || !response.ok()) failures.push("Página pública não respondeu com HTTP 2xx.");
  await page.locator("#entrada").waitFor({ state: "visible", timeout: 30000 });
  await page.locator("#enviar").waitFor({ state: "visible" });
  await page.waitForFunction(() => typeof document.querySelector("#enviar")?.onclick === "function", { timeout: 45000 });

  for (const selector of ["#chat", "#audioRec", "#mic", "#seletor"]) {
    if (await page.locator(selector).count() !== 1) failures.push("Elemento ausente ou duplicado: " + selector);
  }

  await page.waitForTimeout(2500);
  const status = (await page.locator("#statusTexto").innerText().catch(() => "")).trim();
  if (/^⚠️ Erro em:/u.test(status)) failures.push("Módulos da interface não carregaram: " + status);

  // Só considera o checkpoint conversacional que passou no gate e foi aprovado por uma pessoa.
  // A ausência do diretório aprovado é um estado válido: o chat continua nos módulos locais.
  let neuralModel = null;
  // Não consulta a URL de um manifesto sabidamente ausente. A inexistência do
  // diretório é o estado esperado enquanto o modelo ainda não passa no gate.
  const approvalForSiteTest = JSON.parse(readFileSync("avaliacao/aprovacao.json", "utf8"));
  const approvedModelManifestExists =
    approvalForSiteTest.approved === true &&
    typeof approvalForSiteTest.approved_model_sha256 === "string" &&
    /^[a-f0-9]{64}$/i.test(approvalForSiteTest.approved_model_sha256);
  if (!approvedModelManifestExists) {
    neuralModel = { available: false, blocked: true, reason: "Nenhum modelo conversacional aprovado foi publicado." };
  } else {
    try {
      neuralModel = await page.evaluate(async () => {
        const manifestResponse = await fetch("./artifacts/bach-chat/manifest.json", { cache: "no-store" });
        if (!manifestResponse.ok) {
          throw new Error("O manifesto existe no repositório, mas não foi servido pelo GitHub Pages.");
        }
        const manifest = await manifestResponse.json();
        if (manifest.quality_gate?.passed !== true || manifest.human_review?.approved !== true) {
          throw new Error("O site contém um modelo sem gate ou revisão humana aprovados.");
        }
        const moduleUrl = new URL("./llm.js?v=88", location.href).href;
        const { LLM } = await import(moduleUrl);
        const loadedManifest = await LLM.loadModel({ baseUrl: "./artifacts/bach-chat/" });
        const sample = await LLM.generate("Responda apenas com a palavra OK.", {
          maxNewTokens: 24, temperature: 0.05, topK: 1
        });
        return {
          available: true,
          loaded: LLM.hasModel(),
          architecture: loadedManifest.architecture,
          parameters: loadedManifest.parameters,
          runtimeFormat: loadedManifest.runtime_format,
          qualityGate: loadedManifest.quality_gate?.passed === true,
          humanApproved: loadedManifest.human_review?.approved === true,
          sample: String(sample || "").slice(0, 120)
        };
      });
      if (neuralModel.available && (!neuralModel.loaded || !neuralModel.sample || !neuralModel.qualityGate || !neuralModel.humanApproved)) {
        failures.push("O modelo conversacional publicado não passou pela validação de carregamento e aprovação.");
      }
    } catch (error) {
      failures.push("Falha ao verificar o modelo conversacional aprovado: " + error.message);
    }
  }

  // A prévia local usa gateway simulado; depois da publicação, esta mesma chamada
  // sai da origem pública autorizada e valida CORS + inferência real do Qwen3.
  const qwenTestMode = previewOrigin === "https://rizikshelby-spec.github.io" ? "live" : "preview_mock";
  if (qwenTestMode === "preview_mock") {
    await page.evaluate(() => {
      globalThis.BACH_QWEN3_CONFIG = {
        ...(globalThis.BACH_QWEN3_CONFIG || {}),
        apiBaseUrl: "https://harunexa-qwen3-rizik.onrender.com",
        allowTestOrigin: true
      };
    });
  }
  let qwenInference = { status: "not_run", mode: qwenTestMode };
  try {
    qwenInference = await page.evaluate(async () => {
      const started = performance.now();
      const { BACHQwen3 } = await import(new URL("./bach_qwen3.js?v=8", location.href).href);
      const result = await BACHQwen3.respond(
        "Explique a relação entre luz e cores.",
        {
          history: [
            { type: "user", text: "Este é o histórico local de teste da BACH." },
            { type: "bot", text: "Entendido, vou preservar o contexto." }
          ],
          memory: "Memória local de teste: projeto ativo BACH AI; preservar histórico e ferramentas.",
          maxNewTokens: 96,
          knowledgeTimeoutMs: 240000
        }
      );
      return {
        status: result?.text ? "inference_completed" : "no_response",
      mode: location.origin === "https://rizikshelby-spec.github.io" ? "live" : "preview_mock",
        origin: result?.origin || null,
        knowledgeUsed: result?.knowledgeUsed === true,
        sources: (Array.isArray(result?.sources) ? result.sources : []).slice(0, 3).map(source => ({ id: source.id, title: source.title, path: source.path, lexicalScore: source.lexicalScore, exactMatchCount: source.exactMatchCount, exactMatchRatio: source.exactMatchRatio, matchedTerms: source.matchedTerms })),
        answer: String(result?.text || "").slice(0, 500),
        durationMs: Math.round(performance.now() - started)
      };
    });
    if (qwenInference.status !== "inference_completed" || !qwenInference.answer || !String(qwenInference.origin).includes("Qwen3")) {
      failures.push("A chamada ao Qwen3 pela origem do site não retornou uma resposta identificada: " + JSON.stringify(qwenInference));
    }
    if (!qwenInference.knowledgeUsed || !qwenInference.sources?.length) {
      failures.push("O Qwen3 respondeu, mas a consulta pública sobre cores e luz não recuperou nenhum trecho da base local RAG: " + JSON.stringify(qwenInference));
    }
    if (!qwenInference.sources?.some(source => /tratado das cores/i.test(source.title || ""))) {
      failures.push("A consulta sobre cores, pigmentos e luz não recuperou a fonte local esperada Tratado das Cores: " + JSON.stringify(qwenInference.sources));
    }
    if (!qwenInference.sources?.some(source => Number(source.exactMatchCount) >= 2 && Number(source.exactMatchRatio) >= 0.5)) {
      failures.push("O RAG não comprovou pelo menos duas correspondências lexicais com o assunto consultado: " + JSON.stringify(qwenInference.sources));
    }
    if (qwenInference.sources?.some(source => /ubirajara/i.test(source.title || ""))) {
      failures.push("O RAG anexou fonte literária sem relação direta com cores e pigmentos: " + JSON.stringify(qwenInference.sources));
    }
    if (qwenInference.sources?.some(source => !(Number(source.lexicalScore) > 0))) {
      failures.push("O RAG retornou uma fonte sem correspondência lexical direta com a consulta: " + JSON.stringify(qwenInference.sources));
    }
  } catch (error) {
    qwenInference = { status: "FAIL", error: error.message };
    failures.push("Falha na chamada real Qwen3 pelo site BACH: " + error.message);
  }
  if (!qwenRequests.some(item => item.url.endsWith("/health"))) {
    failures.push("O site BACH não consultou o endpoint /health do Qwen3.");
  }
  if (!qwenRequests.some(item => item.url.endsWith("/v1/chat/completions") && item.method === "POST")) {
    failures.push("O site BACH não enviou uma requisição POST de inferência ao Qwen3.");
  }

  const prompt = "Olá, BACH! Este é um teste automático da conversa. Responda com uma frase curta.";
  await page.locator("#entrada").fill(prompt);
  await page.locator("#enviar").click();

  await page.locator("#chat .msg.user").filter({ hasText: prompt }).waitFor({ state: "visible", timeout: 15000 });
  const botMessage = page.locator("#chat .msg.bot:not(.pensando)").last();
  await botMessage.waitFor({ state: "visible", timeout: 45000 });
  const answer = await aguardarTextoEstavel(botMessage);
  const bachReplyCore = answer.split("\n\nFontes consultadas")[0].trim();
  if (new URL(SITE).origin !== "https://rizikshelby-spec.github.io" && !answer.includes("Olá! Estou aqui para ajudar.")) {
    failures.push("Na prévia, a conversa comum não chegou ao Qwen3 primário simulado.");
  }
  if (!answer) failures.push("A BACH criou uma resposta vazia.");
  if (bachReplyCore.length < 20) failures.push("O motor conversacional retornou menos de 20 caracteres antes das fontes; provável corte prematuro da geração.");
  if (/vários assuntos/i.test(answer)) failures.push("Uma saudação simples foi classificada incorretamente como lista de assuntos.");

  const botCountBeforeList = await page.locator("#chat .msg.bot:not(.pensando)").count();
  const listPrompt = "carros, motos e aviões";
  await page.locator("#entrada").fill(listPrompt);
  await page.locator("#enviar").click();
  await page.locator("#chat .msg.user").filter({ hasText: listPrompt }).waitFor({ state: "visible", timeout: 15000 });
  await page.waitForFunction(previousCount => document.querySelectorAll("#chat .msg.bot:not(.pensando)").length > previousCount, botCountBeforeList, { timeout: 45000 });
  const listReply = page.locator("#chat .msg.bot:not(.pensando)").last();
  await listReply.waitFor({ state: "visible", timeout: 45000 });
  const listAnswer = await aguardarTextoEstavel(listReply);
  if (!/vários assuntos/i.test(listAnswer)) failures.push("A lista explícita de temas não foi reconhecida corretamente.");

  await page.locator("#mic").click();
  const micStatus = (await page.locator("#statusTexto").innerText()).trim();
  if (!micStatus.includes("transcrever sem enviar áudio")) failures.push("O botão de ditado não explicou corretamente o fluxo de transcrição local e privacidade.");

  let audioDiagnostic = "não executado";
  try {
    const audioButton = page.locator("#audioRec");
    await audioButton.click();
    await page.waitForFunction(() => (document.querySelector("#statusTexto")?.textContent || "").includes("Gravando áudio"), { timeout: 10000 });
    await page.waitForTimeout(1200);
    await audioButton.waitFor({ state: "visible" });
    await page.waitForFunction(() => {
      const button = document.querySelector("#audioRec");
      return !!button && !button.disabled;
    }, { timeout: 5000 });
    await audioButton.click();
    await page.waitForFunction(() => (document.querySelector("#statusTexto")?.textContent || "").includes("Gravação pronta"), { timeout: 15000 });
    const audioChips = page.locator("#anexos .chip");
    if (await audioChips.count() !== 1) failures.push("A gravação não foi adicionada como anexo.");
    else await audioChips.locator("button").click();
    audioDiagnostic = "gravação iniciada, finalizada e anexada";
  } catch (error) {
    const state = await page.locator("#audioRec").evaluate(el => ({
      disabled: el.disabled,
      pressed: el.getAttribute("aria-pressed"),
      className: el.className,
      status: document.querySelector("#statusTexto")?.textContent || ""
    })).catch(() => null);
    audioDiagnostic = JSON.stringify({ error: error.message, state });
    failures.push("Falha no teste do gravador: " + audioDiagnostic);
  }

  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jXioAAAAASUVORK5CYII=", "base64");
  await page.locator("#seletor").setInputFiles({ name: "bach-smoke.png", mimeType: "image/png", buffer: png });
  const imageChips = page.locator("#anexos .chip");
  await imageChips.waitFor({ state: "visible", timeout: 10000 });
  if (await imageChips.count() !== 1) failures.push("O anexo de imagem não apareceu na fila.");
  await imageChips.locator("button").click();
  // Inferência REAL de visão local no Chromium; sem worker simulado.
  let perceptionInference = { image: null };
  try {
    perceptionInference.image = await page.evaluate(async () => {
      const { BACHPercepcao } = await import(new URL("./bach_percepcao.js?v=2", location.href).href);
      const canvas = document.createElement("canvas"); canvas.width = 384; canvas.height = 384;
      const ctx = canvas.getContext("2d"); ctx.fillStyle = "#f5f5f5"; ctx.fillRect(0, 0, 384, 384);
      ctx.fillStyle = "#2457a6"; ctx.fillRect(70, 70, 244, 244); ctx.fillStyle = "#f2c14e";
      ctx.beginPath(); ctx.arc(192, 192, 72, 0, Math.PI * 2); ctx.fill();
      const image = await new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("Falha ao criar PNG de teste.")), "image/png"));
      const result = await BACHPercepcao.descreverImagem(image);
      if (!result.text || !result.engine.includes("ONNX WASM local")) throw new Error("A visão não retornou evidência local válida.");
      return { status: "inference_completed", engine: result.engine, caption: result.text.slice(0, 220), detections: result.objects.length };
    }, { timeout: 1200000 });
  } catch (error) {
    perceptionInference.image = { status: "FAIL", error: error.message };
    failures.push("Falha na inferência real de visão no navegador: " + error.message);
  }
  // Confirma que histórico da conversa persiste em localStorage e sobrevive a um reload.
  let historyPersistence = { status: "not_run" };
  try {
    const checkHistory = async () => page.evaluate(async ({ prompt, listPrompt }) => {
      const { Historico } = await import(new URL("./historico.js?v=79", location.href).href);
      const currentId = Historico.idAtual();
      const session = Historico.tudo().find(item => item.id === currentId);
      const messages = session?.msgs || [];
      return {
        sessionFound: !!session,
        hasFirstUserMessage: messages.some(item => item.type === "user" && item.text.includes(prompt)),
        hasListUserMessage: messages.some(item => item.type === "user" && item.text.includes(listPrompt)),
        messageCount: messages.length
      };
    }, { prompt, listPrompt });
    const beforeReload = await checkHistory();
    await page.reload({ waitUntil: "domcontentloaded", timeout: 60000 });
    await page.locator("#entrada").waitFor({ state: "visible", timeout: 30000 });
    const afterReload = await checkHistory();
    historyPersistence = { beforeReload, afterReload };
    if (!afterReload.sessionFound || !afterReload.hasFirstUserMessage || !afterReload.hasListUserMessage) {
      failures.push("O histórico local não persistiu após recarregar o site: " + JSON.stringify(historyPersistence));
    }
  } catch (error) {
    historyPersistence = { status: "FAIL", error: error.message };
    failures.push("Falha ao confirmar persistência do histórico local: " + error.message);
  }

  if (pageErrors.length) failures.push("Erros fatais de JavaScript: " + pageErrors.join(" | "));
  if (failedLocalRequests.length) failures.push("Arquivos locais falharam ao carregar: " + JSON.stringify(failedLocalRequests));
  if (externalLLMRequests.length) failures.push("Foi detectada chamada para API de IA externa: " + externalLLMRequests.join(", "));

  console.log(JSON.stringify({
    site: SITE,
    httpStatus: response?.status(),
    viewport: "iPhone simulado 390x844 (Chromium mobile)",
    uiElements: ["#chat", "#entrada", "#enviar", "#audioRec", "#mic", "#seletor"],
    initialStatus: status,
    neuralModel,
    qwenInference,
    qwenRequests,
    sentMessage: prompt,
    bachReply: answer,
    bachReplyCore,
    bachReplyLength: answer.length,
    explicitListPrompt: listPrompt,
    explicitListReply: listAnswer,
    explicitListReplyLength: listAnswer.length,
    micStatus,
    audioRecording: audioDiagnostic,
    imageAttachment: "testado com PNG de 1x1",
    perceptionInference,
    historyPersistence,
    pageErrors,
    localRequestFailures: failedLocalRequests,
    externalLLMRequests,
    consoleErrors: consoleErrors.slice(0, 20),
    httpFailures: httpFailures.slice(0, 30),
    result: failures.length ? "FAIL" : "PASS",
    failures
  }, null, 2));

  await context.close();
  if (failures.length) process.exitCode = 1;
} finally {
  await browser.close();
}
