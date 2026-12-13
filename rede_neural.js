/* BACH AI 5.5 — REDE NEURAL PRÓPRIA BLINDADA (MLP 384->64->12 + Backpropagation + L2 + N-gramas)
 * 100% desenvolvida no projeto, sem modelos externos.
 * Classifica intenções em frases livres, gírias e erros de digitação, executa treino online
 * e migra exemplos aprendidos de versões anteriores automaticamente.
 */

const K_NEURAL_OLD = "bach_neural_local_v2";
const K_NEURAL = "bach_neural_local_v3";
import { DIM, HIDDEN, INTENCOES, FEATURE_SPEC, SPLIT_VERSION, norm, vetorizar, mulberry32 } from "./neural_core.mjs?v=84";
import { softmaxTemperatura } from "./calibracao_neural.mjs?v=84";
export { INTENCOES } from "./neural_core.mjs?v=84";
import { BASE_TREINO } from "./dataset_intencoes.mjs?v=84";

function ehEntradaSensivel(texto) {
  const s=String(texto||"").trim();
  return /(?:gh[pousr]_[A-Za-z0-9_]{12,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9_-]{16,}|AIza[0-9A-Za-z_-]{20,}|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----)/i.test(s)
    || /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(s)
    || /\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/.test(s)
    || /\b\d{10,11}\b/.test(s)
    || /\b(?:senha|password|authorization|api[_ -]?key|secret|token)\s*[:=]\s*\S+/i.test(s)
    || /\bmeu nome (?:e|é)\s+[a-zà-ÿ]+/i.test(s);
}

function criarRede() {
  const rnd = mulberry32(55026);
  const escala1 = Math.sqrt(2 / (DIM + HIDDEN));
  const escala2 = Math.sqrt(2 / (HIDDEN + INTENCOES.length));

  const W1 = new Float32Array(DIM * HIDDEN);
  const b1 = new Float32Array(HIDDEN);
  const W2 = new Float32Array(HIDDEN * INTENCOES.length);
  const b2 = new Float32Array(INTENCOES.length);

  for (let i = 0; i < W1.length; i++) W1[i] = (rnd() * 2 - 1) * escala1;
  for (let i = 0; i < W2.length; i++) W2[i] = (rnd() * 2 - 1) * escala2;

  return { W1, b1, W2, b2, epochs: 0, acc: 0, trainAcc: null, validationAcc: null, testAcc: null, testMacroF1: null, trainMacroF1: null, validationMacroF1: null, testSamples: 0, source: "bach-neural-4.0", extraSamples: [], updatedAt: null, calibration: null };
}

let net = criarRede();
let pronto = false;
let prontaInferencia = false;
let erroInicializacao = null;

function forward(x) {
  const h = new Float32Array(HIDDEN);
  for (let j = 0; j < HIDDEN; j++) {
    let sum = net.b1[j];
    for (let i = 0; i < DIM; i++) {
      if (x[i] !== 0) sum += x[i] * net.W1[i * HIDDEN + j];
    }
    h[j] = Math.tanh(sum);
  }

  const outLen = INTENCOES.length;
  const logits = new Float32Array(outLen);
  let maxL = -Infinity;
  for (let k = 0; k < outLen; k++) {
    let sum = net.b2[k];
    for (let j = 0; j < HIDDEN; j++) sum += h[j] * net.W2[j * outLen + k];
    logits[k] = sum;
    if (sum > maxL) maxL = sum;
  }

  const probs = new Float32Array(outLen);
  let sumExp = 0;
  for (let k = 0; k < outLen; k++) {
    probs[k] = Math.exp(logits[k] - maxL);
    sumExp += probs[k];
  }
  for (let k = 0; k < outLen; k++) probs[k] /= sumExp || 1;

  return { h, logits, probs };
}

