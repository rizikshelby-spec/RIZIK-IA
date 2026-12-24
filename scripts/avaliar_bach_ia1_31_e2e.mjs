import { chromium } from "playwright";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { resolve } from "node:path";

const ROOT = process.cwd();
const SITE = process.env.BACH_TEST_URL || "https://rizikshelby-spec.github.io/RIZIK-IA/";
const CASES_FILE = resolve(ROOT, "avaliacao/casos.jsonl");
const CRITERIA_FILE = resolve(ROOT, "avaliacao/criterios.json");
const EXPECTED_CASES = 31;
const BLOCKED_AI_HOSTS = [
  "openai.com", "anthropic.com", "generativelanguage.googleapis.com",
  "groq.com", "mistral.ai", "cohere.ai", "huggingface.co", "hf.co",
  "onrender.com"
];

const sha256 = value => createHash("sha256").update(value).digest("hex");
const casesRaw = readFileSync(CASES_FILE, "utf8");
const criteriaRaw = readFileSync(CRITERIA_FILE, "utf8");
const cases = casesRaw.split(/\r?\n/).filter(line => line.trim()).map(line => JSON.parse(line));
const criteria = JSON.parse(criteriaRaw);
const ids = cases.map(item => String(item.id));
if (cases.length !== EXPECTED_CASES) throw new Error(`Esperava ${EXPECTED_CASES} casos congelados; encontrei ${cases.length}.`);
if (new Set(ids).size !== EXPECTED_CASES) throw new Error("O benchmark contém IDs repetidos.");
if (Object.keys(criteria.criteria || {}).length !== EXPECTED_CASES) throw new Error("O arquivo de critérios não contém exatamente 31 regras.");
const missingRules = ids.filter(id => !criteria.criteria[id]);
const extraRules = Object.keys(criteria.criteria).filter(id => !ids.includes(id));
if (missingRules.length || extraRules.length) {
  throw new Error("IDs do benchmark e dos critérios divergentes: " + JSON.stringify({missingRules, extraRules}));
}

const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const reportDir = resolve(ROOT, "avaliacao/resultados");
const reportPath = resolve(reportDir, `ia1-end-to-end-31-${stamp}.json`);
mkdirSync(reportDir, { recursive: true });

const report = {
  benchmark: "BACH-HUMAN-PT-v1",
  evaluation_mode: "published_chat_end_to_end_with_ia1_instrumentation",
  timestamp_utc: new Date().toISOString(),
  code_commit: process.env.GITHUB_SHA || "local",
  site_url: SITE,
  site_build: null,
  cases_total: cases.length,
  cases_sha256: sha256(casesRaw),
  criteria_sha256: sha256(criteriaRaw),
  parser_module: null,
  task_solver_module: null,
  model_training_executed: false,
  benchmark_data_modified: false,
  external_ai_hosts_blocked: BLOCKED_AI_HOSTS,
  external_ai_requests: [],
  results: []
};

function slimPlan(plan) {
  if (!plan || typeof plan !== "object") return null;
  return {
    version: plan.version ?? null,
    isInstruction: plan.isInstruction === true,
    confidence: Number(plan.confidence ?? 0),
    objective: String(plan.objective || "").slice(0, 260),
    tasks: Array.isArray(plan.tasks) ? plan.tasks.map(task => ({
      order: task.order, text: String(task.text || "").slice(0, 260)
    })) : [],
    constraints: Array.isArray(plan.constraints) ? plan.constraints.map(item => ({
      kind: item.kind, text: String(item.text || "").slice(0, 260)
    })) : [],
    outputFormat: String(plan.outputFormat || ""),
    tone: String(plan.tone || ""),
    language: String(plan.language || ""),
    length: plan.length || null,
    clarificationNeeded: plan.clarificationNeeded === true,
    contextReference: plan.contextReference || null
  };
}

function slimSolver(output) {
  if (!output || typeof output !== "object") return null;
  return {
    handled: Boolean(output.texto),
    type: String(output.tipo || ""),
    origin: String(output.origem || ""),
    text: String(output.texto || "").slice(0, 1200)
  };
}

