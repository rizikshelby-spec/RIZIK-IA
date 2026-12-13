/* BACH AI — Tokenizador Byte-Level BPE
 * Fundação de tokenização para um futuro modelo decoder-only próprio.
 * Treino explícito, determinístico, byte-level e sem dependências externas.
 * Este módulo não gera texto e não representa um LLM.
 */

export const BPE_VERSION = "bach-byte-bpe-v1";
export const BPE_SPECIAL = Object.freeze({
  PAD: 256,
  BOS: 257,
  EOS: 258
});

const BYTE_VOCAB = 256;
const FIRST_MERGE_ID = 259;
const MAX_VOCAB = 8192;
const MAX_CORPUS_BYTES = 8 * 1024 * 1024;
const MAX_INPUT_BYTES = 2 * 1024 * 1024;
const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8");

function normalizarOpcoes(opcoes = {}) {
  const maxVocab = Number.isInteger(opcoes.maxVocab)
    ? Math.max(FIRST_MERGE_ID, Math.min(MAX_VOCAB, opcoes.maxVocab))
    : 1024;
  const minFrequency = Number.isInteger(opcoes.minFrequency)
    ? Math.max(2, Math.min(1000000, opcoes.minFrequency))
    : 2;
  const maxCorpusBytes = Number.isInteger(opcoes.maxCorpusBytes)
    ? Math.max(1024, Math.min(MAX_CORPUS_BYTES, opcoes.maxCorpusBytes))
    : MAX_CORPUS_BYTES;
  return { maxVocab, minFrequency, maxCorpusBytes };
}

function concatenarBytes(a, b) {
  const saida = new Uint8Array(a.length + b.length);
  saida.set(a, 0);
  saida.set(b, a.length);
  return saida;
}

function substituirPar(sequencia, esquerda, direita, novoId) {
  const nova = [];
  for (let i = 0; i < sequencia.length; i++) {
    if (sequencia[i] === esquerda && sequencia[i + 1] === direita) {
      nova.push(novoId);
      i++;
    } else {
      nova.push(sequencia[i]);
    }
  }
  return nova;
}

function contarPares(sequencias) {
  const contagem = new Map();
  for (const seq of sequencias) {
    for (let i = 0; i < seq.length - 1; i++) {
      const esquerda = seq[i], direita = seq[i + 1];
      const chave = esquerda * 65536 + direita;
      const atual = contagem.get(chave);
      if (atual) atual.frequencia++;
      else contagem.set(chave, { esquerda, direita, frequencia: 1 });
    }
  }
  return contagem;
}

function construirTabelaBytes(modelo) {
  const bytes = new Array(modelo.vocabSize);
  for (let i = 0; i < BYTE_VOCAB; i++) bytes[i] = Uint8Array.of(i);
  // PAD/BOS/EOS são reservados e não representam bytes do texto.
  bytes[BPE_SPECIAL.PAD] = null;
  bytes[BPE_SPECIAL.BOS] = null;
  bytes[BPE_SPECIAL.EOS] = null;

  let esperado = FIRST_MERGE_ID;
  for (const merge of modelo.merges) {
    if (merge.id !== esperado ||
        !Number.isInteger(merge.esquerda) ||
        !Number.isInteger(merge.direita) ||
        merge.esquerda < 0 || merge.direita < 0 ||
        merge.esquerda >= esperado || merge.direita >= esperado ||
        merge.esquerda >= BPE_SPECIAL.PAD && merge.esquerda <= BPE_SPECIAL.EOS ||
        merge.direita >= BPE_SPECIAL.PAD && merge.direita <= BPE_SPECIAL.EOS ||
        !bytes[merge.esquerda] || !bytes[merge.direita]) {
      throw new Error("Merge BPE inválido ou fora de ordem.");
    }
    bytes[esperado] = concatenarBytes(bytes[merge.esquerda], bytes[merge.direita]);
    esperado++;
  }
  if (modelo.vocabSize !== esperado) {
    throw new Error("Tamanho do vocabulário não corresponde à lista de merges.");
  }
  return bytes;
}

function normalizarModelo(entrada) {
  let bruto = entrada;
  if (typeof bruto === "string") {
    if (bruto.length > 2 * 1024 * 1024) throw new RangeError("Arquivo de tokenizer maior que 2 MB.");
    bruto = JSON.parse(bruto);
  }
  if (!bruto || typeof bruto !== "object" || Array.isArray(bruto)) {
    throw new TypeError("Modelo BPE inválido.");
  }
  if (bruto.version !== BPE_VERSION || !Array.isArray(bruto.merges)) {
    throw new Error("Versão ou estrutura do tokenizer não reconhecida.");
  }
  if (bruto.merges.length > MAX_VOCAB - FIRST_MERGE_ID) {
    throw new RangeError("Vocabulário BPE acima do limite suportado.");
  }

  const merges = bruto.merges.map((item, i) => {
    if (!item || typeof item !== "object") throw new TypeError("Merge BPE malformado.");
    const id = FIRST_MERGE_ID + i;
    const esquerda = Number(item.esquerda);
    const direita = Number(item.direita);
    const frequencia = Number(item.frequencia);
    if (!Number.isInteger(esquerda) || !Number.isInteger(direita) ||
        !Number.isFinite(frequencia) || frequencia < 0) {
      throw new TypeError("Merge BPE contém valores inválidos.");
    }
    return { id, esquerda, direita, frequencia };
  });

  const vocabSize = Number(bruto.vocabSize);
  if (!Number.isInteger(vocabSize) || vocabSize !== FIRST_MERGE_ID + merges.length) {
    throw new Error("Tamanho do vocabulário não corresponde à lista de merges.");
  }
  let esperado = FIRST_MERGE_ID;
  for (const merge of merges) {
    if (merge.id !== esperado ||
        merge.esquerda < 0 || merge.direita < 0 ||
        merge.esquerda >= esperado || merge.direita >= esperado ||
        (merge.esquerda >= BPE_SPECIAL.PAD && merge.esquerda <= BPE_SPECIAL.EOS) ||
        (merge.direita >= BPE_SPECIAL.PAD && merge.direita <= BPE_SPECIAL.EOS)) {
      throw new Error("Merge BPE inválido ou fora de ordem.");
    }
    esperado++;
  }
  return {
    version: BPE_VERSION,
    vocabSize,
    merges
  };
}

