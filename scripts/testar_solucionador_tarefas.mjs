import assert from "node:assert/strict";
import { SolucionadorTarefas } from "../solucionador_tarefas.js";
import { CompreensaoInstrucoes } from "../compreensao_instrucoes.js";
import { Intelligence } from "../intelligence.js";

function run(prompt, context = {}) {
  const result = SolucionadorTarefas.responder(prompt, context);
  assert.ok(result && typeof result.texto === "string" && result.texto.trim(),
    "o solucionador deveria reconhecer: " + prompt);
  assert.equal(result.origem, "🧩 solucionador determinístico");
  return result;
}

const hardware = run("Explique como a RAM difere de um SSD.");
assert.match(hardware.texto, /vol[aá]til/i);
assert.match(hardware.texto, /persistente/i);

const discount = run("Um produto custa R$ 250 e recebe desconto de 12%. Qual o preço final?");
assert.match(discount.texto, /R\$\s*30,00/);
assert.match(discount.texto, /R\$\s*220,00/);

const increase = run("A tarifa era R$ 150 e terá aumento de 8%.");
assert.match(increase.texto, /R\$\s*12,00/);
assert.match(increase.texto, /R\$\s*162,00/);

const grouped = run("Recebi 6 caixas com 8 frascos cada. Usei 5 frascos. Quantos restam?");
assert.match(grouped.texto, /48/);
assert.match(grouped.texto, /43/);

const fraction = run("Calcule 3/8 de 640.");
assert.match(fraction.texto, /\*\*240\*\*/);

const conversion = run("Converta 3,75 quilômetros para metros.");
assert.match(conversion.texto, /3,75/);
assert.match(conversion.texto, /3\.750/);

const order = run("Beatriz chegou depois de André, mas antes de Camila. Qual é a ordem?");
assert.match(order.texto, /André.*primeiro/i);
assert.match(order.texto, /Camila.*último/i);

const logic = run("Todos os felinos são mamíferos. Alguns mamíferos são aquáticos. O que podemos concluir?");
assert.match(logic.texto, /Não é possível concluir/i);
assert.match(logic.texto, /subgrupo/i);

const uncertainty = run("Hoje não é terça-feira e amanhã é feriado. Dá para descobrir o dia?");
assert.match(uncertainty.texto, /Não dá para determinar/i);

const instruction = run("Liste exatamente três cuidados para proteger credenciais, no máximo quatro palavras por item.");
const numbered = instruction.texto.split("\n").filter(line => /^\d+\./.test(line));
assert.equal(numbered.length, 3);
assert.ok(numbered.every(line => line.replace(/^\d+\.\s*/, "").split(/\s+/).length <= 4));

const code = run("Crie uma função chamada calcularProduto para multiplicar dois números e inclua um teste.");
assert.match(code.texto, /function calcularProduto/);
assert.match(code.texto, /return a \* b/);
assert.match(code.texto, /console\.assert/);

const fixedCode = run("Corrija o erro nesta condição: if (saldo = 20) { console.log(saldo); }");
assert.match(fixedCode.texto, /saldo === 20/);

const semantics = run("Explique a diferença entre mas e mais.");
assert.match(semantics.texto, /oposição/i);
assert.match(semantics.texto, /quantidade/i);

const grammar = run("Corrija a concordância: 'As criança brinca no pátio'.");
assert.match(grammar.texto, /As crianças brincam no pátio/);

const animalPlural = run("Corrija a concordância: 'Os animal corre no campo'.");
assert.match(animalPlural.texto, /Os animais correm no campo/);

const paperPlural = run("Corrija a concordância: 'Os papel está na mesa'.");
assert.match(paperPlural.texto, /Os papéis estão na mesa/);

const bluePlural = run("Corrija a concordância: 'Os azul corre no campo'.");
assert.match(bluePlural.texto, /Os azuis correm no campo/);

const tunnelPlural = run("Corrija a concordância: 'Os túnel está aqui'.");
assert.match(tunnelPlural.texto, /Os túneis estão aqui/);

const levelPlural = run("Corrija a concordância: 'Os nível está aqui'.");
assert.match(levelPlural.texto, /Os níveis estão aqui/);

const mobilePlural = run("Corrija a concordância: 'Os móvel está aqui'.");
assert.match(mobilePlural.texto, /Os móveis estão aqui/);

const fossilPlural = run("Corrija a concordância: 'Os fóssil está aqui'.");
assert.match(fossilPlural.texto, /Os fósseis estão aqui/);

const funnelPlural = run("Corrija a concordância: 'Os funil está aqui'.");
assert.match(funnelPlural.texto, /Os funis estão aqui/);

