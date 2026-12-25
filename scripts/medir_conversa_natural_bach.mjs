import { chromium } from "playwright";
import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { readFileSync } from "node:fs";

const baselineUrl = process.env.BACH_BASELINE_URL;
const afterUrl = process.env.BACH_AFTER_URL;
const evalFile = process.env.BACH_EVAL_FILE;
const outputDir = process.env.BACH_MEASURE_OUTPUT || "/tmp/bach-conversa-natural-medicao";
const expectedHash = "379889f4aaecd41c2e816517e9e8b779307a275d2a0bb1899d40162b035035db";
if (!baselineUrl || !afterUrl || !evalFile) throw new Error("Defina BACH_BASELINE_URL, BACH_AFTER_URL e BACH_EVAL_FILE.");

const bytes = readFileSync(evalFile);
const actualHash = createHash("sha256").update(bytes).digest("hex");
if (actualHash !== expectedHash) throw new Error("SHA-256 da avaliação divergente: " + actualHash);
const cases = bytes.toString("utf8").split(/\r?\n/).filter(Boolean).map(line => JSON.parse(line));
if (cases.length !== 200 || new Set(cases.map(item => item.id)).size !== 200) {
  throw new Error("A avaliação precisa conter exatamente 200 IDs únicos.");
}
if (cases.some(item => item.split !== "evaluation_only" || item.frozen_cases_used !== false)) {
  throw new Error("A avaliação contém item fora de evaluation_only ou referência a casos congelados.");
}

async function stableText(locator, timeout = 45000) {
  const start = Date.now();
  let previous = "", stable = 0;
  while (Date.now() - start < timeout) {
    const current = (await locator.innerText().catch(() => "")).trim();
    if (current && current === previous) stable++;
    else stable = 0;
    if (stable >= 3) return current;
    previous = current;
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  throw new Error("Resposta não estabilizou: " + previous.slice(0, 180));
}

async function measureVariant(browser, variant, siteUrl) {
  const rows = [];
  for (let index = 0; index < cases.length; index++) {
    const item = cases[index];
    let response = "", error = "";
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    try {
      await context.addInitScript(() => {
        try { localStorage.removeItem("bach_experimental_chat_v1"); } catch {}
      });
      const page = await context.newPage();
      page.on("pageerror", error => { if (!error.message.includes("ResizeObserver")) error = error.message; });
      const navigation = await page.goto(siteUrl + "?bach-eval=" + encodeURIComponent(item.id), {
        waitUntil: "domcontentloaded",
        timeout: 60000
      });
      if (!navigation || !navigation.ok()) throw new Error("Página indisponível.");
      await page.locator("#entrada").waitFor({ state: "visible", timeout: 30000 });
      await page.locator("#enviar").waitFor({ state: "visible", timeout: 15000 });
      await page.waitForFunction(() => typeof document.querySelector("#enviar")?.onclick === "function", null, { timeout: 45000 });
      const before = await page.locator("#chat .msg.bot:not(.pensando)").count();
      await page.locator("#entrada").fill(item.question);
      await page.locator("#enviar").click();
      await page.locator("#chat .msg.user").filter({ hasText: item.question }).last().waitFor({ state: "visible", timeout: 15000 });
      await page.waitForFunction(previous =>
        document.querySelectorAll("#chat .msg.bot:not(.pensando)").length > previous,
        before,
        { timeout: 45000 }
      );
      response = await stableText(page.locator("#chat .msg.bot:not(.pensando)").last());
    } catch (cause) {
      error = String(cause?.message || cause).slice(0, 500);
    } finally {
      await context.close().catch(() => {});
    }
    const empty = !response.trim() ||
      /Não consegui gerar uma resposta com o modelo conversacional próprio neste turno/i.test(response) ||
      Boolean(error);
    rows.push({
      id: item.id,
      category: item.category,
      question: item.question,
      response,
      empty,
      error
    });
    if ((index + 1) % 20 === 0) {
      process.stdout.write(JSON.stringify({ variant, completed: index + 1, total: cases.length }) + "\n");
    }
  }
  return rows;
}

const browser = await chromium.launch({ headless: true });
try {
  const before = await measureVariant(browser, "antes", baselineUrl);
  const after = await measureVariant(browser, "depois", afterUrl);
  const count = rows => ({
    total: rows.length,
    acertos: null,
    erros: null,
    vazias: rows.filter(row => row.empty).length,
    respostas_nao_vazias_pendentes_de_revisao_criterial: rows.filter(row => !row.empty).length,
    falhas_de_navegacao_ou_timeout: rows.filter(row => Boolean(row.error)).length
  });
  const summary = {
    schema_version: 1,
    evaluation_sha256: actualHash,
    evaluation_source: "PR 346 / " + "bach-avaliacao-200-multiturno-300-2026-12-25",
    baseline_commit: process.env.BACH_BASELINE_SHA || null,
    after_commit: process.env.BACH_AFTER_SHA || null,
    evaluation_count: cases.length,
    frozen_cases_read: false,
    training_executed: false,
    model_training_or_weights_changed: false,
    model_mode: "produção padrão; modo experimental desativado",
    before: count(before),
    after: count(after),
    accuracy_status: "não classificada: respostas não vazias exigem avaliação contra acceptance_criteria; não declarar acerto por correspondência lexical",
    note: "A mensagem explícita de indisponibilidade do modelo é contabilizada como vazia. As demais respostas permanecem pendentes de revisão criterial; este relatório não inventa acertos/erros."
  };
  await mkdir(outputDir, { recursive: true });
  await writeFile(outputDir + "/antes.jsonl", before.map(row => JSON.stringify(row)).join("\n") + "\n");
  await writeFile(outputDir + "/depois.jsonl", after.map(row => JSON.stringify(row)).join("\n") + "\n");
  await writeFile(outputDir + "/resumo.json", JSON.stringify(summary, null, 2) + "\n");
  process.stdout.write(JSON.stringify(summary, null, 2) + "\n");
} finally {
  await browser.close();
}
