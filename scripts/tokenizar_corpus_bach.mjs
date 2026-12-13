import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";
import {
  BPE_VERSION,
  codificarBPE,
  serializarBPE,
  treinarBPE
} from "../tokenizador_bpe.mjs";

const FORMATO_CORPUS = "bach-corpus-curado-v1";
const FORMATO_TOKENS = "bach-tokenized-corpus-v1";
const MAX_SPLITS_BYTES = 128 * 1024 * 1024;
const MAX_TRAIN_SAMPLE_BYTES = 1024 * 1024;
const MAX_TOKENS_RECORD = 250000;

function sha256(valor) {
  return createHash("sha256").update(valor).digest("hex");
}

function inteiroLimitado(valor, nome, minimo, maximo, padrao) {
  const n = valor === undefined ? padrao : Number(valor);
  if (!Number.isInteger(n) || n < minimo || n > maximo) {
    throw new RangeError(nome + " precisa estar entre " + minimo + " e " + maximo + ".");
  }
  return n;
}

function lerJsonl(arquivo) {
  const stat = fs.statSync(arquivo);
  if (!stat.isFile()) throw new Error("Partição não é um arquivo: " + path.basename(arquivo));
  const conteudo = fs.readFileSync(arquivo, "utf8");
  return conteudo.split(/\r?\n/).filter(Boolean).map((linha, i) => {
    try {
      return JSON.parse(linha);
    } catch {
      throw new Error(path.basename(arquivo) + ": JSONL inválido na linha " + (i + 1) + ".");
    }
  });
}

function validarRegistros(registros, nome) {
  if (!Array.isArray(registros)) throw new TypeError("Partição inválida: " + nome);
  return registros.map((item, i) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw new Error(nome + ": registro " + i + " não é um objeto.");
    }
    for (const chave of ["id", "sourceDocumentId", "text", "source", "license", "language", "textHash"]) {
      if (typeof item[chave] !== "string" || !item[chave].trim()) {
        throw new Error(nome + ": campo obrigatório ausente (" + chave + "), registro " + i + ".");
      }
    }
    if (item.text.length > 200000) throw new RangeError(nome + ": texto acima de 200 mil caracteres.");
    if (!/^[a-f0-9]{64}$/.test(item.textHash)) throw new Error(nome + ": hash de texto inválido.");
    return item;
  });
}

function validarSeparacao(splits) {
  const origem = new Map();
  for (const [nome, registros] of Object.entries(splits)) {
    for (const registro of registros) {
      const anterior = origem.get(registro.sourceDocumentId);
      if (anterior && anterior !== nome) {
        throw new Error("Vazamento entre partições: documento " + registro.sourceDocumentId +
          " aparece em " + anterior + " e " + nome + ".");
      }
      origem.set(registro.sourceDocumentId, nome);
    }
  }
}

function selecionarAmostraTreino(registros, maxBytes, seed) {
  const grupos = new Map();
  for (const registro of registros) {
    const chave = registro.sourceDocumentId;
    if (!grupos.has(chave)) grupos.set(chave, []);
    grupos.get(chave).push(registro);
  }

  const documentos = [...grupos.keys()].sort((a, b) => {
    const ha = sha256(seed + ":" + a);
    const hb = sha256(seed + ":" + b);
    return ha.localeCompare(hb) || a.localeCompare(b);
  });

  const amostra = [];
  const documentosSelecionados = [];
  let totalBytes = 0;
  for (const documentoId of documentos) {
    const grupo = grupos.get(documentoId);
    const bytes = grupo.reduce((n, item) => n + Buffer.byteLength(item.text, "utf8"), 0);
    if (totalBytes + bytes > maxBytes) continue;
    amostra.push(...grupo);
    documentosSelecionados.push(documentoId);
    totalBytes += bytes;
  }
  if (!amostra.length) throw new Error("Nenhum documento completo coube na amostra de treino do tokenizer.");
  return { registros: amostra, documentos: documentosSelecionados, bytes: totalBytes };
}

