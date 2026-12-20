import { strict as assert } from "node:assert";
import { BACHCognition } from "../bach_cognition.js";

const buildPlan = (route, extra={}) => ({
  intent: extra.intent || route,
  route,
  responseShape: extra.responseShape || "direct_answer",
  shouldResearch: route === "research",
  complex: extra.complex === true,
  facets: extra.facets || [],
  fields: extra.fields || [],
  referenceResolved: extra.referenceResolved === true,
  execution: {
    route,
    mode: extra.mode || "answer",
    stages: extra.stages || ["interpret_request", "validate_response"],
    capabilities: extra.capabilities || ["local_memory"],
    requiresVerification: extra.requiresVerification === true,
    confirmBeforeIrreversibleAction: extra.confirmBeforeIrreversibleAction === true
  }
});

const makePrompt = (question, plan, evidence=null) =>
  BACHCognition.buildPrompt(question, [], [], "", "", evidence, null, plan);

assert.equal(typeof BACHCognition.buildDecisionPolicyBlock, "function",
  "a política deve ser derivada do plano cognitivo já existente");
assert.equal(BACHCognition.classifyRequestStrategy, undefined,
  "não deve existir um segundo classificador de intenção dentro do cérebro");

const conversation = makePrompt("O que é fotossíntese?", buildPlan("conversation"));
assert.match(conversation, /Conversa: responda diretamente, com naturalidade/i);

const researchMissing = makePrompt(
  "Pesquise o preço atual deste componente.",
  buildPlan("research")
);
assert.match(researchMissing, /nenhum trecho de evidência lida foi anexado/i);
assert.match(researchMissing, /não simule navegação/i);

const researchEvidence = makePrompt(
  "Compare as afirmações das fontes.",
  buildPlan("research"),
  { passages: [{ id:"E1", text:"Trecho realmente fornecido", title:"Fonte", domain:"exemplo.org", url:"https://exemplo.org" }] }
);
assert.match(researchEvidence, /use somente os trechos efetivamente fornecidos/i);
assert.match(researchEvidence, /identificadores existentes/i);

const programming = makePrompt(
  "Corrija o código sem alterar a arquitetura.",
  buildPlan("code")
);
assert.match(programming, /preserve a stack e a arquitetura existentes/i);
assert.match(programming, /não afirme que executou código ou testes/i);

const deterministic = makePrompt(
  "Calcule e confira o total.",
  buildPlan("deterministic", { requiresVerification:true })
);
assert.match(deterministic, /confira operação, premissas, unidades e arredondamento/i);
assert.match(deterministic, /Verificação: confira o resultado/i);

const media = makePrompt(
  "O que foi dito nesse áudio?",
  buildPlan("media")
);
assert.match(media, /não invente transcrições, objetos ou detalhes ausentes/i);

const diagnostic = makePrompt(
  "O recurso parou de funcionar.",
  buildPlan("diagnostic")
);
assert.match(diagnostic, /separe observações de hipóteses/i);

const tools = makePrompt(
  "Publique a versão final.",
  buildPlan("tools", { confirmBeforeIrreversibleAction:true })
);
assert.match(tools, /só declare conclusão com confirmação da ferramenta/i);
assert.match(tools, /não publique, exclua, sobrescreva ou mova recursos sem autorização explícita/i);

const continuity = makePrompt(
  "E aquilo que combinamos antes?",
  buildPlan("conversation", { referenceResolved:true })
);
assert.match(continuity, /somente para resolver a referência identificada/i);

const complex = makePrompt(
  "Analise as alternativas e recomende uma sequência.",
  buildPlan("conversation", { complex:true, facets:["análise","recomendação"] })
);
assert.match(complex, /responda a todas as tarefas identificadas no plano, na ordem/i);

const longResearch = "Pesquise e compare as evidências.\n" +
  "Contexto adicional relevante. ".repeat(35);
assert.ok(longResearch.length > 600);
const compactResearch = makePrompt(longResearch, buildPlan("research"));
assert.match(compactResearch, /Pesquisa: nenhum trecho de evidência lida foi anexado/i);
assert.ok(compactResearch.includes(longResearch.trim()),
  "o prompt compacto deve preservar a mensagem integral");
assert.match(compactResearch, /Política de resposta derivada do plano cognitivo existente/i);

console.log("Política derivada do cognitivePlan: rotas, evidências, programação, cálculos, mídia, continuidade, cobertura e prompt compacto aprovados.");
