/* BACH AI 5.5 — REDE NEURAL PRÓPRIA BLINDADA (MLP 384->64->12 + Backpropagation + L2 + N-gramas)
 * 100% desenvolvida no projeto, sem modelos externos.
 * Classifica intenções em frases livres, gírias e erros de digitação; correções passam por revisão
 * e migra exemplos aprendidos de versões anteriores automaticamente.
 */

const K_NEURAL_OLD = "bach_neural_local_v2";
const K_NEURAL = "bach_neural_local_v3";
import { DIM, HIDDEN, INTENCOES, FEATURE_SPEC, norm, vetorizar, mulberry32 } from "./neural_core.mjs?v=83";
export { INTENCOES } from "./neural_core.mjs?v=83";
import { BASE_TREINO } from "./dataset_intencoes.mjs?v=83";
import { createReviewQueue } from "./aprendizado_controlado.js?v=1";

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

  return { W1, b1, W2, b2, epochs: 0, acc: 0, trainAcc: null, validationAcc: null, testAcc: null, testMacroF1: null, trainMacroF1: null, validationMacroF1: null, testSamples: 0, source: "bach-neural-4.0", extraSamples: [] };
}

let net = criarRede();
let pronto = false;
const filaAprendizado = createReviewQueue();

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

  return { h, probs };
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

