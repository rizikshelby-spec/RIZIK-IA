import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";

const FORMATO = "bach-corpus-curado-v1";
const MAX_REGISTROS = 100000;
const MAX_TEXTO = 200000;

function hash(valor) {
  return createHash("sha256").update(String(valor), "utf8").digest("hex");
}

function textoNormalizado(texto) {
  return String(texto || "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function urlSegura(valor) {
  if (!valor) return "";
  try {
    const u = new URL(String(valor));
    if (!["https:", "http:"].includes(u.protocol) || u.username || u.password) return null;
    return u.href;
  } catch {
    return null;
  }
}

function detectarDadoSensivel(texto) {
  const s = String(texto || "");
  if (/(?:gh[pousr]_[A-Za-z0-9_]{12,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9_-]{16,}|AIza[0-9A-Za-z_-]{20,}|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----)/i.test(s)) {
    return "possivel_segredo";
  }
  if (/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i.test(s)) return "email";
  if (/(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,3}\)?[\s.-]?)\d{4,5}[\s.-]?\d{4}\b/.test(s)) {
    return "possivel_telefone";
  }
  return null;
}

function validarRegistro(registro, indice) {
  const erros = [];
  if (!registro || typeof registro !== "object" || Array.isArray(registro)) {
    return { valido: false, indice, erros: ["registro_nao_objeto"] };
  }

  const id = String(registro.id || "").trim();
  const sourceDocumentId = String(registro.sourceDocumentId || "").trim();
  const texto = typeof registro.text === "string" ? registro.text.trim() : "";
  const source = String(registro.source || "").trim();
  const license = String(registro.license || "").trim();
  const language = String(registro.language || "").trim();
  const sourceUrl = registro.sourceUrl ? urlSegura(registro.sourceUrl) : "";

  if (!id || id.length > 200) erros.push("id_ausente_ou_invalido");
  if (!sourceDocumentId || sourceDocumentId.length > 200) erros.push("sourceDocumentId_ausente_ou_invalido");
  if (texto.length < 20 || texto.length > MAX_TEXTO) erros.push("texto_vazio_ou_acima_do_limite");
  if (!source || source.length > 300) erros.push("origem_ausente_ou_invalida");
  if (!license || license.length > 100) erros.push("licenca_ausente_ou_invalida");
  if (registro.licenseApproved !== true) erros.push("licenca_nao_aprovada_por_curadoria");
  if (registro.piiReviewed !== true) erros.push("revisao_de_dados_pessoais_nao_confirmada");
  if (language && !/^[a-z]{2,3}(?:-[A-Z]{2})?$/.test(language)) erros.push("idioma_invalido");
  if (registro.sourceUrl && sourceUrl === null) erros.push("url_de_origem_insegura");
  const sensivel = detectarDadoSensivel(texto);
  if (sensivel) erros.push(sensivel);

  if (erros.length) return { valido: false, indice, erros };

  const clean = {
    id,
    sourceDocumentId,
    text: texto,
    source,
    license,
    language: language || "und",
    sourceUrl,
    textHash: hash(textoNormalizado(texto))
  };
  return { valido: true, indice, registro: clean };
}

function dividirDocumentos(documentIds, seed) {
  const ordenados = [...documentIds].sort((a, b) => {
    const ha = hash(seed + ":" + a), hb = hash(seed + ":" + b);
    return ha.localeCompare(hb) || a.localeCompare(b);
  });

  if (ordenados.length < 3) {
    throw new Error("São necessários pelo menos 3 documentos independentes para separar treino, validação e teste.");
  }

  let nTeste = Math.max(1, Math.floor(ordenados.length * 0.1));
  let nValidacao = Math.max(1, Math.floor(ordenados.length * 0.1));
  if (nTeste + nValidacao >= ordenados.length) {
    nTeste = 1;
    nValidacao = 1;
  }

  const nTreino = ordenados.length - nValidacao - nTeste;
  const treino = new Set(ordenados.slice(0, nTreino));
  const validacao = new Set(ordenados.slice(nTreino, nTreino + nValidacao));
  const teste = new Set(ordenados.slice(nTreino + nValidacao));
  return { treino, validacao, teste };
}

