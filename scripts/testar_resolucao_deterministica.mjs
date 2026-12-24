import assert from "node:assert/strict";
import { AgenteCognitivo } from "../agente_cognitivo.js";
import { Intelligence } from "../intelligence.js";
import { Units } from "../units.js";
import { Science } from "../science.js";
import { Finance } from "../finance.js";
import { RaciocinioIA } from "../raciocinio_ia.js";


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

const fractionArithmeticCases = [
  { expression: "1 / 2 + 1 / 3", numerator: 5, denominator: 6 },
  { expression: "3 / 4 - 1 / 2", numerator: 1, denominator: 4 },
  { expression: "2 / 3 * 9 / 4", numerator: 3, denominator: 2 },
  { expression: "5 / 6 / (10 / 9)", numerator: 3, denominator: 4 },
  { expression: "(1 / 2 + 1 / 3) * 12", numerator: 10, denominator: 1 },
  { expression: "1 / 3 + 1 / 6 * 2", numerator: 2, denominator: 3 }
];
// Oráculo: resultados racionais reduzidos por aritmética inteira, fora dos parsers.
for (const item of fractionArithmeticCases) {
  const expected = Number(item.numerator) / Number(item.denominator);
  const result = RaciocinioIA.resolverCalculoDireto("Calcule " + item.expression);
  assert.ok(result, "expressão fracionária não resolvida: " + item.expression);
  assert.ok(Math.abs(result.value - expected) <= 1e-12,
    "resultado racional divergente em " + item.expression);
  assert.ok(Math.abs(Intelligence.calculate(item.expression) - expected) <= 1e-12,
    "segundo motor divergiu do oráculo em " + item.expression);
  assert.equal(result.verification?.status, "matched");
}
assert.equal(RaciocinioIA.resolverCalculoDireto("Calcule 1 / 0"), null,
  "denominador zero deve bloquear a conta");

const percentageCases = [
  { prompt: "Calcule 18% de 250.", expected: 45 },
  { prompt: "Calcule 12,5% de 80.", expected: 10 },
  { prompt: "Calcule 25% de (80 + 20).", expected: 25 },
  { prompt: "Calcule 1000 * 1,20 * 0,80.", expected: 960 }
];
for (const item of percentageCases) {
  const result = RaciocinioIA.resolverCalculoDireto(item.prompt);
  assert.ok(result, "porcentagem não resolvida: " + item.prompt);
  assert.ok(Math.abs(result.value - item.expected) <= 1e-12,
    "resultado percentual divergente em " + item.prompt);
  assert.equal(result.verification?.status, "matched");
}

assert.match(Intelligence.handle("Compare as frações 1/2 e 2/3."), /2\/3 é maior que 1\/2/);
assert.match(Intelligence.handle("Compare 3/4 e 6/8."), /frações equivalentes/);
assert.match(Intelligence.handle("Compare 1/0 e 2/3."), /denominador.*zero/i);

for (const prompt of [
  "Calcule 1 / 2 + 1 / 3.",
  "Compare as frações 1/2 e 2/3.",
  "Quanto é 18% de 250?",
  "Quanto é 12,5% de 80?",
  "Calcule 25% de (80 + 20)."
]) {
  const plan = AgenteCognitivo.plan(prompt);
  assert.equal(plan.execution.route, "deterministic",
    "a pergunta matemática deve usar a rota determinística: " + prompt);
  assert.equal(plan.shouldResearch, false,
    "uma conta com dados fornecidos não deve acionar pesquisa: " + prompt);
}

const originalCalculate = Intelligence.calculate;
try {
  Intelligence.calculate = () => 999;
  assert.equal(RaciocinioIA.resolverCalculoDireto("Calcule 2 + 2"), null,
    "divergência entre motores deve bloquear a resposta");
} finally {
  Intelligence.calculate = originalCalculate;
}

const powerConventionCases = [
  { expression: "-2 ^ 2", expected: -4 },
  { expression: "(-2) ^ 2", expected: 4 },
  { expression: "2 ^ 3 ^ 2", expected: 512 },
  { expression: "2 ^ -3", expected: 0.125 },
  { expression: "(-2) ^ 3", expected: -8 }
];
for (const item of powerConventionCases) {
  assert.equal(Intelligence.calculate(item.expression), item.expected,
    "o parser da Intelligence precisa respeitar convenções matemáticas em " + item.expression);
  assert.equal(
    RaciocinioIA.resolverCalculoDireto("Calcule " + item.expression)?.value,
    item.expected,
    "os dois motores determinísticos precisam concordar em " + item.expression
  );
}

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
