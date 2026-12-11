/* BACH AI 7.8 — MÓDULO DE AUTO-REPARO & APRENDIZADO AUTÔNOMO (Módulo 50)
 * Lê erros após pesquisas e mensagens, entende a causa, corrige a consulta/diálogo,
 * reprocessa sem apagar nada que já funcione bem e acumula novos conhecimentos.
 */

import { RizikBrain } from "./brain.js?v=78";

const K_REPARO = "bach_autoreparo_v1";
const K_REPARO_BKP = "bach_autoreparo_bkp_v1";
const MAX_MEM_ITEMS = 180;
const MAX_LOGS = 80;

const GIRIAS_EXTRA = {
  vc: "voce", vce: "voce", vcs: "voces",
  oq: "o que", oqe: "o que", oque: "o que",
  pq: "porque", pk: "porque", prq: "porque",
  qm: "quem", kd: "cade", qnd: "quando", qdo: "quando",
  tb: "tambem", tbm: "tambem", tmb: "tambem",
  hj: "hoje", agr: "agora", dps: "depois", ontm: "ontem", amnh: "amanha",
  mt: "muito", mto: "muito", mta: "muita", muinto: "muito",
  blz: "beleza", vlw: "valeu", obg: "obrigado", obgd: "obrigado", obgda: "obrigada",
  pf: "por favor", pfv: "por favor", pfvr: "por favor",
  msg: "mensagem", cel: "celular", celukar: "celular", pc: "computador",
  net: "internet", zap: "whatsapp", wpp: "whatsapp", yt: "youtube",
  msc: "musica", vid: "video", img: "imagem",
  pra: "para", pro: "para o", oara: "para",
  ta: "esta", to: "estou", tou: "estou", tava: "estava",
  nao: "nao", nn: "nao", naum: "nao", ss: "sim",
  tdbem: "tudo bem", tudobem: "tudo bem", boanoite: "boa noite", bomdia: "bom dia", boatarde: "boa tarde",
  comorar: "comprar", melho: "melhor", atualisado: "atualizado",
  peneu: "pneu", caburador: "carburador", fletando: "flertando",
  abaixa: "baixar", abaixar: "baixar", abaixo: "baixar",
  pisodios: "episodios", aviao: "aviao", precos: "precos"
};

const PALAVRAS_BUSCA_BASE = [
  "programacao", "javascript", "python", "html", "css", "termux", "github", "youtube",
  "internet", "energia", "planeta", "planetas", "sistema", "solar", "universo", "historia",
  "geografia", "portugues", "matematica", "ciencias", "fisica", "quimica", "biologia",
  "saude", "remedio", "sintomas", "fratura", "luxacao", "geladeira", "celular", "computador",
  "notebook", "mecanica", "carburador", "borracharia", "oficina", "viagem", "roteiro",
  "receita", "receitas", "comida", "comidas", "strogonoff", "lamen", "miojo", "arroz",
  "filme", "filmes", "serie", "series", "anime", "animes", "musica", "musicas",
  "inteligencia", "artificial", "algoritmo", "seguranca", "criptografia", "banco", "dados",
  "economia", "dinheiro", "investimento", "direito", "consumidor", "trabalho", "emprego",
  "futebol", "brasileirao", "clima", "previsao", "temperatura", "traducao", "dicionario"
];

const RUIDO_CONSULTA = new Set([
  "por", "favor", "pfv", "pf", "pra", "mim", "para", "sobre", "a", "o", "as", "os",
  "um", "uma", "uns", "umas", "de", "do", "da", "dos", "das", "em", "no", "na",
  "nos", "nas", "me", "fale", "fala", "conta", "conte", "diga", "diz", "explica",
  "explique", "pesquisa", "pesquise", "pesquisar", "procura", "procure", "procurar",
  "busca", "busque", "buscar", "voce", "vc", "sabe", "consegue", "pode", "poderia",
  "quero", "queria", "gostaria", "saber", "ver", "entender", "bach", "ai", "aqui"
]);

const RESPOSTAS_SABIAS_APOIO = [
  "Percebi uma pequena lacuna nessa busca, mas já registrei o padrão para melhorar. Me diga o tema central em 2 ou 3 palavras (ex.: `história da internet` ou `preço de geladeira`) que eu vou direto ao ponto!",
  "Ainda estou refinando meu entendimento sobre essa frase específica. Se quiser, me diga qual é o assunto principal ou como posso te ajudar nisso — assim também já aprendo para as próximas vezes."
];

