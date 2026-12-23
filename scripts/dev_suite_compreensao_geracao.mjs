// Suíte independente: não importar casos congelados, critérios ou artefatos de avaliação.
import assert from "node:assert/strict";
import { CompreensaoInstrucoes } from "../compreensao_instrucoes.js";
import { AgenteCognitivo } from "../agente_cognitivo.js";
import { BACHCognition } from "../bach_cognition.js";

const parse = (text, context={}) => CompreensaoInstrucoes.interpretar(text, context);

// Perguntas completas não devem ser confundidas com instruções.
const factualQuestion = parse("Como funciona a fotossíntese?");
assert.equal(factualQuestion.isInstruction, false);
assert.equal(factualQuestion.tasks.length, 0);
const howToQuestion = parse("Como posso organizar meus arquivos no computador?");
assert.equal(howToQuestion.isInstruction, false);

// Pedidos naturais, educados e acompanhados de restrições.
const helpRequest = parse("Me ajuda a corrigir o menu e preserve os atalhos existentes.");
assert.equal(helpRequest.isInstruction, true);
assert.ok(helpRequest.tasks.length >= 1);
assert.ok(helpRequest.constraints.some(item => item.kind === "preserve"));
const politeQuestion = parse("Pode explicar o conteúdo em 3 tópicos?");
assert.equal(politeQuestion.isInstruction, true);
assert.deepEqual(politeQuestion.length, {unit:"items",exact:3});
assert.ok(politeQuestion.outputFormats.includes("bullets"));

// Sequência, formato combinado e restrições.
const ordered = parse([
  "Execute estas tarefas:",
  "1. Corrija a validação de entrada.",
  "2. Preserve a arquitetura atual.",
  "3. Execute os testes independentes."
].join("\n"));
assert.equal(ordered.tasks.length, 3);
assert.equal(ordered.tasks[0].order, 1);
assert.match(ordered.tasks[2].text, /testes independentes/i);

const formats = parse("Compare os resultados em uma tabela e inclua uma lista numerada com exatamente 4 exemplos.");
assert.deepEqual(formats.outputFormats, ["table","numbered_list"]);
assert.deepEqual(formats.length, {unit:"items",exact:4});

const limits = parse("Responda em JSON, com tom formal e no máximo 90 palavras.");
assert.equal(limits.outputFormat, "json");
assert.equal(limits.tone, "formal");
assert.deepEqual(limits.length, {unit:"words",max:90});

const paragraphLimit = parse("Escreva exatamente 2 parágrafos.");
assert.equal(paragraphLimit.isInstruction, true);
assert.deepEqual(paragraphLimit.length, {unit:"paragraphs",exact:2});

const restrictions = parse("Não use APIs externas, não altere os checkpoints e utilize somente dados autorizados.");
assert.equal(restrictions.isInstruction, true);
assert.ok(restrictions.constraints.some(item => item.kind === "exclude"));
assert.ok(restrictions.constraints.some(item => item.kind === "preserve"));
assert.ok(restrictions.constraints.some(item => item.kind === "scope"));

// Pergunta educada com intenção de execução versus pergunta apenas informativa.
const politeExplain = parse("Você poderia me explicar como funciona uma fila de tarefas?");
assert.equal(politeExplain.isQuestion, true);
assert.equal(politeExplain.isInstruction, true);
const plainQuestion = parse("Qual é a função de um compilador?");
assert.equal(plainQuestion.isQuestion, true);
assert.equal(plainQuestion.isInstruction, false);

// Formatos combinados e múltiplas restrições independentes.
const constrainedList = parse("Responda em Markdown com lista numerada: exatamente 3 itens e até 4 palavras por item.");
assert.equal(constrainedList.isInstruction, true);
assert.ok(constrainedList.outputFormats.includes("markdown"));
assert.ok(constrainedList.outputFormats.includes("numbered_list"));
assert.ok(constrainedList.lengths.some(item => item.unit === "items" && item.exact === 3));
assert.ok(constrainedList.lengths.some(item => item.unit === "words" && item.max === 4 && item.scope === "per_item"));
const validConstrainedList = "1. Use senhas longas\n2. Ative autenticação dupla\n3. Atualize credenciais sempre";
assert.equal(BACHCognition.auditInstructionOutput(validConstrainedList, constrainedList).passed, true);
const invalidConstrainedList = "1. Use senhas muito longas e únicas\n2. Ative autenticação dupla\n3. Atualize credenciais sempre";
const invalidListAudit = BACHCognition.auditInstructionOutput(invalidConstrainedList, constrainedList);
assert.equal(invalidListAudit.passed, false);
assert.ok(invalidListAudit.issues.some(issue => /por item/.test(issue)));

// Proibições literais devem ser auditadas sem interpretar código citado como instrução.
const forbiddenWordPlan = parse('Responda em uma frase e não use a palavra "segredo".');
assert.ok(forbiddenWordPlan.constraints.some(item => item.kind === "exclude"));
assert.equal(BACHCognition.auditInstructionOutput("A resposta está pronta.", forbiddenWordPlan).passed, true);
assert.equal(BACHCognition.auditInstructionOutput("A palavra segredo não deve aparecer.", forbiddenWordPlan).passed, false);
const tick = String.fromCharCode(96);
const inlineCode = parse("Revise o exemplo " + tick + "não pesquise na internet" + tick + " e preserve o nome da função.");
assert.equal(inlineCode.isInstruction, true);
assert.ok(!inlineCode.constraints.some(item => item.kind === "exclude"));

