import assert from "node:assert/strict";
import { LinguagemPtBR } from "../linguagem_ptbr.js";
import { BACHCognition } from "../bach_cognition.js";
import { Dic } from "../dicionario.js";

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

const extendedSpelling = LinguagemPtBR.audit("Voçe vai enchergar e mecher no poblema.");
for (const code of ["spelling_você","spelling_enxergar","spelling_mexer","spelling_problema"]) {
  assert.ok(extendedSpelling.issues.some(item => item.code === code), code + " deve ser detectado");
}

const nounNumber = LinguagemPtBR.audit("As pessoa receberam as instruções.");
assert.ok(nounNumber.issues.some(item => item.code === "noun_number_agreement"));
const nounGender = LinguagemPtBR.audit("A problema foi resolvido.");
assert.ok(nounGender.issues.some(item => item.code === "noun_gender_agreement"));

const impersonalHaver = LinguagemPtBR.audit("Houveram muitos problemas no sistema.");
assert.ok(impersonalHaver.issues.some(item => item.code === "impersonal_haver"));
const impersonalFazer = LinguagemPtBR.audit("Fazem três anos que começamos.");
assert.ok(impersonalFazer.issues.some(item => item.code === "impersonal_fazer_time"));

const lexical = LinguagemPtBR.lexicalMetrics("A compreensão exige contexto, interpretação, vocabulário e raciocínio.");
assert.equal(lexical.word_count, 6);
assert.ok(lexical.content_word_count >= 4);
assert.equal(lexical.unique_content_word_count, lexical.content_word_count);
assert.equal(lexical.content_lexical_diversity, 1);

const generatedBad = BACHCognition.auditGeneratedAnswer(
  "As crianças brinca no parque.",
  { language: "pt-BR" }
);
assert.equal(generatedBad.passed, false,
  "o verificador de geração da BACH deve rejeitar erro de concordância de alta confiança");
assert.ok(generatedBad.languageAudit.issues.some(issue => issue.code === "subject_verb_agreement"),
  "o relatório de geração precisa registrar o código específico de discordância verbal");

const generatedGood = BACHCognition.auditGeneratedAnswer(
  "As crianças brincam no parque.",
  { language: "pt-BR" }
);
assert.equal(generatedGood.passed, true,
  "o verificador não deve rejeitar português correto");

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


const dictionaryDefinition = await Dic.consultar({ tipo: "def", q: "resiliência", lang: "pt" });
assert.match(dictionaryDefinition, /capacidade de se recuperar/i);
assert.ok(Dic.total.pt > 50, "o léxico PT-BR deve manter cobertura mínima de verbetes");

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
  cases: good.length + 9,
  checks: [
    "ortografia de alta confiança",
    "concordância verbal",
    "redundância temporal",
    "integridade de UTF-8",
    "exclusão de código e inglês",
    "integração com auditoria de resposta"
  ],
  autoCorrection: false,
  benchmark31: "não utilizado",
  training: "não executado"
}, null, 2));
