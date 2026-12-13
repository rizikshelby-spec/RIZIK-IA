/* BACH AI — Núcleo de inferência Decoder-only Transformer
 * Implementação CPU de referência para validar arquitetura e checkpoints pequenos.
 * Não contém pesos pré-treinados nem pipeline de treinamento.
 */

export const DECODER_FORMAT = "bach-decoder-only-v1";

const MAX_VOCAB = 8192;
const MAX_DMODEL = 256;
const MAX_LAYERS = 8;
const MAX_FF = 1024;
const MAX_CONTEXT = 512;
const MAX_PARAMETERS = 2500000;
const EPSILON = 1e-5;
const NORMALIZADOS = new WeakMap();

function inteiro(valor, nome, minimo, maximo) {
  if (!Number.isInteger(valor) || valor < minimo || valor > maximo) {
    throw new RangeError(nome + " fora do limite permitido.");
  }
  return valor;
}

function normalizarConfig(entrada) {
  const config = {
    vocabSize: inteiro(entrada?.vocabSize, "vocabSize", 259, MAX_VOCAB),
    dModel: inteiro(entrada?.dModel, "dModel", 8, MAX_DMODEL),
    nHeads: inteiro(entrada?.nHeads, "nHeads", 1, MAX_DMODEL),
    nLayers: inteiro(entrada?.nLayers, "nLayers", 1, MAX_LAYERS),
    dFF: inteiro(entrada?.dFF, "dFF", 8, MAX_FF),
    maxContext: inteiro(entrada?.maxContext, "maxContext", 2, MAX_CONTEXT)
  };
  if (config.dModel % config.nHeads !== 0) {
    throw new Error("dModel precisa ser divisível por nHeads.");
  }
  const d = config.dModel, v = config.vocabSize;
  const porCamada = 4 * d * d + 4 * d + 2 * d * config.dFF + config.dFF + d + 4 * d;
  const parametros = v * d + config.maxContext * d + v * d + v +
    config.nLayers * porCamada + 2 * d;
  if (parametros > MAX_PARAMETERS) {
    throw new RangeError("Checkpoint excede o limite de 2,5 milhões de parâmetros desta implementação de referência.");
  }
  return config;
}

