/* BACH AI 7.9 — AUTO_REPARO.JS (monitoramento e recuperação conservadora)
 * - Faz cópia de segurança antes de reinicializar dados locais corrompidos.
 * - Não apaga automaticamente dados para liberar espaço de armazenamento.
 * - Mantém monitoramento de JSON, memória, histórico, sessão, UI e runtime.
 * - O monitor roda enquanto a página está aberta; não fica ativo com o navegador fechado.
 */

import { RizikBrain } from "./brain.js?v=79";
import { AutoGuard } from "./autoguard.js?v=78";
import { GerenciadorDialogo } from "./gerenciador_dialogo.js?v=78";
import { ErrosADM } from "./erros_adm.js?v=78";

const K_REPARO = "bach_autoreparo_v1";
const K_REPARO_BKP = "bach_autoreparo_bkp_v1";
const K_MONITOR_24H = "bach_autoreparo_24h_v1";
const MAX_MEM_ITEMS = 260;
const MAX_LOGS = 120;
const INTERVALO_24H_MS = 30000;
const JANELA_24H_MS = 24 * 60 * 60 * 1000;
const TIMEOUT_TRAVA_MS = 45000;

const CHAVES_LS_ESPERADAS = [
  ["rizik_brain_v1", "object"],
  ["bach_mente_v1", "object"],
  ["bach_arquivos_v1", "array"],
  ["bach_sessoes_v1", "array"],
  ["bach_chat_history_v1", "array"],
  ["bach_conhecimento_v2", "array"],
  ["bach_neural_local_v3", "object"],
  ["bach_adm_erros_v1", "array"],
  ["bach_modules_v1", "object"],
  ["bach_engine_prefs_v1", "object"]
];

const CHAVES_SS_ESPERADAS = [
  ["bach_session_state_v1", "object"],
  ["bach_dst_state_v1", "object"],
  ["bach_piada_ativa_v1", "object"],
  ["bach_quiz_active_v1", "object"],
  ["bach_simulado_v1", "object"]
];

const GIRIAS_EXTRA = {
  vc: "voce", vce: "voce", vcs: "voces", vv: "voce",
  oq: "o que", oqe: "o que", oque: "o que",
  pq: "porque", pk: "porque", prq: "porque",
  qm: "quem", kd: "cade", qnd: "quando", qdo: "quando",
  tb: "tambem", tbm: "tambem", tmb: "tambem",
  hj: "hoje", agr: "agora", dps: "depois", ontm: "ontem", amnh: "amanha",
  mt: "muito", mto: "muito", mta: "muita", muinto: "muito", dms: "demais",
  blz: "beleza", blza: "beleza", vlw: "valeu", vlws: "valeu",
  obg: "obrigado", obgd: "obrigado", obgda: "obrigada", obgdo: "obrigado",
  pf: "por favor", pfv: "por favor", pfvr: "por favor",
  msg: "mensagem", cel: "celular", celukar: "celular", celula: "celular", pc: "computador",
  net: "internet", zap: "whatsapp", wpp: "whatsapp", yt: "youtube",
  msc: "musica", vid: "video", img: "imagem",
  pra: "para", pro: "para o", oara: "para", praa: "para",
  ta: "esta", to: "estou", tou: "estou", tava: "estava",
  nao: "nao", nn: "nao", naum: "nao", ss: "sim",
  tdbem: "tudo bem", tudobem: "tudo bem", boanoite: "boa noite", bomdia: "bom dia", boatarde: "boa tarde",
  comorar: "comprar", melho: "melhor", atualisado: "atualizado",
  peneu: "pneu", caburador: "carburador", fletando: "flertando",
  abaixa: "baixar", abaixar: "baixar", abaixo: "baixar",
  pisodios: "episodios", aviao: "aviao", precos: "precos",
  qro: "quero", qria: "queria", fz: "faz", fzer: "fazer",
  cmg: "comigo", ctg: "contigo", entt: "entao", pse: "pois e",
  sla: "sei la", rlx: "relaxa", nmrl: "na moral", tmj: "tamo junto",
  flw: "falou", dnv: "de novo", ctz: "certeza", vdd: "verdade",
  gnt: "gente", nois: "nos", ngm: "ninguem", algm: "alguem",
  sdds: "saudade", fds: "fim de semana", estecao: "extensao",
  recomnda: "recomenda", recomeda: "recomenda", assitir: "assistir", asist: "assistir",
  progamacao: "programacao", progamar: "programar", pesquiza: "pesquisa",
  pesquizar: "pesquisar", tradusir: "traduzir", tlg: "ta ligado", tlgd: "ta ligado"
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
  "futebol", "brasileirao", "clima", "previsao", "temperatura", "traducao", "dicionario",
  "vitamina", "bateria", "vacina", "rescisao", "curriculo", "entrevista", "privacidade",
  "extensao", "disjuntor", "chuveiro", "pneu", "corrente", "farol", "oleo", "freio"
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
  "Ainda não ficou claro o suficiente para eu responder com precisão — me diga o tema central em poucas palavras (ex.: `história da internet` ou `preço de geladeira`) que eu já organizo a resposta completa para você.",
  "Percebi uma falha de contexto nessa resposta e já ajustei aqui. Se puder mandar o assunto ou objetivo direto em uma frase, sigo desse ponto sem enrolação.",
  "Parece que essa pergunta saiu incompleta ou ambígua aqui. Quer me dizer o contexto dela para eu te ajudar melhor?"
];

