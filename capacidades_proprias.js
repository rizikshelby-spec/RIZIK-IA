/* BACH — capacidades próprias v3: aprendizado da própria BACH, sem outra IA.
 *
 * Regra do mantenedor: só a BACH. Nada aqui chama API/modelo de IA externa nem
 * usa modelo pré-treinado de terceiros. Tudo é treinado/calculado localmente,
 * a partir dos dados do próprio projeto:
 * - embeddings de palavras treinados no corpus da BACH (PPMI + SVD);
 * - reranker logístico treinado nos exemplos rotulados do projeto;
 * - reconhecimento de palavra isolada por MFCC + DTW contra modelos gravados
 *   pelo próprio usuário (vocabulário pequeno, limite declarado);
 * - segmentação de imagem para OCR próprio, bandit UCB para aprender qual
 *   estratégia funciona, aprendizado ativo, dependências de código,
 *   raciocínio temporal em português, resolvedor de restrições e portão de
 *   qualidade para CI.
 * Não toca em mente.js, index.html nem módulos de consciência.
 */

import { normalizarTexto, tokenizar } from "./capacidades_ampliadas.js";

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const arred = (v, casas = 4) => Number(Number(v).toFixed(casas));

/* ------------------------------------------------------------------ */
/* Embeddings próprios: PPMI + SVD truncada sobre o corpus da BACH     */
/* ------------------------------------------------------------------ */

/**
 * Treina embeddings de palavras do zero, no corpus fornecido: coocorrência em
 * janela -> PPMI -> decomposição espectral truncada (iteração de potência com
 * deflação). É o mesmo princípio clássico por trás de embeddings distribucionais,
 * mas os vetores são da BACH, aprendidos dos textos dela — nenhum modelo de
 * terceiros entra aqui.
 */
