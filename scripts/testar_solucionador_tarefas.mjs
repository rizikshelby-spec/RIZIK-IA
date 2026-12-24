import assert from "node:assert/strict";
import { SolucionadorTarefas } from "../solucionador_tarefas.js";

function run(prompt, context = {}) {
  const result = SolucionadorTarefas.responder(prompt, context);
  assert.ok(result && typeof result.texto === "string" && result.texto.trim(),
    "o solucionador deveria reconhecer uma tarefa geral");
  assert.equal(result.origem, "🧩 solucionador determinístico");
  return result;
}

const grouped = run(
  "Tenho 7 caixas. Cada caixa contém 9 parafusos. Usei 13 parafusos. Quantos restam?"
);
assert.match(grouped.texto, /7 × 9 = 63/);
assert.match(grouped.texto, /63 − 13 = \*\*50\*\*/);

const groupedTotal = run(
  "Recebi 5 pacotes. Cada pacote tem 6 unidades. Qual é o total?"
);
assert.match(groupedTotal.texto, /5 × 6 = \*\*30\*\*/);

const verbalFraction = run("Quanto é cinco sextos de 42?");
assert.match(verbalFraction.texto, /\*\*35\*\*/);

const numericFraction = run("Calcule 7/9 de 81.");
assert.match(numericFraction.texto, /\*\*63\*\*/);

const conversion = run("Converta 235 centímetros para metros.");
assert.match(conversion.texto, /235 centímetros = \*\*2,35 metros\*\*/);

const discount = run("Um produto custa R$ 180 e recebeu desconto de 15%. Qual é o preço final?");
assert.match(discount.texto, /R\$\s*27,00/);
assert.match(discount.texto, /R\$\s*153,00/);

const increase = run("Uma tarifa de R$ 100 recebeu aumento de 125%. Qual é o novo valor?");
assert.match(increase.texto, /R\$\s*225,00/);

const excessiveDiscount = SolucionadorTarefas.responder(
  "Um produto de R$ 100 recebeu desconto de 125%. Qual o preço final?"
);
assert.equal(excessiveDiscount, null,
  "desconto acima de 100% deve ser recusado como entrada inconsistente");

const ordering = run("Lara chegou depois de Hugo, mas antes de Paulo. Qual é a ordem e quem ficou no meio?");
assert.match(ordering.texto, /Hugo ficou primeiro/i);
assert.match(ordering.texto, /Lara veio depois/i);
assert.match(ordering.texto, /Paulo ficou por último/i);

const age = run(
  "Nina tem 14 anos, e Otto tem o dobro da idade dela. Daqui a 6 anos, quantos anos Otto terá?"
);
assert.match(age.texto, /28 anos/);
assert.match(age.texto, /34 anos/);

const universalLogic = run(
  "Todos os hexágonos são polígonos. Todos os polígonos são figuras planas. O que podemos concluir?"
);
assert.match(universalLogic.texto, /todos os hexágonos são figuras planas/i);
assert.match(universalLogic.texto, /não afirma.*que esse grupo exista/i);

const partialLogic = run(
  "Todos os pianistas são músicos. Alguns músicos são professores. O que podemos inferir?"
);
assert.match(partialLogic.texto, /Não é possível concluir/i);
assert.match(partialLogic.texto, /subgrupo/i);

const additionFunction = run(
  "Crie uma função chamada totalizar para somar dois valores e inclua um teste."
);
assert.match(additionFunction.texto, /function totalizar/);
assert.match(additionFunction.texto, /return a \+ b/);
assert.match(additionFunction.texto, /console\.assert/);

const multiplicationFunction = run(
  "Crie uma função chamada produtoTotal para multiplicar dois números e teste o resultado."
);
assert.match(multiplicationFunction.texto, /function produtoTotal/);
assert.match(multiplicationFunction.texto, /return a \* b/);

const subtractionFunction = run(
  "Crie uma função chamada diferencaTotal para subtrair dois números e inclua um teste."
);
assert.match(subtractionFunction.texto, /return a - b/);

const assignmentCorrection = run(
  "Corrija esta condição: if (saldo = 25) { console.log(saldo); }"
);
assert.match(assignmentCorrection.texto, /saldo === 25/);

assert.equal(
  SolucionadorTarefas.responder("Corrija: if (saldo == 25) { console.log(saldo); }"),
  null,
  "comparação já existente não deve ser tratada como atribuição"
);

const grammar = run("Corrija a concordância: 'Os atleta corre na pista'.");
assert.match(grammar.texto, /Os atletas correm na pista/);

const context = run("Qual é o nome do projeto e qual idioma deve usar nas respostas?", {
  history: [
    { type: "user", text: "O projeto se chama Nexus." },
    { type: "user", text: "As respostas devem ser em espanhol." }
  ]
});
assert.match(context.texto, /Nexus/);
assert.match(context.texto, /espanhol/i);

assert.equal(SolucionadorTarefas.responder("Como você está?"), null,
  "conversa comum não deve ser interceptada");
assert.equal(
  SolucionadorTarefas.responder("Preciso de uma análise complexa sem dados suficientes."),
  null,
  "perguntas sem regra determinística não devem receber respostas inventadas"
);
assert.equal(
  SolucionadorTarefas.responder("O anúncio fala de desconto e aumento, mas não faz uma pergunta."),
  null,
  "mensagens sem tarefa clara devem continuar no fluxo normal"
);

console.log(JSON.stringify({
  status: "passed",
  suite: "solucionadores determinísticos generalizáveis",
  cases: 19,
  benchmark31: "não importado, não lido e não modificado",
  training: false,
  weights: "inalterados"
}, null, 2));
