import { strict as assert } from "node:assert";
import {
  auditBenchmark31,
  auditResponseText,
} from "./auditar_saida_31_conversacional.mjs";

const good = auditResponseText(
  "A memória RAM guarda temporariamente os dados usados pelos programas. O SSD mantém os arquivos mesmo quando o aparelho é desligado."
);
assert.equal(good.passed_text_screen, true);

const collapsed = auditResponseText("*".repeat(96));
assert.equal(collapsed.passed_text_screen, false);
assert.ok(collapsed.warnings.includes("character_run_collapse"));

const repeated = auditResponseText(
  "A mesma resposta aparece agora. A mesma resposta aparece agora. A mesma resposta aparece agora. A mesma resposta aparece agora."
);
assert.equal(repeated.passed_text_screen, false);
assert.ok(repeated.warnings.includes("high_within_answer_fourgram_repetition"));

const benchmark = {
  results: Array.from({ length: 31 }, (_, index) => ({
    id: "case-" + (index + 1),
    response: "Resposta breve, correta e escrita em português brasileiro.",
  })),
};
const report = auditBenchmark31(benchmark);
assert.equal(report.cases_total, 31);
assert.equal(report.cases_answered, 31);
assert.equal(report.passed, true);

assert.throws(
  () => auditBenchmark31({ results: benchmark.results.slice(0, 30) }),
  /exatamente 31 respostas/
);
console.log("Auditoria secundária dos 31 casos: idioma, repetições, colapso de caracteres e cobertura testados.");