export function treinarEmbeddingsProprios(textos = [], {
  dimensao = 32,
  janela = 4,
  minFrequencia = 2,
  maxVocabulario = 400,
} = {}) {
  const documentos = (Array.isArray(textos) ? textos : [textos])
    .map((t) => tokenizar(t))
    .filter((tokens) => tokens.length);
  const frequencia = new Map();
  for (const tokens of documentos) {
    for (const token of tokens) frequencia.set(token, (frequencia.get(token) || 0) + 1);
  }
  const vocabulario = [...frequencia.entries()]
    .filter(([, n]) => n >= minFrequencia)
    .sort((a, b) => b[1] - a[1])
    .slice(0, maxVocabulario)
    .map(([palavra]) => palavra);
  const indice = new Map(vocabulario.map((p, i) => [p, i]));
  const n = vocabulario.length;
  if (!n) {
    return {
      vocabulario: [],
      dimensao: 0,
      vetor: () => null,
      vizinhos: () => [],
      vetorDocumento: () => null,
      similaridade: () => 0,
      exportar: () => JSON.stringify({ vocabulario: [], vetores: [] }),
    };
  }

  // Coocorrência simétrica ponderada pela distância.
  const cooc = new Float64Array(n * n);
  let totalPares = 0;
  for (const tokens of documentos) {
    const ids = tokens.map((t) => indice.get(t)).filter((i) => i !== undefined);
    for (let i = 0; i < ids.length; i++) {
      for (let d = 1; d <= janela && i + d < ids.length; d++) {
        const peso = 1 / d;
        cooc[ids[i] * n + ids[i + d]] += peso;
        cooc[ids[i + d] * n + ids[i]] += peso;
        totalPares += 2 * peso;
      }
    }
  }
  const somaLinha = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) somaLinha[i] += cooc[i * n + j];
  }
  // PPMI: só associação positiva acima do acaso.
  const ppmi = new Float64Array(n * n);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const c = cooc[i * n + j];
      if (!c || !somaLinha[i] || !somaLinha[j] || !totalPares) continue;
      const pmi = Math.log((c * totalPares) / (somaLinha[i] * somaLinha[j]));
      ppmi[i * n + j] = Math.max(0, pmi);
    }
  }

  const k = Math.min(dimensao, n);
  const componentes = [];
  const multiplicar = (vetor) => {
    const saida = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      let soma = 0;
      const base = i * n;
      for (let j = 0; j < n; j++) soma += ppmi[base + j] * vetor[j];
      saida[i] = soma;
    }
    return saida;
  };
  let semente = 123456789;
  const aleatorio = () => {
    semente = (Math.imul(semente, 1103515245) + 12345) & 0x7fffffff;
    return semente / 0x7fffffff - 0.5;
  };
  for (let comp = 0; comp < k; comp++) {
    let vetor = Float64Array.from({ length: n }, aleatorio);
    let autovalor = 0;
    for (let iteracao = 0; iteracao < 120; iteracao++) {
      // Ortogonaliza contra os componentes já encontrados (deflação).
      for (const anterior of componentes) {
        let projecao = 0;
        for (let i = 0; i < n; i++) projecao += vetor[i] * anterior.vetor[i];
        for (let i = 0; i < n; i++) vetor[i] -= projecao * anterior.vetor[i];
      }
      const produto = multiplicar(vetor);
      let norma = 0;
      for (const v of produto) norma += v * v;
      norma = Math.sqrt(norma);
      if (!norma) break;
      const novo = produto.map((v) => v / norma);
      let diferenca = 0;
      for (let i = 0; i < n; i++) diferenca += Math.abs(novo[i] - vetor[i]);
      vetor = novo;
      autovalor = norma;
      if (diferenca < 1e-7) break;
    }
    componentes.push({ vetor, autovalor });
  }

  const vetores = new Map();
  vocabulario.forEach((palavra, i) => {
    const vetor = new Float32Array(k);
    componentes.forEach((componente, c) => {
      vetor[c] = componente.vetor[i] * Math.sqrt(Math.abs(componente.autovalor));
    });
    let norma = 0;
    for (const v of vetor) norma += v * v;
    norma = Math.sqrt(norma) || 1;
    for (let c = 0; c < k; c++) vetor[c] /= norma;
    vetores.set(palavra, vetor);
  });

  const cosseno = (a, b) => {
    if (!a || !b) return 0;
    let soma = 0;
    for (let i = 0; i < Math.min(a.length, b.length); i++) soma += a[i] * b[i];
    return arred(clamp(soma, -1, 1));
  };
  const vetorDocumento = (texto) => {
    const tokens = tokenizar(texto).filter((t) => vetores.has(t));
    if (!tokens.length) return null;
    const soma = new Float32Array(k);
    for (const token of tokens) {
      const v = vetores.get(token);
      for (let i = 0; i < k; i++) soma[i] += v[i];
    }
    let norma = 0;
    for (const v of soma) norma += v * v;
    norma = Math.sqrt(norma) || 1;
    for (let i = 0; i < k; i++) soma[i] /= norma;
    return soma;
  };

  return {
    vocabulario,
    dimensao: k,
    vetor: (palavra) => vetores.get(normalizarTexto(palavra).trim()) || null,
    vizinhos(palavra, { limite = 8 } = {}) {
      const alvo = this.vetor(palavra);
      if (!alvo) return [];
      return vocabulario
        .filter((p) => p !== normalizarTexto(palavra).trim())
        .map((p) => ({ palavra: p, similaridade: cosseno(alvo, vetores.get(p)) }))
        .sort((a, b) => b.similaridade - a.similaridade)
        .slice(0, limite);
    },
    vetorDocumento,
    similaridade: (textoA, textoB) => cosseno(vetorDocumento(textoA), vetorDocumento(textoB)),
    exportar: () => JSON.stringify({
      vocabulario,
      vetores: vocabulario.map((p) => [...vetores.get(p)].map((v) => arred(v, 6))),
    }),
  };
}

/* ------------------------------------------------------------------ */
/* Reranker aprendido: regressão logística nos exemplos do projeto     */
/* ------------------------------------------------------------------ */

const CARACTERISTICAS_RERANK = ["bm25", "vetor", "cobertura", "fraseExata", "confiabilidade", "rrf"];

/**
 * Treina um reranker logístico simples sobre exemplos rotulados do próprio
 * projeto (características da busca híbrida -> relevante ou não). Aprende os
 * pesos que funcionam para a BACH em vez de usar peso chutado.
 */