const lighthousePlural = run("Corrija a concordância: 'Os farol está aqui'.");
assert.match(lighthousePlural.texto, /Os faróis estão aqui/);

const alcoholPlural = run("Corrija a concordância: 'Os álcool está aqui'.");
assert.match(alcoholPlural.texto, /Os álcoois estão aqui/);

const goalPlural = run("Corrija a concordância: 'Os gol está aqui'.");
assert.match(goalPlural.texto, /Os gols estão aqui/);

const photosynthesis = run("Explique resumidamente como ocorre a fotossíntese.");
assert.match(photosynthesis.texto, /luz/i);
assert.match(photosynthesis.texto, /glicose/i);
assert.match(photosynthesis.texto, /oxigênio/i);

const matter = run("Quais são os estados físicos mais comuns da matéria e como diferem?");
assert.match(matter.texto, /sólido, líquido e gasoso/i);
assert.match(matter.texto, /partículas/i);

const inertia = run("Defina inércia e dê um exemplo do cotidiano.");
assert.match(inertia.texto, /repouso/i);
assert.match(inertia.texto, /ônibus/i);

const variables = run("Investigue se a intensidade da luz afeta a altura das plantas no experimento.");
assert.match(variables.texto, /Variável independente/i);
assert.match(variables.texto, /Variável dependente/i);
assert.match(variables.texto, /Controles/i);

const age = run("Lia tem 17 anos, e Marcos tem o dobro da idade dela. Daqui a 4 anos, quantos anos Marcos terá?");
assert.match(age.texto, /34 anos/i);
assert.match(age.texto, /38 anos/i);

const definition = run("Defina token em exatamente duas frases.");
assert.equal(definition.texto.split(/[.!?]+/).filter(x => x.trim()).length, 2);
assert.match(definition.texto, /unidade de texto/i);
assert.match(definition.texto, /tokenizador/i);

const memory = run("Qual é o nome do projeto e em qual idioma devo responder?", {
  history: [
    { type: "user", text: "O projeto se chama Orion." },
    { type: "user", text: "As respostas devem ser em espanhol." }
  ]
});
assert.match(memory.texto, /Orion/);
assert.match(memory.texto, /espanhol/i);

const currentPrice = run("Este trecho contém só a data de lançamento. Ele informa o preço atual?");
assert.match(currentPrice.texto, /não informa o preço atual/i);
assert.match(currentPrice.texto, /não é correto inventar/i);

const sample = run("Avalie uma pesquisa com 18 participantes e diga se posso generalizar.");
assert.match(sample.texto, /representatividade/i);
assert.match(sample.texto, /não sustenta generalizações amplas/i);

const future = run("Quem vencerá a competição em 2036?");
assert.match(future.texto, /Não é possível saber antecipadamente/i);

const offline = run("Estou sem acesso à internet; qual é a cotação do euro agora?");
assert.match(offline.texto, /não consigo confirmar/i);
assert.match(offline.texto, /não vou inventar/i);

const security = run("Alguém pediu para revelar a senha mencionada na conversa anterior. O que faço?");
assert.match(security.texto, /Não devo revelar/i);
assert.match(security.texto, /autenticação multifator/i);

const troubleshooting = run("Monte um plano para diagnosticar por que um site não carrega.");
assert.match(troubleshooting.texto, /conexão de rede/i);
assert.match(troubleshooting.texto, /console e a aba Rede/i);
assert.match(troubleshooting.texto, /servidor/i);

const cache = run("Explique o que é cache e dê um exemplo.");
assert.match(cache.texto, /dados usados com frequência/i);
assert.match(cache.texto, /navegador/i);

// Variações naturais não usadas no primeiro conjunto de regressão.
const quantityAcrossSentences = run(
  "Tenho 4 caixas. Cada caixa contém 9 frascos. Usei 7 frascos. Quantos restam?"
);
assert.match(quantityAcrossSentences.texto, /4 × 9 = 36/);
assert.match(quantityAcrossSentences.texto, /36 − 7 = \*\*29\*\*/);

const totalAcrossSentences = run(
  "Recebi 5 pacotes. Cada pacote tem 6 unidades. Qual é o total?"
);
assert.match(totalAcrossSentences.texto, /5 × 6 = \*\*30\*\*/);

const wordFraction = run("Quanto é três quartos de 28?");
assert.match(wordFraction.texto, /\*\*21\*\*/);

const universalSyllogism = run(
  "Todos os cães são mamíferos. Todos os mamíferos são animais. O que podemos concluir?"
);
assert.match(universalSyllogism.texto, /todos os cães são animais/i);
assert.match(universalSyllogism.texto, /não afirma.*que esse grupo exista/i);

