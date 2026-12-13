/* BACH AI — Otimizador AdamW local
 * Atualiza tensores Float32Array com validação e clipping global de gradiente.
 * Não treina um modelo sozinho: precisa receber gradientes calculados pelo treinador.
 */

export const ADAMW_VERSION = "bach-adamw-v1";
const MAX_PARAMETERS = 2500000;
const MAX_STEP = 1000000000;
const MAX_FLOAT32 = 3.402823466e38;
const MAX_CHECKPOINT_BYTES = 50 * 1024 * 1024;

function validarTensores(parametros, gradientes) {
  if (!parametros || typeof parametros !== "object" || Array.isArray(parametros) ||
      !gradientes || typeof gradientes !== "object" || Array.isArray(gradientes)) {
    throw new TypeError("Parâmetros e gradientes devem ser objetos nomeados.");
  }
  const nomes = Object.keys(parametros).sort();
  const nomesGrad = Object.keys(gradientes).sort();
  if (!nomes.length || nomes.length !== nomesGrad.length ||
      nomes.some((nome, i) => nome !== nomesGrad[i])) {
    throw new Error("Parâmetros e gradientes precisam ter exatamente os mesmos nomes.");
  }

  let total = 0;
  for (const nome of nomes) {
    const p = parametros[nome], g = gradientes[nome];
    if (!(p instanceof Float32Array) || !(g instanceof Float32Array) || p.length !== g.length) {
      throw new TypeError("Tensor inválido ou dimensão divergente em " + nome + ".");
    }
    total += p.length;
    for (let i = 0; i < p.length; i++) {
      if (!Number.isFinite(p[i]) || !Number.isFinite(g[i])) {
        throw new Error("Parâmetro ou gradiente não finito em " + nome + "[" + i + "].");
      }
    }
  }
  if (total > MAX_PARAMETERS) throw new RangeError("Otimizador excede 2,5 milhões de parâmetros.");
  return { nomes, total };
}

function validarOpcoes(opcoes = {}) {
  const ler = (nome, padrao, minimo, maximo, incluirMinimo = true) => {
    const valor = opcoes[nome] === undefined ? padrao : Number(opcoes[nome]);
    if (!Number.isFinite(valor) || valor > maximo ||
        (incluirMinimo ? valor < minimo : valor <= minimo)) {
      throw new RangeError("Opção AdamW inválida: " + nome + ".");
    }
    return valor;
  };
  const beta1 = ler("beta1", 0.9, 0, 0.9999999, true);
  const beta2 = ler("beta2", 0.999, 0, 0.9999999, true);
  const epsilon = ler("epsilon", 1e-8, 0, 1, false);
  const learningRate = ler("learningRate", 1e-3, 0, 1, false);
  const weightDecay = ler("weightDecay", 0.01, 0, 1, true);
  const maxGradNorm = ler("maxGradNorm", 1, 0, 1e6, false);
  return { beta1, beta2, epsilon, learningRate, weightDecay, maxGradNorm };
}

export function criarEstadoAdamW(parametros) {
  const nomes = Object.keys(parametros || {}).sort();
  if (!nomes.length) throw new TypeError("Informe parâmetros para inicializar AdamW.");
  const m = {}, v = {};
  let total = 0;
  for (const nome of nomes) {
    const tensor = parametros[nome];
    if (!(tensor instanceof Float32Array)) throw new TypeError("Tensor Float32Array esperado: " + nome);
    total += tensor.length;
    m[nome] = new Float32Array(tensor.length);
    v[nome] = new Float32Array(tensor.length);
  }
  if (total > MAX_PARAMETERS) throw new RangeError("Estado AdamW excede 2,5 milhões de parâmetros.");
  return { version: ADAMW_VERSION, step: 0, m, v };
}

function validarEstado(estado, nomes, parametros) {
  if (!estado || estado.version !== ADAMW_VERSION || !Number.isInteger(estado.step) ||
      estado.step < 0 || estado.step >= MAX_STEP ||
      !estado.m || typeof estado.m !== "object" || Array.isArray(estado.m) ||
      !estado.v || typeof estado.v !== "object" || Array.isArray(estado.v)) {
    throw new Error("Estado AdamW inválido.");
  }
  const chavesM = Object.keys(estado.m).sort();
  const chavesV = Object.keys(estado.v).sort();
  if (chavesM.length !== nomes.length || chavesV.length !== nomes.length ||
      nomes.some((nome, i) => chavesM[i] !== nome || chavesV[i] !== nome)) {
    throw new Error("Nomes dos momentos AdamW não correspondem aos parâmetros.");
  }
  for (const nome of nomes) {
    if (!(estado.m?.[nome] instanceof Float32Array) ||
        !(estado.v?.[nome] instanceof Float32Array) ||
        estado.m[nome].length !== parametros[nome].length ||
        estado.v[nome].length !== parametros[nome].length) {
      throw new Error("Momento AdamW inválido em " + nome + ".");
    }
    for (let i = 0; i < estado.m[nome].length; i++) {
      if (!Number.isFinite(estado.m[nome][i]) || !Number.isFinite(estado.v[nome][i]) ||
          estado.v[nome][i] < 0) {
        throw new Error("Momento AdamW não finito/negativo em " + nome + "[" + i + "].");
      }
    }
  }
}