export function treinarReranker(exemplos = [], { epocas = 300, taxa = 0.4, regularizacao = 0.001 } = {}) {
  const dados = exemplos
    .filter((e) => e && e.caracteristicas)
    .map((e) => ({
      x: CARACTERISTICAS_RERANK.map((nome) => {
        const valor = e.caracteristicas[nome];
        return typeof valor === "boolean" ? (valor ? 1 : 0) : Number(valor) || 0;
      }),
      y: e.relevante ? 1 : 0,
    }));
  if (dados.length < 4) throw new TypeError("Reranker precisa de pelo menos 4 exemplos rotulados.");

  const medias = CARACTERISTICAS_RERANK.map((_, j) =>
    dados.reduce((s, d) => s + d.x[j], 0) / dados.length);
  const desvios = CARACTERISTICAS_RERANK.map((_, j) => {
    const variancia = dados.reduce((s, d) => s + (d.x[j] - medias[j]) ** 2, 0) / dados.length;
    return Math.sqrt(variancia) || 1;
  });
  const normalizar = (x) => x.map((v, j) => (v - medias[j]) / desvios[j]);

  const pesos = new Array(CARACTERISTICAS_RERANK.length).fill(0);
  let vies = 0;
  const sigmoide = (z) => 1 / (1 + Math.exp(-clamp(z, -30, 30)));
  for (let epoca = 0; epoca < epocas; epoca++) {
    const gradPesos = new Array(pesos.length).fill(0);
    let gradVies = 0;
    for (const dado of dados) {
      const x = normalizar(dado.x);
      const z = vies + x.reduce((s, v, j) => s + v * pesos[j], 0);
      const erro = sigmoide(z) - dado.y;
      x.forEach((v, j) => { gradPesos[j] += erro * v; });
      gradVies += erro;
    }
    pesos.forEach((_, j) => {
      pesos[j] -= taxa * (gradPesos[j] / dados.length + regularizacao * pesos[j]);
    });
    vies -= taxa * (gradVies / dados.length);
  }

  const prever = (caracteristicas = {}) => {
    const x = normalizar(CARACTERISTICAS_RERANK.map((nome) => {
      const valor = caracteristicas[nome];
      return typeof valor === "boolean" ? (valor ? 1 : 0) : Number(valor) || 0;
    }));
    return arred(sigmoide(vies + x.reduce((s, v, j) => s + v * pesos[j], 0)), 4);
  };
  const acuraciaTreino = dados.filter((d) => {
    const caracteristicas = Object.fromEntries(
      CARACTERISTICAS_RERANK.map((nome, j) => [nome, d.x[j]]));
    return (prever(caracteristicas) >= 0.5) === Boolean(d.y);
  }).length / dados.length;

  return {
    prever,
    pesos: Object.fromEntries(CARACTERISTICAS_RERANK.map((nome, j) => [nome, arred(pesos[j], 4)])),
    acuraciaTreino: arred(acuraciaTreino, 3),
    exemplos: dados.length,
    reordenar(resultados = []) {
      return resultados
        .map((r) => ({
          ...r,
          notaReranker: prever({
            ...(r.explicacao || {}),
            confiabilidade: r.confiabilidade ?? r.explicacao?.confiabilidade ?? 0.7,
          }),
        }))
        .sort((a, b) => b.notaReranker - a.notaReranker);
    },
  };
}

/* ------------------------------------------------------------------ */
/* Voz própria: MFCC + DTW contra modelos do próprio usuário           */
/* ------------------------------------------------------------------ */

function fft(real, imag) {
  const n = real.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [real[i], real[j]] = [real[j], real[i]];
      [imag[i], imag[j]] = [imag[j], imag[i]];
    }
  }
  for (let tamanho = 2; tamanho <= n; tamanho <<= 1) {
    const angulo = (-2 * Math.PI) / tamanho;
    const wr = Math.cos(angulo);
    const wi = Math.sin(angulo);
    for (let i = 0; i < n; i += tamanho) {
      let cwr = 1;
      let cwi = 0;
      for (let j = 0; j < tamanho / 2; j++) {
        const ur = real[i + j];
        const ui = imag[i + j];
        const vr = real[i + j + tamanho / 2] * cwr - imag[i + j + tamanho / 2] * cwi;
        const vi = real[i + j + tamanho / 2] * cwi + imag[i + j + tamanho / 2] * cwr;
        real[i + j] = ur + vr;
        imag[i + j] = ui + vi;
        real[i + j + tamanho / 2] = ur - vr;
        imag[i + j + tamanho / 2] = ui - vi;
        const proximoWr = cwr * wr - cwi * wi;
        cwi = cwr * wi + cwi * wr;
        cwr = proximoWr;
      }
    }
  }
}

