import assert from "node:assert/strict";
import { AgenteCognitivo } from "../agente_cognitivo.js";
import { Intelligence } from "../intelligence.js";
import { Units } from "../units.js";
import { Science } from "../science.js";
import { Finance } from "../finance.js";

assert.equal(Intelligence.compareFractions(1, 2, 2, 3), -1,
  "2/3 deve ser maior que 1/2 por multiplicação cruzada exata");
assert.equal(Intelligence.compareFractions(3, 4, 6, 8), 0,
  "frações equivalentes devem comparar como iguais");
assert.equal(Intelligence.compareFractions(-1, 2, 1, 3), -1,
  "comparação deve respeitar numeradores negativos");
assert.equal(Intelligence.compareFractions(1, -2, -1, 2), 0,
  "denominadores negativos devem ser normalizados");
assert.throws(() => Intelligence.compareFractions(1, 0, 2, 3), /denominador.*zero/i,
  "denominador zero deve ser rejeitado");

assert.match(Intelligence.handle("Calcule 1.234 + 0,5."), /1\.234 \+ 0,5\s*=\s*1\.234,5/);
assert.match(Intelligence.handle("Calcule 18,5% de 200."), /18,5% de 200\s*=\s*37/);
assert.match(Intelligence.handle("Calcule 2^3^2."), /2\^3\^2\s*=\s*512/);
assert.match(Intelligence.handle("Calcule 2^-2."), /2\^-2\s*=\s*0,25/);
assert.throws(() => Intelligence.calculate("10 / 0"), /dividir por zero/i);

const constantLogic = Intelligence.handle("Avalie a expressão lógica: verdadeiro e não falso.");
assert.match(constantLogic, /resultado lógico: verdadeiro/i);
const truthTable = Intelligence.handle("Gere a tabela-verdade de A e B.");
assert.match(truthTable, /A \| B \| Resultado/);
assert.match(truthTable, /F \| F \| F/);
assert.match(truthTable, /V \| V \| V/);
assert.throws(() => Intelligence.evaluateLogic("A e B e C e D e E"), /no máximo quatro variáveis/i);
assert.deepEqual(Intelligence.evaluateLogic("A e B").variables, ["bachvar_a", "bachvar_b"]);
assert.equal(Intelligence.evaluateLogic("A e não B").rows.at(-1).result, true);
assert.equal(AgenteCognitivo.plan("Gere a tabela-verdade de (A ou B) e não C.").execution.route, "deterministic");

const independentProblems = [
  {
    category: "porcentagem",
    prompt: "Calcule 18% de 250.",
    output: Intelligence.handle("Calcule 18% de 250."),
    expected: /18% de 250\s*=\s*45/
  },
  {
    category: "expressao_com_parenteses",
    prompt: "Resolva (42 + 18) / 3.",
    output: Intelligence.handle("Resolva (42 + 18) / 3."),
    expected: /\(42 \+ 18\) \/ 3\s*=\s*20/
  },
  {
    category: "aritmetica_isolada",
    prompt: "125 * 8",
    output: Intelligence.handle("125 * 8"),
    expected: /125\s*\*\s*8\s*=\s*1\.000/
  },
  {
    category: "comparacao_fracoes",
    prompt: "Compare as frações 1/2 e 2/3.",
    output: Intelligence.handle("Compare as frações 1/2 e 2/3."),
    expected: /2\/3 é maior que 1\/2/
  },
  {
    category: "conversao_unidades",
    prompt: "Converta 2 quilômetros para metros.",
    output: Units.handle("Converta 2 quilômetros para metros."),
    expected: /2 quilômetros = 2\.000 metros/i
  },
  {
    category: "fisica_velocidade_media",
    prompt: "Calcule a velocidade média para 120 metros em 2 segundos.",
    output: Science.handle("Calcule a velocidade média para 120 metros em 2 segundos."),
    expected: /120 ÷ 2 = 60/
  },
  {
    category: "juros_compostos",
    prompt: "Calcule juros compostos: capital R$ 1.000, taxa 2% por 3 meses.",
    output: Finance.handle("Calcule juros compostos: capital R$ 1.000, taxa 2% por 3 meses."),
    expected: /1\.061,21/
  }
];

for (const item of independentProblems) {
  assert.ok(typeof item.output === "string" && item.output.length > 0,
    item.category + ": a ferramenta local precisa retornar um resultado");
  assert.match(item.output, item.expected,
    item.category + ": o resultado precisa corresponder à conta independente");
  const plan = AgenteCognitivo.plan(item.prompt);
  assert.equal(plan.execution.route, "deterministic",
    item.category + ": o plano deve escolher a rota determinística");
}

const fractionComparison = Intelligence.compareFractions("1/2", "2/3");
assert.equal(fractionComparison.order, -1);
assert.equal(fractionComparison.relation, "menor");

const deterministicPlan = { execution: { route: "deterministic" } };
for (const origin of [
  "🔢 cálculo local",
  "📏 conversão de unidades",
  "🔬 fórmulas de física",
  "💰 finanças"
]) {
  assert.equal(AgenteCognitivo.shouldPreferVerifiedToolResult(deterministicPlan, {
    texto: "Resultado local verificado.",
    origem: origin
  }), true, origin + ": resultado com origem reconhecida deve prevalecer");
}
assert.equal(AgenteCognitivo.shouldPreferVerifiedToolResult(deterministicPlan, {
  texto: "Resposta sem validação.",
  origem: "🧠 conversa geral"
}), false);
assert.equal(AgenteCognitivo.shouldPreferVerifiedToolResult({
  execution: { route: "conversation" }
}, {
  texto: "Resultado local verificado.",
  origem: "🔢 cálculo local"
}), false);

const localInterest = AgenteCognitivo.plan(
  "Calcule juros compostos: capital R$ 1.000, taxa 2% por 3 meses."
);
assert.equal(localInterest.shouldResearch, false,
  "uma taxa já fornecida pelo usuário não deve provocar consulta à web");

const forbiddenResearch = AgenteCognitivo.plan(
  "Não pesquise o preço atual; explique apenas o conceito de preço médio."
);
assert.equal(forbiddenResearch.researchForbidden, true);
assert.equal(forbiddenResearch.shouldResearch, false);

console.log(JSON.stringify({
  status: "passed",
  suite: "ferramentas determinísticas e prioridade de resultado local",
  independentProblems: independentProblems.length,
  testedDomains: [...new Set(independentProblems.map(item => item.category))],
  benchmark31: "não utilizado nem alterado",
  training: "não executado",
  weights: "inalterados"
}, null, 2));