function trainSample(texto, targetIdx, lr = 0.08) {
  const x = vetorizar(texto);
  const { h, probs } = forward(x);
  const outLen = INTENCOES.length;
  const decay = 0.0004;

  const dLogits = new Float32Array(outLen);
  for (let k = 0; k < outLen; k++) dLogits[k] = probs[k] - (k === targetIdx ? 1 : 0);

  const dH = new Float32Array(HIDDEN);
  for (let j = 0; j < HIDDEN; j++) {
    let err = 0;
    for (let k = 0; k < outLen; k++) {
      const idx = j * outLen + k;
      err += dLogits[k] * net.W2[idx];
      net.W2[idx] -= lr * (h[j] * dLogits[k] + decay * net.W2[idx]);
    }
    dH[j] = err * (1 - h[j] * h[j]);
  }
  for (let k = 0; k < outLen; k++) net.b2[k] -= lr * dLogits[k];

  for (let i = 0; i < DIM; i++) {
    if (x[i] === 0) continue;
    const base = i * HIDDEN;
    for (let j = 0; j < HIDDEN; j++) {
      net.W1[base + j] -= lr * (x[i] * dH[j] + decay * net.W1[base + j]);
    }
  }
  for (let j = 0; j < HIDDEN; j++) net.b1[j] -= lr * dH[j];

  return -Math.log(Math.max(probs[targetIdx], 1e-7));
}

function treinarLote(amostras = BASE_TREINO, epocas = 30, lr = 0.08, incluirAmostrasPendentes = true) {
  const idxMap = new Map(INTENCOES.map((name, i) => [name, i]));
  const extras = incluirAmostrasPendentes ? (net.extraSamples || []) : [];
  const tudo = [...amostras, ...extras].filter(x => Array.isArray(x) && idxMap.has(x[1]));
  let lastLoss = 0;

  for (let ep = 0; ep < epocas; ep++) {
    const taxa = lr * (1 - ep / (epocas * 1.3));
    const ordem = tudo.slice();
    const rnd = mulberry32(55026 + net.epochs * 997 + ep);
    for (let i = ordem.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [ordem[i], ordem[j]] = [ordem[j], ordem[i]];
    }
    let loss = 0;
    for (const [txt, label] of ordem) loss += trainSample(txt, idxMap.get(label), taxa);
    lastLoss = loss / (ordem.length || 1);
  }

  let acertos = 0;
  for (const [txt, label] of tudo) {
    if (predict(txt).intent === label) acertos++;
  }
  net.epochs += epocas;
  net.acc = Math.round((acertos / (tudo.length || 1)) * 100);
  net.trainAcc = net.acc / 100;
  net.validationAcc = null;
  net.testAcc = null;
  net.testMacroF1 = null;
  net.trainMacroF1 = null;
  net.validationMacroF1 = null;
  net.testSamples = 0;
  net.calibration = null;
  net.updatedAt = new Date().toISOString();
  salvarLocal();
  return { loss: Number(lastLoss.toFixed(4)), acc: net.acc, total: tudo.length, calibrationInvalidated: true };
}

function salvarLocal() {
  try {
    const round = arr => Array.from(arr, v => Math.round(v * 10000) / 10000);
    localStorage.setItem(K_NEURAL, JSON.stringify({
      v: 3,
      epochs: net.epochs,
      acc: net.acc,
      trainAcc: net.trainAcc, validationAcc: net.validationAcc, testAcc: net.testAcc, testMacroF1: net.testMacroF1, trainMacroF1: net.trainMacroF1, validationMacroF1: net.validationMacroF1, testSamples: net.testSamples,
      featureSpec: FEATURE_SPEC,
      updatedAt: net.updatedAt,
      calibration: net.calibration,
      source: net.source,
      extraSamples: (net.extraSamples || []).slice(-120),
      W1: round(net.W1),
      b1: round(net.b1),
      W2: round(net.W2),
      b2: round(net.b2)
    }));
    return true;
  } catch (e) {
    console.warn("Neural save:", e);
    return false;
  }
}

function vetorValido(arr, tamanho) {
  if (!Array.isArray(arr) || arr.length !== tamanho) return false;
  for (let i = 0; i < arr.length; i++) {
    if (typeof arr[i] !== "number" || !Number.isFinite(arr[i]) || Math.abs(arr[i]) > 1000) return false;
  }
  return true;
}

function filtrarAmostras(lista) {
  if (!Array.isArray(lista)) return [];
  const validas = new Set(INTENCOES);
  const out = [];
  for (const item of lista.slice(-120)) {
    if (Array.isArray(item) && typeof item[0] === "string" && typeof item[1] === "string" && validas.has(item[1]) && !ehEntradaSensivel(item[0])) {
      out.push([item[0].trim().slice(0, 140), item[1]]);
    }
  }
  return out;
}