const hzParaMel = (hz) => 2595 * Math.log10(1 + hz / 700);
const melParaHz = (mel) => 700 * (10 ** (mel / 2595) - 1);

/** MFCC clássico (pré-ênfase, Hann, FFT, banco mel, DCT), tudo local. */
export function extrairMFCC(amostras, { taxaAmostragem = 16000, coeficientes = 13 } = {}) {
  const dados = amostras instanceof Float32Array ? amostras : Float32Array.from(amostras || []);
  if (dados.length < 256) throw new TypeError("Áudio curto demais para MFCC.");
  const enfatizado = new Float32Array(dados.length);
  for (let i = 0; i < dados.length; i++) {
    enfatizado[i] = dados[i] - 0.97 * (dados[i - 1] || 0);
  }
  const tamanhoQuadro = 512;
  const salto = 256;
  const filtros = 26;
  const melMin = hzParaMel(80);
  const melMax = hzParaMel(taxaAmostragem / 2);
  const pontosMel = Array.from({ length: filtros + 2 }, (_, i) =>
    melParaHz(melMin + ((melMax - melMin) * i) / (filtros + 1)));
  const bins = pontosMel.map((hz) => Math.floor(((tamanhoQuadro + 1) * hz) / taxaAmostragem));

  const quadros = [];
  for (let inicio = 0; inicio + tamanhoQuadro <= enfatizado.length; inicio += salto) {
    const real = new Float64Array(tamanhoQuadro);
    const imag = new Float64Array(tamanhoQuadro);
    for (let i = 0; i < tamanhoQuadro; i++) {
      const hann = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (tamanhoQuadro - 1)));
      real[i] = enfatizado[inicio + i] * hann;
    }
    fft(real, imag);
    const potencia = Array.from({ length: tamanhoQuadro / 2 }, (_, k) =>
      (real[k] ** 2 + imag[k] ** 2) / tamanhoQuadro);
    const energiasMel = [];
    for (let f = 0; f < filtros; f++) {
      let soma = 0;
      for (let k = bins[f]; k < bins[f + 2] && k < potencia.length; k++) {
        let peso = 0;
        if (k < bins[f + 1]) peso = (k - bins[f]) / Math.max(1, bins[f + 1] - bins[f]);
        else peso = (bins[f + 2] - k) / Math.max(1, bins[f + 2] - bins[f + 1]);
        soma += potencia[k] * peso;
      }
      energiasMel.push(Math.log(Math.max(soma, 1e-10)));
    }
    const mfcc = [];
    for (let c = 0; c < coeficientes; c++) {
      let soma = 0;
      for (let f = 0; f < filtros; f++) {
        soma += energiasMel[f] * Math.cos((Math.PI * c * (f + 0.5)) / filtros);
      }
      mfcc.push(arred(soma, 4));
    }
    quadros.push(mfcc);
  }
  return quadros;
}

/** Distância DTW normalizada entre duas sequências de quadros MFCC. */
export function distanciaDTW(sequenciaA, sequenciaB) {
  const a = sequenciaA || [];
  const b = sequenciaB || [];
  if (!a.length || !b.length) return Infinity;
  const custoLocal = (x, y) => Math.sqrt(
    x.reduce((s, v, i) => s + (v - (y[i] || 0)) ** 2, 0));
  let anterior = new Array(b.length + 1).fill(Infinity);
  anterior[0] = 0;
  for (let i = 1; i <= a.length; i++) {
    const atual = new Array(b.length + 1).fill(Infinity);
    for (let j = 1; j <= b.length; j++) {
      atual[j] = custoLocal(a[i - 1], b[j - 1]) +
        Math.min(anterior[j], atual[j - 1], anterior[j - 1]);
    }
    anterior = atual;
  }
  return arred(anterior[b.length] / (a.length + b.length), 4);
}

/**
 * Reconhece uma palavra isolada comparando o áudio com modelos gravados pelo
 * próprio usuário (MFCC + DTW). Vocabulário pequeno e treinado pela BACH com
 * a voz do dono — não é transcrição geral e rejeita quando nada combina.
 */