function norm(t) {
  return String(t || "").toLowerCase().normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function ehSensivel(texto) {
  const s = String(texto || "").trim();
  const reCmd = /^\/(?:adm|admsenha|gerarhash|ghconfig|chave|erroremoto)\b/i;
  const reTok = /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9_]{12,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9_-]{16,}|AIza[0-9A-Za-z\-_]{20,}\b/;
  return reCmd.test(s) || reTok.test(s) || /@rizik2442/i.test(s);
}

function estadoPadrao() {
  return {
    versao: 1,
    correcoesTexto: {},
    conhecimentosAprendidos: {},
    logReparos: [],
    totalCorrigidos: 0
  };
}

function carregarMemoria() {
  try {
    const raw = JSON.parse(localStorage.getItem(K_REPARO) || "null");
    if (raw && typeof raw === "object" && !Array.isArray(raw)) {
      return {
        versao: 1,
        correcoesTexto: raw.correcoesTexto && typeof raw.correcoesTexto === "object" && !Array.isArray(raw.correcoesTexto) ? raw.correcoesTexto : {},
        conhecimentosAprendidos: raw.conhecimentosAprendidos && typeof raw.conhecimentosAprendidos === "object" && !Array.isArray(raw.conhecimentosAprendidos) ? raw.conhecimentosAprendidos : {},
        logReparos: Array.isArray(raw.logReparos) ? raw.logReparos : [],
        totalCorrigidos: Number.isFinite(raw.totalCorrigidos) ? raw.totalCorrigidos : 0
      };
    }
  } catch {}
  return estadoPadrao();
}

let mem = carregarMemoria();

function salvarMemoriaSegura() {
  try {
    const atual = localStorage.getItem(K_REPARO);
    if (atual) localStorage.setItem(K_REPARO_BKP, atual);
    localStorage.setItem(K_REPARO, JSON.stringify({
      ...mem,
      logReparos: mem.logReparos.slice(-MAX_LOGS)
    }));
  } catch {}
}

function dist(a, b) {
  const m = a.length, n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[n];
}

function limparEntradaPreservandoLinks(raw) {
  const s = String(raw || "").trim();
  if (!s || s.startsWith("/") || s.length > 500) return s;
  const links = [];
  const mask = s.replace(/https?:\/\/\S+/gi, u => {
    const idx = links.length;
    links.push(u);
    return "__URL" + idx + "__";
  });

  const reduzido = mask
    .replace(/([a-zA-ZÀ-ÿ])\1{2,}/g, "$1$1")
    .replace(/\s+/g, " ")
    .trim();

  return reduzido.replace(/__URL(\d+)__/g, (_, i) => links[Number(i)] || "");
}

function corrigirPalavras(texto) {
  const tokens = norm(texto).split(" ").filter(Boolean);
  const corrigidos = [];

  for (const w of tokens) {
    if (Object.hasOwn(mem.correcoesTexto, w)) {
      corrigidos.push(mem.correcoesTexto[w]);
      continue;
    }
    if (Object.hasOwn(GIRIAS_EXTRA, w)) {
      corrigidos.push(GIRIAS_EXTRA[w]);
      continue;
    }
    if (w.length >= 5 && !PALAVRAS_BUSCA_BASE.includes(w)) {
      let melhor = w, bd = 2;
      for (const cand of PALAVRAS_BUSCA_BASE) {
        if (cand[0] !== w[0] || Math.abs(cand.length - w.length) > 1) continue;
        const d = dist(w, cand);
        if (d < bd) { bd = d; melhor = cand; }
      }
      corrigidos.push(melhor);
    } else {
      corrigidos.push(w);
    }
  }
  return corrigidos.join(" ").trim();
}

