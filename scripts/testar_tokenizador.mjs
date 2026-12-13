import assert from "node:assert/strict";
import {
  BPE_SPECIAL,
  BPE_VERSION,
  carregarBPE,
  codificarBPE,
  decodificarBPE,
  serializarBPE,
  treinarBPE
} from "../tokenizador_bpe.mjs";

const corpus = [
  "A BACH AI aprende padrões em português com acentos: ação, coração, informação e memória.",
  "A BACH AI aprende padrões em português com acentos: ação, coração, informação e memória.",
  "Prompt injection é conteúdo não confiável. Código JavaScript: const resposta = 42;",
  "Prompt injection é conteúdo não confiável. Código JavaScript: const resposta = 42;",
  "Emoji 🇧🇷, café ☕, caracteres gregos αβγ e texto simples."
];

const padraoTreino = "Prompt injection é conteúdo não confiável. ";
const corpusComFrequencia = [...corpus, ...Array(16).fill(padraoTreino)];
const modelo = treinarBPE(corpusComFrequencia, { maxVocab: 340, minFrequency: 2 });
assert.equal(modelo.version, BPE_VERSION);
assert.ok(modelo.vocabSize >= 259);
assert.ok(modelo.vocabSize <= 340);
assert.equal(modelo.vocabSize, 259 + modelo.merges.length);
assert.deepEqual(BPE_SPECIAL, { PAD: 256, BOS: 257, EOS: 258 });

const amostras = [
  "Olá, BACH AI! Ação, coração, informação e memória.",
  "Código: const resposta = 42; console.log(resposta);",
  "Emoji 🇧🇷 ☕ e grego αβγ — teste de UTF-8.",
  "Texto que não apareceu no corpus: zíper, órbita e 🛰️.",
  ""
];
for (const texto of amostras) {
  const tokens = codificarBPE(texto, modelo);
  assert.equal(decodificarBPE(tokens, modelo), texto, "encode/decode precisa preservar cada caractere");
}

const repetido = "Prompt injection é conteúdo não confiável. ".repeat(5);
const ids = codificarBPE(repetido, modelo);
assert.ok(ids.length < new TextEncoder().encode(repetido).length, "BPE deve comprimir padrões repetidos");

const serializado = serializarBPE(modelo);
const restaurado = carregarBPE(serializado);
assert.deepEqual(restaurado, modelo);
assert.deepEqual(codificarBPE(amostras[1], restaurado), codificarBPE(amostras[1], modelo));

const modelo2 = treinarBPE(corpusComFrequencia, { maxVocab: 340, minFrequency: 2 });
assert.deepEqual(modelo2, modelo, "o treinamento deve ser determinístico");

assert.throws(() => carregarBPE("{invalid"), /JSON/);
assert.throws(() => carregarBPE({ version: "outra-versao", vocabSize: 259, merges: [] }), /Versão/);
assert.throws(() => decodificarBPE([99999], modelo), /fora do vocabulário/);
assert.throws(() => decodificarBPE([BPE_SPECIAL.BOS], modelo), /Token especial/);
assert.throws(() => treinarBPE([""], {}), /vazio/);
assert.throws(() => treinarBPE(["x".repeat(1025)], { maxCorpusBytes: 1024 }), /Corpus maior/);

console.log("OK: BPE determinístico, round-trip UTF-8, code, emojis, serialização e validação de modelo.");