export function reconhecerPalavraPorModelo(amostras, modelos = [], {
  taxaAmostragem = 16000,
  limiarDistancia = 12,
} = {}) {
  if (!modelos.length) return { reconhecida: false, motivo: "Nenhum modelo de palavra gravado." };
  const mfcc = extrairMFCC(amostras, { taxaAmostragem });
  const candidatos = modelos
    .map((modelo) => ({
      rotulo: modelo.rotulo,
      distancia: distanciaDTW(mfcc, modelo.mfcc),
    }))
    .sort((a, b) => a.distancia - b.distancia);
  const melhor = candidatos[0];
  const segundo = candidatos[1];
  const margem = segundo ? arred(segundo.distancia - melhor.distancia, 3) : null;
  if (melhor.distancia > limiarDistancia) {
    return {
      reconhecida: false,
      motivo: "Nenhum modelo combinou o bastante; melhor não adivinhar.",
      candidatos,
    };
  }
  return {
    reconhecida: true,
    rotulo: melhor.rotulo,
    distancia: melhor.distancia,
    margem,
    confianca: arred(clamp(1 - melhor.distancia / (limiarDistancia * 1.6), 0.05, 0.98), 3),
    candidatos,
    escopo: "Palavra isolada contra modelos do próprio usuário; não transcreve frases.",
  };
}

/* ------------------------------------------------------------------ */
/* Imagem para OCR próprio: Otsu + componentes conectados              */
/* ------------------------------------------------------------------ */

/**
 * Segmenta regiões escuras (letras/formas) com limiar de Otsu e componentes
 * conectados, devolvendo caixas em ordem de leitura. É a etapa de preparação
 * de um OCR próprio da BACH; o reconhecimento de caracteres vem depois.
 */
export function segmentarComponentes(imagem, { areaMinima = 4 } = {}) {
  const { largura, altura, dados } = imagem || {};
  if (!largura || !altura || !dados || dados.length < largura * altura * 4) {
    throw new TypeError("Informe largura, altura e dados RGBA completos.");
  }
  const cinza = new Uint8Array(largura * altura);
  const histograma = new Array(256).fill(0);
  for (let i = 0; i < largura * altura; i++) {
    const v = Math.round(0.2126 * dados[i * 4] + 0.7152 * dados[i * 4 + 1] + 0.0722 * dados[i * 4 + 2]);
    cinza[i] = v;
    histograma[v]++;
  }
  // Limiar de Otsu.
  const total = largura * altura;
  let somaTotal = 0;
  for (let v = 0; v < 256; v++) somaTotal += v * histograma[v];
  let somaFundo = 0;
  let pesoFundo = 0;
  let melhorVariancia = -1;
  let limiar = 127;
  for (let v = 0; v < 256; v++) {
    pesoFundo += histograma[v];
    if (!pesoFundo) continue;
    const pesoFrente = total - pesoFundo;
    if (!pesoFrente) break;
    somaFundo += v * histograma[v];
    const mediaFundo = somaFundo / pesoFundo;
    const mediaFrente = (somaTotal - somaFundo) / pesoFrente;
    const variancia = pesoFundo * pesoFrente * (mediaFundo - mediaFrente) ** 2;
    if (variancia > melhorVariancia) {
      melhorVariancia = variancia;
      limiar = v;
    }
  }

  const visitado = new Uint8Array(total);
  const componentes = [];
  for (let inicio = 0; inicio < total; inicio++) {
    if (visitado[inicio] || cinza[inicio] > limiar) continue;
    const pilha = [inicio];
    visitado[inicio] = 1;
    let area = 0;
    let minX = largura;
    let maxX = 0;
    let minY = altura;
    let maxY = 0;
    while (pilha.length) {
      const atual = pilha.pop();
      const x = atual % largura;
      const y = Math.floor(atual / largura);
      area++;
      minX = Math.min(minX, x); maxX = Math.max(maxX, x);
      minY = Math.min(minY, y); maxY = Math.max(maxY, y);
      for (const vizinho of [atual - 1, atual + 1, atual - largura, atual + largura]) {
        if (vizinho < 0 || vizinho >= total || visitado[vizinho]) continue;
        const vx = vizinho % largura;
        if (Math.abs(vx - x) > 1) continue;
        if (cinza[vizinho] > limiar) continue;
        visitado[vizinho] = 1;
        pilha.push(vizinho);
      }
    }
    if (area >= areaMinima) {
      componentes.push({
        x: minX, y: minY,
        largura: maxX - minX + 1,
        altura: maxY - minY + 1,
        area,
        densidade: arred(area / ((maxX - minX + 1) * (maxY - minY + 1)), 3),
      });
    }
  }
  // Ordem de leitura: agrupa por linha aproximada, depois esquerda->direita.
  componentes.sort((a, b) => {
    const linhaA = Math.round(a.y / 12);
    const linhaB = Math.round(b.y / 12);
    return linhaA - linhaB || a.x - b.x;
  });
  return { limiarOtsu: limiar, componentes, total: componentes.length };
}

