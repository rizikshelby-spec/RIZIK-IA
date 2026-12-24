import assert from "node:assert/strict";
import { CompreensaoInstrucoes } from "../compreensao_instrucoes.js";
import { BACHCognition } from "../bach_cognition.js";
const parse = (text, context={}) => CompreensaoInstrucoes.interpretar(text, context);


const labelledWorkstreams = parse([
  "Compreensão: interpretar perguntas, instruções, restrições e contexto.",
  "Matemática e lógica: fortalecer solucionadores determinísticos e testar problemas novos.",
  "Português: melhorar gramática, vocabulário e coerência.",
  "Aprendizagem neural: ampliar a base autorizada e provar que o modelo consegue aprender antes de outro ciclo de ajuste.",
  "Generalização: testar habilidades novas antes da avaliação reservada."
].join("\n"));
assert.equal(labelledWorkstreams.isInstruction, true,
  "linhas com rótulo de área seguido de verbo no infinitivo devem ser reconhecidas como instruções");
assert.equal(labelledWorkstreams.tasks.length, 5,
  "cada frente rotulada deve permanecer como uma tarefa independente e na ordem original");
assert.match(labelledWorkstreams.tasks[0].text, /^Compreensão: interpretar/i);
assert.match(labelledWorkstreams.tasks[4].text, /^Generalização: testar/i);
assert.equal(labelledWorkstreams.needsCoverage, true,
  "um plano com várias frentes exige auditoria de cobertura");

const simple = parse("Melhore a compreensão da BACH.");
assert.equal(simple.isInstruction, true);
assert.equal(simple.tasks.length, 1);
assert.match(simple.objective, /Melhore a compreensão/i);

const numbered = parse([
  "Vamos melhorar o módulo:",
  "1. Corrija a interpretação das instruções.",
  "2. Preserve o histórico de conversa.",
  "3. Teste a integração antes de concluir."
].join("\n"));
assert.equal(numbered.tasks.length, 3);
assert.equal(numbered.tasks[0].order, 1);
assert.match(numbered.tasks[1].text, /Preserve o histórico/i);
assert.match(numbered.tasks[2].text, /Teste a integração/i);
assert.equal(numbered.needsCoverage, true);

const sequence = parse("Primeiro, corrija o parser; depois, execute os testes; por fim, registre os resultados.");
assert.equal(sequence.tasks.length, 3);
assert.equal(sequence.sequenceRequired, true);

const constraints = parse("Corrija o roteamento, mas não altere o modelo, não use APIs externas e preserve os checkpoints.");
assert.equal(constraints.isInstruction, true);
assert.ok(constraints.constraints.length >= 2);
assert.ok(constraints.constraints.some(item => item.kind === "exclude"));
assert.ok(constraints.constraints.some(item => item.kind === "preserve"));

const blockedResearch = parse("Não quero que você pesquise nem consulte fontes externas; use somente o contexto já fornecido.");
assert.equal(blockedResearch.isInstruction, true);
assert.ok(blockedResearch.constraints.some(item => item.kind === "exclude"),
  "proibições de pesquisa e consulta precisam ser extraídas como restrições negativas");
assert.ok(blockedResearch.constraints.some(item => item.kind === "scope"),
  "o escopo limitado ao contexto fornecido precisa ser preservado");

const negativeCalculation = parse("Não calcule 1/2 de 20; explique somente o conceito de fração.");
assert.equal(negativeCalculation.isInstruction, true);
assert.ok(negativeCalculation.constraints.some(item => item.kind === "exclude"));
assert.equal(negativeCalculation.needsCoverage, true);

const negativeResearch = parse("Não pesquise nem consulte fontes externas; responda apenas com o contexto fornecido.");
assert.ok(negativeResearch.constraints.some(item => item.kind === "exclude"));

const compoundCalculation = parse("Calcule 1/2 de 20 e explique o raciocínio.");
assert.ok(compoundCalculation.tasks.length >= 2);
assert.equal(compoundCalculation.needsCoverage, true);

const format = parse("Compare as duas versões em uma tabela, em inglês, com tom formal e até 120 palavras.");
assert.equal(format.outputFormat, "table");
assert.equal(format.language, "en");
assert.equal(format.tone, "formal");
assert.deepEqual(format.length, {unit:"words",max:120});