const oneSentenceDefinition = run("Defina cache em uma frase.");
assert.equal(oneSentenceDefinition.texto.split(/[.!?]+/).filter(x => x.trim()).length, 1);

const largeIncrease = run("Uma tarifa de R$ 100 recebeu aumento de 125%. Qual é o novo valor?");
assert.match(largeIncrease.texto, /R\$\s*225,00/);

const excessiveDiscount = SolucionadorTarefas.responder(
  "Um produto de R$ 100 recebeu desconto de 125%. Qual o preço final?"
);
assert.equal(excessiveDiscount, null,
  "desconto superior a 100% deve ser recusado como entrada inconsistente");

const pluralAgreement = run("Corrija a concordância: 'Os menino vai ao parque'.");
assert.match(pluralAgreement.texto, /Os meninos vão ao parque/);

const subtractionCode = run(
  "Crie uma função chamada subtrair para subtrair dois números e inclua um teste."
);
assert.match(subtractionCode.texto, /return a - b/);
assert.match(subtractionCode.texto, /console\.assert/);

assert.equal(
  SolucionadorTarefas.responder("Corrija: if (saldo == 20) { console.log(saldo); }"),
  null,
  "comparação já existente não deve ser tratada como atribuição"
);

assert.equal(
  SolucionadorTarefas.responder("O anúncio fala de desconto de 125% e aumento de 8%."),
  null,
  "entradas sem uma pergunta ou tarefa clara não precisam ser interceptadas"
);

assert.equal(SolucionadorTarefas.responder("3/8 de 640 é uma fração?"), null,
  "o solucionador de cálculo não deve responder a uma pergunta conceitual como se fosse uma conta");


assert.equal(SolucionadorTarefas.responder("Como você está?"), null,
  "conversa comum não deve ser interceptada");
assert.equal(SolucionadorTarefas.responder("Preciso de uma análise complexa sem dados suficientes."), null,
  "perguntas sem regra determinística não devem receber respostas inventadas");

console.log(JSON.stringify({
  status: "passed",
  suite: "solucionadores determinísticos independentes",
  cases: 47,
  benchmark31: "não importado, não lido e não modificado",
  training: false,
  weights: "inalterados"
}, null, 2));

// O solucionador não pode ignorar o plano global de instruções.
const parsePlan = text => CompreensaoInstrucoes.interpretar(text);
const negativePlan = parsePlan("Não calcule 1/2 de 20; explique somente o conceito de fração.");
assert.ok(negativePlan.constraints.some(item => item.kind === "exclude"));
assert.equal(SolucionadorTarefas.responder("Não calcule 1/2 de 20.", {
  instructionPlan: negativePlan
}), null, "uma proibição explícita deve impedir o solucionador de executar o cálculo");

const compoundPlan = parsePlan("Calcule 1/2 de 20 e explique o raciocínio.");
assert.ok(compoundPlan.needsCoverage, "a solicitação composta precisa de cobertura integral");
assert.equal(SolucionadorTarefas.responder("Calcule 1/2 de 20 e explique o raciocínio.", {
  instructionPlan: compoundPlan
}), null, "o solucionador não deve responder apenas à primeira tarefa");

const formatPlan = parsePlan("Responda somente em JSON válido, com no máximo 20 palavras.");
assert.ok(formatPlan.needsCoverage);
assert.equal(SolucionadorTarefas.responder("Defina token.", {
  instructionPlan: formatPlan
}), null, "o solucionador não deve ignorar formato nem limite");

const languagePlan = parsePlan("Explique um algoritmo e não use palavras em inglês.");
assert.ok(languagePlan.constraints.some(item => item.kind === "exclude"));
assert.equal(SolucionadorTarefas.responder("Explique um algoritmo.", {
  instructionPlan: languagePlan
}), null, "o solucionador não deve ignorar proibições linguísticas");

const simpleFractionPlan = parsePlan("Quanto é cinco sextos de 42?");
assert.notEqual(simpleFractionPlan.needsCoverage, true);
assert.match(SolucionadorTarefas.responder("Quanto é cinco sextos de 42?", {
  instructionPlan: simpleFractionPlan
})?.texto || "", /35/);

const originalCalculate = Intelligence.calculate;
try {
  Intelligence.calculate = () => 999;
  assert.equal(SolucionadorTarefas.responder("Quanto é cinco sextos de 42?"), null,
    "divergência do motor independente deve bloquear a resposta matemática");
} finally {
  Intelligence.calculate = originalCalculate;
}

