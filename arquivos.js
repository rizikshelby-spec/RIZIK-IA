/* BACH AI 7.9 — ARQUIVOS 3.3 (IndexedDB + RAG BM25 + Filtro Anti-Lixo no OCR)
 * - Corrige condição de corrida entre sincronizarCacheInicial() e operações recentes de salvar/apagar.
 * - Filtra ruído do Tesseract em fotos comuns (motos, paisagens, pessoas) para não gerar texto aleatório.
 * - Preserva textos/códigos completos no IndexedDB e entrega cópia sem cortes.
 */

const KEY = "bach_arquivos_v1";
const DB_NAME = "bach_rag_db_v1";
const STORE_NAME = "arquivos";
const PROIBIDAS = new Set(["__proto__", "constructor", "prototype"]);

const MAX_TEXTO_BYTES = 5 * 1024 * 1024;
const MAX_IMAGEM_BYTES = 25 * 1024 * 1024;
const MAX_VIDEO_BYTES = 120 * 1024 * 1024;
const MAX_ARQUIVO_CHARS = 500000;
const MAX_ITENS_IDB = 200;

const norm = t => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const normNome = t => norm(t).replace(/[-_./]+/g, " ").replace(/\s+/g, " ").trim();

const STOP_RAG = new Set(
  ("a o as os um uma uns umas de do da dos das em no na nos nas por para pra com sem que e eh se ao aos mais menos como mas foi ser ou ja tambem seu sua seus suas isso isto este esta esse essa sao tem meu minha eu vc voce qual quais quem onde quando porque pq oq").split(" ")
);

const stemPt = w => {
  if (w.length <= 4) return w;
  return w.replace(/(coes|oes|aes)$/, "ao").replace(/(ando|endo|indo|mente)$/, "").replace(/s$/, "");
};

const tokensRag = t => norm(t)
  .split(/[^a-z0-9]+/)
  .filter(w => (w.length >= 2 || /^\d+$/.test(w)) && !STOP_RAG.has(w))
  .map(stemPt);

function wrapCodeFence(code, lang = "txt") {
  const s = String(code || "");
  const runs = s.match(/`{3,}/g) || [];
  const fence = "`".repeat(runs.reduce((m, r) => Math.max(m, r.length), 2) + 1);
  return fence + (lang || "txt") + "\n" + s + "\n" + fence;
}

function limparRotulo(val, fallback, maxLen = 60) {
  const s = String(val || "").replace(/[\x00-\x1f\r\n]/g, " ").trim().slice(0, maxLen);
  if (!s || PROIBIDAS.has(s.toLowerCase())) return fallback;
  return s;
}

function loadLS() {
  try { const a = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(a) ? a : []; }
  catch { return []; }
}

function saveLS(lista) {
  try {
    const compacto = lista.slice(-40).map(x => ({
      id: x.id, nome: x.nome, pasta: x.pasta, tipo: x.tipo,
      texto: String(x.texto || "").slice(0, 4000),
      resumo: String(x.resumo || "").slice(0, 400),
      tamanho: x.tamanho || String(x.texto || "").length, em: x.em
    }));
    localStorage.setItem(KEY, JSON.stringify(compacto));
  } catch (e) { console.warn("LS arquivos:", e); }
}

let cacheMemoria = loadLS();
const idsApagadosLocal = new Set();
let idbDisponivel = false;
let dbPromise = null;

function abrirDB() {
  if (dbPromise) return dbPromise;
  if (typeof indexedDB === "undefined") { dbPromise = Promise.resolve(null); return dbPromise; }
  dbPromise = new Promise(resolve => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME, { keyPath: "id" });
      };
      req.onsuccess = () => { idbDisponivel = true; resolve(req.result); };
      req.onerror = () => resolve(null);
    } catch { resolve(null); }
  });
  return dbPromise;
}

async function idbPut(item) {
  const db = await abrirDB();
  if (!db) return;
  return new Promise(resolve => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(item);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch { resolve(false); }
  });
}

async function idbDelete(id) {
  const db = await abrirDB();
  if (!db) return;
  return new Promise(resolve => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch { resolve(false); }
  });
}