function codificarParticao(registros, nome, modelo) {
  return registros.map(registro => {
    const tokens = codificarBPE(registro.text, modelo);
    if (!tokens.length || tokens.length > MAX_TOKENS_RECORD) {
      throw new RangeError(nome + ": sequência de tokens vazia ou excessivamente longa.");
    }
    return {
      id: registro.id,
      sourceDocumentId: registro.sourceDocumentId,
      source: registro.source,
      sourceUrl: registro.sourceUrl || "",
      license: registro.license,
      language: registro.language,
      textHash: registro.textHash,
      tokens
    };
  });
}

export function tokenizarCorpusPreparado(pastaEntrada, opcoes = {}) {
  const raiz = path.resolve(String(pastaEntrada || ""));
  if (!pastaEntrada || !fs.existsSync(raiz) || !fs.statSync(raiz).isDirectory()) {
    throw new Error("Informe a pasta de corpus curado existente.");
  }
  const manifestoPath = path.join(raiz, "manifest.json");
  if (!fs.existsSync(manifestoPath)) throw new Error("manifest.json do corpus curado não encontrado.");
  const manifestoOrigem = JSON.parse(fs.readFileSync(manifestoPath, "utf8"));
  if (manifestoOrigem.format !== FORMATO_CORPUS ||
      manifestoOrigem.policy?.requiresLicenseApproval !== true ||
      manifestoOrigem.policy?.requiresPiiReview !== true) {
    throw new Error("O manifesto não confirma as políticas mínimas de curadoria.");
  }

  const arquivos = {
    train: path.join(raiz, "train.jsonl"),
    validation: path.join(raiz, "validation.jsonl"),
    test: path.join(raiz, "test.jsonl")
  };
  let totalEntradaBytes = 0;
  for (const arquivo of Object.values(arquivos)) {
    if (!fs.existsSync(arquivo)) throw new Error("Partição ausente: " + path.basename(arquivo));
    totalEntradaBytes += fs.statSync(arquivo).size;
    if (totalEntradaBytes > MAX_SPLITS_BYTES) throw new RangeError("Partições tokenizáveis excedem 128 MB.");
  }

  const splits = {
    train: validarRegistros(lerJsonl(arquivos.train), "train"),
    validation: validarRegistros(lerJsonl(arquivos.validation), "validation"),
    test: validarRegistros(lerJsonl(arquivos.test), "test")
  };
  validarSeparacao(splits);
  if (!splits.train.length || !splits.validation.length || !splits.test.length) {
    throw new Error("Treino, validação e teste precisam conter ao menos um registro.");
  }

  const seed = String(opcoes.seed || "BACH-BPE-v1").slice(0, 120);
  const maxTrainBytes = inteiroLimitado(
    opcoes.maxTrainBytes, "maxTrainBytes", 1024, MAX_TRAIN_SAMPLE_BYTES, 128 * 1024
  );
  const maxVocab = inteiroLimitado(opcoes.maxVocab, "maxVocab", 260, 1024, 384);
  const minFrequency = inteiroLimitado(opcoes.minFrequency, "minFrequency", 2, 100000, 2);

  // O tokenizer só aprende merges a partir da partição train.
  const amostra = selecionarAmostraTreino(splits.train, maxTrainBytes, seed);
  const modelo = treinarBPE(amostra.registros.map(x => x.text), {
    maxVocab,
    minFrequency,
    maxCorpusBytes: maxTrainBytes
  });
  const serializado = serializarBPE(modelo);
  const tokenizerSha256 = sha256(serializado);

  const tokenized = {
    train: codificarParticao(splits.train, "train", modelo),
    validation: codificarParticao(splits.validation, "validation", modelo),
    test: codificarParticao(splits.test, "test", modelo)
  };

  const estatisticas = {};
  for (const nome of ["train", "validation", "test"]) {
    const registros = tokenized[nome];
    const totalTokens = registros.reduce((n, item) => n + item.tokens.length, 0);
    estatisticas[nome] = {
      records: registros.length,
      documents: new Set(registros.map(x => x.sourceDocumentId)).size,
      tokens: totalTokens,
      averageTokensPerRecord: Number((totalTokens / Math.max(1, registros.length)).toFixed(2))
    };
  }

  const manifesto = {
    format: FORMATO_TOKENS,
    sourceCorpusFormat: FORMATO_CORPUS,
    sourceDatasetSha256: manifestoOrigem.datasetSha256,
    sourceManifestSha256: sha256(fs.readFileSync(manifestoPath)),
    tokenizerVersion: BPE_VERSION,
    tokenizerSha256,
    vocabSize: modelo.vocabSize,
    merges: modelo.merges.length,
    fitSplit: "train",
    seed,
    tokenizerTrainingSample: {
      maxBytes: maxTrainBytes,
      actualBytes: amostra.bytes,
      records: amostra.registros.length,
      documents: amostra.documentos.length,
      documentIds: amostra.documentos
    },
    splits: estatisticas,
    policy: {
      tokenizerFitUsesTrainOnly: true,
      validationUsedOnlyForEncoding: true,
      testUsedOnlyForEncoding: true,
      remoteFetch: false
    }
  };

  return { tokenizer: serializado, splits: tokenized, manifesto };
}