function gerarConsultasAlternativas(queryOriginal) {
  const corrigida = corrigirPalavras(limparEntradaPreservandoLinks(queryOriginal));
  const palavras = corrigida.split(" ").filter(Boolean);
  const nucleo = palavras.filter(w => !RUIDO_CONSULTA.has(w) && w.length >= 2);
  const semNumeros = nucleo.filter(w => !/^\d+$/.test(w));

  const lista = [];
  if (corrigida && corrigida !== norm(queryOriginal)) lista.push(corrigida);
  if (nucleo.length) lista.push(nucleo.join(" "));
  if (semNumeros.length >= 2 && semNumeros.join(" ") !== nucleo.join(" ")) lista.push(semNumeros.join(" "));
  if (nucleo.length >= 3) {
    const principais = [...nucleo].sort((a, b) => b.length - a.length).slice(0, 2);
    lista.push(principais.join(" "));
  }
  return [...new Set(lista.filter(x => x.length >= 3))];
}

function registrarLog(tipo, entradaOriginal, reparoAplicado, motivo) {
  if (ehSensivel(entradaOriginal)) return;
  mem.totalCorrigidos++;
  mem.logReparos.push({
    at: Date.now(),
    tipo: String(tipo).slice(0, 30),
    entrada: String(entradaOriginal).slice(0, 120),
    reparo: String(reparoAplicado).slice(0, 120),
    motivo: String(motivo).slice(0, 100)
  });
  mem.logReparos = mem.logReparos.slice(-MAX_LOGS);
  salvarMemoriaSegura();
}

function aprenderSemRemover(chave, resposta, origem = "auto-reparo") {
  const k = norm(chave).slice(0, 100);
  const r = String(resposta || "").trim();
  if (!k || k.length < 3 || !r || r.length < 15 || ehSensivel(k) || ehSensivel(r)) return false;

  const chaves = Object.keys(mem.conhecimentosAprendidos);
  if (!Object.hasOwn(mem.conhecimentosAprendidos, k) && chaves.length >= MAX_MEM_ITEMS) {
    const maisAntiga = chaves[0];
    delete mem.conhecimentosAprendidos[maisAntiga];
  }

  const existente = mem.conhecimentosAprendidos[k];
  if (!existente) {
    mem.conhecimentosAprendidos[k] = {
      respostas: [r.slice(0, 2000)],
      origem,
      at: Date.now()
    };
    salvarMemoriaSegura();
    return true;
  }

  if (!existente.respostas.includes(r.slice(0, 2000))) {
    existente.respostas.push(r.slice(0, 2000));
    existente.respostas = existente.respostas.slice(-4);
    existente.at = Date.now();
    salvarMemoriaSegura();
    return true;
  }
  return false;
}

function aprenderCorrecaoPalavra(errada, certa) {
  const a = norm(errada);
  const b = norm(certa);
  if (!a || !b || a === b || a.includes(" ") || b.includes(" ") || a.length < 3) return false;
  if (!Object.hasOwn(mem.correcoesTexto, a)) {
    mem.correcoesTexto[a] = b;
    salvarMemoriaSegura();
    RizikBrain.learnSynonym?.(a, b);
    return true;
  }
  return false;
}

function buscarAprendizado(entrada) {
  const k = norm(entrada);
  if (!k) return null;
  if (Object.hasOwn(mem.conhecimentosAprendidos, k)) {
    const arr = mem.conhecimentosAprendidos[k]?.respostas || [];
    if (arr.length) return arr[arr.length - 1];
  }
  const tokensK = new Set(k.split(" ").filter(w => w.length >= 3));
  if (!tokensK.size) return null;

  let melhor = null, melhorScore = 0;
  for (const [chave, obj] of Object.entries(mem.conhecimentosAprendidos)) {
    const cToks = new Set(chave.split(" ").filter(w => w.length >= 3));
    if (!cToks.size) continue;
    let hits = 0;
    for (const w of tokensK) if (cToks.has(w)) hits++;
    const score = hits / Math.max(tokensK.size, cToks.size);
    if (score >= 0.78 && score > melhorScore && obj?.respostas?.length) {
      melhorScore = score;
      melhor = obj.respostas[obj.respostas.length - 1];
    }
  }
  return melhor;
}

function preProcessar(texto) {
  const s = String(texto || "").trim();
  if (!s || s.startsWith("/") || s.length > 400 || ehSensivel(s)) return s;
  return limparEntradaPreservandoLinks(s);
}

