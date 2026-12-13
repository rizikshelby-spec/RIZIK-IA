import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { prepararCorpus, salvarCorpusPreparado } from "../scripts/preparar_corpus_bach.mjs";
import { tokenizarCorpusPreparado, salvarCorpusTokenizado } from "../scripts/tokenizar_corpus_bach.mjs";
import { carregarBPE, decodificarBPE } from "../tokenizador_bpe.mjs";

function item(id, texto, sourceDocumentId = id) {
  return {
    id,
    sourceDocumentId,
    text: texto,
    source: "Fonte independente " + sourceDocumentId,
    sourceUrl: "https://example.org/" + sourceDocumentId,
    license: "CC-BY-4.0",
    licenseApproved: true,
    piiReviewed: true,
    language: "pt-BR"
  };
}

const registros = [];
for (let i = 0; i < 12; i++) {
  registros.push(item(
    "registro-" + i,
    ("A BACH AI aprende texto em português. Documento " + i + " contém linguagem, tokens, código e contexto. ").repeat(3),
    "documento-" + i
  ));
}
const preparado = prepararCorpus(registros, { seed: "tokenizer-test" });
const base = fs.mkdtempSync(path.join(os.tmpdir(), "bach-tokenizer-"));
const pastaCorpus = path.join(base, "curado");
const pastaTokens = path.join(base, "tokenizado");
try {
  salvarCorpusPreparado(preparado, pastaCorpus);
  const tokenizado = tokenizarCorpusPreparado(pastaCorpus, {
    seed: "bpe-test",
    maxTrainBytes: 8192,
    maxVocab: 320,
    minFrequency: 2
  });

  assert.equal(tokenizado.manifesto.fitSplit, "train");
  assert.equal(tokenizado.manifesto.policy.tokenizerFitUsesTrainOnly, true);
  assert.equal(tokenizado.manifesto.policy.validationUsedOnlyForEncoding, true);
  assert.equal(tokenizado.manifesto.policy.testUsedOnlyForEncoding, true);
  assert.ok(tokenizado.manifesto.tokenizerTrainingSample.documents > 0);
  assert.ok(tokenizado.manifesto.tokenizerTrainingSample.documents <= tokenizado.splits.train.length);
  assert.ok(tokenizado.manifesto.vocabSize >= 259);
  assert.ok(tokenizado.manifesto.splits.train.tokens > 0);
  assert.ok(tokenizado.manifesto.splits.validation.tokens > 0);
  assert.ok(tokenizado.manifesto.splits.test.tokens > 0);

  const modelo = carregarBPE(tokenizado.tokenizer);
  for (const [nome, split] of Object.entries(tokenizado.splits)) {
    for (const registro of split) {
      assert.ok(registro.tokens.length > 0);
      assert.equal(registro.text, undefined, "saída tokenizada não deve duplicar texto bruto");
      // A curadoria remove espaços externos de propósito; o round-trip deve
      // preservar exatamente o texto curado que será usado no treinamento.
      const original = Object.values(preparado.splits).flat().find(x => x.id === registro.id);
      assert.ok(original);
      assert.equal(decodificarBPE(registro.tokens, modelo), original.text);
    }
  }

  const tokenizado2 = tokenizarCorpusPreparado(pastaCorpus, {
    seed: "bpe-test",
    maxTrainBytes: 8192,
    maxVocab: 320,
    minFrequency: 2
  });
  assert.deepEqual(tokenizado2.manifesto, tokenizado.manifesto);
  assert.deepEqual(tokenizado2.splits, tokenizado.splits);

  const destino = salvarCorpusTokenizado(tokenizado, pastaTokens);
  assert.equal(fs.existsSync(path.join(destino, "tokenizer.json")), true);
  assert.equal(fs.existsSync(path.join(destino, "train.tokens.jsonl")), true);
  assert.equal(fs.existsSync(path.join(destino, "validation.tokens.jsonl")), true);
  assert.equal(fs.existsSync(path.join(destino, "test.tokens.jsonl")), true);
  assert.equal(fs.existsSync(path.join(destino, "tokenized-manifest.json")), true);
  assert.throws(
    () => salvarCorpusTokenizado(tokenizado2, destino),
    erro => erro instanceof Error && erro.message.includes("Nenhum token foi sobrescrito")
  );
  assert.throws(
    () => tokenizarCorpusPreparado(destino),
    /manifest.json do corpus curado não encontrado/
  );
} finally {
  fs.rmSync(base, { recursive: true, force: true });
}

console.log("OK: tokenizer ajustado só em train, aplicado a validation/test, round-trip, determinismo e saída atômica.");