export function salvarCorpusTokenizado(resultado, pastaSaida) {
  if (!resultado?.tokenizer || !resultado?.splits || !resultado?.manifesto) {
    throw new TypeError("Resultado tokenizado inválido.");
  }
  const destino = path.resolve(String(pastaSaida || ""));
  if (!pastaSaida || destino === path.parse(destino).root) {
    throw new Error("Informe uma pasta de saída específica.");
  }
  if (fs.existsSync(destino)) {
    throw new Error("A pasta de saída já existe. Nenhum token foi sobrescrito.");
  }

  const pai = path.dirname(destino);
  fs.mkdirSync(pai, { recursive: true });
  const staging = fs.mkdtempSync(path.join(pai, ".bach-token-stage-"));
  try {
    fs.writeFileSync(path.join(staging, "tokenizer.json"), resultado.tokenizer + "\n", {
      encoding: "utf8", flag: "wx"
    });
    for (const nome of ["train", "validation", "test"]) {
      const conteudo = resultado.splits[nome].map(x => JSON.stringify(x)).join("\n");
      fs.writeFileSync(path.join(staging, nome + ".tokens.jsonl"), conteudo ? conteudo + "\n" : "", {
        encoding: "utf8", flag: "wx"
      });
    }
    fs.writeFileSync(path.join(staging, "tokenized-manifest.json"), JSON.stringify(resultado.manifesto, null, 2) + "\n", {
      encoding: "utf8", flag: "wx"
    });
    fs.renameSync(staging, destino);
    return destino;
  } catch (erro) {
    fs.rmSync(staging, { recursive: true, force: true });
    throw erro;
  }
}

function executarCli() {
  const entrada = process.argv[2], saida = process.argv[3];
  if (!entrada || !saida) {
    console.error("Uso: node scripts/tokenizar_corpus_bach.mjs <pasta_curada> <pasta_saida>");
    process.exitCode = 2;
    return;
  }
  const resultado = tokenizarCorpusPreparado(entrada, {
    seed: process.env.BACH_BPE_SEED,
    maxTrainBytes: process.env.BACH_BPE_SAMPLE_BYTES ? Number(process.env.BACH_BPE_SAMPLE_BYTES) : undefined,
    maxVocab: process.env.BACH_BPE_VOCAB_SIZE ? Number(process.env.BACH_BPE_VOCAB_SIZE) : undefined
  });
  const destino = salvarCorpusTokenizado(resultado, saida);
  console.log("Tokenizer treinado somente na partição train e aplicado às três partições.");
  console.log("Vocabulário: " + resultado.manifesto.vocabSize + " • merges: " + resultado.manifesto.merges);
  console.log("Saída local: " + destino);
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  try { executarCli(); }
  catch (erro) {
    console.error("Falha ao tokenizar corpus: " + (erro?.message || String(erro)));
    process.exitCode = 1;
  }
}