let iniciado = false;
let timerCiclo = null;
let timerTrava = null;
let ultimoSnapshotEm = 0;
let inicioProcessamento = 0;
let callbackDestravarUI = null;
let estadoModulos = [];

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
  const reCredentialDescription=/\b(?:senha|password|token|credencial|chave de acesso)\b/i;
  return reCmd.test(s) || reTok.test(s) || reCredentialDescription.test(s) || /@rizik2442/i.test(s);
}

function lerJsonSeguro(storage, key, fallback) {
  try {
    const raw = storage.getItem(key);
    if (raw === null) return fallback;
    const parsed = JSON.parse(raw);
    return parsed === undefined ? fallback : parsed;
  } catch {
    return fallback;
  }
}

function gravarJsonSeguro(storage, key, val) {
  try {
    storage.setItem(key, JSON.stringify(val));
    return true;
  } catch {
    return false;
  }
}


function preservarDadoAntesDoReparo(storage, key, raw, prefixo = "bach_reparo_quarentena_v1") {
  try {
    const qKey = prefixo + "_" + key;
    const atual = storage.getItem(qKey);
    const lista = atual ? JSON.parse(atual) : [];
    const itens = Array.isArray(lista) ? lista : [];
    itens.push({ at: Date.now(), key, raw: String(raw ?? "").slice(0, 200000) });
    storage.setItem(qKey, JSON.stringify(itens.slice(-3)));
    return true;
  } catch {
    return false;
  }
}

function tipoValido(val, esperado) {
  if (esperado === "array") return Array.isArray(val);
  if (esperado === "object") return Boolean(val && typeof val === "object" && !Array.isArray(val));
  return true;
}