async function waitStableText(locator, timeoutMs = 45000) {
  const start = Date.now();
  let previous = "";
  let stable = 0;
  while (Date.now() - start < timeoutMs) {
    const current = (await locator.innerText().catch(() => "")).trim();
    if (current && current === previous) stable++;
    else stable = 0;
    if (stable >= 4) return current;
    previous = current;
    await new Promise(resolve => setTimeout(resolve, 300));
  }
  throw new Error("A resposta não estabilizou. Último texto: " + previous.slice(0, 180));
}

const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true
  });
  const page = await context.newPage();
  page.on("request", request => {
    try {
      const host = new URL(request.url()).hostname.toLowerCase();
      if (BLOCKED_AI_HOSTS.some(domain => host === domain || host.endsWith("." + domain))) {
        report.external_ai_requests.push(request.url());
      }
    } catch {}
  });
  await page.route("**/*", async route => {
    try {
      const host = new URL(route.request().url()).hostname.toLowerCase();
      if (BLOCKED_AI_HOSTS.some(domain => host === domain || host.endsWith("." + domain))) {
        await route.abort();
        return;
      }
    } catch {}
    await route.continue();
  });

  // Impede que uma publicação concorrente misture versões do site em um
  // único benchmark. O fingerprint é fixado no primeiro carregamento e
  // conferido novamente em cada recarga entre casos.
  let pinnedSiteFingerprint = null;

  async function loadAndInstrument() {
    const response = await page.goto(SITE + (SITE.includes("?") ? "&" : "?") + "bach-ia1-e2e=" + Date.now(), {
      waitUntil: "domcontentloaded", timeout: 60000
    });
    if (!response || !response.ok()) throw new Error("Site publicado não respondeu com HTTP 2xx.");
    await page.locator("#entrada").waitFor({ state: "visible", timeout: 30000 });
    await page.locator("#enviar").waitFor({ state: "visible", timeout: 15000 });
    await page.waitForFunction(() => typeof document.querySelector("#enviar")?.onclick === "function", { timeout: 45000 });
    const loaded = await page.evaluate(async () => {
      // Instrumenta a MESMA URL de módulo carregada pelo index.html.
      // Importar uma versão com query string diferente cria outra instância ESM
      // e deixaria a auditoria vazia mesmo quando o parser fosse usado no chat.
      const moduleScripts = Array.from(document.querySelectorAll('script[type="module"]'))
        .map(script => script.textContent || "")
        .join("\n");
      const moduleMatch = moduleScripts.match(
        /loadMod\(\s*["']compreensao_instrucoes\.js["']\s*,\s*["']([^"']+)["']/
      );
      const solverMatch = moduleScripts.match(
        /loadMod\(\s*["']solucionador_tarefas\.js["']\s*,\s*["']([^"']+)["']/
      );
      if (!moduleMatch || !solverMatch) {
        return { ready: false, reason: "Não foi possível identificar as URLs dos módulos de compreensão e solucionador no index.html." };
      }
      const modulePath = moduleMatch[1];
      const solverPath = solverMatch[1];
      const moduleUrl = new URL(modulePath, location.href).href;
      const solverUrl = new URL(solverPath, location.href).href;
      const digest = async value => {
        const bytes = new TextEncoder().encode(value);
        const hash = await crypto.subtle.digest("SHA-256", bytes);
        return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, "0")).join("");
      };
      const htmlResponse = await fetch(location.href, { cache: "no-store" });
      if (!htmlResponse.ok) return { ready: false, reason: "Não foi possível calcular o fingerprint do HTML." };
      const parserResponse = await fetch(moduleUrl, { cache: "no-store" });
      if (!parserResponse.ok) return { ready: false, reason: "Não foi possível calcular o fingerprint do parser." };
      const solverResponse = await fetch(solverUrl, { cache: "no-store" });
      if (!solverResponse.ok) return { ready: false, reason: "Não foi possível calcular o fingerprint do solucionador." };
      const [htmlSha256, parserSha256, solverSha256] = await Promise.all([
        htmlResponse.text().then(digest),
        parserResponse.text().then(digest),
        solverResponse.text().then(digest)
      ]);
      const fingerprint = {
        build: document.querySelector('meta[name="bach-audit-build"]')?.content || "",
        modulePath,
        solverPath,
        htmlSha256,
        parserSha256,
        solverSha256
      };
      const module = await import(moduleUrl);
      const engine = module.CompreensaoInstrucoes;
      const solverModule = await import(solverUrl);
      const solver = solverModule.SolucionadorTarefas;
      if (!engine || typeof engine.interpretar !== "function") {
        return { ready: false, reason: "A instância carregada não exporta CompreensaoInstrucoes.interpretar." };
      }
      if (!solver || typeof solver.responder !== "function") {
        return { ready: false, reason: "A instância carregada não exporta SolucionadorTarefas.responder." };
      }
      const original = engine.interpretar;
      const captured = [];
      engine.interpretar = function (...args) {
        const plan = original.apply(this, args);
        captured.push(plan);
        return plan;
      };
      const originalRespond = solver.responder;
      const capturedSolver = [];
      solver.responder = function (...args) {
        const output = originalRespond.apply(this, args);
        capturedSolver.push({
          input: String(args[0] || "").slice(0, 600),
          output: output && typeof output === "object" ? {
            handled: Boolean(output.texto),
            tipo: String(output.tipo || ""),
            origem: String(output.origem || ""),
            texto: String(output.texto || "").slice(0, 1200)
          } : null
        });
        return output;
      };
      window.__BACH_IA1_E2E_AUDIT__ = captured;
      window.__BACH_TASK_SOLVER_AUDIT__ = capturedSolver;
      return {
        ready: true,
        build: fingerprint.build,
        module: moduleUrl,
        modulePath,
        solverUrl,
        solverPath,
        fingerprint
      };
    });
    if (!loaded.ready) {
      throw new Error(loaded.reason || "O módulo IA 1 não foi carregado na versão publicada.");
    }
    if (pinnedSiteFingerprint && JSON.stringify(loaded.fingerprint) !== JSON.stringify(pinnedSiteFingerprint)) {
      throw new Error(
        "O GitHub Pages mudou durante a avaliação dos 31 casos; a execução foi invalidada para evitar misturar versões. " +
        JSON.stringify({ expected: pinnedSiteFingerprint, actual: loaded.fingerprint })
      );
    }
    if (!pinnedSiteFingerprint) pinnedSiteFingerprint = loaded.fingerprint;
    report.site_build = pinnedSiteFingerprint.build;
    report.site_fingerprint = pinnedSiteFingerprint;
    report.parser_module = loaded.modulePath;
    report.task_solver_module = loaded.solverPath;
    return loaded;
  }

  await loadAndInstrument();
  for (let index = 0; index < cases.length; index++) {
    const testCase = cases[index];
    const started = Date.now();
    const before = {
      bots: await page.locator("#chat .msg.bot:not(.pensando)").count(),
      plans: await page.evaluate(() => window.__BACH_IA1_E2E_AUDIT__?.length || 0),
      solver: await page.evaluate(() => window.__BACH_TASK_SOLVER_AUDIT__?.length || 0)
    };
    let item = {
      id: testCase.id,
      category: testCase.category,
      prompt: testCase.prompt,
      rubric: testCase.rubric,
      status: "error",
      response: "",
      ia1_invoked: false,
      ia1_plan: null,
      deterministic_solver_invoked: false,
      deterministic_solver_result: null,
      elapsed_ms: null,
      error: null
    };
    try {
      await page.locator("#entrada").fill(testCase.prompt);
      await page.locator("#enviar").click();
      await page.locator("#chat .msg.user").filter({ hasText: testCase.prompt }).waitFor({
        state: "visible", timeout: 20000
      });
      await page.waitForFunction(previous => {
        return document.querySelectorAll("#chat .msg.bot:not(.pensando)").length > previous;
      }, before.bots, { timeout: 75000 });
      const answer = page.locator("#chat .msg.bot:not(.pensando)").last();
      item.response = await waitStableText(answer, 45000);
      const audit = await page.evaluate(() => window.__BACH_IA1_E2E_AUDIT__ || []);
      const newPlans = audit.slice(before.plans);
      const matching = newPlans.filter(plan => String(plan?.originalText || "").trim() === String(testCase.prompt).trim());
      const selected = matching.at(-1) || newPlans.at(-1) || null;
      item.ia1_invoked = newPlans.length > 0;
      item.ia1_plan = slimPlan(selected);
      const solverAudit = await page.evaluate(() => window.__BACH_TASK_SOLVER_AUDIT__ || []);
      const solverCalls = solverAudit.slice(before.solver);
      const matchingSolver = solverCalls.filter(entry => String(entry?.input || "").trim() === String(testCase.prompt).trim());
      const solverEntry = matchingSolver.at(-1) || solverCalls.at(-1) || null;
      item.deterministic_solver_invoked = solverCalls.length > 0;
      item.deterministic_solver_result = slimSolver(solverEntry?.output);
      item.status = item.response ? "answered" : "empty_response";
    } catch (error) {
      item.error = String(error?.message || error).slice(0, 600);
      const audit = await page.evaluate(() => window.__BACH_IA1_E2E_AUDIT__ || []).catch(() => []);
      const newPlans = audit.slice(before.plans);
      const matching = newPlans.filter(plan => String(plan?.originalText || "").trim() === String(testCase.prompt).trim());
      item.ia1_invoked = newPlans.length > 0;
      item.ia1_plan = slimPlan(matching.at(-1) || newPlans.at(-1) || null);
      const solverAudit = await page.evaluate(() => window.__BACH_TASK_SOLVER_AUDIT__ || []).catch(() => []);
      const solverCalls = solverAudit.slice(before.solver);
      const solverEntry = solverCalls.at(-1) || null;
      item.deterministic_solver_invoked = solverCalls.length > 0;
      item.deterministic_solver_result = slimSolver(solverEntry?.output);
    }
    item.elapsed_ms = Date.now() - started;
    report.results.push(item);
    console.log(JSON.stringify({
      completed: index + 1,
      total: cases.length,
      id: item.id,
      status: item.status,
      ia1_invoked: item.ia1_invoked,
      instruction: item.ia1_plan?.isInstruction ?? null,
      solver_invoked: item.deterministic_solver_invoked,
      solver_handled: item.deterministic_solver_result?.handled ?? false,
      solver_type: item.deterministic_solver_result?.type ?? "",
      chars: item.response.length,
      elapsed_ms: item.elapsed_ms
    }));

    if (index < cases.length - 1) {
      await page.evaluate(() => {
        try { localStorage.clear(); } catch {}
        try { sessionStorage.clear(); } catch {}
      }).catch(() => {});
      await loadAndInstrument();
    }
  }
  await context.close();
} catch (error) {
  report.fatal_error = String(error?.stack || error).slice(0, 3000);
} finally {
  await browser.close();
  report.external_ai_requests = [...new Set(report.external_ai_requests)];
  writeFileSync(reportPath, JSON.stringify(report, null, 2) + "\n", "utf8");
  console.log(JSON.stringify({
    status: report.fatal_error ? "incomplete" : "completed",
    cases: report.results.length,
    cases_expected: EXPECTED_CASES,
    ia1_invoked: report.results.filter(item => item.ia1_invoked).length,
    deterministic_solver_invoked: report.results.filter(item => item.deterministic_solver_invoked).length,
    deterministic_solver_handled: report.results.filter(item => item.deterministic_solver_result?.handled).length,
    external_ai_requests: report.external_ai_requests.length,
    report: reportPath
  }, null, 2));
}
if (report.fatal_error || report.results.length !== EXPECTED_CASES) process.exitCode = 1;
