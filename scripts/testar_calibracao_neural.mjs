import assert from "node:assert/strict";
import fs from "node:fs";
import {
  softmaxTemperatura,
  calibrarTemperatura,
  medirCalibracao
} from "../calibracao_neural.mjs";
import { DIM, HIDDEN, INTENCOES, FEATURE_SPEC, SPLIT_VERSION } from "../neural_core.mjs";

const quase = (a, b, tol = 1e-8) => assert.ok(Math.abs(a - b) <= tol, a + " não está próximo de " + b);

const pBase = softmaxTemperatura([10000, 9999, -10000], 1);
quase([...pBase].reduce((a, b) => a + b, 0), 1);
assert.ok(pBase[0] > pBase[1] && pBase[1] > pBase[2]);
const pSuave = softmaxTemperatura([3, 0], 3);
assert.ok(pSuave[0] < softmaxTemperatura([3, 0], 1)[0], "Temperatura maior deve suavizar a distribuição.");
assert.equal(pSuave.indexOf(Math.max(...pSuave)), 0, "Temperature scaling positivo não deve alterar o argmax.");
assert.throws(() => softmaxTemperatura([1, 2], 0), /Temperatura/);
assert.throws(() => softmaxTemperatura([1, Number.NaN]), /não finitos/);
assert.throws(() => softmaxTemperatura([1]), /ao menos duas classes/);

const classes = ["saudacao", "pesquisa"];
const logitsPorTexto = new Map();
const validacao = [];
for (let i = 0; i < 30; i++) {
  const a = "saudacao correta " + i;
  const b = "pesquisa correta " + i;
  logitsPorTexto.set(a, [3, 0]);
  logitsPorTexto.set(b, [0, 3]);
  validacao.push([a, "saudacao"], [b, "pesquisa"]);
}
for (let i = 0; i < 10; i++) {
  const a = "saudacao prevista errada " + i;
  const b = "pesquisa prevista errada " + i;
  logitsPorTexto.set(a, [0, 3]);
  logitsPorTexto.set(b, [3, 0]);
  validacao.push([a, "saudacao"], [b, "pesquisa"]);
}
const obterLogits = texto => logitsPorTexto.get(texto);
const ajuste = calibrarTemperatura(validacao, obterLogits, classes);
assert.equal(ajuste.fitted, true);
assert.equal(ajuste.method, "temperature_scaling");
assert.equal(ajuste.samples, validacao.length);
assert.ok(ajuste.temperature > 1, "Este conjunto sintético representa previsões excessivamente confiantes.");
assert.ok(ajuste.nllAfter < ajuste.nllBefore, "O ajuste deve reduzir NLL no conjunto usado para calibrar.");
assert.deepEqual(ajuste, calibrarTemperatura(validacao, obterLogits, classes), "O ajuste deve ser determinístico.");

const bruta = medirCalibracao(validacao, obterLogits, classes, 1);
const calibrada = medirCalibracao(validacao, obterLogits, classes, ajuste.temperature);
assert.equal(bruta.samples, validacao.length);
assert.equal(bruta.accuracy, calibrada.accuracy, "Calibrar confiança não pode alterar acurácia/argmax.");
assert.ok(calibrada.nll < bruta.nll);
assert.ok(calibrada.ece < bruta.ece, "O ECE deve melhorar no conjunto sintético conhecido.");
assert.ok(calibrada.brier < bruta.brier, "O Brier score deve melhorar no conjunto sintético conhecido.");

const insuficiente = calibrarTemperatura(validacao.slice(0, 20), obterLogits, classes);
assert.equal(insuficiente.fitted, false);
assert.equal(insuficiente.reason, "insufficient_validation_samples");
const classeAusente = calibrarTemperatura(validacao.filter(x => x[1] === "saudacao"), obterLogits, classes);
assert.equal(classeAusente.fitted, false);
assert.equal(classeAusente.reason, "missing_validation_classes");
const coberturaDesigual = [
  ...validacao.filter(x => x[1] === "saudacao"),
  ...validacao.filter(x => x[1] === "pesquisa").slice(0, 1)
];
const amostraInsuficientePorClasse = calibrarTemperatura(coberturaDesigual, obterLogits, classes);
assert.equal(amostraInsuficientePorClasse.fitted, false);
assert.equal(amostraInsuficientePorClasse.reason, "insufficient_per_class_validation_samples");
assert.throws(() => calibrarTemperatura(validacao, obterLogits, ["duplicada", "duplicada"]), /únicos/);
assert.equal(medirCalibracao([], obterLogits, classes).samples, 0);

const trainer = fs.readFileSync(new URL("../treinar_neural.mjs", import.meta.url), "utf8");
assert.ok(trainer.includes("calibrarTemperatura(validation"), "A temperatura só pode ser ajustada no conjunto de validação.");
assert.ok(trainer.includes("medirCalibracao(test"), "O teste independente serve apenas para medir, nunca para ajustar.");
assert.ok(trainer.includes("weightsUpdatedAt:atualizadoEm"));
const nlu = fs.readFileSync(new URL("../nlu_neural.js", import.meta.url), "utf8");
assert.ok(nlu.includes("export function avaliarConfiancaPredicao"), "O NLU deve expor seu gate de confiança para teste.");
assert.ok(nlu.includes("const minConfidence = calibrated ? 0.78 : 0.85"));
assert.ok(nlu.includes("const minMargin = calibrated ? 0.12 : 0.18"));
assert.ok(nlu.includes("if (!gate.accepted) return null"), "O NLU deve se abster quando confiança ou margem forem insuficientes.");

function criarStorage() {
  const map = new Map();
  return {
    getItem: key => map.has(key) ? map.get(key) : null,
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: key => map.delete(key),
    clear: () => map.clear(),
    key: index => [...map.keys()][index] ?? null,
    get length() { return map.size; }
  };
}

