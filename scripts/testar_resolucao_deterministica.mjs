import assert from "node:assert/strict";
import { AgenteCognitivo } from "../agente_cognitivo.js";
import { Intelligence } from "../intelligence.js";
import { Units } from "../units.js";
import { Science } from "../science.js";
import { Finance } from "../finance.js";

assert.equal(Intelligence.compareFractions(1,2,2,3),-1,
  "2/3 deve ser maior que 1/2 por multiplicação cruzada exata");
assert.equal(Intelligence.compareFractions(3,4,6,8),0,
  "frações equivalentes devem comparar como iguais");
assert.equal(Intelligence.compareFractions(-1,2,1,3),-1,
  "comparação deve respeitar numeradores negativos");
assert.equal(Intelligence.compareFractions(1,-2,-1,2),0,
  "denominadores negativos devem ser normalizados");
assert.throws(()=>Intelligence.compareFractions(1,0,2,3),/denominador.*zero/i,
  "denominador zero deve ser rejeitado");
assert.match(
  Intelligence.handle("Compare as frações 1/2 e 2/3."),
  /2\/3 é maior que 1\/2/
);

const cases = [
  {
    category: "porcentagem",
    prompt: "Calcule 18% de 250.",
    result: Intelligence.handle("Calcule 18% de 250."),
    expected: /18% de 250\s*=\s*45/
  },
  {
    category: "porcentagem",
    prompt: "Quanto é 35% de 480?",
    result: Intelligence.handle("Quanto é 35% de 480?"),
    expected: /35% de 480\s*=\s*168/
  },
  {
    category: "expressao_com_parenteses",
    prompt: "Resolva (42 + 18) / 3.",
    result: Intelligence.handle("Resolva (42 + 18) / 3."),
    expected: /\(42 \+ 18\) \/ 3\s*=\s*20/
  },
  {
    category: "comparacao_fracoes",
    prompt: "Compare as frações 1/2 e 2/3.",
    result: Intelligence.handle("Compare as frações 1/2 e 2/3."),
    expected: /2\/3 é maior que 1\/2/
  },
  {
    category: "expressao_aritmetica_isolada",
    prompt: "125 * 8",
    result: Intelligence.handle("125 * 8"),
    expected: /125 \\* 8\\s*=\\s*1\\.000/
  },
  {
    category: "conversao_unidades",
    prompt: "Converta 2 quilômetros para metros.",
    result: Units.handle("Converta 2 quilômetros para metros."),
    expected: /2 quilômetros = 2\.000 metros/i
  },
  {
    category: "fisica_velocidade",
    prompt: "Calcule a velocidade média para 120 metros em 2 segundos.",
    result: Science.handle("Calcule a velocidade média para 120 metros em 2 segundos."),
    expected: /120 ÷ 2 = 60/
  },
  {
    category: "juros_compostos",
    prompt: "Calcule juros compostos: capital R$ 1.000, taxa 2% por 3 meses.",
    result: Finance.handle("Calcule juros compostos: capital R$ 1.000, taxa 2% por 3 meses."),
    expected: /1\.061,21/
  }
];

for (const item of cases) {
  assert.ok(item.result, item.category + ": o resolvedor local deve reconhecer a tarefa");
  assert.match(item.result, item.expected, item.category + ": resultado deve corresponder à solução independente");
}

for (const item of cases) {
  const plan = AgenteCognitivo.plan(item.prompt);
  assert.equal(plan.execution.route, "deterministic",
    item.category + ": plano cognitivo deve selecionar a rota determinística");
  const local = {
    texto: item.result,
    origem: item.category === "conversao_unidades" ? "📏 conversão de unidades" :
      item.category === "fisica_velocidade" ? "🔬 fórmulas de física" :
      item.category === "juros_compostos" ? "💰 finanças" : "🔢 cálculo local"
  };
  assert.equal(AgenteCognitivo.shouldPreferVerifiedToolResult(plan, local), true,
    item.category + ": saída local verificada deve passar à resposta sem reescrita neural");
}

assert.equal(AgenteCognitivo.shouldPreferVerifiedToolResult(
  AgenteCognitivo.plan("Explique por que o céu é azul."),
  {texto:"não é ferramenta",origem:"🔢 cálculo local"}
), false, "conhecimento geral não deve ser forçado para a rota determinística");

console.log("OK: seis tarefas novas de cálculo, conversão e ciência usam resultados locais sem serem reescritas pelo modelo experimental.");
