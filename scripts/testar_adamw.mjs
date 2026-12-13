import assert from "node:assert/strict";
import {
  AdamW,
  ADAMW_VERSION,
  aplicarAdamW,
  carregarEstadoAdamW,
  criarEstadoAdamW,
  serializarEstadoAdamW
} from "../otimizador_adamw.mjs";

const parametros = {
  weight: Float32Array.of(1, -2),
  bias: Float32Array.of(2)
};
const gradientes = {
  weight: Float32Array.of(0.5, -0.25),
  bias: Float32Array.of(0)
};
const estado = criarEstadoAdamW(parametros);
assert.equal(estado.version, ADAMW_VERSION);
assert.equal(estado.step, 0);

const primeiro = aplicarAdamW(parametros, gradientes, estado, {
  learningRate: 0.1,
  beta1: 0,
  beta2: 0,
  epsilon: 1e-8,
  weightDecay: 0,
  maxGradNorm: 10
});
assert.equal(primeiro.diagnostics.step, 1);
assert.equal(primeiro.diagnostics.clipped, false);
assert.ok(Math.abs(parametros.weight[0] - 0.9) < 1e-5);
assert.ok(Math.abs(parametros.weight[1] + 1.9) < 1e-5);
assert.equal(parametros.bias[0], 2);

const comDecay = { kernel: Float32Array.of(2), bias: Float32Array.of(2) };
const semGrad = { kernel: Float32Array.of(0), bias: Float32Array.of(0) };
aplicarAdamW(comDecay, semGrad, null, {
  learningRate: 0.1,
  beta1: 0,
  beta2: 0,
  weightDecay: 0.5,
  noDecay: ["bias"]
});
assert.ok(Math.abs(comDecay.kernel[0] - 1.9) < 1e-5);
assert.equal(comDecay.bias[0], 2, "bias marcado noDecay não deve sofrer weight decay");

const grandes = { w: Float32Array.of(3, 4) };
const gGrandes = { w: Float32Array.of(3, 4) };
const clip = aplicarAdamW(grandes, gGrandes, null, {
  learningRate: 0.01, beta1: 0, beta2: 0, weightDecay: 0, maxGradNorm: 1
});
assert.equal(clip.diagnostics.gradientNorm, 5);
assert.equal(clip.diagnostics.clipScale, 0.2);
assert.equal(clip.diagnostics.clipped, true);

const antesFalha = Float32Array.from(parametros.weight);
const stepAntes = estado.step;
assert.throws(
  () => aplicarAdamW(parametros, { weight: Float32Array.of(Number.NaN, 1), bias: Float32Array.of(0) }, estado),
  /não finito/
);
assert.deepEqual(Array.from(parametros.weight), Array.from(antesFalha));
assert.equal(estado.step, stepAntes, "falha deve ser atômica e não avançar o step");

const serializado = serializarEstadoAdamW(estado);
const restaurado = carregarEstadoAdamW(serializado, parametros);
assert.equal(restaurado.step, estado.step);
assert.deepEqual(Array.from(restaurado.m.weight), Array.from(estado.m.weight));
assert.deepEqual(Array.from(restaurado.v.weight), Array.from(estado.v.weight));

const continuadoA = { weight: Float32Array.from(parametros.weight), bias: Float32Array.from(parametros.bias) };
const continuadoB = { weight: Float32Array.from(parametros.weight), bias: Float32Array.from(parametros.bias) };
const estadoA = carregarEstadoAdamW(serializado, continuadoA);
const estadoB = carregarEstadoAdamW(serializado, continuadoB);
aplicarAdamW(continuadoA, gradientes, estadoA);
aplicarAdamW(continuadoB, gradientes, estadoB);
assert.deepEqual(Array.from(continuadoA.weight), Array.from(continuadoB.weight));
assert.deepEqual(Array.from(estadoA.m.weight), Array.from(estadoB.m.weight));

assert.throws(() => criarEstadoAdamW({}), /Informe parâmetros/);
assert.throws(() => aplicarAdamW({ x: Float32Array.of(1) }, { y: Float32Array.of(1) }), /mesmos nomes/);
assert.throws(() => aplicarAdamW({ x: Float32Array.of(1) }, { x: Float32Array.of(1) }, null, { learningRate: 0 }), /learningRate/);
assert.throws(() => carregarEstadoAdamW("{malformado", parametros), /JSON/);
assert.throws(() => AdamW.aplicar({ x: [1] }, { x: [1] }), /Tensor inválido/);
assert.throws(() => aplicarAdamW({ x: Float32Array.of(1) }, { x: Float32Array.of(1) }, null, { beta1: 1 }), /beta1/);
const estadoComTensorExtra = carregarEstadoAdamW(serializado, parametros);
estadoComTensorExtra.m.extra = Float32Array.of(0);
assert.throws(
  () => aplicarAdamW(parametros, gradientes, estadoComTensorExtra),
  /Nomes dos momentos AdamW/
);

console.log("OK: AdamW, clipping global, weight decay desacoplado, persistência do estado e atualização atômica.");
