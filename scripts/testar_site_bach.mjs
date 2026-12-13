import { chromium } from "playwright";

const SITE = "https://rizikshelby-spec.github.io/RIZIK-IA/";
const failures = [];
const pageErrors = [];
const failedLocalRequests = [];
const externalLLMRequests = [];
const consoleErrors = [];

const browser = await chromium.launch({ headless: true });
try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true
  });
  const page = await context.newPage();

  page.on("pageerror", error => pageErrors.push(error.message));
  page.on("console", message => {
    if (message.type() === "error") consoleErrors.push(message.text());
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

  for (const selector of ["#chat", "#audioRec", "#mic", "#seletor"]) {
    if (await page.locator(selector).count() !== 1) failures.push("Elemento ausente ou duplicado: " + selector);
  }

  await page.waitForTimeout(2500);
  const status = (await page.locator("#statusTexto").innerText().catch(() => "")).trim();
  if (/^⚠️ Erro em:/u.test(status)) failures.push("Módulos da interface não carregaram: " + status);

  const prompt = "Olá, BACH! Este é um teste automático da conversa. Responda com uma frase curta.";
  await page.locator("#entrada").fill(prompt);
  await page.locator("#enviar").click();

  await page.locator("#chat .msg.user").filter({ hasText: prompt }).waitFor({ state: "visible", timeout: 15000 });
  const botMessage = page.locator("#chat .msg.bot:not(.pensando)").last();
  await botMessage.waitFor({ state: "visible", timeout: 45000 });
  const answer = (await botMessage.innerText()).trim();
  if (!answer) failures.push("A BACH criou uma resposta vazia.");
  if (pageErrors.length) failures.push("Erros fatais de JavaScript: " + pageErrors.join(" | "));
  if (failedLocalRequests.length) failures.push("Arquivos locais falharam ao carregar: " + JSON.stringify(failedLocalRequests));
  if (externalLLMRequests.length) failures.push("Foi detectada chamada para API de IA externa: " + externalLLMRequests.join(", "));

  console.log(JSON.stringify({
    site: SITE,
    httpStatus: response?.status(),
    viewport: "iPhone simulado 390x844 (Chromium mobile)",
    uiElements: ["#chat", "#entrada", "#enviar", "#audioRec", "#mic", "#seletor"],
    initialStatus: status,
    sentMessage: prompt,
    bachReply: answer,
    pageErrors,
    localRequestFailures: failedLocalRequests,
    externalLLMRequests,
    consoleErrors: consoleErrors.slice(0, 20),
    result: failures.length ? "FAIL" : "PASS",
    failures
  }, null, 2));

  await context.close();
  if (failures.length) process.exitCode = 1;
} finally {
  await browser.close();
}
