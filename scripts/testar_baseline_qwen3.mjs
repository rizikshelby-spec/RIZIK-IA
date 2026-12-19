import { strict as assert } from "node:assert";
import fs from "node:fs";
import { buildBaselineMessages, resolveBaselineTool, runQwen3Baseline } from "./avaliar_qwen3_remoto.mjs";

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
assert.ok(longMessages.some(item => item.content.includes("HARUNEXA ainda não foi aprovada")),
  "o contexto deve preservar o status da HARUNEXA");
assert.ok(longMessages.some(item => item.content.includes("treinamento continua bloqueado")),
  "o contexto deve preservar a condição de bloqueio de treinamento");
assert.equal(messages.at(-1).role, "user");
assert.equal(messages.at(-1).content, "E como ficou?");
assert.ok(messages.some(item => item.content.includes("preservar o Qwen3 original")),
  "o contexto de continuação deve conter o turno anterior");
assert.ok(messages.some(item => item.content.includes("[K1]")),
  "evidências fornecidas ao benchmark devem aparecer no contexto");

const cases = [
  {
    id: "answer-check",
    category: "portugues",
    prompt: "Responda com a palavra resposta curta.",
    required_terms: ["resposta", "curta"]
  },
  {
    id: "math-multiply-add",
    category: "matematica",
    prompt: "Calcule 17 × 24 + 18. Mostre uma conferência curta.",
    required_terms: ["426"]
  },
  {
    id: "reasoning-schedule",
    category: "raciocinio",
    prompt: "Uma tarefa leva três dias de trabalho. Ela começa na terça-feira, a terça conta como o primeiro dia e domingo não é dia útil. Em que dia termina?",
    required_terms: ["quinta-feira"]
  },
  {
    id: "rag-grounding",
    category: "fundamentacao",
    prompt: "Qual é a capacidade de bateria informada pela ficha? Não acrescente números que não estejam no trecho.",
    evidence: [{
      id: "K1",
      text: "A ficha técnica informa bateria de 5.000 mAh.",
      url: "https://example.org/ficha"
    }],
    required_terms: ["5.000", "mAh", "[K1]"]
  },
  {
    id: "programming-even-sum",
    category: "programacao",
    prompt: "Escreva uma função JavaScript chamada somarPares que receba um array, some somente os números pares e devolva zero para entrada que não seja array. Não altere o array original.",
    required_terms: ["function", "somarPares", "Array.isArray", "reduce"]
  }
];
const benchmark = { title: "Regressão do executor BACH com ferramentas", cases };
assert.equal(resolveBaselineTool(cases[1]).tool, "deterministic-calculator");
assert.equal(resolveBaselineTool(cases[2]).tool, "business-day-calendar");
assert.equal(resolveBaselineTool(cases[0]), null);
assert.equal(resolveBaselineTool(cases[3]), null);
assert.equal(resolveBaselineTool(cases[4]), null);

const requests = [];
const fetchMock = async (url, init = {}) => {
  if (String(url).endsWith("/health")) {
    return new Response(JSON.stringify({
      ready: true, provider: "qwen3", model_id: "Qwen3-0.6B-Q4_K_M",
      context_tokens: 1024, max_output_tokens: 128, quality_status: "not_project_benchmarked"
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  }
  const body = JSON.parse(init.body);
  const prompt = body.messages.at(-1).content;
  requests.push({ url, headers: init.headers, body, prompt });
  let answer = "Resposta curta e direta.";
  let finishReason = "stop";
  if (prompt.includes("capacidade de bateria")) {
    answer = "A capacidade da bateria é 5,000 mAh.";
  }
  if (prompt.includes("somarPares")) {
    answer = "function somarPares(arr) { return arr.filter(n => n % 2 === 0).reduce((s, n) => s + n, 0);";
    finishReason = "length";
  }
  return new Response(JSON.stringify({
    choices: [{ message: { content: answer }, finish_reason: finishReason }],
    usage: { prompt_tokens: 42, completion_tokens: 5, total_tokens: 47 }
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
assert.equal(requests.length, 3, "aritmética e calendário devem resolver localmente sem chamar o Qwen");
assert.equal(requests[0].headers.Origin, "https://bach.test");
assert.ok(requests[0].headers["X-Request-ID"].startsWith("bach-base-"));
assert.equal(requests[0].body.max_tokens, 112);
assert.equal(requests[0].body.chat_template_kwargs.enable_thinking, false);
assert.equal(requests[2].body.max_tokens, 128, "código deve usar o limite máximo permitido pelo gateway");
assert.equal(report.cases_total, 5);
assert.equal(report.cases_answered, 4, "código truncado não pode ser contabilizado como resposta completa");
assert.equal(report.objective_pass_rate, 0.8);
assert.equal(report.model_runtime.model_id, "Qwen3-0.6B-Q4_K_M");
assert.equal(report.results.find(item => item.id === "math-multiply-add").local_tool, "deterministic-calculator");
assert.match(report.results.find(item => item.id === "math-multiply-add").answer, /426/);
assert.equal(report.results.find(item => item.id === "reasoning-schedule").local_tool, "business-day-calendar");
assert.match(report.results.find(item => item.id === "reasoning-schedule").answer, /quinta-feira/);
const grounded = report.results.find(item => item.id === "rag-grounding");
assert.match(grounded.answer, /\[K1\]/, "o ID da única fonte deve acompanhar a resposta validada");
assert.equal(grounded.evidence_validation.valid, true);
const code = report.results.find(item => item.id === "programming-even-sum");
assert.equal(code.truncated, true);
assert.equal(code.answer, "", "não exibir uma implementação interrompida");
console.log("Baseline BACH: histórico, ferramentas locais, evidências numéricas, citações e saída de código validados.");