function escolherMelhorCopia(a, b) {
  if (!a) return b;
  if (!b) return a;
  const lenA = String(a.texto || "").length;
  const lenB = String(b.texto || "").length;
  const textoMelhor = lenA >= lenB ? a.texto : b.texto;
  return { ...a, ...b, texto: textoMelhor, pasta: b.pasta || a.pasta };
}

async function sincronizarCacheInicial() {
  const db = await abrirDB();
  if (!db) return;
  try {
    const itensIdb = await new Promise(resolve => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
      req.onerror = () => resolve([]);
    });

    const mapa = new Map();
    const adicionar = lista => {
      for (const x of lista) {
        if (!x?.id || idsApagadosLocal.has(x.id)) continue;
        mapa.set(x.id, escolherMelhorCopia(mapa.get(x.id), x));
      }
    };

    adicionar(loadLS());
    adicionar(itensIdb);
    adicionar(cacheMemoria);

    const mesclado = [...mapa.values()].sort((a, b) => (a.em || 0) - (b.em || 0)).slice(-MAX_ITENS_IDB);
    cacheMemoria = mesclado;
    saveLS(mesclado);

    const idsIdb = new Set(itensIdb.map(x => x.id));
    for (const item of mesclado) {
      if (!idsIdb.has(item.id)) idbPut(item);
    }
    for (const id of idsApagadosLocal) idbDelete(id);
  } catch (e) { console.warn("IDB sync:", e); }
}

sincronizarCacheInicial();

function obterTodos() {
  const ls = loadLS();
  if (ls.length) {
    const mapaLs = new Map(ls.map(x => [x.id, x]));
    cacheMemoria = cacheMemoria
      .filter(item => item?.id && !idsApagadosLocal.has(item.id))
      .map(item => {
        const l = mapaLs.get(item.id);
        return l && l.pasta !== item.pasta ? { ...item, pasta: l.pasta } : item;
      });
  }
  return cacheMemoria;
}

