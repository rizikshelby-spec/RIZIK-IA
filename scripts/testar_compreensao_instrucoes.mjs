import assert from "node:assert/strict";
import { CompreensaoInstrucoes } from "../compreensao_instrucoes.js";
import { BACHCognition } from "../bach_cognition.js";
const parse = (text, context={}) => CompreensaoInstrucoes.interpretar(text, context);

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


const compound = parse("Analise o relatório, compare as alternativas e recomende um caminho.");
assert.equal(compound.isInstruction, true);
assert.equal(compound.tasks.length, 3);
assert.match(compound.tasks[0].text, /^Analise o relatório/i);
assert.match(compound.tasks[1].text, /^compare as alternativas/i);
assert.match(compound.tasks[2].text, /^recomende um caminho/i);

const embeddedVerb = parse("Analise a proposta para desenvolver um protótipo e recomende prioridades.");
assert.equal(embeddedVerb.tasks.length, 2);
assert.match(embeddedVerb.tasks[0].text, /desenvolver um protótipo/i);

const exactListPlan = parse("Liste exatamente 4 opções, com até 18 palavras.");
assert.deepEqual(exactListPlan.length, {unit:"multiple",limits:[{unit:"words",max:18},{unit:"items",exact:4}]});
const validList = "1. Opção A\n2. Opção B\n3. Opção C\n4. Opção D";
const invalidList = "1. Opção A\n2. Opção B\n3. Opção C";
assert.equal(CompreensaoInstrucoes.validateResponse(validList, exactListPlan).passed, true);
assert.deepEqual(CompreensaoInstrucoes.validateResponse(invalidList, exactListPlan).failures, ["exact_item_count"]);
assert.equal(BACHCognition.validateInstructionResponse(validList, exactListPlan).passed, true);


const numberedItemPlan = parse("Responda com exatamente 3 itens numerados, cada um com no máximo 2 palavras.");
assert.deepEqual(numberedItemPlan.length, {
  unit: "multiple",
  limits: [{unit:"items",exact:3,numbered:true},{unit:"words_per_item",max:2}]
});
const numberedGood = "1. Backup\n2. Senhas fortes\n3. Atualizações seguras";
const numberedBad = "1. Backup local urgente\n2. Senhas fortes\n3. Atualizações seguras";
assert.equal(CompreensaoInstrucoes.validateResponse(numberedGood, numberedItemPlan).passed, true);
assert.deepEqual(
  CompreensaoInstrucoes.validateResponse(numberedBad, numberedItemPlan).failures,
  ["max_words_per_item"]
);
assert.deepEqual(
  CompreensaoInstrucoes.validateResponse("Backup\nSenhas fortes\nAtualizações seguras", numberedItemPlan).failures,
  ["exact_numbered_items","max_words_per_item"]
);

const tablePlan = parse("Compare duas alternativas em uma tabela.");
assert.equal(CompreensaoInstrucoes.validateResponse(
  "| Item | Benefício |\n|---|---|\n| A | Simples |",
  tablePlan
).passed, true);
assert.equal(CompreensaoInstrucoes.validateResponse("A é simples e B é rápida.", tablePlan).passed, false);

const codePlan = parse("Entregue o código completo para copiar.");
assert.equal(codePlan.isInstruction, true);
const codeFence = String.fromCharCode(96).repeat(3);
assert.equal(CompreensaoInstrucoes.validateResponse(
  codeFence + "js\nfunction soma(a, b) { return a + b; }\n" + codeFence,
  codePlan
).passed, true);

const jsonPlan = parse("Retorne o resultado em JSON.");
assert.equal(jsonPlan.isInstruction, true);
assert.equal(CompreensaoInstrucoes.validateResponse('{"status":"ok"}', jsonPlan).passed, true);
assert.equal(CompreensaoInstrucoes.validateResponse('{status: "ok"}', jsonPlan).passed, false);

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
