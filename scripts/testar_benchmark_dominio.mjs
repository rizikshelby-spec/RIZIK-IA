import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const path = new URL("../avaliacao/independente/benchmark_dominio_v1.json", import.meta.url);
const benchmark = JSON.parse(readFileSync(path, "utf8"));
const cases = benchmark.cases;
const sourceIds = new Set(benchmark.sources.map(source => source.id));
const caseIds = new Set();

assert.equal(benchmark.benchmark_id, "BACH-DOMAIN-CORE-001");
assert.equal(benchmark.language, "pt-BR");
assert.equal(benchmark.status, "draft_pending_human_review");
assert.equal(benchmark.independence.use, "evaluation_only");
assert.equal(benchmark.independence.training_allowed, false);
assert.equal(benchmark.independence.sft_allowed, false);
assert.equal(benchmark.independence.rag_allowed, false);
assert.equal(benchmark.independence.pretraining_allowed, false);
assert.equal(benchmark.independence.human_review_status, "pending");
assert.equal(benchmark.independence.freeze_before_candidate_evaluation, true);

assert.equal(cases.length, 15);
assert.deepEqual(benchmark.coverage, {
  matematica: 5, ciencias: 5, historia: 5, total: 15
});

for (const item of cases) {
  assert.ok(item.id && !caseIds.has(item.id), "IDs devem existir e ser únicos: " + item.id);
  caseIds.add(item.id);
  assert.ok(["matematica", "ciencias", "historia"].includes(item.domain));
  assert.ok(item.prompt && item.prompt.length >= 20);
  assert.ok(item.expected && item.rubric.length >= 3);
  assert.ok(item.traps.length >= 1);
  for (const source of item.sources || []) {
    assert.ok(sourceIds.has(source), "Fonte não catalogada em " + item.id + ": " + source);
  }
}

const count = domain => cases.filter(item => item.domain === domain).length;
assert.equal(count("matematica"), 5);
assert.equal(count("ciencias"), 5);
assert.equal(count("historia"), 5);

const byId = Object.fromEntries(cases.map(item => [item.id, item]));
assert.equal(byId["MAT-001"].expected.answer, "x = 6");
assert.equal(byId["MAT-002"].expected.answer, "11/8 = 1 3/8");
assert.equal(byId["MAT-003"].expected.answer, "60 km/h");
assert.equal(byId["MAT-004"].expected.answer, "10 cm");
assert.equal(byId["MAT-005"].expected.answer, "f'(x) = 3x² - 8x + 2");
assert.equal(byId["SCI-001"].expected.answer, "6 N");
assert.equal(byId["SCI-005"].expected.answer, "49 N");
assert.ok(byId["HIS-001"].sources.includes("FUNAG-INDEPENDENCIA"));
assert.ok(byId["HIS-002"].sources.includes("PLANALTO-LEI-AUREA"));
assert.ok(byId["HIS-003"].sources.includes("CAMARA-CONSTITUICAO-1988"));
assert.ok(byId["HIS-005"].sources.includes("PMPI-JENIPAPO"));

console.log("Benchmark independente: 15 casos, 3 domínios, fontes e bloqueios de treinamento validados.");
