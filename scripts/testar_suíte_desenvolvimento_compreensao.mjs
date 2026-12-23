import assert from "node:assert/strict";
import { CompreensaoInstrucoes } from "../compreensao_instrucoes.js";
import { AgenteCognitivo } from "../agente_cognitivo.js";
import { BACHCognition } from "../bach_cognition.js";
import { Intelligence } from "../intelligence.js";

// Suíte de desenvolvimento independente. Nenhum item vem do benchmark congelado.
const parse = (text, context = {}) => CompreensaoInstrucoes.interpretar(text, context);

// 1) Perguntas informativas não devem virar comandos nem listas de tarefas.
const scienceQuestion = parse("Como funciona a fotossíntese?");
assert.equal(scienceQuestion.requestKind, "question");
assert.equal(scienceQuestion.isQuestion, true);
assert.equal(scienceQuestion.isInstruction, false);
assert.equal(scienceQuestion.tasks.length, 0);

const comparisonQuestion = parse("Qual é a diferença entre energia solar e energia eólica?");
assert.equal(comparisonQuestion.requestKind, "question");
assert.equal(comparisonQuestion.isInstruction, false);

// 2) Pedidos explícitos e instruções com várias etapas continuam identificáveis.
const compound = parse([
  "Preciso que você revise o planejamento e respeite estas etapas:",
  "1. Corrija a ordem das tarefas.",
  "2. Preserve os prazos definidos.",
  "3. Registre o que ainda depende de confirmação."
].join("\n"));
assert.equal(compound.requestKind, "instruction");
assert.equal(compound.isInstruction, true);
assert.equal(compound.tasks.length, 3);
assert.equal(compound.needsCoverage, true);

// 3) Formatos e limites simultâneos precisam coexistir no mesmo plano.
const exactFormat = parse("Apresente exatamente 3 tópicos numerados e limite a resposta a até 120 palavras.");
assert.equal(exactFormat.outputFormat, "numbered_list");
assert.deepEqual(exactFormat.length, { unit: "words", max: 120, exactItems: 3 });

const tableFormat = parse("Compare as alternativas em uma tabela e responda em até 90 palavras.");
assert.equal(tableFormat.outputFormat, "table");
assert.deepEqual(tableFormat.length, { unit: "words", max: 90 });

const sentenceLimit = parse("Responda em exatamente 2 frases.");
assert.deepEqual(sentenceLimit.length, { unit: "sentences", exact: 2 });

// 4) Restrições negativas, preservação e ordem são registradas.
const constraints = parse("Não pesquise fora do material, preserve a ordem original e não altere o modelo.");
assert.ok(constraints.constraints.some(item => item.kind === "exclude" && /pesquise/i.test(item.text)));
assert.ok(constraints.constraints.some(item => item.kind === "preserve"));
assert.ok(constraints.constraints.some(item => item.kind === "ordering"));

// 5) O roteador respeita uma proibição de pesquisa, mesmo com termos atuais.
const noResearch = AgenteCognitivo.plan("Não pesquise o preço atual; explique apenas o conceito de preço médio.");
assert.equal(noResearch.researchForbidden, true);
assert.equal(noResearch.shouldResearch, false);
assert.notEqual(noResearch.execution.route, "research");

const noResearchImplicit = AgenteCognitivo.plan("Não é necessário pesquisar; responda com conhecimento geral sobre astronomia.");
assert.equal(noResearchImplicit.researchForbidden, true);
assert.equal(noResearchImplicit.shouldResearch, false);

// 6) Pergunta aritmética segue rota determinística; ciência estável não exige web.
const math = AgenteCognitivo.plan("Quanto é 18% de 250?");
assert.equal(math.shouldResearch, false);
assert.equal(math.execution.route, "deterministic");

const stableScience = AgenteCognitivo.plan("Como funciona a fotossíntese?");
assert.equal(stableScience.shouldResearch, false);
assert.equal(stableScience.execution.route, "conversation");

// 7) Comparação exata de frações deve ficar na rota determinística local.
const fractionPrompt = "Compare as frações 1/2 e 2/3.";
const fractionPlan = AgenteCognitivo.plan(fractionPrompt);
assert.equal(fractionPlan.execution.route, "deterministic");
assert.match(Intelligence.handle(fractionPrompt), /2\/3 é maior que 1\/2/);

// 8) Pesquisa explicitamente solicitada e atual continua autorizada.
const requestedResearch = AgenteCognitivo.plan("Pesquise notícias atuais sobre astronomia.");
assert.equal(requestedResearch.shouldResearch, true);
assert.equal(requestedResearch.execution.route, "research");

// 9) O prompt de geração recebe diretrizes explícitas de coerência e formato.
const generationPolicy = BACHCognition.buildDecisionPolicyBlock({
  route: "conversation",
  intent: "explicit_action",
  responseShape: "numbered_list",
  instructionPlan: exactFormat
});
assert.match(generationPolicy, /Coerência da geração/i);
assert.match(generationPolicy, /Comece pela resposta principal/i);
assert.match(generationPolicy, /lista numerada/i);
assert.match(generationPolicy, /exatamente 3 itens/i);
assert.match(generationPolicy, /120 palavras/i);

const questionPolicy = BACHCognition.buildDecisionPolicyBlock({
  route: "conversation",
  intent: "information_request",
  responseShape: "direct_answer",
  instructionPlan: scienceQuestion
});
assert.match(questionPolicy, /Pedido classificado como pergunta/i);

console.log(JSON.stringify({
  status: "passed",
  suite: "desenvolvimento independente — compreensão, roteamento e coerência",
  cases: 10,
  benchmark31: "não utilizado nem modificado",
  training: "não executado",
  modelWeights: "inalterados"
}, null, 2));
