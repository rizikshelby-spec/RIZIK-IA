import assert from "node:assert/strict";
import {
  DECODER_FORMAT,
  calcularLogitsDecoder,
  carregarCheckpointDecoder,
  criarCheckpointDecoder,
  gerarTokensDecoder,
  serializarCheckpointDecoder,
  statusDecoder
} from "../transformer_decoder.mjs";

const config = {
  vocabSize: 270,
  dModel: 8,
  nHeads: 2,
  nLayers: 1,
  dFF: 16,
  maxContext: 16
};
const checkpoint = criarCheckpointDecoder(config, { seed: 20261213 });
assert.equal(checkpoint.format, DECODER_FORMAT);
assert.equal(checkpoint.trained, false);
assert.deepEqual(checkpoint.config, config);

const tokens = [257, 65, 66, 67];
const logits = calcularLogitsDecoder(checkpoint, tokens);
assert.equal(logits.length, config.vocabSize);
assert.ok(Array.from(logits).every(Number.isFinite));

const prefixA = calcularLogitsDecoder(checkpoint, [257, 65, 66], 1);
const prefixB = calcularLogitsDecoder(checkpoint, [257, 65, 99], 1);
assert.deepEqual(
  Array.from(prefixA),
  Array.from(prefixB),
  "tokens futuros não podem alterar os logits de uma posição anterior (máscara causal)"
);

const antes = calcularLogitsDecoder(checkpoint, [257, 65, 66], 1);
const depois = calcularLogitsDecoder(checkpoint, [257, 70, 66], 1);
assert.notDeepEqual(Array.from(antes), Array.from(depois), "a posição deve considerar o contexto anterior");

assert.throws(
  () => gerarTokensDecoder(checkpoint, tokens, { maxNewTokens: 4 }),
  /Checkpoint não treinado/
);
checkpoint.pesos.lmBias.fill(-1);
checkpoint.pesos.lmBias[65] = 1;
checkpoint.pesos.lmBias[258] = -2;
const amostraA = gerarTokensDecoder(checkpoint, tokens, {
  allowUntrained: true, maxNewTokens: 6, temperature: 0, topK: 1, seed: 7
});
const amostraB = gerarTokensDecoder(checkpoint, tokens, {
  allowUntrained: true, maxNewTokens: 6, temperature: 0, topK: 1, seed: 7
});
assert.deepEqual(amostraA, amostraB, "decodificação greedy deve ser determinística");
assert.equal(amostraA.length, 6);
assert.ok(amostraA.every(id => Number.isInteger(id) && id >= 0 && id < config.vocabSize));

const logitsAntesDeSalvar = calcularLogitsDecoder(checkpoint, tokens);
const salvo = serializarCheckpointDecoder(checkpoint);
const restaurado = carregarCheckpointDecoder(salvo);
assert.equal(restaurado.trained, false);
assert.deepEqual(Array.from(calcularLogitsDecoder(restaurado, tokens)), Array.from(logitsAntesDeSalvar));

assert.throws(() => criarCheckpointDecoder({ ...config, dModel: 10, nHeads: 3 }), /divisível/);
assert.throws(() => calcularLogitsDecoder(checkpoint, [999]), /fora do vocabulário/);
assert.throws(() => carregarCheckpointDecoder("{malformado"), /JSON/);

const status = statusDecoder();
assert.equal(status.inferenceCoreImplemented, true);
assert.equal(status.trainingPipelineImplemented, false);
assert.equal(status.trainedCheckpointLoaded, false);
assert.equal(status.integratedIntoChat, false);

console.log("OK: decoder-only causal, máscara sem vazamento futuro, logits finitos, checkpoint e geração bloqueada sem treino.");