function estadoPadrao() {
  return {
    versao: 2,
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
        versao: 2,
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

function lerMonitor() {
  const agora = Date.now();
  const base = {
    inicioCiclo24h: agora,
    ultimoCheck: agora,
    checks24h: 0,
    reparos24h: 0,
    falhasDetectadas24h: 0,
    ultimoReparoEm: 0
  };
  const salvo = lerJsonSeguro(localStorage, K_MONITOR_24H, null);
  if (!salvo || typeof salvo !== "object" || Array.isArray(salvo)) return base;
  if (!salvo.inicioCiclo24h || (agora - salvo.inicioCiclo24h) > JANELA_24H_MS) {
    return { ...base, ultimoCheck: agora };
  }
  return { ...base, ...salvo };
}

function salvarMonitor(mon) {
  gravarJsonSeguro(localStorage, K_MONITOR_24H, mon);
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
    tipo: String(tipo).slice(0, 35),
    entrada: String(entradaOriginal).slice(0, 120),
    reparo: String(reparoAplicado).slice(0, 140),
    motivo: String(motivo).slice(0, 120)
  });
  mem.logReparos = mem.logReparos.slice(-MAX_LOGS);
  salvarMemoriaSegura();

  try {
    const mon = lerMonitor();
    mon.reparos24h = (mon.reparos24h || 0) + 1;
    mon.ultimoReparoEm = Date.now();
    salvarMonitor(mon);
  } catch {}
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
      respostas: [r.slice(0, 2500)],
      origem,
      at: Date.now()
    };
    salvarMemoriaSegura();
    return true;
  }

  if (!existente.respostas.includes(r.slice(0, 2500))) {
    existente.respostas.push(r.slice(0, 2500));
    existente.respostas = existente.respostas.slice(-5);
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

function repararChavesCorrompidas() {
  let reparos = 0;

  for (const [key, tipo] of CHAVES_LS_ESPERADAS) {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) continue;
      let ok = false;
      try {
        const parsed = JSON.parse(raw);
        ok = tipoValido(parsed, tipo);
      } catch {
        ok = false;
      }

      if (!ok) {
        let recuperado = false;
        if (key === "rizik_brain_v1" || key === "bach_mente_v1") {
          const rb = AutoGuard.rollback?.();
          if (rb?.ok) {
            try {
              const test = JSON.parse(localStorage.getItem(key) || "null");
              if (tipoValido(test, tipo)) recuperado = true;
            } catch {}
          }
        }
        if (!recuperado) {
          // Não descarta o conteúdo corrompido sem antes preservá-lo.
          const backupOk = preservarDadoAntesDoReparo(localStorage, key, raw);
          if (backupOk) {
            if (tipo === "array") localStorage.setItem(key, "[]");
            else localStorage.setItem(key, "{}");
          } else {
            registrarLog("storage-preservado", key, "reparo adiado", "não foi possível criar cópia de segurança");
            continue;
          }
        }
        reparos++;
        registrarLog(
          "storage-24h",
          key,
          recuperado ? "restaurado via snapshot" : "redefinido com segurança",
          "JSON corrompido detectado"
        );
      }
    } catch {}
  }

  for (const [key, tipo] of CHAVES_SS_ESPERADAS) {
    try {
      const raw = sessionStorage.getItem(key);
      if (raw === null) continue;
      let ok = false;
      try {
        const parsed = JSON.parse(raw);
        ok = tipoValido(parsed, tipo);
      } catch {
        ok = false;
      }
      if (!ok) {
        const backupOk = preservarDadoAntesDoReparo(sessionStorage, key, raw, "bach_reparo_sessao_quarentena_v1");
        if (backupOk) {
          sessionStorage.setItem(key, "{}");
          reparos++;
          registrarLog("sessao-24h", key, "estado reinicializado após backup", "estado de sessão inválido");
        } else {
          registrarLog("sessao-preservada", key, "reparo adiado", "não foi possível criar cópia de segurança");
        }
      }
    } catch {}
  }

  return reparos;
}

function repararHistoricoChat() {
  try {
    const raw = localStorage.getItem("bach_chat_history_v1");
    if (!raw) return 0;
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) {
      if (!preservarDadoAntesDoReparo(localStorage, "bach_chat_history_v1", raw)) return 0;
      localStorage.setItem("bach_chat_history_v1", "[]");
      registrarLog("historico-24h", "bach_chat_history_v1", "reinicializado após backup", "histórico inválido");
      return 1;
    }
    const limpo = arr.filter(m => m && typeof m === "object" && typeof m.text === "string" && m.text.length > 0);
    if (limpo.length !== arr.length) {
      if (!preservarDadoAntesDoReparo(localStorage, "bach_chat_history_v1", raw)) return 0;
      localStorage.setItem("bach_chat_history_v1", JSON.stringify(limpo.slice(-120)));
      registrarLog("historico-24h", "bach_chat_history_v1", "entradas inválidas isoladas após backup", "mensagens nulas");
      return 1;
    }
  } catch {}
  return 0;
}