function nomeAuto(texto) {
  const c = (String(texto).match(/\/\*([\s\S]*?)\*\//) || [])[1] || texto;
  const n = c.replace(/[^\p{L}\p{N}\s]/gu, " ").trim().split(/\s+/).slice(0, 4).join("-").toLowerCase();
  const limpo = (n || "arquivo").slice(0, 32);
  return PROIBIDAS.has(limpo) ? "arquivo" : limpo;
}

function salvar({ nome, pasta, texto = "", resumo = "", tipo = "texto" }) {
  const lista = [...obterTodos()];
  let n = limparRotulo(nome, nomeAuto(texto), 60), base = n, i = 2;
  while (lista.some(x => norm(x.nome) === norm(n))) n = base + "-" + i++;
  const pastaSegura = limparRotulo(pasta, "Textos", 60);
  const textoCheio = String(texto || "").slice(0, MAX_ARQUIVO_CHARS);

  const item = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
    nome: n, pasta: pastaSegura, tipo: limparRotulo(tipo, "texto", 20),
    texto: textoCheio, resumo: String(resumo || "").slice(0, 500),
    tamanho: textoCheio.length, em: Date.now()
  };

  lista.push(item);
  while (lista.length > MAX_ITENS_IDB) {
    const rem = lista.shift();
    if (rem?.id) {
      idsApagadosLocal.add(rem.id);
      idbDelete(rem.id);
    }
  }
  cacheMemoria = lista;
  saveLS(lista);
  idbPut(item);
  return item;
}

function achar(termo) {
  const t = normNome(termo);
  if (!t) return null;
  const lista = obterTodos();
  return lista.find(x => normNome(x.nome) === t) ||
    lista.find(x => normNome(x.nome).includes(t)) ||
    lista.find(x => t.includes(normNome(x.nome)));
}

function obterTextoCompleto(nome) {
  const a = achar(nome);
  return a ? (a.texto || a.resumo || "") : null;
}

function listar() {
  const lista = obterTodos();
  if (!lista.length) return "📁 Você ainda não tem arquivos. Cole um texto grande ou use o botão + para anexar.";
  const pastas = Object.create(null);
  for (const a of lista) {
    const p = limparRotulo(a?.pasta, "Textos", 60);
    if (!pastas[p]) pastas[p] = [];
    pastas[p].push(a);
  }
  let out = "📁 MEUS ARQUIVOS (" + lista.length + (idbDisponivel ? " • IndexedDB ativo" : "") + ")";
  for (const p of Object.keys(pastas)) {
    const itens = pastas[p];
    out += "\n\n📂 " + p + " (" + itens.length + ")";
    for (const a of itens) {
      const kb = a.tamanho ? " (" + Math.max(1, Math.round(a.tamanho / 1024)) + " KB)" : "";
      out += "\n  • " + a.nome + kb;
    }
  }
  return out + "\n\nVocê pode pedir: “abra o arquivo nome”, “procure nos arquivos por palavra” ou “pesquise nos meus arquivos sobre assunto”.";
}

function quebrarEmTrechos(texto, tam = 520, overlap = 100) {
  const s = String(texto || "").trim();
  if (!s) return [];
  if (s.length <= tam) return [s];
  const blocos = [];
  let pos = 0;
  while (pos < s.length && blocos.length < 180) {
    let fim = Math.min(s.length, pos + tam);
    if (fim < s.length) {
      const quebra = Math.max(s.lastIndexOf("\n", fim), s.lastIndexOf(". ", fim));
      if (quebra > pos + 180) fim = quebra + 1;
    }
    const trecho = s.slice(pos, fim).trim();
    if (trecho) blocos.push(trecho);
    if (fim >= s.length) break;
    pos = Math.max(pos + 120, fim - overlap);
  }
  return blocos;
}

function buscarRAG(pergunta, limite = 3) {
  const consulta = String(pergunta || "").trim();
  const qTokens = tokensRag(consulta);
  if (!qTokens.length) return [];

  const qSet = new Set(qTokens);
  const fraseConsulta = norm(consulta).replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
  const maxResultados = Math.max(1, Math.min(10, Math.trunc(Number(limite) || 3)));
  const lista = obterTodos();
  const docs = [];

  for (const arq of lista) {
    const fonte = String(arq.texto || arq.resumo || "");
    if (!fonte.trim()) continue;
    const trechos = quebrarEmTrechos(fonte);
    const nomeToks = new Set(tokensRag(arq.nome));

    trechos.forEach((trecho, idx) => {
      const toks = tokensRag(trecho);
      if (!toks.length) return;
      const tf = Object.create(null);
      for (const w of toks) tf[w] = (tf[w] || 0) + 1;
      docs.push({
        documentoId: String(arq.id || ""),
        arquivo: limparRotulo(arq.nome, "arquivo", 60),
        pasta: limparRotulo(arq.pasta, "Textos", 60),
        tipo: limparRotulo(arq.tipo, "texto", 20),
        documentoEm: Number.isFinite(arq.em) ? arq.em : null,
        trecho,
        indiceTrecho: idx,
        totalTrechos: trechos.length,
        toks,
        len: toks.length,
        tf,
        nomeToks
      });
    });
  }
  if (!docs.length) return [];

  const N = docs.length;
  const avgLen = docs.reduce((a, d) => a + d.len, 0) / N || 1;
  const df = Object.create(null);
  for (const w of qSet) {
    let c = 0;
    for (const d of docs) if (d.tf[w] || d.nomeToks.has(w)) c++;
    df[w] = c;
  }

  const k1 = 1.4, b = 0.75;
  const ranqueado = [];
  for (const d of docs) {
    let score = 0, acertos = 0;
    const termosEncontrados = [];
    for (const w of qSet) {
      const f = (d.tf[w] || 0) + (d.nomeToks.has(w) ? 1.5 : 0);
      if (!f) continue;
      acertos++;
      termosEncontrados.push(w);
      const idf = Math.log(1 + (N - df[w] + 0.5) / (df[w] + 0.5));
      score += idf * ((f * (k1 + 1)) / (f + k1 * (1 - b + b * (d.len / avgLen))));
    }

    if (!(qSet.size === 1 || acertos >= Math.min(2, qSet.size))) continue;
    if (score <= 0) continue;

    const trechoNorm = norm(d.trecho).replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
    const nomeNorm = norm(d.arquivo).replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
    const correspondenciaExata = fraseConsulta.length >= 8 &&
      (trechoNorm.includes(fraseConsulta) || nomeNorm.includes(fraseConsulta));
    const bonusFrase = correspondenciaExata ? 1.5 : 0;
    const cobertura = Number((acertos / qSet.size).toFixed(2));

    ranqueado.push({
      id: d.documentoId,
      origem: "arquivo_local",
      arquivo: d.arquivo,
      pasta: d.pasta,
      tipo: d.tipo,
      documentoEm: d.documentoEm,
      indiceTrecho: d.indiceTrecho,
      totalTrechos: d.totalTrechos,
      trecho: d.trecho,
      score: Number((score + bonusFrase).toFixed(2)),
      scoreBm25: Number(score.toFixed(2)),
      acertos,
      cobertura,
      correspondenciaExata,
      termosEncontrados
    });
  }

  ranqueado.sort((a, b2) =>
    b2.score - a.score ||
    b2.cobertura - a.cobertura ||
    a.indiceTrecho - b2.indiceTrecho
  );

  // Chunks sobrepostos do mesmo documento não devem ocupar todos os primeiros resultados.
  const selecionados = [];
  for (const item of ranqueado) {
    const tokensItem = new Set(tokensRag(item.trecho));
    const duplicado = selecionados.some(anterior => {
      if (anterior.id !== item.id) return false;
      const tokensAnterior = new Set(tokensRag(anterior.trecho));
      const intersecao = [...tokensItem].filter(w => tokensAnterior.has(w)).length;
      const uniao = new Set([...tokensItem, ...tokensAnterior]).size || 1;
      return intersecao / uniao >= 0.82;
    });
    if (duplicado) continue;
    selecionados.push(item);
    if (selecionados.length >= maxResultados) break;
  }

  return selecionados;
}
function detectarLang(a) {
  const n = String(a.nome || "").toLowerCase();
  if (/\.html?$/.test(n) || /^\s*<!doctype\s+html|<html\b/i.test(a.texto || "")) return "html";
  if (/\.css$/.test(n)) return "css";
  if (/\.py$/.test(n)) return "py";
  if (/\.json$/.test(n)) return "json";
  if (/\.js$/.test(n) || /Códigos/i.test(a.pasta || "")) return "js";
  return "txt";
}

function comando(texto) {
  const t = String(texto || "").trim();

  // Linguagem natural: os comandos antigos permanecem apenas como compatibilidade.
  if (/^(?:meus arquivos|mostrar meus arquivos|mostre meus arquivos|listar meus arquivos|quais arquivos eu tenho)$/i.test(t)) return listar();

  let natural = t.match(/^(?:abra|abrir|mostre|mostrar|leia|ler|ver)\s+(?:o\s+)?arquivo\s+(.+)$/i);
  if (natural) {
    const a = achar(natural[1]);
    if (!a) return "Não encontrei o arquivo “" + natural[1] + "”. Peça para listar seus arquivos e confira o nome.";
    const conteudo = a.texto || a.resumo || "";
    return "📄 **" + a.nome + "** (" + a.pasta + " • " + conteudo.length + " caracteres completos)\n\n" + wrapCodeFence(conteudo, detectarLang(a));
  }

  natural = t.match(/^(?:apague|exclua|delete|remova)\s+(?:o\s+)?arquivo\s+(.+)$/i);
  if (natural) {
    const a = achar(natural[1]);
    if (!a) return "Não encontrei o arquivo “" + natural[1] + "”.";
    idsApagadosLocal.add(a.id);
    cacheMemoria = obterTodos().filter(x => x.id !== a.id);
    saveLS(cacheMemoria); idbDelete(a.id);
    return "🗑️ Arquivo removido: " + a.nome;
  }

  natural = t.match(/^(?:pesquise|procure|busque)\s+(?:nos|em)\s+(?:meus\s+)?arquivos?\s+(?:sobre|por|a respeito de)\s+(.+)$/i);
  if (natural) {
    const hits = buscarRAG(natural[1], 3);
    if (!hits.length) return "Não encontrei trechos relacionados a “" + natural[1] + "” nos seus arquivos.";
    return "📚 **Encontrei estes trechos nos seus arquivos:**\n\n" + hits.map((h, i) =>
      (i + 1) + ". **" + h.pasta + "/" + h.arquivo + "** (relevância BM25: " + h.scoreBm25 + ")\n“" + h.trecho.slice(0, 480) + "”"
    ).join("\n\n") + "\n\nEsses trechos são evidências dos seus documentos, não uma verificação independente.";
  }

  natural = t.match(/^(?:procure|busque|encontre)\s+(?:nos|em)\s+(?:meus\s+)?arquivos?\s+(?:a\s+palavra\s+)?(.+)$/i);
  if (natural) {
    const q = norm(natural[1]);
    const encontrados = obterTodos().filter(x => norm(x.nome + " " + x.texto + " " + x.resumo).includes(q));
    return encontrados.length ? "🔎 Encontrei em " + encontrados.length + " arquivo(s):\n• " + encontrados.map(x => x.pasta + "/" + x.nome).join("\n• ") : "Não encontrei “" + natural[1] + "” nos seus arquivos.";
  }
  if (/^(\/arquivos|meus arquivos)$/i.test(t)) return listar();
  if (/^\/abrir\s*$/i.test(t)) return "Diga: “abra o arquivo” seguido do nome que deseja abrir.";
  let m = t.match(/^\/abrir\s+(.+)$/i);
  if (m) {
    const a = achar(m[1]);
    if (!a) return "Não encontrei esse arquivo. Peça “mostre meus arquivos” para conferir os nomes.";
    const conteudo = a.texto || a.resumo || "";
    return "📄 **" + a.nome + "** (" + a.pasta + " • " + conteudo.length + " caracteres completos)\n\n" + wrapCodeFence(conteudo, detectarLang(a));
  }
  if (/^\/(apagar|excluir)\s*$/i.test(t)) return "Diga “apague o arquivo” seguido do nome que deseja remover.";
  m = t.match(/^\/(?:apagar|excluir)\s+(.+)$/i);
  if (m) {
    const q = m[1].trim(), a = achar(q);
    if (!a) return "Não achei “" + q + "”. Peça “mostre meus arquivos” para conferir os nomes.";
    idsApagadosLocal.add(a.id);
    cacheMemoria = obterTodos().filter(x => x.id !== a.id);
    saveLS(cacheMemoria); idbDelete(a.id);
    return "🗑️ Apaguei: " + a.nome;
  }
  if (/^\/buscar\s*$/i.test(t)) return "Diga “procure nos meus arquivos por” seguido da palavra desejada.";
  m = t.match(/^\/buscar\s+(.+)$/i);
  if (m) {
    const q = norm(m[1]);
    const r = obterTodos().filter(x => norm(x.nome + " " + x.texto + " " + x.resumo).includes(q));
    return r.length ? "🔎 Achei em " + r.length + " arquivo(s):\n• " + r.map(x => x.pasta + "/" + x.nome).join("\n• ") : "Não achei “" + m[1] + "” nos seus arquivos.";
  }
  if (/^\/rag\s*$/i.test(t)) return "🔎 Peça “pesquise nos meus arquivos sobre…” para buscar por significado nos documentos salvos.";
  m = t.match(/^\/rag\s+([\s\S]+)$/i);
  if (m) {
    const hits = buscarRAG(m[1], 3);
    if (!hits.length) return "🔎 Não encontrei trechos relacionados a “" + m[1].trim() + "” nos seus arquivos.";
    return "📚 **Evidências recuperadas dos seus arquivos (RAG local):**\n\n" +
      hits.map((h, i) => {
        const data = Number.isFinite(h.documentoEm) ? new Date(h.documentoEm).toLocaleDateString("pt-BR") : "data não registrada";
        const cobertura = Math.round((h.cobertura || 0) * 100);
        const termos = Array.isArray(h.termosEncontrados) ? h.termosEncontrados.join(", ") : "";
        return (i + 1) + ". **Fonte local: " + h.pasta + "/" + h.arquivo + "**" +
          " (tipo " + h.tipo + " • " + data + " • trecho " + (h.indiceTrecho + 1) + "/" + h.totalTrechos + ")" +
          "\n   Relevância BM25: " + h.scoreBm25 + " • cobertura dos termos: " + cobertura + "%" +
          (h.correspondenciaExata ? " • frase exata encontrada" : "") +
          (termos ? "\n   Termos encontrados: " + termos : "") +
          "\n“" + h.trecho.slice(0, 480) + "”";
      }).join("\n\n") +
      "\n\nEsses são trechos de evidência recuperados, não uma resposta final nem uma verificação independente do conteúdo do documento.";
  }
  return null;
}

/* ---------- Análise visual e filtro anti-ruído no OCR ---------- */

function nomeCor(r, g, b) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, l = (mx + mn) / 510;
  if (d < 24) return l > 0.8 ? "branco" : l < 0.2 ? "preto" : "cinza";
  let h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h *= 60;
  return h < 20 || h >= 340 ? "vermelho" : h < 45 ? "laranja" : h < 70 ? "amarelo" : h < 165 ? "verde" : h < 200 ? "ciano" : h < 260 ? "azul" : h < 300 ? "roxo" : "rosa";
}