export function prepararCorpus(registros, opcoes = {}) {
  if (!Array.isArray(registros)) throw new TypeError("O corpus deve ser uma lista de registros.");
  if (registros.length > MAX_REGISTROS) throw new RangeError("Corpus acima de 100 mil registros.");

  const seed = String(opcoes.seed || "BACH-CORPUS-v1").slice(0, 120);
  const validos = [];
  const rejeitados = [];
  const hashesVistos = new Map();
  let duplicatasRemovidas = 0;

  registros.forEach((registro, indice) => {
    const validacao = validarRegistro(registro, indice);
    if (!validacao.valido) {
      rejeitados.push({ indice, id: String(registro?.id || ""), motivos: validacao.erros });
      return;
    }

    const item = validacao.registro;
    const duplicado = hashesVistos.get(item.textHash);
    if (duplicado) {
      duplicatasRemovidas++;
      rejeitados.push({ indice, id: item.id, motivos: ["duplicata_exata"], duplicateOf: duplicado });
      return;
    }
    hashesVistos.set(item.textHash, item.id);
    validos.push(item);
  });

  const documentoIds = [...new Set(validos.map(x => x.sourceDocumentId))];
  const grupos = dividirDocumentos(documentoIds, seed);
  const splits = { train: [], validation: [], test: [] };

  for (const item of validos) {
    if (grupos.treino.has(item.sourceDocumentId)) splits.train.push(item);
    else if (grupos.validacao.has(item.sourceDocumentId)) splits.validation.push(item);
    else splits.test.push(item);
  }

  const idsPorSplit = {
    train: [...new Set(splits.train.map(x => x.sourceDocumentId))].sort(),
    validation: [...new Set(splits.validation.map(x => x.sourceDocumentId))].sort(),
    test: [...new Set(splits.test.map(x => x.sourceDocumentId))].sort()
  };

  const todos = [
    ...idsPorSplit.train.map(id => "train:" + id),
    ...idsPorSplit.validation.map(id => "validation:" + id),
    ...idsPorSplit.test.map(id => "test:" + id)
  ];
  if (new Set(todos.map(x => x.split(":").slice(1).join(":"))).size !== documentoIds.length) {
    throw new Error("Vazamento detectado: um documento apareceu em mais de uma partição.");
  }

  const hashSplit = split => hash(
    splits[split].map(x => x.textHash + ":" + x.sourceDocumentId).sort().join("\n")
  );
  const manifesto = {
    format: FORMATO,
    seed,
    inputRecords: registros.length,
    acceptedRecords: validos.length,
    rejectedRecords: rejeitados.length,
    duplicatesRemoved: duplicatasRemovidas,
    documents: documentoIds.length,
    splits: {
      train: { records: splits.train.length, documents: idsPorSplit.train.length, sha256: hashSplit("train") },
      validation: { records: splits.validation.length, documents: idsPorSplit.validation.length, sha256: hashSplit("validation") },
      test: { records: splits.test.length, documents: idsPorSplit.test.length, sha256: hashSplit("test") }
    },
    languages: [...new Set(validos.map(x => x.language))].sort(),
    licenses: [...new Set(validos.map(x => x.license))].sort(),
    sourceCount: [...new Set(validos.map(x => x.source))].length,
    datasetSha256: hash(validos.map(x => x.textHash + ":" + x.sourceDocumentId).sort().join("\n")),
    policy: {
      remoteFetch: false,
      requiresLicenseApproval: true,
      requiresPiiReview: true,
      secretAndObviousPiiScan: true,
      splitBySourceDocument: true,
      deduplicateExactText: true
    }
  };

  return { splits, manifesto, rejeitados };
}

export function salvarCorpusPreparado(resultado, pastaSaida) {
  if (!resultado || !resultado.splits || !resultado.manifesto) {
    throw new TypeError("Resultado de curadoria inválido.");
  }
  const destino = path.resolve(String(pastaSaida || ""));
  if (!pastaSaida || destino === path.parse(destino).root) {
    throw new Error("Informe uma pasta de saída específica.");
  }
  fs.mkdirSync(destino, { recursive: true });

  for (const nome of ["train", "validation", "test"]) {
    const conteudo = resultado.splits[nome].map(x => JSON.stringify(x)).join("\n");
    fs.writeFileSync(path.join(destino, nome + ".jsonl"), conteudo ? conteudo + "\n" : "", "utf8");
  }
  fs.writeFileSync(path.join(destino, "manifest.json"), JSON.stringify(resultado.manifesto, null, 2) + "\n", "utf8");
  fs.writeFileSync(path.join(destino, "rejeitados.json"), JSON.stringify(resultado.rejeitados, null, 2) + "\n", "utf8");
  return destino;
}

function lerJsonl(arquivo) {
  const conteudo = fs.readFileSync(arquivo, "utf8");
  return conteudo.split(/\r?\n/).filter(Boolean).map((linha, i) => {
    try { return JSON.parse(linha); }
    catch { throw new Error("JSONL inválido na linha " + (i + 1) + "."); }
  });
}

function executarCli() {
  const entrada = process.argv[2];
  const saida = process.argv[3];
  if (!entrada || !saida) {
    console.error("Uso: node scripts/preparar_corpus_bach.mjs <entrada.jsonl> <pasta_saida>");
    process.exitCode = 2;
    return;
  }
  const resultado = prepararCorpus(lerJsonl(path.resolve(entrada)), { seed: process.env.BACH_CORPUS_SEED });
  const destino = salvarCorpusPreparado(resultado, saida);
  console.log("Curadoria concluída: " + resultado.manifesto.acceptedRecords + " registros aceitos, " +
    resultado.manifesto.rejectedRecords + " rejeitados e " + resultado.manifesto.duplicatesRemoved + " duplicatas removidas.");
  console.log("Partições: treino " + resultado.manifesto.splits.train.records +
    " • validação " + resultado.manifesto.splits.validation.records +
    " • teste " + resultado.manifesto.splits.test.records);
  console.log("Saída local: " + destino);
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  try { executarCli(); }
  catch (erro) {
    console.error("Falha ao preparar corpus: " + (erro?.message || String(erro)));
    process.exitCode = 1;
  }
}