async function tentarCamadasLocais(consulta, deps = {}) {
  if (deps.fatosFn) {
    const f = deps.fatosFn(consulta);
    if (f) return { texto: f, origem: "📘 fatos (auto-reparo)" };
  }
  if (deps.saberesProFn) {
    const sp = deps.saberesProFn(consulta);
    if (sp) return { texto: sp, origem: "📚 saberes pro (auto-reparo)" };
  }
  if (deps.sabedoriaFn) {
    const su = deps.sabedoriaFn(consulta, deps.ctx || {});
    if (su?.texto) return { texto: su.texto, origem: su.origem || "🧠 sabedoria (auto-reparo)" };
  }
  if (deps.praticasFn) {
    const pr = await deps.praticasFn(consulta, deps.ctx || {});
    if (pr?.texto) return { texto: pr.texto, origem: pr.origem || "🧭 práticas (auto-reparo)" };
  }
  if (deps.conversaFn) {
    const cv = deps.conversaFn(consulta, deps.ctx || {});
    if (cv) return { texto: cv, origem: "💬 conversa (auto-reparo)" };
  }
  if (deps.dicFn) {
    const d = deps.dicFn.detectar?.(consulta);
    if (d) {
      const rDic = await deps.dicFn.consultar?.(d, deps.passo);
      if (rDic) return { texto: rDic, origem: "📖 dicionário (auto-reparo)" };
    }
  }
  return null;
}

async function corrigirPosPesquisa(queryOriginal, motivoErro, deps = {}) {
  if (!queryOriginal || ehSensivel(queryOriginal)) return null;
  if (motivoErro === "sem-dados-futuros" || motivoErro === "meta-referencia") return null;

  const aprendidoAntes = buscarAprendizado(queryOriginal);
  if (aprendidoAntes) {
    registrarLog("pesquisa-cache", queryOriginal, "recuperado da memória aprendida", motivoErro);
    return { texto: aprendidoAntes, origem: "🔄 auto-reparo (aprendido)", fontes: [] };
  }

  deps.passo?.("🩺 Lendo falha da pesquisa e corrigindo consulta...");
  const alternativas = gerarConsultasAlternativas(queryOriginal);

  for (const alt of alternativas) {
    const local = await tentarCamadasLocais(alt, deps);
    if (local?.texto) {
      aprenderSemRemover(queryOriginal, local.texto, local.origem);
      registrarLog("pesquisa->local", queryOriginal, alt, motivoErro);
      return { ...local, fontes: [] };
    }
  }

  if (deps.pesquisaFn) {
    for (const alt of alternativas.slice(0, 2)) {
      try {
        deps.passo?.("🔄 Re-pesquisando com termo corrigido: “" + alt + "”...");
        const res = await deps.pesquisaFn(alt, deps.passo, true, { semResumir: true });
        if (res?.texto && res.texto.length > 35) {
          aprenderSemRemover(queryOriginal, res.texto, "pesquisa-reparada");
          registrarLog("pesquisa-reparada", queryOriginal, alt, motivoErro);
          return { texto: res.texto, origem: "🔄 pesquisa auto-corrigida", fontes: res.fontes || [] };
        }
      } catch {}
    }
  }

  registrarLog("pesquisa-sem-exito", queryOriginal, "sem resultado após reparo", motivoErro);
  return null;
}

function parecePerguntaEscondida(textoLimpo) {
  const n = norm(textoLimpo);
  const palavras = n.split(" ").filter(Boolean);
  if (palavras.length < 2) return false;
  const rePerg = /^(?:o que|oq|qual|quais|quem|como|onde|quando|porque|por que|quanto|quantos|me explica|explica|fala sobre)\b/;
  const rePessoal = /\b(eu|vc|voce|bach|meu|minha|errou|errado|disse|falei)\b/;
  return rePerg.test(n) && !rePessoal.test(n);
}

