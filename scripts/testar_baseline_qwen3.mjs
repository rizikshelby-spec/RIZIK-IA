import { strict as assert } from "node:assert";
import fs from "node:fs";
import { buildBaselineMessages, runQwen3Baseline } from "./avaliar_qwen3_remoto.mjs";

const testCase = {
  id: "follow-up-memory",
  category: "continuidade_curta",
  prompt: "E como ficou?",
  history: [
    { type: "user", text: "Decidimos preservar o Qwen3 original e manter o GGUF implantado separado." },
    { type: "bot", text: "A cópia upstream e a conversão terão manifestos próprios." }
  ],
  required_terms: ["revisões"],
  evidence: [{
    id: "K1",
    text: "A ficha técnica registra revisão imutável e hashes dos pesos.",
    url: "https://example.org/modelo"
  }]
};
const messages = buildBaselineMessages(testCase);
const projectBenchmark = JSON.parse(fs.readFileSync(
  new URL("../avaliacao/conversas/benchmark-ptbr.json", import.meta.url), "utf8"
));
const longCase = projectBenchmark.cases.find(item => item.id === "long-context-project");
assert.ok(longCase, "benchmark deve incluir caso de continuidade longa");
assert.ok(longCase.prompt.trim().split(/\s+/).length <= 8,
  "o caso de follow-up deve passar pelo roteador de continuidade do Qwen3");
const longMessages = buildBaselineMessages(longCase);
assert.ok(longMessages.some(item => item.content.includes("Qwen3 ficará como cérebro principal")),
  "o caso longo deve realmente enviar histórico ao modelo");
assert.equal(messages.at(-1).role, "user");
assert.equal(messages.at(-1).content, "E como ficou?");
assert.ok(messages.some(item => item.content.includes("preservar o Qwen3 original")),
  "o contexto de continuação deve conter o turno anterior");
assert.ok(messages.some(item => item.content.includes("[K1]")),
  "evidências fornecidas ao benchmark devem aparecer no contexto");

const benchmark = {
  title: "Teste isolado do executor",
  cases: [
    {
      id: "answer-check",
      category: "portugues",
      prompt: "Responda com a palavra resposta curta.",
      required_terms: ["resposta", "curta"]
    },
    {
      id: "code-check",
      category: "programacao",
      prompt: "Escreva uma função JavaScript somarPares.",
      required_terms: ["somarPares"]
    }
  ]
};
const requests = [];
const fetchMock = async (url, init = {}) => {
  if (String(url).endsWith("/health")) {
    return new Response(JSON.stringify({
      ready: true, provider: "qwen3", model_id: "Qwen3-0.6B-Q4_K_M",
      context_tokens: 1024, max_output_tokens: 128, quality_status: "not_project_benchmarked"
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  }
  const body = JSON.parse(init.body);
  requests.push({ url, headers: init.headers, body });
  const isCode = body.messages.at(-1).content.includes("somarPares");
  return new Response(JSON.stringify({
    choices: [{
      message: { content: isCode
        ? "function somarPares(valores) { if (!Array.isArray(valores)) return 0; return valores.filter(n => Number.isInteger(n) && n % 2 === 0).reduce((sum, n) => sum + n, 0); }"
        : "Resposta curta e direta." },
      finish_reason: "stop"
    }],
    usage: { prompt_tokens: 42, completion_tokens: 24, total_tokens: 66 }
  }), { status: 200, headers: { "Content-Type": "application/json" } });
};
const report = await runQwen3Baseline({
  benchmark,
  fetchImpl: fetchMock,
  baseUrl: "https://example.test",
  origin: "https://bach.test",
  sleepImpl: async () => {},
  readyTimeoutMs: 1000,
  interRequestDelayMs: 0,
  outputPath: null,
  now: () => "2026-12-19T00:00:00.000Z"
});
assert.equal(requests.length, 2);
assert.equal(requests[0].headers.Origin, "https://bach.test");
assert.ok(requests[0].headers["X-Request-ID"].startsWith("bach-base-"));
assert.equal(requests[0].body.max_tokens, 112);
assert.equal(requests[1].body.max_tokens, 128,
  "o executor remoto deve usar 128 tokens em pedidos de código");
assert.equal(requests[0].body.chat_template_kwargs.enable_thinking, false);
assert.equal(report.cases_answered, 2);
assert.equal(report.objective_pass_rate, 1);
assert.equal(report.truncated_responses.length, 0);
assert.equal(report.model_runtime.model_id, "Qwen3-0.6B-Q4_K_M");
console.log("Baseline Qwen3: histórico, evidências, origem, parâmetros e avaliação objetiva aprovados.");
