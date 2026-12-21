import assert from "node:assert/strict";
import { Especialistas } from "../especialistas.js";
import { BACHCognition } from "../bach_cognition.js";

const math = Especialistas.plan("Resolva esta equação do segundo grau e mostre cada etapa.");
assert.equal(math.primary, "matematica");
assert.ok(math.areas.includes("matematica"));
assert.equal(math.trainingAllowed, false);
assert.equal(math.candidateStatus, "not_created");
assert.ok(math.evaluation.includes("correcao_numerica"));

const science = Especialistas.plan("Explique a fotossíntese e o papel da gravidade.");
assert.equal(science.primary, "ciencias");
assert.ok(science.areas.includes("ciencias"));
assert.ok(science.guidance.some(item => /evidência experimental/i.test(item)));

const history = Especialistas.plan("Explique a história do Brasil durante a colonização.");
assert.equal(history.primary, "historia");
assert.ok(history.evaluation.includes("cronologia"));
assert.ok(history.sourceScopes.some(item => /documentos históricos/i.test(item)));

const creativeStory = Especialistas.plan("Crie uma história de fantasia sobre um dragão.");
assert.equal(creativeStory.primary, "geral",
  "pedido de ficção não deve ser confundido com uma pergunta de História");

const geography = Especialistas.plan("Qual é a capital do Chile e sua localização geográfica?");
assert.equal(geography.primary, "geografia");
assert.ok(geography.areas.includes("geografia"));

const language = Especialistas.plan("Revise a concordância verbal e a pontuação deste texto.");
assert.equal(language.primary, "linguagem");

const programming = Especialistas.plan("Escreva um script em Python e explique como testar o código.");
assert.equal(programming.primary, "programacao");
assert.ok(programming.evaluation.includes("testes"));

const economy = Especialistas.plan("Explique a inflação e a taxa Selic no Brasil.");
assert.equal(economy.primary, "economia");

const law = Especialistas.plan("O que diz a legislação sobre licenciamento e IPVA?");
assert.equal(law.primary, "direito");
assert.ok(law.guidance.some(item => /vigência/i.test(item)));

const health = Especialistas.plan("Quais sintomas exigem atenção médica?");
assert.equal(health.primary, "saude");
assert.ok(health.guidance.some(item => /Não diagnostique nem prescreva/i.test(item)));

const mixed = Especialistas.plan(
  "Calcule uma equação para estimar a velocidade e explique a força da gravidade."
);
assert.ok(mixed.multiDisciplinary, "perguntas que cruzam áreas devem manter mais de um especialista");
assert.ok(mixed.areas.includes("matematica"));
assert.ok(mixed.areas.includes("ciencias"));
assert.ok(mixed.matches.length <= 3);

const none = Especialistas.plan("Oi, tudo bem?");
assert.equal(none.primary, "geral");
assert.deepEqual(none.areas, []);
assert.equal(none.trainingAllowed, false);

const registry = Especialistas.list();
assert.equal(registry.length, 12);
assert.ok(registry.every(item =>
  item.profileStatus === "domain_routing_profile" &&
  item.candidateStatus === "not_created" &&
  item.trainingAllowed === false
));
assert.equal(Especialistas.isSafeTrainingStatus("not_created"), true);
assert.equal(Especialistas.isSafeTrainingStatus("approved"), false);

const prompt = BACHCognition.buildPrompt(
  "Explique a história do Brasil.",
  [], [], "", "", null, null,
  {
    responseShape: "direct_answer",
    specialist: history,
    execution: {
      route: "conversation",
      mode: "answer",
      stages: ["interpret_request", "retrieve_local_knowledge", "validate_response"],
      capabilities: ["local_memory", "local_rag"],
      requiresVerification: false,
      confirmBeforeIrreversibleAction: false
    }
  }
);
assert.match(prompt, /Especialização de domínio selecionada: História/i);
assert.match(prompt, /Organize acontecimentos em ordem cronológica/i);
assert.match(prompt, /candidateStatus permanece not_created/i);

console.log("Especialistas por área: classificação, multidisciplinaridade, salvaguardas e integração ao prompt aprovadas.");