export function treinarBPE(corpus, opcoes = {}) {
  const textos = Array.isArray(corpus) ? corpus : [corpus];
  if (!textos.length || textos.some(t => typeof t !== "string")) {
    throw new TypeError("O corpus deve ser uma string ou uma lista de strings.");
  }
  const cfg = normalizarOpcoes(opcoes);
  const sequencias = [];
  let totalBytes = 0;

  for (const texto of textos) {
    const bytes = encoder.encode(texto);
    totalBytes += bytes.length;
    if (totalBytes > cfg.maxCorpusBytes) {
      throw new RangeError("Corpus maior que o limite configurado.");
    }
    if (bytes.length) sequencias.push(Array.from(bytes));
  }
  if (!totalBytes) throw new Error("O corpus está vazio.");

  const merges = [];

  while (FIRST_MERGE_ID + merges.length < cfg.maxVocab) {
    const pares = contarPares(sequencias);
    let melhor = null;
    for (const par of pares.values()) {
      if (!melhor ||
          par.frequencia > melhor.frequencia ||
          (par.frequencia === melhor.frequencia &&
            (par.esquerda < melhor.esquerda ||
              (par.esquerda === melhor.esquerda && par.direita < melhor.direita)))) {
        melhor = par;
      }
    }
    if (!melhor || melhor.frequencia < cfg.minFrequency) break;

    const id = FIRST_MERGE_ID + merges.length;
    merges.push({
      id,
      esquerda: melhor.esquerda,
      direita: melhor.direita,
      frequencia: melhor.frequencia
    });
    for (let i = 0; i < sequencias.length; i++) {
      sequencias[i] = substituirPar(
        sequencias[i],
        melhor.esquerda,
        melhor.direita,
        id
      );
    }
  }

  return normalizarModelo({
    version: BPE_VERSION,
    vocabSize: FIRST_MERGE_ID + merges.length,
    merges
  });
}

export function codificarBPE(texto, entradaModelo) {
  const bytes = encoder.encode(String(texto ?? ""));
  if (bytes.length > MAX_INPUT_BYTES) {
    throw new RangeError("Texto maior que 2 MB para tokenização.");
  }
  if (!bytes.length) return [];

  const modelo = normalizarModelo(entradaModelo);
  let ids = Array.from(bytes);

  for (const merge of modelo.merges) {
    ids = substituirPar(ids, merge.esquerda, merge.direita, merge.id);
  }
  return ids;
}

export function decodificarBPE(ids, entradaModelo) {
  if (!Array.isArray(ids)) throw new TypeError("A sequência de tokens deve ser uma lista.");
  const modelo = normalizarModelo(entradaModelo);
  const tabela = construirTabelaBytes(modelo);
  const partes = [];
  let total = 0;

  for (const id of ids) {
    if (!Number.isInteger(id) || id < 0 || id >= modelo.vocabSize) {
      throw new RangeError("ID de token fora do vocabulário.");
    }
    if (id === BPE_SPECIAL.PAD || id === BPE_SPECIAL.BOS || id === BPE_SPECIAL.EOS) {
      throw new Error("Token especial não pode ser decodificado como texto. Remova-o antes.");
    }
    const bytes = tabela[id];
    if (!bytes) throw new Error("Token sem representação de bytes.");
    total += bytes.length;
    if (total > MAX_INPUT_BYTES) throw new RangeError("Texto decodificado excede 2 MB.");
    partes.push(bytes);
  }

  const combinado = new Uint8Array(total);
  let pos = 0;
  for (const parte of partes) {
    combinado.set(parte, pos);
    pos += parte.length;
  }
  return decoder.decode(combinado);
}

export function serializarBPE(entradaModelo) {
  return JSON.stringify(normalizarModelo(entradaModelo));
}

export function carregarBPE(serializado) {
  return normalizarModelo(serializado);
}

export const TokenizadorBPE = Object.freeze({
  treinar: treinarBPE,
  codificar: codificarBPE,
  decodificar: decodificarBPE,
  serializar: serializarBPE,
  carregar: carregarBPE,
  special: BPE_SPECIAL,
  version: BPE_VERSION
});
