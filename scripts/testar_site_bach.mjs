import { chromium } from "playwright";
import { readFileSync } from "node:fs";

const SITE = process.env.BACH_TEST_URL || "https://rizikshelby-spec.github.io/RIZIK-IA/";
const failures = [];
const pageErrors = [];
const failedLocalRequests = [];
const externalLLMRequests = [];
const consoleErrors = [];
const httpFailures = [];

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

  // Captura o layout depois de a interface estar montada, no viewport móvel.
  const mobileLayout = await page.evaluate(() => {
    const rect = selector => {
      const element = document.querySelector(selector);
      if (!element) return null;
      const box = element.getBoundingClientRect();
      return {
        left: Math.round(box.left),
        right: Math.round(box.right),
        top: Math.round(box.top),
        bottom: Math.round(box.bottom),
        width: Math.round(box.width),
        height: Math.round(box.height)
      };
    };
    const footer = rect("footer");
    const input = rect("#entrada");
    const chat = rect("#chat");
    return {
      viewportWidth: document.documentElement.clientWidth,
      documentWidth: document.documentElement.scrollWidth,
      horizontalOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
      footer,
      input,
      chat,
      footerVisible: !!footer && footer.height > 0 && footer.top < window.innerHeight && footer.bottom > 0,
      inputVisible: !!input && input.width > 0 && input.height > 0 && input.top < window.innerHeight && input.bottom > 0
    };
  });
  if (mobileLayout.horizontalOverflow) failures.push("A interface apresenta rolagem horizontal no viewport móvel.");
  if (!mobileLayout.footerVisible) failures.push("O rodapé não está visível no viewport móvel.");
  if (!mobileLayout.inputVisible) failures.push("O campo de mensagem não está visível no viewport móvel.");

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

  const prompt = "Olá, BACH! Este é um teste automático da conversa. Responda com uma frase curta.";
  await page.locator("#entrada").fill(prompt);
  await page.locator("#enviar").click();

  await page.locator("#chat .msg.user").filter({ hasText: prompt }).waitFor({ state: "visible", timeout: 15000 });
  const botMessage = page.locator("#chat .msg.bot:not(.pensando)").last();
  await botMessage.waitFor({ state: "visible", timeout: 45000 });
  const answer = await aguardarTextoEstavel(botMessage);
  const bachReplyCore = answer.split("\n\nFontes consultadas")[0].trim();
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
  if (pageErrors.length) failures.push("Erros fatais de JavaScript: " + pageErrors.join(" | "));
  if (failedLocalRequests.length) failures.push("Arquivos locais falharam ao carregar: " + JSON.stringify(failedLocalRequests));
  if (externalLLMRequests.length) failures.push("Foi detectada chamada para API de IA externa: " + externalLLMRequests.join(", "));

  console.log(JSON.stringify({
    site: SITE,
    httpStatus: response?.status(),
    viewport: "iPhone simulado 390x844 (Chromium mobile)",
    mobileLayout,
    uiElements: ["#chat", "#entrada", "#enviar", "#audioRec", "#mic", "#seletor"],
    initialStatus: status,
    neuralModel,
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