function treinarLote(amostras = BASE_TREINO, epocas = 30, lr = 0.08) {
  const idxMap = new Map(INTENCOES.map((name, i) => [name, i]));
  const tudo = [...amostras, ...(net.extraSamples || [])].filter(x => Array.isArray(x) && idxMap.has(x[1]));
  let lastLoss = 0;

  for (let ep = 0; ep < epocas; ep++) {
    const taxa = lr * (1 - ep / (epocas * 1.3));
    const ordem = tudo.slice().sort(() => Math.random() - 0.5);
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
  salvarLocal();
  return { loss: Number(lastLoss.toFixed(4)), acc: net.acc, total: tudo.length };
}

function salvarLocal() {
  try {
    const storage=globalThis.localStorage;
    if(!storage||typeof storage.setItem!=="function")return false;
    const round = arr => Array.from(arr, v => Math.round(v * 10000) / 10000);
    storage.setItem(K_NEURAL, JSON.stringify({
      v: 3,
      epochs: net.epochs,
      acc: net.acc,
      trainAcc: net.trainAcc, validationAcc: net.validationAcc, testAcc: net.testAcc, testMacroF1: net.testMacroF1, trainMacroF1: net.trainMacroF1, validationMacroF1: net.validationMacroF1, testSamples: net.testSamples,
      featureSpec: FEATURE_SPEC,
      source: net.source,
      extraSamples: (net.extraSamples || []).slice(-120),
      W1: round(net.W1),
      b1: round(net.b1),
      W2: round(net.W2),
      b2: round(net.b2)
    }));
    return true;
  } catch (e) { console.warn("Neural save:", e); return false; }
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

function moverAmostrasLegadasParaRevisao(samples) {
  for (const [texto,intencao] of filtrarAmostras(samples)) {
    filaAprendizado.propose(texto,intencao,INTENCOES);
  }
}

function carregarPayload(obj, sourceLabel) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return false;
  if (obj.featureSpec && obj.featureSpec !== FEATURE_SPEC) return false;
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
  const amostrasLegadas = filtrarAmostras(obj.extraSamples);
  moverAmostrasLegadasParaRevisao(amostrasLegadas);
  net.extraSamples = [];
  return true;
}

async function init() {
  if (pronto) return;
  pronto = true;

  let carregouNuvem = false;
  try {
    const r = await fetch("./pesos_neurais.json?v=" + Date.now());
    if (r.ok) {
      const json = await r.json();
      if (carregarPayload(json, "nuvem-github")) carregouNuvem = true;
    }
  } catch {}

  try {
    const local = JSON.parse(localStorage.getItem(K_NEURAL) || "null");
    if (local) {
      if (!carregouNuvem) {
        carregarPayload(local, local.source || "local-salvo");
      } else {
        const extras = filtrarAmostras(local.extraSamples);
        moverAmostrasLegadasParaRevisao(extras);
        net.extraSamples = [];
        salvarLocal();
      }
    } else {
      const antigo = JSON.parse(localStorage.getItem(K_NEURAL_OLD) || "null");
      if (antigo?.extraSamples) {
        moverAmostrasLegadasParaRevisao(antigo.extraSamples);
        net.extraSamples = [];
        salvarLocal();
      }
    }
  } catch {}

  if (net.epochs === 0) treinarLote(BASE_TREINO, 30, 0.08);
}

function predict(texto) {
  const x = vetorizar(texto);
  const { probs } = forward(x);
  const ranking = INTENCOES.map((intent, i) => ({ intent, prob: probs[i] })).sort((a, b) => b.prob - a.prob);
  return { intent: ranking[0].intent, confidence: ranking[0].prob, top3: ranking.slice(0, 3) };
}

function reinforce(texto, intencao) {
  const idx = INTENCOES.indexOf(intencao);
  const txt = String(texto || "").trim();
  if (idx < 0 || !txt || ehEntradaSensivel(txt)) return false;
  const previous={
    W1:net.W1.slice(),b1:net.b1.slice(),W2:net.W2.slice(),b2:net.b2.slice(),
    extraSamples:(net.extraSamples||[]).map(item=>[...item])
  };
  net.extraSamples = (net.extraSamples || []).filter(s => norm(s[0]) !== norm(txt));
  net.extraSamples.push([txt.slice(0, 140), intencao]);
  net.extraSamples = net.extraSamples.slice(-120);
  for (let i = 0; i < 10; i++) trainSample(txt, idx, 0.07);
  if(!salvarLocal()){
    net.W1=previous.W1;net.b1=previous.b1;net.W2=previous.W2;net.b2=previous.b2;
    net.extraSamples=previous.extraSamples;
    return false;
  }
  return true;
}
function sugerirAprendizado(texto,intencao){
 return filaAprendizado.propose(texto,intencao,INTENCOES);
}
function revisarAprendizado(){return filaAprendizado.list();}
function aprovarAprendizado(id){
 const result=filaAprendizado.approve(id,(texto,intencao)=>reinforce(texto,intencao));
 return result.ok?{ok:true,item:result.item}:result;
}
function rejeitarAprendizado(id){return filaAprendizado.reject(id);}

function comando(raw, isAdm = false) {
  const s = String(raw || "").trim();
  if (!/^\/neural\b/i.test(s)) return null;

  const arg = s.replace(/^\/neural\s*/i, "").trim();
  const adminOnly = /^(?:revisar|aprovar\s+[a-f0-9]{8}|rejeitar\s+[a-f0-9]{8}|treinar|ensinar\b)/i.test(arg);
  if (adminOnly && !isAdm) {
    return "🔒 Este comando altera ou revisa aprendizado local. Ative o modo ADM para continuar.";
  }
  if (!arg || /^status$/i.test(arg)) {
    return "🧠 **REDE NEURAL PRÓPRIA DA BACH AI**\n\n" +
      "• Arquitetura: **MLP " + DIM + " → " + HIDDEN + " (tanh) → " + INTENCOES.length + " (softmax)**\n" +
      "• Origem dos pesos: `" + net.source + "`\n" +
      "• Épocas treinadas: **" + net.epochs + "**\n" +
      "• Acurácia de treino: **" + (Number.isFinite(net.trainAcc) ? (net.trainAcc * 100).toFixed(1) + "%" : "não disponível") + "**\n" +
      "• Acurácia de validação: **" + (Number.isFinite(net.validationAcc) ? (net.validationAcc * 100).toFixed(1) + "%" : "não disponível") + "**\n" +
      "• Acurácia de teste independente: **" + (Number.isFinite(net.testAcc) ? (net.testAcc * 100).toFixed(1) + "%" : "não disponível") + "**\n" +
      "• Macro-F1 de teste: **" + (Number.isFinite(net.testMacroF1) ? net.testMacroF1.toFixed(3) : "não disponível") + "**\n" +
      "• Exemplos de teste: **" + (net.testSamples || 0) + "**\n" +
      "• Exemplos aprendidos na sessão: **" + (net.extraSamples?.length || 0) + "**\n" +
      "• Sugestões aguardando revisão: **" + revisarAprendizado().length + "**\n\n" +
      "Comandos:\n• `/neural testar sua frase aqui`\n• `/neural revisar` • `/neural aprovar ID` • `/neural rejeitar ID`\n• `/neural treinar` • `/neural ensinar frase => intencao` (entra na fila; não treina na hora)";
  }

  if(/^revisar$/i.test(arg)){
    const pendentes=revisarAprendizado();
    if(!pendentes.length)return "🧠 Não há sugestões pendentes. A BACH só aprende correções do classificador depois de aprovação explícita.";
    return "🧠 **SUGESTÕES DE APRENDIZADO PENDENTES**\n\n"+
      pendentes.slice(-10).reverse().map((item,index)=>
       (index+1)+". **"+item.id+"** — `"+item.intent+"` • "+item.signals+" sinal(is)\n   Frase: “"+item.text+"”"
      ).join("\n\n")+
      "\n\nAprove: `/neural aprovar ID` • Rejeite: `/neural rejeitar ID`.\nNada desta lista altera pesos antes da aprovação.";
  }
  let reviewMatch=arg.match(/^aprovar\s+([a-f0-9]{8})$/i);
  if(reviewMatch){
    const result=aprovarAprendizado(reviewMatch[1]);
    return result.ok?"✅ Sugestão aprovada e aplicada ao classificador local: `"+reviewMatch[1]+"`.":"Não foi possível aprovar essa sugestão ("+(result.reason||"erro") + ").";
  }
  reviewMatch=arg.match(/^rejeitar\s+([a-f0-9]{8})$/i);
  if(reviewMatch){
    const result=rejeitarAprendizado(reviewMatch[1]);
    return result.ok?"Sugestão rejeitada e removida da fila.":"Não encontrei essa sugestão pendente.";
  }
  let m = arg.match(/^testar\s+([\s\S]+)$/i);
  if (m) {
    const p = predict(m[1]);
    return "🧪 **Previsão Neural para “" + m[1] + "”:**\n\n" +
      p.top3.map((x, i) => (i + 1) + ". `" + x.intent + "` — **" + (x.prob * 100).toFixed(1) + "%**").join("\n");
  }

  if (/^treinar$/i.test(arg)) {
    const res = treinarLote(BASE_TREINO, 30, 0.08);
    return "⚡ **Treinamento local concluído!**\n• Exemplos: " + res.total + "\n• Loss: " + res.loss + "\n• Acurácia: **" + res.acc + "%**";
  }

  m = arg.match(/^ensinar\s+(.+?)\s*=>\s*([a-z_]+)$/i);
  if (m) {
    const suggestion = sugerirAprendizado(m[1], m[2].toLowerCase());
    if (!suggestion.ok) return "Não foi possível criar a sugestão (" + (suggestion.reason || "erro") +
      "). Categorias: " + INTENCOES.join(", ") + ".";
    return "📝 Sugestão salva na fila local para revisão: **" + suggestion.id +
      "**. Nenhum peso foi alterado. Use `/neural revisar` e depois `/neural aprovar " +
      suggestion.id + "` somente se o rótulo estiver correto.";
  }

  if (/^ensinar\b/i.test(arg)) {
    return "🧠 Use `=>` e a categoria no final. Ex.: `/neural ensinar Oi, tudo bem? => saudacao`. A frase vai para revisão; os pesos só mudam após `/neural aprovar ID`.\n\nCategorias: " + INTENCOES.map(x => "`" + x + "`").join(", ");
  }

  return "Use `/neural status`, `/neural testar frase`, `/neural revisar`, `/neural treinar` ou `/neural ensinar Oi, tudo bem? => saudacao` (fila de revisão).";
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
    learnedCount: net.extraSamples?.length || 0
  };
}

init();

export const RedeNeural = {
  init,
  predict,
  reinforce,
  sugerirAprendizado,
  revisarAprendizado,
  aprovarAprendizado,
  rejeitarAprendizado,
  treinarLote,
  comando,
  getStats,
  INTENCOES
};