function carregarPayload(obj, sourceLabel) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return false;
  // Não misturar pesos de outra representação: mesmo tamanho de vetor não prova compatibilidade.
  if (obj.featureSpec !== FEATURE_SPEC) return false;
  if (obj.architecture && (
    obj.architecture.input !== DIM ||
    obj.architecture.hidden !== HIDDEN ||
    obj.architecture.outputs !== INTENCOES.length
  )) return false;
  if (!vetorValido(obj.W1, DIM * HIDDEN) || !vetorValido(obj.b1, HIDDEN) || !vetorValido(obj.W2, HIDDEN * INTENCOES.length) || !vetorValido(obj.b2, INTENCOES.length)) {
    return false;
  }
  net.W1 = new Float32Array(obj.W1);
  net.b1 = new Float32Array(obj.b1);
  net.W2 = new Float32Array(obj.W2);
  net.b2 = new Float32Array(obj.b2);
  net.epochs = Number.isFinite(obj.epochs) && obj.epochs >= 0 ? Math.round(obj.epochs) : 0;
  net.acc = Number.isFinite(obj.testAcc) ? Math.max(0, Math.min(100, Math.round(obj.testAcc * 100))) : Number.isFinite(obj.acc) ? Math.max(0, Math.min(100, Math.round(obj.acc))) : 0;
  net.trainAcc = Number.isFinite(obj.trainAcc) ? obj.trainAcc : null;
  net.validationAcc = Number.isFinite(obj.validationAcc) ? obj.validationAcc : null;
  net.testAcc = Number.isFinite(obj.testAcc) ? obj.testAcc : null;
  net.testMacroF1 = Number.isFinite(obj.testMacroF1) ? obj.testMacroF1 : null;
  net.trainMacroF1 = Number.isFinite(obj.trainMacroF1) ? obj.trainMacroF1 : null;
  net.validationMacroF1 = Number.isFinite(obj.validationMacroF1) ? obj.validationMacroF1 : null;
  net.testSamples = Number.isFinite(obj.testSamples) ? Math.max(0, Math.round(obj.testSamples)) : 0;
  net.source = String(sourceLabel || obj.source || "pesos-carregados").replace(/[<>"'`]/g, "").slice(0, 40);
  net.updatedAt = typeof obj.updatedAt === "string" && Number.isFinite(Date.parse(obj.updatedAt)) ? obj.updatedAt : null;
  const cal = obj.calibration;
  const temperatura = Number(cal?.temperature);
  const calibracaoValida = Boolean(
    cal && cal.fitted === true && cal.version === 1 &&
    cal.method === "temperature_scaling" &&
    cal.featureSpec === FEATURE_SPEC &&
    cal.splitVersion === SPLIT_VERSION &&
    typeof net.updatedAt === "string" &&
    cal.weightsUpdatedAt === net.updatedAt &&
    Number.isFinite(temperatura) && temperatura >= 0.05 && temperatura <= 20 &&
    Number.isInteger(cal.samples) && cal.samples >= 24
  );
  net.calibration = calibracaoValida ? {
    version: 1, method: "temperature_scaling", fitted: true,
    temperature: temperatura, samples: cal.samples,
    nllBefore: Number.isFinite(cal.nllBefore) ? cal.nllBefore : null,
    nllAfter: Number.isFinite(cal.nllAfter) ? cal.nllAfter : null,
    featureSpec: FEATURE_SPEC, splitVersion: SPLIT_VERSION,
    weightsUpdatedAt: net.updatedAt
  } : null;
  net.extraSamples = filtrarAmostras(obj.extraSamples);
  return true;
}

let promessaInicializacao = null;

function init() {
  if (promessaInicializacao) return promessaInicializacao;
  pronto = true;
  promessaInicializacao = (async () => {
    let carregouNuvem = false;
    try {
      const resposta = await fetch("./pesos_neurais.json?v=" + Date.now());
      if (resposta.ok) {
        const json = await resposta.json();
        if (carregarPayload(json, "nuvem-github")) carregouNuvem = true;
      }
    } catch {}

    try {
      const local = JSON.parse(localStorage.getItem(K_NEURAL) || "null");
      if (local) {
        if (!carregouNuvem) {
          carregarPayload(local, local.source || "local-salvo");
        } else {
          // Amostras rotuladas ficam pendentes; não alteram os pesos sem ação explícita.
          net.extraSamples = filtrarAmostras(local.extraSamples);
        }
      } else {
        const antigo = JSON.parse(localStorage.getItem(K_NEURAL_OLD) || "null");
        if (antigo?.extraSamples) net.extraSamples = filtrarAmostras(antigo.extraSamples);
      }
    } catch {}

    try {
      if (net.epochs === 0) treinarLote(BASE_TREINO, 30, 0.08, false);
      if (!Number.isFinite(net.epochs) || net.epochs <= 0) {
        throw new Error("A rede terminou a inicialização sem pesos treinados.");
      }
      prontaInferencia = true;
      erroInicializacao = null;
      return true;
    } catch (erro) {
      prontaInferencia = false;
      erroInicializacao = String(erro?.message || erro).slice(0, 180);
      console.warn("BACH Neural: inicialização indisponível; roteamento neural ficará em abstenção.", erro);
      return false;
    }
  })();
  return promessaInicializacao;
}

function predict(texto) {
  if (!prontaInferencia) {
    return {
      intent: "conversa_geral",
      confidence: 0,
      rawConfidence: 0,
      calibratedConfidence: null,
      effectiveConfidence: 0,
      calibrated: false,
      temperature: null,
      margin: 0,
      entropy: null,
      top3: [],
      loading: !erroInicializacao,
      error: erroInicializacao
    };
  }
  const x = vetorizar(texto);
  const { logits, probs } = forward(x);
  const temperaturaValida = net.calibration?.fitted === true &&
    net.calibration.weightsUpdatedAt === net.updatedAt &&
    Number.isFinite(net.calibration.temperature) &&
    net.calibration.temperature >= 0.05 && net.calibration.temperature <= 20;
  const calibrada = temperaturaValida
    ? softmaxTemperatura(logits, net.calibration.temperature)
    : probs;
  const ranking = INTENCOES.map((intent, i) => ({
    intent,
    prob: calibrada[i],
    rawProb: probs[i]
  })).sort((a, b) => b.prob - a.prob);
  const primeiro = ranking[0];
  return {
    intent: primeiro.intent,
    confidence: primeiro.rawProb,
    rawConfidence: primeiro.rawProb,
    calibratedConfidence: temperaturaValida ? primeiro.prob : null,
    effectiveConfidence: primeiro.prob,
    calibrated: temperaturaValida,
    temperature: temperaturaValida ? net.calibration.temperature : null,
    margin: ranking.length > 1 ? ranking[0].prob - ranking[1].prob : ranking[0]?.prob || 0,
    entropy: calibrada.reduce((soma, p) => soma - (p > 0 ? p * Math.log(p) : 0), 0),
    top3: ranking.slice(0, 3)
  };
}

function atualizarFilaAmostras(txt, intencao) {
  net.extraSamples = (net.extraSamples || []).filter(s => norm(s[0]) !== norm(txt));
  net.extraSamples.push([txt.slice(0, 140), intencao]);
  net.extraSamples = net.extraSamples.slice(-120);
}

function registrarAmostra(texto, intencao) {
  const idx = INTENCOES.indexOf(intencao);
  const txt = String(texto || "").trim();
  if (idx < 0 || !txt || txt.length > 500 || ehEntradaSensivel(txt)) return false;
  const anteriores = net.extraSamples;
  atualizarFilaAmostras(txt, intencao);
  if (!salvarLocal()) {
    net.extraSamples = anteriores;
    return false;
  }
  return true;
}

function reinforce(texto, intencao) {
  const idx = INTENCOES.indexOf(intencao);
  const txt = String(texto || "").trim();
  if (idx < 0 || !txt || txt.length > 500 || ehEntradaSensivel(txt)) return false;
  const anterior = {
    W1: net.W1.slice(), b1: net.b1.slice(),
    W2: net.W2.slice(), b2: net.b2.slice(),
    extraSamples: net.extraSamples.slice(),
    calibration: net.calibration,
    updatedAt: net.updatedAt
  };
  atualizarFilaAmostras(txt, intencao);
  for (let i = 0; i < 10; i++) trainSample(txt, idx, 0.07);
  net.calibration = null;
  net.updatedAt = new Date().toISOString();
  if (!salvarLocal()) {
    net.W1 = anterior.W1; net.b1 = anterior.b1;
    net.W2 = anterior.W2; net.b2 = anterior.b2;
    net.extraSamples = anterior.extraSamples;
    net.calibration = anterior.calibration;
    net.updatedAt = anterior.updatedAt;
    return false;
  }
  return true;
}

function comando(raw) {
  const s = String(raw || "").trim();
  if (!/^\/neural\b/i.test(s)) return null;

  const arg = s.replace(/^\/neural\s*/i, "").trim();
  if (!arg || /^status$/i.test(arg)) {
    return "🧠 **REDE NEURAL PRÓPRIA DA BACH AI**\n\n" +
      "• Arquitetura: **MLP " + DIM + " → " + HIDDEN + " (tanh) → " + INTENCOES.length + " (softmax)**\n" +
      "• Origem dos pesos: `" + net.source + "`\n" +
      "• Confiança calibrada: **" + (net.calibration?.fitted && net.calibration.weightsUpdatedAt === net.updatedAt ? "sim (T=" + net.calibration.temperature.toFixed(2) + ")" : "não — modo conservador") + "**\n" +
      "• Épocas treinadas: **" + net.epochs + "**\n" +
      "• Acurácia de treino: **" + (Number.isFinite(net.trainAcc) ? (net.trainAcc * 100).toFixed(1) + "%" : "não disponível") + "**\n" +
      "• Acurácia de validação: **" + (Number.isFinite(net.validationAcc) ? (net.validationAcc * 100).toFixed(1) + "%" : "não disponível") + "**\n" +
      "• Acurácia de teste independente: **" + (Number.isFinite(net.testAcc) ? (net.testAcc * 100).toFixed(1) + "%" : "não disponível") + "**\n" +
      "• Macro-F1 de teste: **" + (Number.isFinite(net.testMacroF1) ? net.testMacroF1.toFixed(3) : "não disponível") + "**\n" +
      "• Exemplos de teste: **" + (net.testSamples || 0) + "**\n" +
      "• Amostras rotuladas na fila: **" + (net.extraSamples?.length || 0) + "**\n" +
      "• Observação: qualquer ajuste online invalida a calibração até novo treino/validação.\n\n" +
      "Comandos:\n• `/neural testar sua frase aqui`\n• `/neural treinar`\n• `/neural ensinar Roii tudo bem? => saudacao`";
  }

  let m = arg.match(/^testar\s+([\s\S]+)$/i);
  if (m) {
    const p = predict(m[1]);
    return "🧪 **Previsão Neural para “" + m[1] + "”:**\n\n" +
      p.top3.map((x, i) => (i + 1) + ". `" + x.intent + "` — **" + (x.prob * 100).toFixed(1) + "%**" + (p.calibrated ? " (calibrada)" : " (bruta)")).join("\n") +
      "\n\nConfiança calibrada: **" + (p.calibrated ? "sim" : "não") + "**";
  }

  if (/^treinar$/i.test(arg)) {
    const res = treinarLote(BASE_TREINO, 30, 0.08);
    return "⚡ **Treinamento local concluído!**\n• Exemplos: " + res.total + "\n• Loss: " + res.loss + "\n• Acurácia: **" + res.acc + "%**";
  }

  m = arg.match(/^ensinar\s+(.+?)\s*=>\s*([a-z_]+)$/i);
  if (m) {
    const ok = reinforce(m[1], m[2].toLowerCase());
    if (!ok) return "Categoria inválida ou conteúdo bloqueado. Categorias:\n" + INTENCOES.map(x => "`" + x + "`").join(", ");
    return "✅ Rede neural treinada! Agora `" + m[1] + "` aponta para **`" + m[2].toLowerCase() + "`** (" + (predict(m[1]).confidence * 100).toFixed(1) + "% de confiança).";
  }

  if (/^ensinar\b/i.test(arg)) {
    return "🧠 Use `=>` e a categoria no final. Ex.: `/neural ensinar Roii tudo bem? => saudacao`\n\nCategorias: " + INTENCOES.map(x => "`" + x + "`").join(", ");
  }

  return "Use `/neural status`, `/neural testar frase`, `/neural treinar` ou `/neural ensinar Roii tudo bem? => saudacao`.";
}

function getStats() {
  return {
    dim: DIM,
    hidden: HIDDEN,
    classes: INTENCOES.length,
    epochs: net.epochs,
    acc: net.acc,
    trainAcc: net.trainAcc, validationAcc: net.validationAcc, testAcc: net.testAcc, testSamples: net.testSamples,
    featureSpec: FEATURE_SPEC,
    source: net.source,
    learnedCount: net.extraSamples?.length || 0,
    calibrated: Boolean(net.calibration?.fitted && net.calibration.weightsUpdatedAt === net.updatedAt),
    calibrationTemperature: net.calibration?.temperature ?? null,
    ready: prontaInferencia,
    initializationError: erroInicializacao
  };
}

export const ready = init();

export const RedeNeural = {
  ready,
  init,
  predict,
  reinforce,
  registrarAmostra,
  treinarLote,
  comando,
  getStats,
  INTENCOES
};