function analisarCores(fonte, w, h) {
  if (!w || !h) return "Não foi possível ler o quadro da imagem.";
  const c = document.createElement("canvas");
  c.width = 48; c.height = Math.max(1, Math.round(48 * h / w));
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(fonte, 0, 0, c.width, c.height);
  const d = ctx.getImageData(0, 0, c.width, c.height).data, cont = {};
  let lum = 0, n = 0;
  for (let i = 0; i < d.length; i += 4) {
    const k = nomeCor(d[i], d[i + 1], d[i + 2]);
    cont[k] = (cont[k] || 0) + 1;
    lum += d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114; n++;
  }
  const top = Object.entries(cont).sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x[0]);
  const b = lum / (n || 1);
  return "Tons predominantes: " + top.join(", ") + ". Iluminação " + (b > 170 ? "clara" : b < 95 ? "escura" : "equilibrada") + ".";
}

function prepararParaOCR(fonte, w, h) {
  const c = document.createElement("canvas");
  const maxDim = Math.max(w, h);
  let escala = 1;
  if (maxDim < 1000) escala = Math.min(2, 1200 / Math.max(1, maxDim));
  else if (maxDim > 1700) escala = 1700 / maxDim;
  c.width = Math.max(1, Math.round(w * escala));
  c.height = Math.max(1, Math.round(h * escala));
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
  ctx.drawImage(fonte, 0, 0, c.width, c.height);

  const imgData = ctx.getImageData(0, 0, c.width, c.height), d = imgData.data;
  let somaLum = 0;
  for (let i = 0; i < d.length; i += 4) somaLum += d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
  const ehEscura = (somaLum / Math.max(1, d.length / 4)) < 125;

  for (let i = 0; i < d.length; i += 4) {
    let g = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
    if (ehEscura) g = 255 - g;
    g = Math.max(0, Math.min(255, (g - 128) * 1.45 + 128));
    d[i] = d[i + 1] = d[i + 2] = g;
  }
  ctx.putImageData(imgData, 0, 0);
  return { dataUrl: c.toDataURL("image/png"), modoEscuro: ehEscura };
}

