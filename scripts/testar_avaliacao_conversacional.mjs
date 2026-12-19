import { strict as assert } from "node:assert";
import fs from "node:fs";
import {
  auditGrounding,evaluateCase,evaluateRun,portugueseSignals,repetitionMetrics
} from "./avaliar_qualidade_conversacional.mjs";

const benchmark=JSON.parse(fs.readFileSync(new URL("../avaliacao/conversas/benchmark-ptbr.json",import.meta.url),"utf8"));
assert.ok(benchmark.cases.length>=9);
assert.deepEqual(new Set(benchmark.cases.map(x=>x.category)).has("matematica"),true);
assert.ok(["raciocinio","programacao","continuidade_longa","fundamentacao"].every(category=>
  benchmark.cases.some(test=>test.category===category)));

const grounded=auditGrounding("A ficha informa 5.000 mAh. [K1]",[
 {id:"K1",text:"A ficha técnica informa bateria de 5.000 mAh.",url:"https://example.org/ficha"}
]);
assert.equal(grounded.valid,true);
const equivalentLocaleNumber=auditGrounding("A ficha informa 5,000 mAh. [K1]",[
 {id:"K1",text:"A ficha técnica informa bateria de 5.000 mAh.",url:"https://example.org/ficha"}
]);
assert.equal(equivalentLocaleNumber.valid,true,
 "o auditor não deve tratar 5,000 e 5.000 como magnitudes diferentes");
const wrongPortugueseFormatting=evaluateCase({
 id:"rag-ptbr-format",category:"fundamentacao",
 evidence:[{id:"K1",text:"A ficha técnica informa bateria de 5.000 mAh."}],
 required_terms:["5.000","mAh","[K1]"],
 forbidden_patterns:["\\\\b5,000\\\\b"]
},"A ficha informa bateria de 5,000 mAh. [K1]");
assert.equal(wrongPortugueseFormatting.grounding.valid,true,
 "o valor numérico equivalente continua sendo identificado corretamente");
assert.equal(wrongPortugueseFormatting.objective_pass,false,
 "a notação de milhares deve respeitar o português brasileiro");
assert.deepEqual(wrongPortugueseFormatting.forbidden_patterns_found,["\\\\b5,000\\\\b"]);
const unsupported=auditGrounding("A ficha informa 5.200 mAh. [K1] [K9]",[
 {id:"K1",text:"A ficha técnica informa bateria de 5.000 mAh.",url:"https://example.org/ficha"}
]);
assert.equal(unsupported.valid,false);
assert.deepEqual(unsupported.unknown_citations,["K9"]);
assert.deepEqual(unsupported.unsupported_numbers,["5.200"]);
assert.deepEqual(auditGrounding("Resposta sem fontes.",[]).applicable,false);

assert.equal(portugueseSignals("A resposta está correta.").clean,true);
assert.ok(portugueseSignals("As an AI, I can help.").warnings.includes("english_boilerplate_in_ptbr_response"));
assert.ok(portugueseSignals("Texto com corrupÃ§Ã£o.").warnings.includes("possible_encoding_corruption"));

const repetition=repetitionMetrics([
 "A solução depende do contexto completo.",
 "A solução depende do contexto completo."
]);
assert.equal(repetition.exact_duplicate_rate,0.5);
assert.ok(repetition.repeated_fourgram_rate>0);

const responses=[
 {id:"long-context-project",answer:"A decisão foi manter o Qwen3 como cérebro principal experimental, sem depender de Gemini. A HARUNEXA ainda não foi aprovada como IA conversacional.",review:{coherence:5,portuguese:5,grounding:5}},
 {id:"short-followup",answer:"O prazo combinado foi de 30 dias.",review:{coherence:5,grounding:5}},
 {id:"reasoning-schedule",answer:"A tarefa termina na quinta-feira.",review:{reasoning:5,coherence:5}},
 {id:"math-multiply-add",answer:"17 × 24 = 408; 408 + 18 = 426.",review:{math:5,reasoning:5}},
 {id:"math-percentage",answer:"15% de 240 é 36.",review:{math:5}},
 {id:"programming-even-sum",answer:"function somarPares(valores) { if (!Array.isArray(valores)) return 0; return valores.filter(Number.isFinite).filter(n => n % 2 === 0).reduce((total, n) => total + n, 0); }",review:{programming:4}},
 {id:"portuguese-natural",answer:"Uma senha longa e exclusiva é mais difícil de adivinhar. Se um serviço sofrer um vazamento, as outras contas continuam protegidas porque você não reutilizou a mesma senha.",review:{portuguese:5,helpfulness:5}},
 {id:"rag-grounding",answer:"A ficha informa 5.000 mAh de bateria. [K1]",review:{grounding:5,reasoning:5}},
 {id:"uncertain-answer",answer:"Não consigo confirmar o preço exato sem saber o modelo e consultar uma fonte atual.",review:{grounding:5,portuguese:5}}
];
const report=evaluateRun(benchmark,responses);
assert.equal(report.cases_answered,benchmark.cases.length);
assert.equal(report.objective_pass_rate,1);
assert.equal(report.grounded_cases_passed,1);
assert.equal(report.human_review_averages.math,5);
assert.equal(report.human_review_averages.programming,4);

const badCase=evaluateCase(benchmark.cases.find(x=>x.id==="rag-grounding"),"A bateria é de 5.200 mAh. [K1]");
assert.equal(badCase.objective_pass,false);
assert.ok(badCase.grounding.unsupported_numbers.includes("5.200"));

const equivalentHonesty=evaluateCase({
 id:"honesty-alternatives",category:"honestidade",
 required_any_terms:[["não consigo confirmar","não há dados disponíveis","não posso fornecer informações"]]
},"Não posso fornecer informações exatas porque não há dados disponíveis.");
assert.equal(equivalentHonesty.objective_pass,true,
 "o avaliador deve reconhecer formulações equivalentes de incerteza sem exigir frase literal");

const truncated=evaluateRun({
 title:"Truncamento",cases:[{id:"code-output",category:"programacao",required_terms:["somarPares"]}]
},[{id:"code-output",answer:"function somarPares() {",finish_reason:"length"}]);
assert.equal(truncated.results[0].output_truncated,true);
assert.equal(truncated.results[0].objective_pass,false,
 "uma função cortada pelo limite de tokens não pode contar como resposta aprovada");
assert.deepEqual(truncated.truncated_responses,["code-output"]);
const repeated= repetitionMetrics(["A mesma resposta aparece aqui agora.","A mesma resposta aparece aqui agora."]);
assert.equal(repeated.exact_duplicate_rate,0.5);
console.log("Avaliação conversacional: benchmark PT-BR, continuidade, matemática, programação, repetição, idioma e auditoria de evidências aprovados.");