function repararMemoriaEContexto() {
  let reparos = 0;

  try {
    const nome = RizikBrain.recall?.("userName");
    if (typeof nome === "string" && /\s+(?:sabia|viu|ta|tá|ok|hein|po|pô|cara|mano|vei|véi|nmrl)\s*[!.]*$/i.test(nome)) {
      const limpo = nome.replace(/\s+(?:sabia|viu|ta|tá|ok|hein|po|pô|cara|mano|vei|véi|nmrl)\s*[!.]*$/i, "").trim();
      if (limpo) {
        RizikBrain.remember("userName", limpo.charAt(0).toUpperCase() + limpo.slice(1));
        reparos++;
        registrarLog("perfil-24h", nome, limpo, "ruído no nome removido");
      }
    }
  } catch {}

  try {
    const sess = RizikBrain.getSessionState?.();
    const top = String(sess?.lastTopic || "");
    if (top.length > 90 || /<[a-z]|const\s+|function\s+|import\s+|===\s*CONVERSA|👤 Você:/i.test(top)) {
      RizikBrain.updateSessionState?.({ lastTopic: "", lastBotQuestion: "", lastItems: [] });
      reparos++;
      registrarLog("sessao-24h", top.slice(0, 50), "tópico limpo", "contaminação por código/log");
    }
  } catch {}

  try {
    const dst = GerenciadorDialogo.getEstado?.();
    const ass = String(dst?.assunto || "");
    if (ass.length > 90 || /<[a-z]|const\s+|function\s+|import\s+|===\s*CONVERSA|👤 Você:/i.test(ass)) {
      GerenciadorDialogo.resetar?.();
      reparos++;
      registrarLog("dst-24h", ass.slice(0, 50), "DST resetado", "estado DST contaminado");
    }
  } catch {}

  return reparos;
}

function verificarEspacoESnapshot() {
  let reparos = 0;
  try {
    const st = AutoGuard.storageStats?.();
    if (st && st.pct >= 80) {
      // Não apaga dados automaticamente por pressão de espaço: apenas registra alerta.
      registrarLog("espaco-24h", st.pct + "%", "limpeza manual recomendada", "storage próximo do limite; dados preservados");
    }
    const agora = Date.now();
    if (agora - ultimoSnapshotEm > 10 * 60 * 1000) {
      if (AutoGuard.createSnapshot?.()) ultimoSnapshotEm = agora;
    }
  } catch {}
  return reparos;
}