function ehPalavraRealOCR(tok) {
  const limpo = tok.replace(/[^a-zA-ZÀ-ÿ]/g, "");
  if (limpo.length < 3) return false;
  if (!/[aeiouáàâãéêíóôõúü]/i.test(limpo)) return false;
  if (/^[A-ZÀ-Ÿ]{3,}$/.test(limpo) && limpo.length <= 4 && !/^(SIM|NAO|NÃO|BOM|BOA|DIA|SOL|LUA|PAZ|MAR|COR|VER|TER|SER|DAR|ANO|MES|DIA|SEM|COM|POR|QUE|OLA|OLÁ|PIX|CPF|CEP|DNA|API|USB|LED|DVD|GPS|PDF|JPG|PNG|HTML|CSS|JSON|HTTP)$/.test(limpo)) {
    return false;
  }
  return true;
}

function limparTextoOCR(bruto, confidence = 100) {
  const original = String(bruto || "").replace(/\r/g, "");
  const linhasOriginais = original.split("\n");
  const sinaisCodigo = [
    /\b(?:const|let|var|function|class|return|import|export|async|await|def|print)\b/.test(original),
    /=>|===|!==|\+\+|--|[{};]/.test(original),
    /<\/?[a-z][^>]*>/i.test(original),
    /\b(?:console\.log|document\.|addEventListener|def\s+\w+|SELECT\s+.+\s+FROM)\b/i.test(original)
  ].filter(Boolean).length;
  const pareceCodigo = sinaisCodigo >= 2 && linhasOriginais.length >= 2;
  if (pareceCodigo) {
    if (Number.isFinite(confidence) && confidence < 38) return "";
    // Em código, pontuação, indentação e quebras de linha fazem parte da sintaxe.
    // Não aplicar o filtro anti-ruído de texto comum, que apagaria chaves e operadores.
    const preservado = linhasOriginais.map(l => l.replace(/[ \t]+$/g, "")).join("\n").trim();
    return preservado.length >= 8 ? preservado.slice(0, MAX_ARQUIVO_CHARS) : "";
  }
  if (Number.isFinite(confidence) && confidence < 52) return "";
  const linhas = original
    .split("\n")
    .map(l => l.replace(/[ \t]+/g, " ").trim())
    .filter(l => {
      if (l.length < 3) return false;
      const alnum = (l.match(/[A-Za-zÀ-ÿ0-9]/g) || []).length;
      const lixoSimb = (l.match(/[&><=\/|*#@~^;:«»]/g) || []).length;
      if (alnum < 3 || alnum / l.length < 0.55 || lixoSimb / l.length > 0.16) return false;
      const toks = l.split(/\s+/).filter(Boolean);
      const curtos = toks.filter(t => t.replace(/[^a-zA-ZÀ-ÿ0-9]/g, "").length <= 2).length;
      if (toks.length >= 3 && curtos / toks.length > 0.6) return false;
      const reais = toks.filter(ehPalavraRealOCR).length;
      return reais >= 1 || /\b\d{3,}\b/.test(l);
    });

  const texto = linhas.join("\n").trim();
  if (texto.length < 6) return "";
  const palavrasReais = texto.split(/\s+/).filter(ehPalavraRealOCR).length;
  if (palavrasReais < 2 && !/\b[A-Z]{2,4}[-\s]?\d{3,4}\b/.test(texto)) return "";
  return texto;
}

async function rodarOCR(fonte, w, h) {
  if (!window.Tesseract || typeof window.Tesseract.recognize !== "function") return "";
  try {
    const prep = prepararParaOCR(fonte, w, h);
    const r = await Promise.race([
      window.Tesseract.recognize(prep.dataUrl, "por", { logger: () => {} }),
      new Promise((_, rej) => setTimeout(() => rej(new Error("tempo esgotado")), 35000))
    ]);
    return limparTextoOCR(r?.data?.text || "", r?.data?.confidence);
  } catch (e) { console.warn("OCR falhou:", e); return ""; }
}

const fmt = s => !Number.isFinite(s) || s <= 0 ? "desconhecida"
  : s >= 3600 ? Math.floor(s / 3600) + "h " + Math.floor(s % 3600 / 60) + "min"
  : s >= 60 ? Math.floor(s / 60) + "min " + Math.round(s % 60) + "s"
  : s.toFixed(1) + "s";

const orient = (w, h) => !w || !h ? "indefinida" : w > h * 1.1 ? "paisagem (horizontal)" : h > w * 1.1 ? "retrato (vertical)" : "quadrada";

function esperar(el, ev, ms) {
  return new Promise((ok, no) => {
    const t = setTimeout(() => no(new Error("tempo esgotado")), ms);
    el.addEventListener(ev, () => { clearTimeout(t); ok(); }, { once: true });
    el.addEventListener("error", () => { clearTimeout(t); no(new Error("formato não suportado")); }, { once: true });
  });
}

async function lerMidia(file, passo = () => {}) {
  const kb = Math.max(1, Math.round(file.size / 1024));
  const ext = (file.name.split(".").pop() || "").toLowerCase();
  const TEXTOS = ["txt", "md", "js", "html", "css", "json", "csv", "py", "xml", "log", "ts", "java", "c", "cpp", "sql", "yml", "yaml", "svg"];

  if (file.type === "image/svg+xml" || ext === "svg") {
    if (file.size > MAX_TEXTO_BYTES) throw new Error("Arquivo SVG grande demais (limite de 5 MB).");
    passo("📄 Lendo SVG como código-fonte...");
    return { tipo: "texto", texto: (await file.text()).slice(0, MAX_ARQUIVO_CHARS) };
  }

  if (file.type.startsWith("image/")) {
    if (file.size > MAX_IMAGEM_BYTES) throw new Error("Imagem grande demais (limite de 25 MB).");
    passo("🖼️ Carregando e analisando a imagem...");
    const url = URL.createObjectURL(file);
    const img = new Image(); img.src = url;
    try { await esperar(img, "load", 15000); }
    catch (e) { URL.revokeObjectURL(url); throw e; }

    const w = img.naturalWidth, h = img.naturalHeight;
    passo("🎨 Analisando cores e iluminação...");
    const infoCor = analisarCores(img, w, h);

    passo("🔎 Procurando texto legível na imagem...");
    const textoLido = await rodarOCR(img, w, h);
    const temTexto = textoLido.length > 5;

    return {
      tipo: "imagem", pasta: "Imagens", preview: { url, kind: "img" },
      resumo: "🖼️ Imagem " + w + "×" + h + " (" + orient(w, h) + "), " + kb + " KB.\n" + infoCor +
        (temTexto
          ? "\n\n📝 Texto encontrado na imagem:\n“" + textoLido.slice(0, 1500) + (textoLido.length > 1500 ? "…" : "") + "”"
          : "\n\nℹ️ Não detectei texto legível nessa imagem (apenas elementos visuais).")
    };
  }

  if (file.type.startsWith("video/")) {
    if (file.size > MAX_VIDEO_BYTES) throw new Error("Vídeo grande demais (limite de 120 MB).");
    passo("🎬 Abrindo o vídeo...");
    const url = URL.createObjectURL(file);
    const v = document.createElement("video");
    v.muted = true; v.playsInline = true; v.preload = "auto"; v.src = url;
    try { await esperar(v, "loadeddata", 15000); }
    catch { try { await esperar(v, "loadedmetadata", 5000); } catch (e) { URL.revokeObjectURL(url); throw e; } }

    const w = v.videoWidth || 0, h = v.videoHeight || 0;
    let cores = "", textoFrame = "";
    if (w > 0 && h > 0) {
      try {
        passo("🎞️ Analisando quadros do vídeo...");
        if (Number.isFinite(v.duration) && v.duration > 1.5) {
          v.currentTime = Math.min(1.5, v.duration / 2);
          await Promise.race([new Promise(ok => v.addEventListener("seeked", ok, { once: true })), new Promise(ok => setTimeout(ok, 3500))]);
        }
        cores = "\n" + analisarCores(v, w, h);
        textoFrame = await rodarOCR(v, w, h);
      } catch (e) { console.warn("Frame de vídeo:", e); }
    }

    return {
      tipo: "video", pasta: "Vídeos", preview: { url, kind: "video" },
      resumo: "🎬 Vídeo " + (w && h ? w + "×" + h + " (" + orient(w, h) + "), " : "") +
        "duração " + fmt(v.duration) + ", " + (kb > 1024 ? (kb / 1024).toFixed(1) + " MB" : kb + " KB") + "." +
        cores + (textoFrame.length > 5 ? "\n\n📝 Texto visível no vídeo:\n“" + textoFrame.slice(0, 800) + "”" : "")
    };
  }

  if (file.type.startsWith("text/") || TEXTOS.includes(ext)) {
    if (file.size > MAX_TEXTO_BYTES) throw new Error("Arquivo de texto grande demais (limite de 5 MB).");
    passo("📄 Lendo o texto do arquivo...");
    return { tipo: "texto", texto: (await file.text()).slice(0, MAX_ARQUIVO_CHARS) };
  }

  throw new Error("Esse formato (" + (ext || file.type || "desconhecido") + ") eu ainda não leio.");
}

export const Arquivos = { salvar, comando, listar, lerMidia, buscarRAG, obterTextoCompleto, total: () => obterTodos().length };
