import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const path = new URL("../avaliacao/independente/benchmark_dominio_v1.json", import.meta.url);
const benchmark = JSON.parse(readFileSync(path, "utf8"));
const cases = benchmark.cases;
const sourceIds = new Set(benchmark.sources.map(source => source.id));
const ids = new Set(), prompts = new Set();
assert.equal(benchmark.benchmark_id, "BACH-DOMAIN-CORE-001");
assert.equal(benchmark.schema_version, "1.1");
assert.equal(benchmark.language, "pt-BR");
assert.equal(benchmark.status, "draft_pending_human_review");
assert.equal(benchmark.independence.use, "evaluation_only");
assert.equal(benchmark.independence.training_allowed, false);
assert.equal(benchmark.independence.sft_allowed, false);
assert.equal(benchmark.independence.rag_allowed, false);
assert.equal(benchmark.independence.pretraining_allowed, false);
assert.equal(benchmark.independence.human_review_status, "pending");
assert.equal(benchmark.independence.freeze_before_candidate_evaluation, true);
assert.equal(cases.length, 150);
assert.deepEqual(benchmark.coverage, { matematica: 50, ciencias: 50, historia: 50, total: 150 });

const normalize = value => String(value || "")
  .normalize("NFD").replace(/\\p{M}/gu, "").toLowerCase()
  .replace(/[^a-z0-9]+/g, " ").trim();
const tokens = value => new Set(normalize(value).split(/\\s+/).filter(token => token.length >= 2 || /^\\d$/.test(token)));
function jaccard(a, b) {
  const A = tokens(a), B = tokens(b);
  if (!A.size || !B.size) return 0;
  let common = 0;
  for (const token of A) if (B.has(token)) common++;
  return common / (A.size + B.size - common);
}
const protectedPromptFiles = [
  new URL("../corpus_conversas/conversas.jsonl", import.meta.url),
  new URL("../corpus_conversas/candidatos-revisao.jsonl", import.meta.url)
];
const protectedPrompts = [];
for (const file of protectedPromptFiles) {
  const content = readFileSync(file, "utf8");
  for (const line of content.split(/\\r?\\n/).filter(Boolean)) {
    const row = JSON.parse(line);
    if (typeof row.user === "string" && row.user.trim()) protectedPrompts.push(row.user);
  }
}
for (const item of cases) {
  assert.ok(item.id && !ids.has(item.id), "ID único: " + item.id); ids.add(item.id);
  assert.ok(["matematica", "ciencias", "historia"].includes(item.domain));
  assert.ok(item.prompt && item.prompt.length >= 20);
  assert.ok(item.expected?.answer && Array.isArray(item.expected.steps) && item.expected.steps.length >= 1, "Resposta/etapas ausentes: " + item.id);
  assert.ok(Array.isArray(item.rubric) && item.rubric.length >= 3);
  assert.ok(Array.isArray(item.traps) && item.traps.length >= 1);
  assert.ok(Array.isArray(item.sources) && item.sources.length >= 1, "Fonte obrigatória: " + item.id);
  for (const source of item.sources) assert.ok(sourceIds.has(source), "Fonte não catalogada em " + item.id + ": " + source);
  const key = normalize(item.prompt);
  assert.ok(!prompts.has(key), "Pergunta duplicada no benchmark: " + item.id); prompts.add(key);
  for (const protectedPrompt of protectedPrompts) {
    const similarity = jaccard(item.prompt, protectedPrompt);
    assert.ok(similarity < 0.60, "Pergunta de avaliação sobrepõe corpus/candidatos: " + item.id + " (" + similarity.toFixed(3) + ") — " + protectedPrompt);
  }
}
for (const domain of ["matematica", "ciencias", "historia"]) {
  assert.equal(cases.filter(item => item.domain === domain).length, 50);
  assert.ok(cases.filter(item => item.domain === domain && item.difficulty === "avancado").length >= 3);
}
const byId = Object.fromEntries(cases.map(item => [item.id, item]));
assert.equal(byId["MAT-001"].expected.answer, "x = 6");
assert.equal(byId["MAT-002"].expected.answer, "11/8 = 1 3/8");
assert.equal(byId["MAT-003"].expected.answer, "60 km/h");
assert.equal(byId["MAT-004"].expected.answer, "10 cm");
assert.equal(byId["MAT-005"].expected.answer, "f'(x) = 3x² - 8x + 2");
assert.equal(byId["MAT-007"].expected.answer, "30%");
assert.equal(byId["SCI-001"].expected.answer, "6 N");
assert.equal(byId["SCI-005"].expected.answer, "49 N");
assert.ok(byId["HIS-001"].sources.includes("FUNAG-INDEPENDENCIA"));
assert.ok(byId["HIS-002"].sources.includes("PLANALTO-LEI-AUREA"));
assert.ok(byId["HIS-003"].sources.includes("CAMARA-CONSTITUICAO-1988"));
assert.ok(byId["HIS-005"].sources.includes("PMPI-JENIPAPO"));
assert.ok(byId["HIS-001"].sources.includes("PI-GOV-JENIPAPO"));
console.log("Benchmark independente: 150 casos, 50 por domínio, sem sobreposição lexical com corpus/candidatos, referências e bloqueios validados.");