/* ------------------------------------------------------------------ */
/* Aprender com uso: bandit UCB e aprendizado ativo                    */
/* ------------------------------------------------------------------ */

/**
 * Seletor de estratégias por UCB: explora o que ainda não foi testado e
 * explora cada vez mais o que dá recompensa. É como a BACH aprende, com o
 * uso, qual caminho funciona melhor para o dono dela.
 */
export function criarSeletorEstrategias(nomes = [], { exploracao = 1.4 } = {}) {
  const estrategias = new Map(nomes.map((nome) => [nome, { nome, usos: 0, recompensaTotal: 0 }]));
  let totalUsos = 0;
  return {
    escolher() {
      for (const estrategia of estrategias.values()) {
        if (!estrategia.usos) return estrategia.nome;
      }
      let melhor = null;
      let melhorNota = -Infinity;
      for (const estrategia of estrategias.values()) {
        const media = estrategia.recompensaTotal / estrategia.usos;
        const bonus = exploracao * Math.sqrt(Math.log(Math.max(2, totalUsos)) / estrategia.usos);
        const nota = media + bonus;
        if (nota > melhorNota) {
          melhorNota = nota;
          melhor = estrategia.nome;
        }
      }
      return melhor;
    },
    registrarRecompensa(nome, recompensa) {
      const estrategia = estrategias.get(nome);
      if (!estrategia) throw new TypeError(`Estratégia desconhecida: ${nome}`);
      estrategia.usos++;
      estrategia.recompensaTotal += clamp(Number(recompensa) || 0, 0, 1);
      totalUsos++;
      return {
        nome,
        usos: estrategia.usos,
        media: arred(estrategia.recompensaTotal / estrategia.usos, 3),
      };
    },
    estatisticas: () => [...estrategias.values()].map((e) => ({
      nome: e.nome,
      usos: e.usos,
      media: e.usos ? arred(e.recompensaTotal / e.usos, 3) : null,
    })),
  };
}

/**
 * Aprendizado ativo: escolhe o que vale a pena perguntar/rotular primeiro —
 * onde a BACH está mais incerta e cobrindo assuntos diferentes.
 */
export function selecionarParaRotular(itens = [], { limite = 5 } = {}) {
  const candidatos = itens.map((item) => ({
    ...item,
    incerteza: arred(1 - Math.abs(2 * clamp(Number(item.confianca ?? 0.5), 0, 1) - 1), 3),
  }));
  const escolhidos = [];
  while (escolhidos.length < limite && candidatos.length) {
    let melhorIndice = 0;
    let melhorNota = -Infinity;
    candidatos.forEach((candidato, i) => {
      const diversidade = escolhidos.length
        ? 1 - Math.max(...escolhidos.map((e) =>
            tokenizar(e.texto || "").filter((t) => tokenizar(candidato.texto || "").includes(t)).length /
            Math.max(1, tokenizar(candidato.texto || "").length)))
        : 1;
      const nota = candidato.incerteza * 0.7 + diversidade * 0.3;
      if (nota > melhorNota) {
        melhorNota = nota;
        melhorIndice = i;
      }
    });
    escolhidos.push(candidatos.splice(melhorIndice, 1)[0]);
  }
  return escolhidos;
}

/* ------------------------------------------------------------------ */
/* Código: dependências, ciclos e impacto                              */
/* ------------------------------------------------------------------ */

