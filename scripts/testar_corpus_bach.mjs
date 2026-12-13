import assert from "node:assert/strict";
import {
  prepararCorpus,
  salvarCorpusPreparado
} from "../scripts/preparar_corpus_bach.mjs";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

function registro(i, overrides = {}) {
  return {
    id: "record-" + i,
    sourceDocumentId: "document-" + i,
    text: "Conteúdo educativo independente " + i + " explica tokenização, texto e aprendizagem com exemplos públicos.",
    source: "Dataset curado " + i,
    sourceUrl: "https://example.org/docs/" + i,
    license: "CC-BY-4.0",
    licenseApproved: true,
    piiReviewed: true,
    language: "pt-BR",
    ...overrides
  };
}

const base = Array.from({ length: 20 }, (_, i) => registro(i));
base.push(registro(21, { id: "duplicate-record", sourceDocumentId: "duplicate-doc", text: base[0].text + "   " }));
base.push(registro(22, { text: "Contato pessoal teste@example.com não deve entrar no corpus." }));
base.push(registro(23, { licenseApproved: false }));
base.push(registro(24, { piiReviewed: false }));
base.push(registro(25, { sourceUrl: "javascript:alert(1)" }));
base.push(registro(26, { text: "Token privado sk-12345678901234567890 não pode ser utilizado." }));
base.push(registro(27, { id: "pessoa@example.com" }));
base.push(registro(28, { source: "Contato teste@example.com" }));
base.push(registro(29, { sourceDocumentId: "documento com espaço" }));
base.push(registro(30, { id: "record-0", text: "Conteúdo diferente que tenta reutilizar o identificador de outro registro curado." }));

const preparado = prepararCorpus(base, { seed: "teste-bach-2026" });
assert.equal(preparado.manifesto.format, "bach-corpus-curado-v1");
assert.equal(preparado.manifesto.inputRecords, base.length);
assert.equal(preparado.manifesto.duplicatesRemoved, 1);
assert.equal(preparado.manifesto.acceptedRecords, 20);
assert.equal(preparado.manifesto.rejectedRecords, 10);
assert.equal(preparado.manifesto.totalUtf8Bytes, base.reduce((n, item) => n + Buffer.byteLength(item.text, "utf8"), 0));
assert.ok(preparado.rejeitados.every(item => !Object.hasOwn(item, "id") && /^[a-f0-9]{64}$/.test(item.idHash)));
assert.ok(preparado.rejeitados.every(item => !Object.hasOwn(item, "duplicateOf")));
assert.ok(preparado.splits.train.length > 0);
assert.ok(preparado.splits.validation.length > 0);
assert.ok(preparado.splits.test.length > 0);

const porDoc = new Map();
for (const [split, records] of Object.entries(preparado.splits)) {
  for (const item of records) {
    assert.ok(!porDoc.has(item.sourceDocumentId), "documentos não podem vazar entre partições");
    porDoc.set(item.sourceDocumentId, split);
    assert.ok(item.textHash);
    assert.equal(item.licenseApproved, undefined, "apenas metadados curados necessários devem ser exportados");
  }
}
assert.equal(porDoc.size, 20);
assert.equal(preparado.manifesto.policy.remoteFetch, false);

const preparado2 = prepararCorpus(base, { seed: "teste-bach-2026" });
assert.deepEqual(preparado2.manifesto, preparado.manifesto, "divisão deve ser determinística");
assert.deepEqual(preparado2.splits, preparado.splits);

const corpusComLicencaAlterada = base.map((item, i) => i === 1 ? { ...item, license: "CC0-1.0" } : item);
const preparadoComLicenca = prepararCorpus(corpusComLicencaAlterada, { seed: "teste-bach-2026" });
assert.notEqual(preparadoComLicenca.manifesto.datasetSha256, preparado.manifesto.datasetSha256,
  "alterar licença deve alterar o hash de proveniência");

assert.throws(() => prepararCorpus([registro(1), registro(2)]), /pelo menos 3 documentos independentes/);
assert.throws(() => prepararCorpus("não é lista"), /lista de registros/);

const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "bach-corpus-"));
const destinoEsperado = path.join(pasta, "corpus-v1");
try {
  const destino = salvarCorpusPreparado(preparado, destinoEsperado);
  assert.equal(fs.existsSync(path.join(destino, "train.jsonl")), true);
  assert.equal(fs.existsSync(path.join(destino, "validation.jsonl")), true);
  assert.equal(fs.existsSync(path.join(destino, "test.jsonl")), true);
  assert.equal(fs.existsSync(path.join(destino, "manifest.json")), true);
  assert.equal(fs.existsSync(path.join(destino, "rejeitados.json")), true);
  const manifesto = JSON.parse(fs.readFileSync(path.join(destino, "manifest.json"), "utf8"));
  assert.equal(manifesto.datasetSha256, preparado.manifesto.datasetSha256);
  const manifestOriginal = fs.readFileSync(path.join(destino, "manifest.json"), "utf8");
  assert.throws(
    () => salvarCorpusPreparado(preparado2, destino),
    erro => erro instanceof Error && erro.message.includes("nenhum arquivo foi sobrescrito")
  );
  assert.equal(fs.readFileSync(path.join(destino, "manifest.json"), "utf8"), manifestOriginal);
  assert.throws(
    () => salvarCorpusPreparado(preparado, pasta),
    erro => erro instanceof Error && erro.message.includes("nenhum arquivo foi sobrescrito")
  );

  const totalBytes = 700;
  const textoGrande = "x".repeat(200000);
  const corpusGrande = Array.from({ length: totalBytes }, (_, i) => ({
    id: "large-" + i,
    sourceDocumentId: "large-doc-" + i,
    text: textoGrande
  }));
  assert.throws(() => prepararCorpus(corpusGrande), /limite agregado de 128 MB/);
} finally {
  fs.rmSync(pasta, { recursive: true, force: true });
}

console.log("OK: curadoria local, licença/PII, segredos, IDs, dedupe, splits sem vazamento, limite agregado, hash de proveniência e saída sem sobrescrita.");
