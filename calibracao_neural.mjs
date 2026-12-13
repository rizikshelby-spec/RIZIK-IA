/* BACH AI — Calibração determinística de confiança da MLP.
 * Temperature scaling ajustado somente em validação; teste permanece intocado.
 * Não estima verdade factual: calibra apenas a probabilidade da classe prevista.
 */
const EPSILON = 1e-9;

export function softmaxTemperatura(logits, temperatura = 1) {
  if (!Array.isArray(logits) && !(logits instanceof Float32Array) && !(logits instanceof Float64Array)) {
    throw new TypeError("Logits devem ser um vetor numérico.");
  }
  if (logits.length < 2) throw new RangeError("É necessário ao menos duas classes.");
  if (!Number.isFinite(temperatura) || temperatura < 0.05 || temperatura > 20) {
    throw new RangeError("Temperatura deve ficar entre 0,05 e 20.");
  }
  let maior = -Infinity;
  for (const valor of logits) {
    if (!Number.isFinite(valor)) throw new TypeError("Logits contêm valores não finitos.");
    if (valor > maior) maior = valor;
  }
  const probs = new Float64Array(logits.length);
  let soma = 0;
  for (let i = 0; i < logits.length; i++) {
    const exp = Math.exp((logits[i] - maior) / temperatura);
    probs[i] = exp;
    soma += exp;
  }
  if (!Number.isFinite(soma) || soma <= 0) throw new Error("Não foi possível normalizar os logits.");
  for (let i = 0; i < probs.length; i++) probs[i] /= soma;
  return probs;
}

function preparar(amostras, obterLogits, classes) {
  if (!Array.isArray(amostras) || typeof obterLogits !== "function" || !Array.isArray(classes) || classes.length < 2) {
    throw new TypeError("Amostras, função de logits e classes são obrigatórias.");
  }
  if (classes.some(nome => typeof nome !== "string" || !nome.trim()) || new Set(classes).size !== classes.length) {
    throw new TypeError("As classes precisam ser nomes únicos e não vazios.");
  }
  const indices = new Map(classes.map((nome, i) => [nome, i]));
  const dados = [];
  for (const item of amostras) {
    if (!Array.isArray(item) || typeof item[0] !== "string" || !indices.has(item[1])) continue;
    let logits;
    try { logits = obterLogits(item[0]); } catch { continue; }
    if (!Array.isArray(logits) && !(logits instanceof Float32Array) && !(logits instanceof Float64Array)) continue;
    if (logits.length !== classes.length) continue;
    if (![...logits].every(Number.isFinite)) continue;
    dados.push({ logits, alvo: indices.get(item[1]) });
  }
  return dados;
}

function nll(dados, temperatura) {
  if (!dados.length) return Infinity;
  let total = 0;
  for (const item of dados) {
    const probs = softmaxTemperatura(item.logits, temperatura);
    total -= Math.log(Math.max(probs[item.alvo], EPSILON));
  }
  return total / dados.length;
}

