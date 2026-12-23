import assert from "node:assert/strict";
import { LinguagemPtBR } from "../linguagem_ptbr.js";
import { BACHCognition } from "../bach_cognition.js";

const good = [
  "Os resultados foram conferidos e as respostas estão claras.",
  "A gente vai revisar os documentos depois.",
  "Há três anos, começamos esse projeto.",
  "As pessoas receberam orientações diferentes."
];
for (const text of good) {
  const report = LinguagemPtBR.audit(text);
  assert.equal(report.passed, true, text + ": português correto não deve ser rejeitado");
}

const spelling = LinguagemPtBR.audit("Concerteza, esse poblema será resolvido.");
assert.equal(spelling.passed, false);
assert.ok(spelling.issues.some(item => item.code === "spelling_concerteza"));
assert.ok(spelling.issues.some(item => item.code === "spelling_problema"));

const agreement = LinguagemPtBR.audit("As crianças brinca no parque.");
assert.equal(agreement.passed, false);
assert.ok(agreement.issues.some(item => item.code === "subject_verb_agreement"));

const colloquialAgreement = LinguagemPtBR.audit("A gente vamos revisar os arquivos.");
assert.equal(colloquialAgreement.passed, false);
assert.ok(colloquialAgreement.issues.some(item => item.code === "a_gente_agreement"));

const temporal = LinguagemPtBR.audit("Há três anos atrás, começamos a pesquisa.");
assert.equal(temporal.passed, false);
assert.ok(temporal.issues.some(item => item.code === "time_redundancy"));

const encoding = LinguagemPtBR.audit("AÃ§Ã£o e informaÃ§Ã£o.");
assert.equal(encoding.passed, false);
assert.ok(encoding.issues.some(item => item.code === "encoding_corruption"));

const quotedExample = LinguagemPtBR.audit("A forma incorreta é “seje”; a forma padrão é “seja”.");
assert.equal(quotedExample.passed, true, "exemplos citados não devem ser tratados como erro da própria resposta");

const code = LinguagemPtBR.audit([
  "Exemplo:",
  "```js",
  "const texto = 'as crianças brinca';",
  "```"
].join("\n"));
assert.equal(code.passed, true, "código não deve ser tratado como prosa");

const english = LinguagemPtBR.audit("The children are playing in the park.", { language: "en" });
assert.equal(english.passed, true);
assert.equal(english.skipped, true);

const combined = BACHCognition.auditGeneratedAnswer(
  "Concerteza, as crianças brinca no parque.",
  { isInstruction: false }
);
assert.equal(combined.passed, false);
assert.ok(combined.languageAudit.issues.length >= 2);

const validCombined = BACHCognition.auditGeneratedAnswer(
  "As crianças brincam no parque.",
  { isInstruction: false }
);
assert.equal(validCombined.passed, true);

console.log(JSON.stringify({
  status: "passed",
  suite: "auditoria conservadora de português brasileiro",
  checks: [
    "ortografia de alta confiança",
    "concordância verbal",
    "redundância temporal",
    "integridade de UTF-8",
    "exclusão de código, citações e inglês",
    "integração com auditoria de resposta"
  ],
  autoCorrection: false,
  benchmark31: "não utilizado",
  training: "não executado"
}, null, 2));