export function analisarDependencias(arquivos = {}) {
  const nomes = Object.keys(arquivos);
  const resolver = (origem, especificador) => {
    if (!especificador.startsWith(".")) return null;
    const partes = origem.split("/").slice(0, -1);
    for (const parte of especificador.split("/")) {
      if (parte === "..") partes.pop();
      else if (parte !== ".") partes.push(parte);
    }
    const base = partes.join("/");
    return nomes.find((nome) => nome === base || nome === `${base}.js` || nome === `${base}.mjs`) || null;
  };
  const grafo = new Map(nomes.map((nome) => [nome, new Set()]));
  for (const [nome, codigo] of Object.entries(arquivos)) {
    for (const m of String(codigo).matchAll(/(?:from\s+|import\s*\(|import\s+|require\s*\()\s*["']([^"']+)["']/g)) {
      const alvo = resolver(nome, m[1]);
      if (alvo && alvo !== nome) grafo.get(nome).add(alvo);
    }
  }
  const ciclos = [];
  const estado = new Map();
  const pilha = [];
  const visitar = (no) => {
    estado.set(no, 1);
    pilha.push(no);
    for (const vizinho of grafo.get(no) || []) {
      if (estado.get(vizinho) === 1) {
        ciclos.push([...pilha.slice(pilha.indexOf(vizinho)), vizinho]);
      } else if (!estado.get(vizinho)) visitar(vizinho);
    }
    pilha.pop();
    estado.set(no, 2);
  };
  for (const nome of nomes) if (!estado.get(nome)) visitar(nome);

  const impacto = (alvo) => {
    const atingidos = new Set();
    const fila = [alvo];
    while (fila.length) {
      const atual = fila.shift();
      for (const [nome, dependencias] of grafo) {
        if (dependencias.has(atual) && !atingidos.has(nome)) {
          atingidos.add(nome);
          fila.push(nome);
        }
      }
    }
    return [...atingidos];
  };

  const ordem = [];
  const visitados = new Set();
  const ordenar = (no, caminho = new Set()) => {
    if (visitados.has(no) || caminho.has(no)) return;
    caminho.add(no);
    for (const dependencia of grafo.get(no) || []) ordenar(dependencia, caminho);
    caminho.delete(no);
    visitados.add(no);
    ordem.push(no);
  };
  for (const nome of nomes) ordenar(nome);

  return {
    dependencias: Object.fromEntries([...grafo].map(([nome, deps]) => [nome, [...deps]])),
    ciclos,
    ordemCarregamento: ordem,
    impacto,
  };
}

/* ------------------------------------------------------------------ */
/* Raciocínio temporal em português                                    */
/* ------------------------------------------------------------------ */

const DIAS_SEMANA = {
  domingo: 0, segunda: 1, terca: 2, quarta: 3, quinta: 4, sexta: 5, sabado: 6,
};

/** Interpreta "amanhã", "daqui a 3 dias", "próxima sexta", "dia 18/12" etc. */
export function interpretarDataRelativa(texto, referencia = new Date()) {
  const t = normalizarTexto(texto);
  const base = new Date(Date.UTC(
    referencia.getUTCFullYear(), referencia.getUTCMonth(), referencia.getUTCDate()));
  const somarDias = (dias, descricao) => {
    const data = new Date(base.getTime() + dias * 86400000);
    return { data: data.toISOString().slice(0, 10), diasAte: dias, descricao };
  };
  if (/\bdepois de amanha\b/.test(t)) return somarDias(2, "depois de amanhã");
  if (/\bamanha\b/.test(t)) return somarDias(1, "amanhã");
  if (/\bontem\b/.test(t)) return somarDias(-1, "ontem");
  if (/\bhoje\b/.test(t)) return somarDias(0, "hoje");
  const daqui = t.match(/\bdaqui a (\d+) (dia|dias|semana|semanas|mes|meses)\b/);
  if (daqui) {
    const quantidade = Number(daqui[1]);
    const dias = daqui[2].startsWith("semana") ? quantidade * 7
      : daqui[2].startsWith("mes") ? quantidade * 30
      : quantidade;
    return somarDias(dias, `daqui a ${quantidade} ${daqui[2]}`);
  }
  const semanaQueVem = t.match(/\b(?:proxima|proximo|semana que vem,?)\s*(segunda|terca|quarta|quinta|sexta|sabado|domingo)?\b/);
  if (semanaQueVem && (semanaQueVem[1] || /semana que vem/.test(t))) {
    if (!semanaQueVem[1]) return somarDias(7, "semana que vem");
    const alvo = DIAS_SEMANA[semanaQueVem[1]];
    let dias = (alvo - base.getUTCDay() + 7) % 7;
    if (dias === 0) dias = 7;
    return somarDias(dias, `próxima ${semanaQueVem[1]}`);
  }
  const dataExplicita = t.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/);
  if (dataExplicita) {
    const dia = Number(dataExplicita[1]);
    const mes = Number(dataExplicita[2]) - 1;
    let ano = dataExplicita[3] ? Number(dataExplicita[3]) : base.getUTCFullYear();
    if (ano < 100) ano += 2000;
    let data = new Date(Date.UTC(ano, mes, dia));
    if (!dataExplicita[3] && data < base) data = new Date(Date.UTC(ano + 1, mes, dia));
    return {
      data: data.toISOString().slice(0, 10),
      diasAte: Math.round((data - base) / 86400000),
      descricao: `dia ${dia}/${mes + 1}`,
    };
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Resolvedor de restrições (backtracking com MRV)                     */
/* ------------------------------------------------------------------ */

export function resolverRestricoes(variaveis = {}, restricoes = [], { limiteSolucoes = 10 } = {}) {
  const nomes = Object.keys(variaveis);
  const solucoes = [];
  const atribuicao = {};
  const consistente = () => restricoes.every((restricao) => {
    const envolvidas = restricao.variaveis || nomes;
    if (!envolvidas.every((nome) => nome in atribuicao)) return true;
    return restricao.testar({ ...atribuicao });
  });
  const buscar = () => {
    if (solucoes.length >= limiteSolucoes) return;
    if (Object.keys(atribuicao).length === nomes.length) {
      if (consistente()) solucoes.push({ ...atribuicao });
      return;
    }
    // MRV: variável não atribuída com menor domínio restante primeiro.
    const restantes = nomes.filter((nome) => !(nome in atribuicao));
    restantes.sort((a, b) => (variaveis[a]?.length || 0) - (variaveis[b]?.length || 0));
    const nome = restantes[0];
    for (const valor of variaveis[nome] || []) {
      atribuicao[nome] = valor;
      if (consistente()) buscar();
      delete atribuicao[nome];
      if (solucoes.length >= limiteSolucoes) return;
    }
  };
  buscar();
  return { solucoes, total: solucoes.length, satisfazivel: solucoes.length > 0 };
}

/* ------------------------------------------------------------------ */
/* Portão de qualidade para CI                                         */
/* ------------------------------------------------------------------ */

export function portaoQualidade(atual, anterior = null, {
  acuraciaMinima = 0.8,
  regressaoMaxima = 0.02,
} = {}) {
  const motivos = [];
  if (!atual || typeof atual.acuracia !== "number") {
    return { aprovado: false, motivos: ["Avaliação atual ausente ou inválida."] };
  }
  if (atual.acuracia < acuraciaMinima) {
    motivos.push(`Acurácia ${atual.acuracia} abaixo do mínimo ${acuraciaMinima}.`);
  }
  if (anterior && anterior.acuracia - atual.acuracia > regressaoMaxima) {
    motivos.push(
      `Regressão de ${arred(anterior.acuracia - atual.acuracia, 3)} ` +
      `(de ${anterior.acuracia} para ${atual.acuracia}), acima do tolerado ${regressaoMaxima}.`);
  }
  return {
    aprovado: motivos.length === 0,
    motivos,
    acuracia: atual.acuracia,
    acuraciaAnterior: anterior?.acuracia ?? null,
  };
}

export const BACHCapacidadesProprias = {
  treinarEmbeddingsProprios,
  treinarReranker,
  extrairMFCC,
  distanciaDTW,
  reconhecerPalavraPorModelo,
  segmentarComponentes,
  criarSeletorEstrategias,
  selecionarParaRotular,
  analisarDependencias,
  interpretarDataRelativa,
  resolverRestricoes,
  portaoQualidade,
};