// Filtro lexical conservador: prosa legível passa; saída com sequência de pseudo-palavras falha.
assert.equal(BACHCognition.isCoherentOutput("A BACH organiza perguntas, identifica tarefas e respeita as regras antes de responder com clareza."), true);
assert.equal(BACHCognition.isCoherentOutput("graterco coligo forestionar tlemprisa drgit svna aodnimerual nevostaria."), false);

// Continuidade somente quando o histórico contém referência identificável.
const history = [
  {type:"user",text:"Corrija o interpretador de instruções e mantenha os testes isolados."},
  {type:"bot",text:"O escopo está definido."}
];
const followup = parse("Faz isso e preserve a sequência.", {history});
assert.equal(followup.contextReference.resolved, true);
assert.match(followup.contextReference.source, /interpretador/i);
assert.equal(parse("Faz isso agora.").clarificationNeeded, true);

// A palavra "agora" em um pedido de edição não aciona pesquisa.
const editNow = AgenteCognitivo.plan("Me ajude a corrigir o menu agora.");
assert.equal(editNow.shouldResearch, false);
const learnResearch = AgenteCognitivo.plan("Como posso pesquisar documentos científicos?");
assert.equal(learnResearch.shouldResearch, false);
const forbiddenResearch = AgenteCognitivo.plan("Não pesquise o preço atual; explique apenas o conceito.");
assert.equal(forbiddenResearch.researchForbidden,true);
assert.equal(forbiddenResearch.shouldResearch,false);
const forbiddenIndirect = AgenteCognitivo.plan("Não quero que você pesquise na internet; responda com conhecimento geral.");
assert.equal(forbiddenIndirect.researchForbidden, true);
assert.equal(forbiddenIndirect.shouldResearch, false);
const politeEditNow = AgenteCognitivo.plan("Você poderia corrigir a configuração agora?");
assert.equal(politeEditNow.intent, "explicit_action");
assert.equal(politeEditNow.shouldResearch, false);
const explicitConsult = AgenteCognitivo.plan("Consulte as fontes oficiais sobre a norma vigente.");
assert.equal(explicitConsult.shouldResearch, true);
const datedLookup = AgenteCognitivo.plan("Quais versões foram lançadas em 2027?");
assert.equal(datedLookup.current, true);
assert.equal(datedLookup.shouldResearch, true);

const compoundInterest = AgenteCognitivo.plan("Calcule juros compostos: capital R$ 1.000, taxa 2% por 3 meses.");
assert.equal(compoundInterest.execution.route,"deterministic");
assert.equal(compoundInterest.shouldResearch,false);

const fractionPlan = AgenteCognitivo.plan("Compare as frações 1/2 e 2/3.");
assert.equal(fractionPlan.execution.route,"deterministic");

const explicitResearch = AgenteCognitivo.plan("Pesquise fontes oficiais sobre o calendário escolar vigente.");
assert.equal(explicitResearch.shouldResearch, true);
const factualLookup = AgenteCognitivo.plan("Qual é a capital do Chile?");
assert.equal(factualLookup.shouldResearch, true);
const namedEntityRequest = AgenteCognitivo.plan("Me conte sobre Machado de Assis.");
assert.equal(namedEntityRequest.shouldResearch, true);
assert.equal(namedEntityRequest.researchReason, "consulta_entidade");
const plainEditingHelp = AgenteCognitivo.plan("Você poderia corrigir meu menu agora?");
assert.equal(plainEditingHelp.shouldResearch, false);

// Checagens determinísticas para formatos e limites.
const numberedPlan = parse("Liste exatamente 3 exemplos numerados.");
assert.equal(BACHCognition.auditInstructionOutput("1. Primeiro\n2. Segundo\n3. Terceiro", numberedPlan).passed, true);
const badCount = BACHCognition.auditInstructionOutput("1. Primeiro\n2. Segundo", numberedPlan);
assert.equal(badCount.passed, false);
assert.ok(badCount.issues.some(issue => /exatamente 3 itens/i.test(issue)));

const jsonPlan = parse("Responda em JSON.");
assert.equal(BACHCognition.auditInstructionOutput('{"ok":true}', jsonPlan).passed, true);
assert.equal(BACHCognition.auditInstructionOutput("ok: true", jsonPlan).passed, false);

const wordPlan = parse("Responda com até 5 palavras.");
assert.equal(BACHCognition.auditInstructionOutput("Resposta curta e direta.", wordPlan).passed, true);
assert.equal(BACHCognition.auditInstructionOutput("Esta resposta contém muito mais do que cinco palavras ao todo.", wordPlan).passed, false);

const policy = BACHCognition.buildDecisionPolicyBlock({
  route:"conversation",intent:"explicit_action",responseShape:"direct_answer",
  instructionPlan:formats,
  execution:{route:"conversation",mode:"execute",stages:["interpret_request","validate_response"],capabilities:["local_memory"]}
});
assert.match(policy, /table, numbered_list/);
assert.match(policy, /Tarefas obrigatórias|Cobertura da instrução/);
assert.match(BACHCognition.buildExperimentalPromptSegments("Faça o resumo.", "Formato obrigatório: resumo.").join(""), /Formato obrigatório/);

console.log(JSON.stringify({
  status:"passed",
  suite:"desenvolvimento independente — compreensão, roteamento e geração",
  benchmark31:"não utilizado",
  training:"não executado",
  checks:"perguntas, instruções, sequência, formatos, limites, restrições, referência, roteamento e auditoria da saída"
}, null, 2));