async function corrigirPosMensagem(textoOriginal, deps = {}) {
  const raw = String(textoOriginal || "").trim();
  if (!raw || raw.startsWith("/") || raw.length > 400 || ehSensivel(raw)) return null;

  const aprendido = buscarAprendizado(raw);
  if (aprendido) {
    registrarLog("msg-aprendida", raw, "memória de auto-reparo", "fallback evitado");
    return { texto: aprendido, origem: "🔄 auto-reparo" };
  }

  const limpo = limparEntradaPreservandoLinks(raw);
  const corrigido = corrigirPalavras(limpo);

  const candidatos = [];
  if (limpo && limpo !== raw) candidatos.push(limpo);
  if (corrigido && corrigido !== norm(limpo)) candidatos.push(corrigido);

  for (const cand of candidatos) {
    const local = await tentarCamadasLocais(cand, deps);
    if (local?.texto) {
      aprenderSemRemover(raw, local.texto, local.origem);
      registrarLog("msg-corrigida", raw, cand, "entendido após normalização");
      return local;
    }
  }

  if (deps.pesquisaFn && parecePerguntaEscondida(corrigido || limpo)) {
    try {
      const q = corrigido || limpo;
      deps.passo?.("🔄 Auto-reparo detectou pergunta real; buscando: “" + q + "”...");
      const res = await deps.pesquisaFn(q, deps.passo, true, {});
      if (res?.texto) {
        aprenderSemRemover(raw, res.texto, "pesquisa-recuperada");
        registrarLog("msg->pesquisa", raw, q, "pergunta detectada no pós-erro");
        return { texto: res.texto, origem: "🔄 auto-reparo + web", fontes: res.fontes || [] };
      }
    } catch {}
  }

  return null;
}

function blindarResposta(textoResposta, history = []) {
  const txt = String(textoResposta ?? "").trim();
  const invalidos = new Set(["", "undefined", "null", "nan", "[object object]", "error"]);
  if (invalidos.has(txt.toLowerCase())) {
    registrarLog("resposta-quebrada", "(saída inválida)", "fallback seguro", txt || "vazia");
    return RESPOSTAS_SABIAS_APOIO[0];
  }

  const ultBot = [...(Array.isArray(history) ? history : [])]
    .reverse()
    .find(m => m && m.type !== "user" && m.text)?.text || "";

  if (ultBot && ultBot.trim() === txt && txt.length > 40 && !/Nova conversa|Cancelei/i.test(txt)) {
    registrarLog("resposta-repetida", "(loop evitado)", "variação sábia", "resposta idêntica à anterior");
    return RESPOSTAS_SABIAS_APOIO[1];
  }

  return textoResposta;
}

function comando(raw, isAdm = false) {
  const s = String(raw || "").trim();
  if (!/^\/autoreparo\b/i.test(s)) return null;

  const arg = s.replace(/^\/autoreparo\s*/i, "").trim();
  if (!arg || /^status$/i.test(arg)) {
    const ult = mem.logReparos.slice(-6).reverse().map(l =>
      "• [" + l.tipo + "] “" + l.entrada + "” → " + l.reparo
    );
    return "🩺 **AUTO-REPARO & APRENDIZADO DA BACH AI**\n\n" +
      "• Correções automáticas feitas: **" + mem.totalCorrigidos + "**\n" +
      "• Conhecimentos extras aprendidos: **" + Object.keys(mem.conhecimentosAprendidos).length + "**\n" +
      "• Vocabulário de correções aprendidas: **" + Object.keys(mem.correcoesTexto).length + "**\n\n" +
      (ult.length ? "**Últimos reparos realizados:**\n" + ult.join("\n") : "Nenhum reparo precisou ser acionado ainda.") +
      "\n\nComandos: `/autoreparo testar sua frase`";
  }

  const mTest = arg.match(/^testar\s+([\s\S]+)$/i);
  if (mTest) {
    const alts = gerarConsultasAlternativas(mTest[1]);
    return "🧪 **Simulação de Auto-Reparo para “" + mTest[1] + "”:**\n" +
      (alts.length ? alts.map((a, i) => (i + 1) + ". `" + a + "`").join("\n") : "A frase já está limpa.");
  }

  if (/^limpar$/i.test(arg)) {
    if (!isAdm) return "🔒 Apenas o administrador pode limpar o histórico do auto-reparo.";
    mem = estadoPadrao();
    salvarMemoriaSegura();
    return "🧹 Memória de auto-reparo reiniciada (a memória principal da IA foi mantida intacta).";
  }

  return "Use `/autoreparo status` ou `/autoreparo testar sua frase`.";
}

export const AutoReparo = {
  preProcessar,
  corrigirPosPesquisa,
  corrigirPosMensagem,
  blindarResposta,
  aprenderSemRemover,
  aprenderCorrecaoPalavra,
  buscarAprendizado,
  gerarConsultasAlternativas,
  comando
};