export function calibrarTemperatura(amostras, obterLogits, classes, opcoes = {}) {
  const dados = preparar(amostras, obterLogits, classes);
  const minimo = Number.isInteger(opcoes.minAmostras) ? Math.max(2, opcoes.minAmostras) : 24;
  if (dados.length < minimo) {
    return {
      method: "temperature_scaling",
      fitted: false,
      reason: "insufficient_validation_samples",
      samples: dados.length,
      temperature: 1,
      nllBefore: null,
      nllAfter: null
    };
  }
  const inicio = Number.isFinite(opcoes.minTemperatura) ? Math.max(0.05, opcoes.minTemperatura) : 0.5;
  const fim = Number.isFinite(opcoes.maxTemperatura) ? Math.min(20, opcoes.maxTemperatura) : 5;
  const passos = Number.isInteger(opcoes.passos) ? Math.max(2, Math.min(1000, opcoes.passos)) : 181;
  if (fim < inicio) throw new RangeError("Intervalo de temperatura inválido.");

  const antes = nll(dados, 1);
  let melhorT = 1, melhorLoss = antes;
  for (let i = 0; i < passos; i++) {
    const t = inicio + (fim - inicio) * i / (passos - 1);
    const loss = nll(dados, t);
    if (loss < melhorLoss - 1e-10) {
      melhorLoss = loss;
      melhorT = t;
    }
  }
  const contagemPorClasse = new Array(classes.length).fill(0);
  for (const item of dados) contagemPorClasse[item.alvo]++;
  const minimoPorClasse = Number.isInteger(opcoes.minPorClasse) ? Math.max(1, opcoes.minPorClasse) : 2;
  const cobertura = contagemPorClasse.every(total => total >= minimoPorClasse);
  if (!cobertura) {
    const ausente = contagemPorClasse.some(total => total === 0);
    const nllAtual = nll(dados, 1);
    return {
      method: "temperature_scaling",
      fitted: false,
      reason: ausente ? "missing_validation_classes" : "insufficient_per_class_validation_samples",
      samples: dados.length,
      temperature: 1,
      nllBefore: Number.isFinite(nllAtual) ? Number(nllAtual.toFixed(6)) : null,
      nllAfter: Number.isFinite(nllAtual) ? Number(nllAtual.toFixed(6)) : null,
      classCounts: contagemPorClasse
    };
  }
  return {
    method: "temperature_scaling",
    version: 1,
    fitted: true,
    reason: melhorT === 1 ? "temperature_1_is_best_on_validation" : null,
    samples: dados.length,
    temperature: Number(melhorT.toFixed(4)),
    nllBefore: Number(antes.toFixed(6)),
    nllAfter: Number(melhorLoss.toFixed(6))
  };
}

export function medirCalibracao(amostras, obterLogits, classes, temperatura = 1, bins = 10) {
  const dados = preparar(amostras, obterLogits, classes);
  if (!dados.length) {
    return { samples: 0, accuracy: null, nll: null, ece: null, brier: null };
  }
  const quantidadeBins = Number.isInteger(bins) ? Math.max(2, Math.min(50, bins)) : 10;
  const acumuladores = Array.from({ length: quantidadeBins }, () => ({ count: 0, conf: 0, correct: 0 }));
  let corretos = 0, totalNll = 0, totalBrier = 0;
  for (const item of dados) {
    const probs = softmaxTemperatura(item.logits, temperatura);
    let melhor = 0;
    for (let i = 1; i < probs.length; i++) if (probs[i] > probs[melhor]) melhor = i;
    const certo = melhor === item.alvo;
    const confianca = probs[melhor];
    if (certo) corretos++;
    totalNll -= Math.log(Math.max(probs[item.alvo], EPSILON));
    for (let i = 0; i < probs.length; i++) {
      const esperado = i === item.alvo ? 1 : 0;
      const diff = probs[i] - esperado;
      totalBrier += diff * diff;
    }
    const indiceBin = Math.min(quantidadeBins - 1, Math.floor(confianca * quantidadeBins));
    const bin = acumuladores[indiceBin];
    bin.count++;
    bin.conf += confianca;
    bin.correct += certo ? 1 : 0;
  }
  let ece = 0;
  for (const bin of acumuladores) {
    if (!bin.count) continue;
    const mediaConf = bin.conf / bin.count;
    const mediaAcerto = bin.correct / bin.count;
    ece += (bin.count / dados.length) * Math.abs(mediaConf - mediaAcerto);
  }
  return {
    samples: dados.length,
    accuracy: Number((corretos / dados.length).toFixed(4)),
    nll: Number((totalNll / dados.length).toFixed(6)),
    ece: Number(ece.toFixed(6)),
    brier: Number((totalBrier / dados.length).toFixed(6)),
    brierDefinition: "multiclass_sum_squared_error_per_sample",
    bins: quantidadeBins,
    temperature: temperatura
  };
}