function payload(calibration) {
  return {
    v: 3,
    epochs: 10,
    featureSpec: FEATURE_SPEC,
    updatedAt: "2026-12-13T00:00:00.000Z",
    source: "fixture-de-teste",
    calibration,
    W1: Array(DIM * HIDDEN).fill(0),
    b1: Array(HIDDEN).fill(0),
    W2: Array(HIDDEN * INTENCOES.length).fill(0),
    b2: Array(INTENCOES.length).fill(0),
    extraSamples: []
  };
}

const calibracaoValida = {
  version: 1,
  fitted: true,
  method: "temperature_scaling",
  temperature: 2.5,
  samples: 72,
  nllBefore: 1.4,
  nllAfter: 1.2,
  featureSpec: FEATURE_SPEC,
  splitVersion: SPLIT_VERSION,
  weightsUpdatedAt: "2026-12-13T00:00:00.000Z"
};

globalThis.localStorage = criarStorage();
globalThis.fetch = async () => ({ ok: true, json: async () => payload(calibracaoValida) });
const neural = await import("../rede_neural.js?test=calibracao-valida");
await neural.ready;
assert.equal(neural.RedeNeural.getStats().calibrated, true, "Calibração ligada aos pesos carregados deve ser aceita.");
assert.equal(neural.RedeNeural.getStats().calibrationTemperature, 2.5);
assert.equal(neural.RedeNeural.predict("teste de integração").calibrated, true);
assert.equal(neural.RedeNeural.reinforce("frase nova de teste", "saudacao"), true);
assert.equal(neural.RedeNeural.getStats().calibrated, false, "Aprendizado online deve invalidar a calibração anterior.");
assert.equal(neural.RedeNeural.predict("frase nova de teste").calibrated, false);

const calibracaoDesatualizada = {
  ...calibracaoValida,
  weightsUpdatedAt: "2026-12-12T00:00:00.000Z"
};
globalThis.localStorage = criarStorage();
globalThis.fetch = async () => ({ ok: true, json: async () => payload(calibracaoDesatualizada) });
const neuralStale = await import("../rede_neural.js?test=calibracao-desatualizada");
await neuralStale.ready;
assert.equal(neuralStale.RedeNeural.getStats().calibrated, false, "Calibração de outra versão de pesos não pode ser reutilizada.");

const { avaliarConfiancaPredicao } = await import("../nlu_neural.js?test=gate-seletivo");
const rawFraca = avaliarConfiancaPredicao({
  calibrated: false, confidence: 0.84, effectiveConfidence: 0.84,
  margin: 0.30, top3: [{ prob: 0.84 }, { prob: 0.54 }]
});
assert.equal(rawFraca.accepted, false);
assert.equal(rawFraca.reason, "low-confidence");
const rawAmbigua = avaliarConfiancaPredicao({
  calibrated: false, confidence: 0.93, effectiveConfidence: 0.93,
  margin: 0.10, top3: [{ prob: 0.93 }, { prob: 0.83 }]
});
assert.equal(rawAmbigua.accepted, false);
assert.equal(rawAmbigua.reason, "ambiguous");
const calibradaSuficiente = avaliarConfiancaPredicao({
  calibrated: true, confidence: 0.91, effectiveConfidence: 0.79,
  margin: 0.13, top3: [{ prob: 0.79 }, { prob: 0.66 }]
});
assert.equal(calibradaSuficiente.accepted, true, "Confiança calibrada deve aplicar seus próprios limiares.");
const inválida = avaliarConfiancaPredicao({
  calibrated: true, effectiveConfidence: Number.NaN,
  margin: Number.NaN
});
assert.equal(inválida.accepted, false);
assert.equal(inválida.reason, "invalid");

// Durante um fetch lento/sem rede, a primeira interação não pode classificar com pesos aleatórios.
globalThis.localStorage = criarStorage();
let liberarFetch;
globalThis.fetch = () => new Promise(resolve => { liberarFetch = resolve; });
const neuralPendente = await import("../rede_neural.js?test=inicializacao-pendente");
const previsaoAntesDeCarregar = neuralPendente.RedeNeural.predict("oi tudo bem");
assert.equal(previsaoAntesDeCarregar.loading, true);
assert.equal(previsaoAntesDeCarregar.confidence, 0);
assert.equal(previsaoAntesDeCarregar.top3.length, 0);
assert.equal(neuralPendente.RedeNeural.getStats().ready, false);
liberarFetch({ ok: false, status: 503 });
assert.equal(await neuralPendente.ready, true);
assert.equal(neuralPendente.RedeNeural.getStats().ready, true);
assert.equal(neuralPendente.RedeNeural.predict("oi tudo bem").loading, undefined);

const inicializacaoFalha = {
  ...payload(null),
  epochs: 0,
  W1: [],
  b1: [],
  W2: [],
  b2: []
};
globalThis.localStorage = {
  getItem: () => JSON.stringify(inicializacaoFalha),
  setItem: () => { throw new Error("QuotaExceededError"); },
  removeItem: () => {},
  clear: () => {},
  key: () => null,
  get length() { return 0; }
};
globalThis.fetch = async () => ({ ok: false, status: 503 });
const neuralFalha = await import("../rede_neural.js?test=storage-indisponivel");
assert.equal(await neuralFalha.ready, true, "A rede treinada em memória deve inicializar mesmo sem persistência local.");
assert.equal(neuralFalha.RedeNeural.getStats().ready, true);

console.log("OK: softmax estável, temperature scaling, NLL/ECE/Brier, classes ausentes, holdout, vínculo aos pesos, invalidação online e estado de inicialização.");