function criarRng(seed) {
  let a = Number.isInteger(seed) ? seed >>> 0 : 0xBADC0DE;
  return () => {
    a |= 0;
    a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function matriz(rng, linhas, colunas, limite) {
  const out = new Float32Array(linhas * colunas);
  for (let i = 0; i < out.length; i++) out[i] = (rng() * 2 - 1) * limite;
  return out;
}

function normalizador(d) {
  return { gamma: new Float32Array(d).fill(1), beta: new Float32Array(d) };
}

function criarCamada(rng, config) {
  const d = config.dModel, f = config.dFF;
  const proj = Math.sqrt(6 / (d + d));
  const ffIn = Math.sqrt(6 / (d + f));
  const ffOut = Math.sqrt(6 / (f + d));
  return {
    ln1: normalizador(d),
    ln2: normalizador(d),
    qW: matriz(rng, d, d, proj),
    qB: new Float32Array(d),
    kW: matriz(rng, d, d, proj),
    kB: new Float32Array(d),
    vW: matriz(rng, d, d, proj),
    vB: new Float32Array(d),
    oW: matriz(rng, d, d, proj),
    oB: new Float32Array(d),
    ff1W: matriz(rng, d, f, ffIn),
    ff1B: new Float32Array(f),
    ff2W: matriz(rng, f, d, ffOut),
    ff2B: new Float32Array(d)
  };
}

function contarParametros(pesos) {
  let total = 0;
  const somar = value => { if (value instanceof Float32Array) total += value.length; };
  somar(pesos.tokenEmbedding);
  somar(pesos.positionEmbedding);
  somar(pesos.finalNorm?.gamma);
  somar(pesos.finalNorm?.beta);
  somar(pesos.lmHead);
  somar(pesos.lmBias);
  for (const camada of pesos.layers || []) {
    for (const value of Object.values(camada)) {
      if (value instanceof Float32Array) somar(value);
      else if (value && typeof value === "object") {
        somar(value.gamma); somar(value.beta);
      }
    }
  }
  return total;
}

function criarCheckpoint(configEntrada, opcoes = {}) {
  const config = normalizarConfig(configEntrada);
  const rng = criarRng(opcoes.seed);
  const d = config.dModel, v = config.vocabSize;
  const embScale = 0.02;
  const pesos = {
    tokenEmbedding: matriz(rng, v, d, embScale),
    positionEmbedding: matriz(rng, config.maxContext, d, embScale),
    layers: Array.from({ length: config.nLayers }, () => criarCamada(rng, config)),
    finalNorm: normalizador(d),
    lmHead: matriz(rng, d, v, Math.sqrt(6 / (d + v))),
    lmBias: new Float32Array(v)
  };
  return normalizarCheckpoint({
    format: DECODER_FORMAT,
    config,
    trained: false,
    trainingMetadata: null,
    pesos
  });
}

function copiarVetor(valor, tamanho, nome) {
  if (!(Array.isArray(valor) || valor instanceof Float32Array) || valor.length !== tamanho) {
    throw new Error("Dimensão inválida em " + nome + ".");
  }
  const out = valor instanceof Float32Array ? new Float32Array(valor) : Float32Array.from(valor);
  for (const x of out) {
    if (!Number.isFinite(x) || Math.abs(x) > 100) {
      throw new Error("Peso não finito ou excessivo em " + nome + ".");
    }
  }
  return out;
}

function copiarNorm(raw, d, nome) {
  if (!raw || typeof raw !== "object") throw new Error("Normalização ausente: " + nome);
  return {
    gamma: copiarVetor(raw.gamma, d, nome + ".gamma"),
    beta: copiarVetor(raw.beta, d, nome + ".beta")
  };
}

function normalizarCheckpoint(entrada) {
  if (entrada && typeof entrada === "object" && NORMALIZADOS.has(entrada)) {
    return NORMALIZADOS.get(entrada);
  }

  let bruto = entrada;
  if (typeof bruto === "string") {
    if (bruto.length > 50 * 1024 * 1024) throw new RangeError("Checkpoint JSON maior que 50 MB.");
    bruto = JSON.parse(bruto);
  }
  if (!bruto || typeof bruto !== "object" || Array.isArray(bruto) || bruto.format !== DECODER_FORMAT) {
    throw new Error("Formato de checkpoint não reconhecido.");
  }

  const config = normalizarConfig(bruto.config);
  const raw = bruto.pesos;
  if (!raw || !Array.isArray(raw.layers) || raw.layers.length !== config.nLayers) {
    throw new Error("Quantidade de camadas incompatível com a configuração.");
  }

  const d = config.dModel, f = config.dFF, v = config.vocabSize;
  const pesos = {
    tokenEmbedding: copiarVetor(raw.tokenEmbedding, v * d, "tokenEmbedding"),
    positionEmbedding: copiarVetor(raw.positionEmbedding, config.maxContext * d, "positionEmbedding"),
    layers: raw.layers.map((layer, i) => ({
      ln1: copiarNorm(layer.ln1, d, "layers[" + i + "].ln1"),
      ln2: copiarNorm(layer.ln2, d, "layers[" + i + "].ln2"),
      qW: copiarVetor(layer.qW, d * d, "layers[" + i + "].qW"),
      qB: copiarVetor(layer.qB, d, "layers[" + i + "].qB"),
      kW: copiarVetor(layer.kW, d * d, "layers[" + i + "].kW"),
      kB: copiarVetor(layer.kB, d, "layers[" + i + "].kB"),
      vW: copiarVetor(layer.vW, d * d, "layers[" + i + "].vW"),
      vB: copiarVetor(layer.vB, d, "layers[" + i + "].vB"),
      oW: copiarVetor(layer.oW, d * d, "layers[" + i + "].oW"),
      oB: copiarVetor(layer.oB, d, "layers[" + i + "].oB"),
      ff1W: copiarVetor(layer.ff1W, d * f, "layers[" + i + "].ff1W"),
      ff1B: copiarVetor(layer.ff1B, f, "layers[" + i + "].ff1B"),
      ff2W: copiarVetor(layer.ff2W, f * d, "layers[" + i + "].ff2W"),
      ff2B: copiarVetor(layer.ff2B, d, "layers[" + i + "].ff2B")
    })),
    finalNorm: copiarNorm(raw.finalNorm, d, "finalNorm"),
    lmHead: copiarVetor(raw.lmHead, d * v, "lmHead"),
    lmBias: copiarVetor(raw.lmBias, v, "lmBias")
  };

  if (contarParametros(pesos) > MAX_PARAMETERS) {
    throw new RangeError("Checkpoint ultrapassa o limite de parâmetros.");
  }

  const modelo = {
    format: DECODER_FORMAT,
    config,
    trained: bruto.trained === true,
    trainingMetadata: bruto.trainingMetadata && typeof bruto.trainingMetadata === "object"
      ? { ...bruto.trainingMetadata }
      : null,
    pesos
  };
  NORMALIZADOS.set(modelo, modelo);
  return modelo;
}

function dense(input, weights, bias, inDim, outDim) {
  const out = new Float32Array(outDim);
  for (let o = 0; o < outDim; o++) {
    let sum = bias[o];
    for (let i = 0; i < inDim; i++) sum += input[i] * weights[i * outDim + o];
    out[o] = sum;
  }
  return out;
}

function layerNorm(input, params) {
  let mean = 0;
  for (let i = 0; i < input.length; i++) mean += input[i];
  mean /= input.length;
  let variance = 0;
  for (let i = 0; i < input.length; i++) {
    const delta = input[i] - mean;
    variance += delta * delta;
  }
  variance /= input.length;
  const inv = 1 / Math.sqrt(variance + EPSILON);
  const out = new Float32Array(input.length);
  for (let i = 0; i < input.length; i++) {
    out[i] = (input[i] - mean) * inv * params.gamma[i] + params.beta[i];
  }
  return out;
}

function gelu(x) {
  const c = 0.7978845608 * (x + 0.044715 * x * x * x);
  return 0.5 * x * (1 + Math.tanh(c));
}

function validarTokens(tokens, vocabSize) {
  if (!Array.isArray(tokens) || !tokens.length) throw new Error("Informe ao menos um token de contexto.");
  for (const token of tokens) {
    if (!Number.isInteger(token) || token < 0 || token >= vocabSize) {
      throw new RangeError("Token de contexto fora do vocabulário.");
    }
  }
}

function forwardInterno(modelo, tokens, posicao = tokens.length - 1) {
  const { config, pesos } = modelo;
  const d = config.dModel, f = config.dFF, heads = config.nHeads;
  const headDim = d / heads;
  const contexto = tokens.slice(-config.maxContext);
  const n = contexto.length;
  const pos = Number.isInteger(posicao) ? posicao : n - 1;
  if (pos < 0 || pos >= n) throw new RangeError("Posição de saída fora do contexto.");

  let estados = new Array(n);
  for (let t = 0; t < n; t++) {
    const tokenBase = contexto[t] * d;
    const posBase = t * d;
    const linha = new Float32Array(d);
    for (let j = 0; j < d; j++) {
      linha[j] = pesos.tokenEmbedding[tokenBase + j] + pesos.positionEmbedding[posBase + j];
    }
    estados[t] = linha;
  }

  for (const layer of pesos.layers) {
    const norm1 = estados.map(x => layerNorm(x, layer.ln1));
    const qs = norm1.map(x => dense(x, layer.qW, layer.qB, d, d));
    const ks = norm1.map(x => dense(x, layer.kW, layer.kB, d, d));
    const vs = norm1.map(x => dense(x, layer.vW, layer.vB, d, d));
    const residuais = new Array(n);

    for (let t = 0; t < n; t++) {
      const atencao = new Float32Array(d);
      for (let h = 0; h < heads; h++) {
        const offset = h * headDim;
        const scores = new Float64Array(t + 1);
        let maxScore = -Infinity;
        for (let s = 0; s <= t; s++) {
          let dot = 0;
          for (let j = 0; j < headDim; j++) {
            dot += qs[t][offset + j] * ks[s][offset + j];
          }
          scores[s] = dot / Math.sqrt(headDim);
          if (scores[s] > maxScore) maxScore = scores[s];
        }
        let denom = 0;
        for (let s = 0; s <= t; s++) {
          scores[s] = Math.exp(scores[s] - maxScore);
          denom += scores[s];
        }
        if (!Number.isFinite(denom) || denom <= 0) throw new Error("Softmax de atenção inválido.");
        for (let j = 0; j < headDim; j++) {
          let value = 0;
          for (let s = 0; s <= t; s++) value += (scores[s] / denom) * vs[s][offset + j];
          atencao[offset + j] = value;
        }
      }
      const projetada = dense(atencao, layer.oW, layer.oB, d, d);
      const residual = new Float32Array(d);
      for (let j = 0; j < d; j++) residual[j] = estados[t][j] + projetada[j];
      residuais[t] = residual;
    }

    estados = residuais.map(x => {
      const normalizado = layerNorm(x, layer.ln2);
      const escondida = dense(normalizado, layer.ff1W, layer.ff1B, d, f);
      for (let j = 0; j < f; j++) escondida[j] = gelu(escondida[j]);
      const saida = dense(escondida, layer.ff2W, layer.ff2B, f, d);
      const residual = new Float32Array(d);
      for (let j = 0; j < d; j++) residual[j] = x[j] + saida[j];
      return residual;
    });
  }

  const final = layerNorm(estados[pos], pesos.finalNorm);
  return dense(final, pesos.lmHead, pesos.lmBias, d, config.vocabSize);
}

export function criarCheckpointDecoder(config, opcoes = {}) {
  return criarCheckpoint(config, opcoes);
}

export function calcularLogitsDecoder(checkpoint, tokens, posicao) {
  const modelo = normalizarCheckpoint(checkpoint);
  validarTokens(tokens, modelo.config.vocabSize);
  const contexto = tokens.slice(-modelo.config.maxContext);
  const pos = posicao === undefined ? contexto.length - 1 : posicao;
  return forwardInterno(modelo, contexto, pos);
}

function criarRngAmostragem(seed) {
  return criarRng(seed);
}

function escolherToken(logits, temperatura, topK, rng) {
  let candidatos = Array.from(logits, (valor, id) => ({ id, valor }))
    .sort((a, b) => b.valor - a.valor)
    .slice(0, topK);
  if (temperatura <= 0) return candidatos[0].id;

  const max = candidatos[0].valor;
  let soma = 0;
  for (const item of candidatos) {
    item.peso = Math.exp((item.valor - max) / temperatura);
    soma += item.peso;
  }
  let alvo = rng() * soma;
  for (const item of candidatos) {
    alvo -= item.peso;
    if (alvo <= 0) return item.id;
  }
  return candidatos[candidatos.length - 1].id;
}

export function gerarTokensDecoder(checkpoint, contexto, opcoes = {}) {
  const modelo = normalizarCheckpoint(checkpoint);
  if (!modelo.trained && opcoes.allowUntrained !== true) {
    throw new Error("Checkpoint não treinado. A geração de produção exige pesos treinados e avaliados.");
  }
  validarTokens(contexto, modelo.config.vocabSize);
  const maxNewTokens = inteiro(opcoes.maxNewTokens ?? 32, "maxNewTokens", 1, 128);
  const topK = inteiro(opcoes.topK ?? Math.min(40, modelo.config.vocabSize), "topK", 1, modelo.config.vocabSize);
  const temperatura = Number.isFinite(opcoes.temperature) ? Math.max(0, Math.min(2, opcoes.temperature)) : 0;
  const rng = criarRngAmostragem(opcoes.seed);
  const sequencia = contexto.slice(-modelo.config.maxContext);
  const novos = [];

  for (let i = 0; i < maxNewTokens; i++) {
    const logits = forwardInterno(modelo, sequencia, sequencia.length - 1);
    const proximo = escolherToken(logits, temperatura, topK, rng);
    novos.push(proximo);
    sequencia.push(proximo);
    if (proximo === 258) break;
    if (sequencia.length > modelo.config.maxContext) sequencia.shift();
  }
  return novos;
}

export function serializarCheckpointDecoder(checkpoint) {
  const modelo = normalizarCheckpoint(checkpoint);
  const toArray = value => Array.from(value);
  const layers = modelo.pesos.layers.map(layer => {
    const out = {};
    for (const [key, value] of Object.entries(layer)) {
      out[key] = value instanceof Float32Array
        ? toArray(value)
        : { gamma: toArray(value.gamma), beta: toArray(value.beta) };
    }
    return out;
  });
  const json = JSON.stringify({
    format: DECODER_FORMAT,
    config: modelo.config,
    trained: modelo.trained,
    trainingMetadata: modelo.trainingMetadata,
    pesos: {
      tokenEmbedding: toArray(modelo.pesos.tokenEmbedding),
      positionEmbedding: toArray(modelo.pesos.positionEmbedding),
      layers,
      finalNorm: {
        gamma: toArray(modelo.pesos.finalNorm.gamma),
        beta: toArray(modelo.pesos.finalNorm.beta)
      },
      lmHead: toArray(modelo.pesos.lmHead),
      lmBias: toArray(modelo.pesos.lmBias)
    }
  });
  if (json.length > 50 * 1024 * 1024) throw new RangeError("Checkpoint serializado maior que 50 MB.");
  return json;
}

export function carregarCheckpointDecoder(serializado) {
  return normalizarCheckpoint(serializado);
}

export function statusDecoder() {
  return {
    architecture: "decoder-only Transformer causal",
    inferenceCoreImplemented: true,
    trainingPipelineImplemented: false,
    trainedCheckpointLoaded: false,
    integratedIntoChat: false,
    requiresOwnEvaluatedWeights: true
  };
}