const steps = parse("Explique passo a passo e liste exatamente 5 exemplos.");
assert.equal(steps.outputFormat, "steps");
assert.deepEqual(steps.length, {unit:"items",exact:5});

const fence = String.fromCharCode(96).repeat(3);
const code = parse("Revise esta função sem mudar sua assinatura:\n"+fence+"js\n// não publique nada\nfunction somar(a,b){ return a+b; }\n"+fence);
assert.equal(code.isInstruction, true);
assert.ok(!code.constraints.some(item => /nao publique nada/i.test(item.text)));
assert.ok(code.constraints.some(item => item.kind === "preserve"));

const question = parse("Como funciona a fotossíntese?");
assert.equal(question.isInstruction, false);
assert.equal(question.tasks.length, 0);

const framed = parse("Preciso que você organize este relatório e confira os dados.");
assert.equal(framed.isInstruction, true);
assert.ok(framed.tasks.length >= 1);

const history = [
  {type:"user",text:"Vamos corrigir o módulo de interpretação da BACH e manter os testes independentes."},
  {type:"assistant",text:"O escopo está definido."}
];
const followup = parse("Faz isso e mantenha a sequência.", {history});
assert.equal(followup.contextReference.detected, true);
assert.equal(followup.contextReference.resolved, true);
assert.match(followup.contextReference.source, /módulo de interpretação/i);

const historyWithGenericTail = [
  {type:"user",text:"Corrija o interpretador e preserve a avaliação independente."},
  {type:"assistant",text:"A tarefa foi identificada."},
  {type:"user",text:"Continua"}
];
const continued = parse("Continua", {history:historyWithGenericTail});
assert.equal(continued.contextReference.resolved, true);
assert.match(continued.contextReference.source, /Corrija o interpretador/i,
  "uma mensagem genérica no fim do histórico não pode substituir o assunto anterior");
const historyOnlyGeneric = parse("Continua", {history:[
  {type:"user",text:"Continua"}
]});
assert.equal(historyOnlyGeneric.clarificationNeeded, true,
  "não se deve tratar a própria mensagem atual como referência válida");

const unresolved = parse("Faz isso agora.");
assert.equal(unresolved.clarificationNeeded, true);
assert.equal(unresolved.contextReference.resolved, false);
assert.match(CompreensaoInstrucoes.buildPolicyBlock(unresolved), /não invente o objeto/i);

const policy = CompreensaoInstrucoes.buildPolicyBlock(numbered);
assert.match(policy, /IA 1/);
assert.match(policy, /Tarefas obrigatórias/i);
assert.match(policy, /Restrições explícitas/i);
assert.match(policy, /Cobertura obrigatória/i);
assert.equal(CompreensaoInstrucoes.buildPolicyBlock(question), "");

const cognitivePlan = {
  route:"conversation", intent:"explicit_action", responseShape:"direct_answer",
  instructionPlan:numbered,
  execution:{route:"conversation",mode:"execute",stages:["interpret_request","validate_response"],capabilities:["local_memory"],requiresVerification:false,confirmBeforeIrreversibleAction:false}
};
const integratedPolicy = BACHCognition.buildDecisionPolicyBlock(cognitivePlan);
assert.match(integratedPolicy, /IA 1 — compreensão e interpretação/);
assert.match(integratedPolicy, /Preserve o histórico de conversa/);
assert.match(integratedPolicy, /Tarefas obrigatórias|Cobertura da instrução/);
const integratedPrompt = BACHCognition.buildPrompt("Execute as etapas mantendo as restrições.", [], [], "", "", null, null, cognitivePlan);
assert.match(integratedPrompt, /Preserve o histórico de conversa/);
assert.match(integratedPrompt, /ordem original obrigatória/);

const longList = Array.from({length:15}, (_,i)=>(i+1)+". Corrija etapa "+(i+1)+".").join("\n");
const limited = parse(longList);
assert.equal(limited.tasks.length, 12);
assert.match(limited.originalText, /Corrija etapa 15/);

console.log(JSON.stringify({
  status:"passed",
  suite:"IA 1 — compreensão, interpretação e instruções",
  checks:"parser + política de geração integrados",
  benchmark31:"não utilizado",
  training:"não executado"
}, null, 2));
