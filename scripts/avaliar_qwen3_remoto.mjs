import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { BACHQwen3 } from "../bach_qwen3.js";
import { evaluateRun } from "./avaliar_qualidade_conversacional.mjs";

const DEFAULT_BASE_URL = "https://harunexa-qwen3-rizik.onrender.com";
const DEFAULT_ORIGIN = "https://rizikshelby-spec.github.io";
const DEFAULT_BENCHMARK = new URL("../avaliacao/conversas/benchmark-ptbr.json", import.meta.url);
const pause = ms => new Promise(resolvePromise => setTimeout(resolvePromise, ms));

function evidenceContext(evidence) {
  if (!Array.isArray(evidence) || !evidence.length) return "";
  return evidence.map(item =>
    "[" + String(item.id || "") + "] " + String(item.text || "") +
    (item.url ? "\nURL: " + String(item.url) : "")
  ).join("\n\n");
}

export function buildBaselineMessages(test) {
  if (!test || typeof test.prompt !== "string" || !test.prompt.trim()) {
    throw new TypeError("Caso de benchmark sem prompt válido.");
  }
  return BACHQwen3.makeMessages(test.prompt, {
    history: Array.isArray(test.history) ? test.history : [],
    knowledgeContext: evidenceContext(test.evidence)
  });
}

async function waitForModel(fetchImpl, baseUrl, options) {
  const deadline = Date.now() + options.readyTimeoutMs;
  let lastStatus = "not_checked";
  while (Date.now() < deadline) {
    try {
      const response = await fetchImpl(baseUrl + "/health", {
        method: "GET",
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(20000)
      });
      const body = await response.json().catch(() => ({}));
      lastStatus = body.error || body.status || String(response.status);
      if (response.ok && body.ready === true && body.provider === "qwen3") return body;
    } catch (error) {
      lastStatus = String(error?.message || error);
    }
    await options.sleepImpl(options.healthPollMs);
  }
  throw new Error("Qwen3 não ficou pronto dentro do limite. Último estado: " + lastStatus);
}

function retryDelay(response, fallbackMs) {
  const header = Number(response.headers?.get?.("Retry-After"));
  return Number.isFinite(header) && header > 0 ? Math.max(fallbackMs, header * 1000) : fallbackMs;
}

async function inferOne(fetchImpl, baseUrl, origin, test, messages, options, requestId) {
  const payload = {
    model: "Qwen3-0.6B",
    messages,
    temperature: 0.55,
    max_tokens: BACHQwen3.outputBudget(test.prompt),
    stream: false,
    chat_template_kwargs: { enable_thinking: false }
  };
  const started = Date.now();
  let lastError = "Falha desconhecida";

  async function send(currentPayload, currentRequestId) {
    for (let attempt = 0; attempt < 4; attempt++) {
      try {
        const response = await fetchImpl(baseUrl + "/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Origin: origin,
            "X-Request-ID": currentRequestId
          },
          body: JSON.stringify(currentPayload),
          signal: AbortSignal.timeout(180000)
        });
        if (response.status === 429 && attempt < 3) {
          await options.sleepImpl(retryDelay(response, options.rateLimitRetryMs));
          continue;
        }
        const payloadBody = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error("HTTP " + response.status + ": " + String(payloadBody.error || payloadBody.message || "erro do gateway"));
        }
        return payloadBody;
      } catch (error) {
        lastError = String(error?.message || error);
        if (attempt < 3 && /429|rate.limit|timeout|fetch failed|temporarily unavailable/i.test(lastError)) {
          await options.sleepImpl(options.rateLimitRetryMs);
          continue;
        }
        throw error;
      }
    }
    throw new Error("Não foi possível executar o caso " + test.id + ": " + lastError);
  }

  let body = await send(payload, requestId);
  let answer = String(body?.choices?.[0]?.message?.content || "").trim();
  let finishReason = body?.choices?.[0]?.finish_reason || null;
  let continuations = 0;

  while (BACHQwen3.isCodeRequest(test.prompt) && finishReason === "length" && continuations < 2 && answer.length < 4500) {
    const continuationPayload = {
      ...payload,
      messages: [
        ...payload.messages,
        { role: "assistant", content: answer },
        { role: "user", content: "Continue exatamente a partir do ponto em que o código parou. Não repita trechos já enviados. Complete todas as funções, blocos e delimitadores. Responda somente com a continuação do código." }
      ]
    };
    body = await send(continuationPayload, requestId + "-cont" + (continuations + 1));
    const continuation = String(body?.choices?.[0]?.message?.content || "").trim();
    if (!continuation) break;
    answer = answer.replace(/\\s+$/, "") + "\n" + continuation;
    finishReason = body?.choices?.[0]?.finish_reason || null;
    continuations++;
  }

  return {
    id: test.id,
    answer,
    latency_ms: Date.now() - started,
    finish_reason: finishReason,
    max_tokens: payload.max_tokens,
    continuations,
    output_truncated: finishReason === "length",
    usage: body?.usage || null,
    request_id: requestId
  };
}