function executarVarredura(origem = "ciclo-24h") {
  let totalReparos = 0;
  totalReparos += repararChavesCorrompidas();
  totalReparos += repararHistoricoChat();
  totalReparos += repararMemoriaEContexto();
  totalReparos += verificarEspacoESnapshot();

  const mon = lerMonitor();
  mon.checks24h = (mon.checks24h || 0) + 1;
  mon.ultimoCheck = Date.now();
  salvarMonitor(mon);

  return {
    origem,
    reparos: totalReparos,
    checks24h: mon.checks24h,
    reparos24h: mon.reparos24h
  };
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
  if (deps.raciocinioFn) {
    const rc = deps.raciocinioFn(consulta, deps.ctx || {});
    if (rc?.texto) return { texto: rc.texto, origem: rc.origem || "🧠 raciocínio (auto-reparo)" };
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

  if (deps.allowResearch === true && deps.pesquisaFn && parecePerguntaEscondida(corrigido || limpo)) {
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
  let txt = String(textoResposta ?? "").trim();
  const invalidos = new Set(["", "undefined", "null", "nan", "[object object]", "error"]);
  if (invalidos.has(txt.toLowerCase())) {
    registrarLog("resposta-quebrada", "(saída inválida)", "fallback seguro", txt || "vazia");
    return RESPOSTAS_SABIAS_APOIO[0];
  }

  const fences = txt.match(/^`{3,}/gm) || [];
  if (fences.length % 2 !== 0) {
    txt = txt + "\n```";
    registrarLog("markdown-24h", "(bloco de código)", "bloco ``` fechado", "crases ímpares corrigidas");
  }

  txt = txt.replace(/\n{4,}/g, "\n\n\n");

  const hist = Array.isArray(history) ? history : [];
  const ultBot = [...hist].reverse().find(m => m && m.type !== "user" && m.text)?.text || "";
  const usersRecentes = hist.filter(m => m && m.type === "user" && m.text).slice(-2);
  const usuarioRepetiuPergunta = usersRecentes.length === 2 &&
    norm(usersRecentes[0].text) === norm(usersRecentes[1].text);
  const temConteudoRico = /https?:\/\/|```|📺|🎥|🎬|🔗|🐙|🌤️|📋|🛠️|⛩️|🎶|🎵/.test(txt);

  if (!usuarioRepetiuPergunta && !temConteudoRico && ultBot && ultBot.trim() === txt && txt.length > 40 && !/Nova conversa|Cancelei|Alguns módulos/i.test(txt)) {
    registrarLog("resposta-repetida", "(loop evitado)", "variação natural", "resposta idêntica à anterior");
    return RESPOSTAS_SABIAS_APOIO[1];
  }

  return txt;
}

function validarESaneamentoSaida(texto, entradaUsuario = "", history = []) {
  const saneado = blindarResposta(texto, history);
  if (!String(saneado || "").trim()) {
    registrarLog("saida-vazia", entradaUsuario, "recuperado", "resposta vazia interceptada");
    return RESPOSTAS_SABIAS_APOIO[2];
  }
  return saneado;
}

function registrarModulosCarregados(lista = []) {
  estadoModulos = Array.isArray(lista) ? lista : [];
  const falhos = estadoModulos.filter(m => !m.ok);
  if (falhos.length) {
    const mon = lerMonitor();
    mon.falhasDetectadas24h = (mon.falhasDetectadas24h || 0) + falhos.length;
    salvarMonitor(mon);
    registrarLog("modulo-ausente", falhos.map(x => x.nome).join(", "), "alerta registrado", "falha no carregamento");
  }
}

function iniciarMonitorProcessamento(onDestravar) {
  inicioProcessamento = Date.now();
  if (typeof onDestravar === "function") callbackDestravarUI = onDestravar;
  clearTimeout(timerTrava);
  timerTrava = setTimeout(() => {
    if (inicioProcessamento && (Date.now() - inicioProcessamento) >= TIMEOUT_TRAVA_MS) {
      registrarLog("ui-destravada", "processamento > 45s", "interface destravada", "timeout automático");
      inicioProcessamento = 0;
      if (typeof callbackDestravarUI === "function") {
        try { callbackDestravarUI(); } catch {}
      }
    }
  }, TIMEOUT_TRAVA_MS);
}

function finalizarMonitorProcessamento() {
  inicioProcessamento = 0;
  clearTimeout(timerTrava);
  timerTrava = null;
}

function registrarErroRuntime(tipo, detalhe) {
  const mon = lerMonitor();
  mon.falhasDetectadas24h = (mon.falhasDetectadas24h || 0) + 1;
  salvarMonitor(mon);

  const msg = String(detalhe || "");
  if (/JSON|SyntaxError|localStorage|sessionStorage|QuotaExceeded/i.test(msg)) {
    executarVarredura("pos-erro-runtime");
  }

  try {
    ErrosADM.registrar?.({
      tipo: "autoreparo-" + tipo,
      entrada: "[monitor 24h]",
      resposta: "",
      motivo: msg.slice(0, 140)
    });
  } catch {}
}

function formatarDuracao(ms) {
  const seg = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(seg / 3600);
  const m = Math.floor((seg % 3600) / 60);
  const s = seg % 60;
  if (h > 0) return h + "h " + m + "m";
  if (m > 0) return m + "m " + s + "s";
  return s + "s";
}

function gerarRelatorio(rodarAgora = false) {
  let exec = null;
  if (rodarAgora) exec = executarVarredura("manual");

  const mon = lerMonitor();
  const st = AutoGuard.storageStats?.() || { kb: 0, limitKb: 5120, pct: 0 };
  const tempoAtivo = formatarDuracao(Date.now() - (mon.inicioCiclo24h || Date.now()));
  const falhos = estadoModulos.filter(m => !m.ok);

  const ult = mem.logReparos.slice(-6).reverse().map(l =>
    "• [" + l.tipo + "] “" + l.entrada + "” → " + l.reparo
  );

  return "🩺 **AUTO-REPARO 24H & APRENDIZADO AUTÔNOMO (#50)**\n\n" +
    "• **Monitoramento 24h:** 🟢 Ativo (ciclos de " + (INTERVALO_24H_MS / 1000) + "s • janela " + tempoAtivo + ")\n" +
    "• **Verificações 24h:** " + mon.checks24h + " • **Falhas interceptadas:** " + mon.falhasDetectadas24h + "\n" +
    "• **Correções automáticas totais:** **" + mem.totalCorrigidos + "** (" + mon.reparos24h + " nesta janela 24h)\n" +
    "• **Conhecimentos extras aprendidos:** **" + Object.keys(mem.conhecimentosAprendidos).length + "**\n" +
    "• **Vocabulário de correções:** **" + Object.keys(mem.correcoesTexto).length + "**\n" +
    "• **Armazenamento:** " + st.kb + " KB / " + st.limitKb + " KB (" + st.pct + "%)\n" +
    (estadoModulos.length ? "• **Módulos monitorados:** " + estadoModulos.length + " (" + falhos.length + " falha(s))\n" : "") +
    (exec ? "\n✅ **Varredura manual concluída agora:** " + (exec.reparos ? exec.reparos + " item(ns) reparado(s)!" : "tudo íntegro e sem erros!") + "\n" : "\n") +
    (ult.length ? "**Últimos reparos realizados:**\n" + ult.join("\n") : "Nenhum reparo precisou ser acionado ainda.") +
    "\n\nComandos: `/autoreparo status` • `/autoreparo rodar` • `/autoreparo testar sua frase`";
}

function comando(raw, isAdm = false) {
  const s = String(raw || "").trim();
  const m = s.match(/^\/(?:autoreparo|reparo24h|saude24h|reparar)(?:\s+([\s\S]+))?$/i);
  if (!m) return null;

  const arg = (m[1] || "").trim();
  if (!arg || /^status$/i.test(arg)) {
    return gerarRelatorio(false);
  }

  if (/^\/reparar$/i.test(s) || /^(?:rodar|agora|tudo|varrer|verificar)$/i.test(arg)) {
    return gerarRelatorio(true);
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
    return "🧹 Memória de auto-reparo reiniciada (a memória principal da IA e o monitor 24h foram mantidos intactos).";
  }

  return "Use `/autoreparo status`, `/autoreparo rodar` ou `/autoreparo testar sua frase`.";
}

function boot() {
  // O monitor 24h é um recurso da página. Importar este módulo em Node/SSR
  // não deve iniciar timers nem tentar acessar localStorage inexistente.
  if (typeof window === "undefined" || typeof document === "undefined") return;
  if (iniciado) return;
  iniciado = true;

  executarVarredura("boot");

  if (typeof window !== "undefined") {
    timerCiclo = setInterval(() => {
      executarVarredura("ciclo-24h");
    }, INTERVALO_24H_MS);

    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") executarVarredura("retorno-aba");
      });
    }

    window.addEventListener("online", () => executarVarredura("reconexao"));

    window.addEventListener("error", ev => {
      registrarErroRuntime("js", (ev.message || "Erro de script") + (ev.filename ? " (" + ev.filename.split("/").pop() + ":" + ev.lineno + ")" : ""));
    });

    window.addEventListener("unhandledrejection", ev => {
      registrarErroRuntime("promise", ev.reason?.message || String(ev.reason || "Promise rejeitada"));
    });
  }
}

boot();

export const AutoReparo = {
  boot,
  executarVarredura,
  validarESaneamentoSaida,
  registrarModulosCarregados,
  iniciarMonitorProcessamento,
  finalizarMonitorProcessamento,
  gerarRelatorio,
  preProcessar,
  corrigirPosPesquisa,
  corrigirPosMensagem,
  blindarResposta,
  aprenderSemRemover,
  aprenderCorrecaoPalavra,
  buscarAprendizado,
  gerarConsultasAlternativas,
  comando,
  getStats: () => ({
    totalCorrigidos: mem.totalCorrigidos,
    aprendidos: Object.keys(mem.conhecimentosAprendidos).length,
    vocabularios: Object.keys(mem.correcoesTexto).length,
    monitor: lerMonitor()
  })
};