export function aplicarAdamW(parametros, gradientes, estado, opcoes = {}) {
  const { nomes, total } = validarTensores(parametros, gradientes);
  const cfg = validarOpcoes(opcoes);
  const atual = estado || criarEstadoAdamW(parametros);
  validarEstado(atual, nomes, parametros);

  let somaQuadrados = 0;
  for (const nome of nomes) {
    const g = gradientes[nome];
    for (let i = 0; i < g.length; i++) somaQuadrados += g[i] * g[i];
  }
  const gradNorm = Math.sqrt(somaQuadrados);
  if (!Number.isFinite(gradNorm)) throw new Error("Norma global do gradiente não finita.");
  const clipScale = gradNorm > cfg.maxGradNorm ? cfg.maxGradNorm / gradNorm : 1;

  const step = atual.step + 1;
  const correção1 = 1 - Math.pow(cfg.beta1, step);
  const correção2 = 1 - Math.pow(cfg.beta2, step);
  const semDecay = new Set(Array.isArray(opcoes.noDecay) ? opcoes.noDecay.map(String) : []);
  const novosParametros = {}, novoM = {}, novoV = {};

  // Pré-calcula todos os tensores. Só publica a atualização se todos forem finitos.
  for (const nome of nomes) {
    const p = parametros[nome], g = gradientes[nome];
    const mAnterior = atual.m[nome], vAnterior = atual.v[nome];
    const pNovo = new Float32Array(p.length);
    const mNovo = new Float32Array(p.length);
    const vNovo = new Float32Array(p.length);
    const aplicarDecay = !semDecay.has(nome);

    for (let i = 0; i < p.length; i++) {
      const gi = g[i] * clipScale;
      const mi = cfg.beta1 * mAnterior[i] + (1 - cfg.beta1) * gi;
      const vi = cfg.beta2 * vAnterior[i] + (1 - cfg.beta2) * gi * gi;
      const mHat = mi / correção1;
      const vHat = vi / correção2;
      const decaimento = aplicarDecay ? cfg.weightDecay * p[i] : 0;
      const atualizado = p[i] - cfg.learningRate *
        (mHat / (Math.sqrt(vHat) + cfg.epsilon) + decaimento);

      if (![mi, vi, atualizado].every(Number.isFinite) ||
          Math.abs(mi) > MAX_FLOAT32 || vi < 0 || vi > MAX_FLOAT32 ||
          Math.abs(atualizado) > MAX_FLOAT32) {
        throw new Error("Atualização AdamW produziu valor inválido em " + nome + "[" + i + "].");
      }
      mNovo[i] = mi;
      vNovo[i] = vi;
      pNovo[i] = atualizado;
    }
    novosParametros[nome] = pNovo;
    novoM[nome] = mNovo;
    novoV[nome] = vNovo;
  }

  for (const nome of nomes) {
    parametros[nome].set(novosParametros[nome]);
  }
  atual.m = novoM;
  atual.v = novoV;
  atual.step = step;

  return {
    state: atual,
    diagnostics: {
      step,
      parameterCount: total,
      gradientNorm: gradNorm,
      clipScale,
      clipped: clipScale < 1,
      learningRate: cfg.learningRate
    }
  };
}

export function serializarEstadoAdamW(estado) {
  if (!estado || estado.version !== ADAMW_VERSION ||
      !Number.isInteger(estado.step) || estado.step < 0) {
    throw new Error("Estado AdamW inválido para serialização.");
  }
  const serializarTensores = grupo => Object.fromEntries(
    Object.keys(grupo).sort().map(nome => {
      const tensor = grupo[nome];
      if (!(tensor instanceof Float32Array) ||
          Array.from(tensor).some(x => !Number.isFinite(x))) {
        throw new Error("Tensor AdamW inválido na serialização: " + nome);
      }
      return [nome, Array.from(tensor)];
    })
  );
  return JSON.stringify({
    version: ADAMW_VERSION,
    step: estado.step,
    m: serializarTensores(estado.m),
    v: serializarTensores(estado.v)
  });
}

export function carregarEstadoAdamW(serializado, parametros) {
  if (typeof serializado === "string" && serializado.length > MAX_CHECKPOINT_BYTES) {
    throw new RangeError("Checkpoint do otimizador maior que 50 MB.");
  }
  const bruto = typeof serializado === "string" ? JSON.parse(serializado) : serializado;
  if (!bruto || bruto.version !== ADAMW_VERSION || !Number.isInteger(bruto.step) ||
      bruto.step < 0 || bruto.step >= MAX_STEP) {
    throw new Error("Checkpoint do otimizador inválido.");
  }
  const nomes = Object.keys(parametros || {}).sort();
  const chavesM = Object.keys(bruto.m || {}).sort();
  const chavesV = Object.keys(bruto.v || {}).sort();
  if (nomes.length !== chavesM.length || nomes.length !== chavesV.length ||
      nomes.some((x, i) => x !== chavesM[i] || x !== chavesV[i])) {
    throw new Error("Nomes de tensores do estado AdamW não correspondem ao modelo.");
  }
  const m = {}, v = {};
  for (const nome of nomes) {
    const p = parametros[nome], a = bruto.m[nome], b = bruto.v[nome];
    if (!(p instanceof Float32Array) || !Array.isArray(a) || !Array.isArray(b) ||
        a.length !== p.length || b.length !== p.length ||
        a.some(x => !Number.isFinite(x)) ||
        b.some(x => !Number.isFinite(x) || x < 0)) {
      throw new Error("Dimensão/valor inválido no estado AdamW: " + nome + ".");
    }
    m[nome] = Float32Array.from(a);
    v[nome] = Float32Array.from(b);
  }
  return { version: ADAMW_VERSION, step: bruto.step, m, v };
}

export const AdamW = Object.freeze({
  criarEstado: criarEstadoAdamW,
  aplicar: aplicarAdamW,
  serializar: serializarEstadoAdamW,
  carregar: carregarEstadoAdamW
});