export async function runQwen3Baseline({
  benchmark,
  fetchImpl = globalThis.fetch,
  baseUrl = process.env.BACH_QWEN3_BASE_URL || DEFAULT_BASE_URL,
  origin = process.env.BACH_QWEN3_ORIGIN || DEFAULT_ORIGIN,
  sleepImpl = pause,
  readyTimeoutMs = 8 * 60 * 1000,
  healthPollMs = 10000,
  interRequestDelayMs = Number(process.env.QWEN3_INTER_REQUEST_DELAY_MS) || 13000,
  rateLimitRetryMs = 15000,
  outputPath = "artifacts/qwen3-baseline.json",
  now = () => new Date().toISOString()
} = {}) {
  if (typeof fetchImpl !== "function") throw new TypeError("fetch não está disponível.");
  if (!benchmark || !Array.isArray(benchmark.cases) || benchmark.cases.length === 0) {
    throw new TypeError("Benchmark inválido ou vazio.");
  }
  const normalizedBase = String(baseUrl).replace(/\/+$/, "");
  const health = await waitForModel(fetchImpl, normalizedBase, {
    readyTimeoutMs, healthPollMs, sleepImpl
  });
  const responses = [];
  const timestamp = Date.now().toString(36);

  for (let index = 0; index < benchmark.cases.length; index++) {
    const test = benchmark.cases[index];
    const messages = buildBaselineMessages(test);
    const safeId = String(test.id).replace(/[^A-Za-z0-9._-]/g, "-").slice(0, 24);
    const requestId = "bach-base-" + timestamp + "-" + safeId;
    const result = await inferOne(fetchImpl, normalizedBase, origin, test, messages, {
      sleepImpl, rateLimitRetryMs
    }, requestId);
    responses.push(result);
    if (index < benchmark.cases.length - 1) await sleepImpl(interRequestDelayMs);
  }

  const scored = evaluateRun(benchmark, responses.map(item => ({
    id: item.id,
    answer: item.answer,
    finish_reason: item.finish_reason
  })));
  const byId = new Map(responses.map(item => [item.id, item]));
  scored.results = scored.results.map(row => {
    const response = byId.get(row.id);
    return {
      ...row,
      answer: response?.answer || "",
      latency_ms: response?.latency_ms ?? null,
      finish_reason: response?.finish_reason || null,
      max_tokens: response?.max_tokens ?? null,
      continuations: response?.continuations ?? 0,
      output_truncated: response?.output_truncated ?? row.output_truncated ?? false
    };
  });
  const report = {
    ...scored,
    run_type: "live-remote-baseline",
    captured_at: now(),
    model_runtime: health,
    endpoint: normalizedBase,
    request_settings: {
      temperature: 0.55,
      max_tokens_default: 112,
      max_tokens_for_code: 128,
      context_tokens: health.context_tokens || 1024,
      thinking_enabled: false, inter_request_delay_ms: interRequestDelayMs
    },
    interpretation: "Diagnóstico da versão servida. Cobertura objetiva e heurísticas não substituem revisão humana e não autorizam treinamento ou promoção."
  };

  if (outputPath) {
    fs.mkdirSync(resolve(outputPath, ".."), { recursive: true });
    fs.writeFileSync(outputPath, JSON.stringify(report, null, 2) + "\n", "utf8");
  }
  console.log(JSON.stringify({
    benchmark: report.benchmark,
    cases_total: report.cases_total,
    cases_answered: report.cases_answered,
    objective_pass_rate: report.objective_pass_rate,
    required_term_coverage: report.required_term_coverage,
    exact_duplicate_rate: report.repetition.exact_duplicate_rate,
    repeated_fourgram_rate: report.repetition.repeated_fourgram_rate,
    truncated_responses: report.truncated_responses,
    language_warning_count: report.language_warning_count,
    grounded_cases: report.grounded_cases,
    grounded_cases_passed: report.grounded_cases_passed,
    average_latency_ms: responses.length
      ? Math.round(responses.reduce((sum, item) => sum + item.latency_ms, 0) / responses.length)
      : null,
    output: outputPath
  }, null, 2));
  return report;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const benchmarkPath = process.argv[2] || fileURLToPath(DEFAULT_BENCHMARK);
  const benchmarkData = JSON.parse(fs.readFileSync(benchmarkPath, "utf8"));
  runQwen3Baseline({ benchmark: benchmarkData }).catch(error => {
    console.error("Baseline Qwen3 não concluído:", error?.message || error);
    process.exitCode = 1;
  });
}
