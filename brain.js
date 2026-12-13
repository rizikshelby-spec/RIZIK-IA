/* BACH AI 7.9 — CÉREBRO 3.5 (Memória em 3 Camadas + Rastreio de Intenção & Fio Completo)
 * - Camada 1 (Curto Prazo): sessionState em sessionStorage (emoção, situação, lastBotQuestion,
 *   lastBotIntent, lastTopic, lastItems, threadLog com todo o fio da conversa).
 * - Camada 2 (Estruturada): perfil completo (nome, cidade, idade, profissão, turno, gostos, projetos).
 * - Camada 3 (Semântica): matching com radicais em português + Levenshtein em ensinamentos e notas.
 * - Corrige captura de perguntas de identidade/capacidades/pesquisas/nome e amplia capacidade de memória.
 */

const KEY = "rizik_brain_v1";
const KEY_SESSION = "bach_session_state_v1";
const PROIBIDAS = new Set(["__proto__", "constructor", "prototype"]);
const LIMITES_MEMORIA = Object.freeze({
  jsonChars: 650000, factos: 200, chave: 80, valor: 400, exemplos: 2000,
  pergunta: 400, resposta: 2500, exemplosTexto: 300000, sinonimos: 500,
  notas: 500, nota: 300, topicos: 300, topico: 80,
  listaPerfil: 50, itemPerfil: 80, backupChars: 500000
});
const BASE = {
  name: "BACH AI",
  facts: {},
  factMeta: {},
  factHistory: {},
  deletedMemory: {},
  profileMeta: {},
  examples: [],
  synonyms: {},
  notes: [],
  profile: {
    likes: [],
    dislikes: [],
    city: null,
    age: null,
    profession: null,
    projects: [],
    workShift: null,
    favorites: {},
    humorScore: 0,
    interactions: 0
  },
  topics: [],
  version: 17
};

function limparObjPlano(src, maxValLen = 500, maxItens = 200, bloquearChavesSensíveis = false) {
  const out = {};
  if (!src || typeof src !== "object" || Array.isArray(src)) return out;
  let aceitos = 0;
  for (const k of Object.keys(src)) {
    if (aceitos >= maxItens) break;
    if (!k || k.length > LIMITES_MEMORIA.chave || PROIBIDAS.has(k) || (bloquearChavesSensíveis && ehChaveSensivel(k))) continue;
    const v = src[k];
    if (typeof v === "string" && !ehDadoSensivel(v)) { out[k] = v.slice(0, maxValLen); aceitos++; }
    else if (typeof v === "number" && Number.isFinite(v)) { out[k] = v; aceitos++; }
    else if (typeof v === "boolean") { out[k] = v; aceitos++; }
  }
  return out;
}

function textoMemoriaSeguro(valor, maxLen) {
  if (typeof valor !== "string") return "";
  const texto = valor.trim().replace(/[\u0000-\u001F\u007F]/g, "").slice(0, maxLen);
  return texto && !ehDadoSensivel(texto) ? texto : "";
}

function limparListaTexto(lista, maxItens, maxLen) {
  if (!Array.isArray(lista)) return [];
  const saida = [];
  for (const item of lista.slice(-maxItens)) {
    const texto = textoMemoriaSeguro(item, maxLen);
    if (texto && !saida.some(x => normalize(x) === normalize(texto))) saida.push(texto);
  }
  return saida.slice(-maxItens);
}

function limparExemplos(lista) {
  if (!Array.isArray(lista)) return [];
  const candidatos = [];
  for (const item of lista.slice(-LIMITES_MEMORIA.exemplos)) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const question = textoMemoriaSeguro(item.question, LIMITES_MEMORIA.pergunta);
    const answer = textoMemoriaSeguro(item.answer, LIMITES_MEMORIA.resposta);
    if (!question || !answer) continue;
    const limpo = {
      question, answer,
      updatedAt: Number.isFinite(item.updatedAt) && item.updatedAt > 0 ? item.updatedAt : 0,
      uses: Number.isFinite(item.uses) && item.uses >= 0 ? Math.floor(item.uses) : 0,
      source: ["user_explicit", "imported_backup", "legacy"].includes(item.source) ? item.source : "legacy",
      conflict: Boolean(item.conflict)
    };
    const existente = candidatos.findIndex(x => normalize(x.question) === normalize(question));
    if (existente >= 0) {
      const atual = candidatos[existente];
      const backupAntigo = limpo.source === "imported_backup" &&
        (atual.source === "user_explicit" || !limpo.updatedAt || limpo.updatedAt <= atual.updatedAt);
      if (!backupAntigo && limpo.updatedAt >= atual.updatedAt) candidatos[existente] = limpo;
    } else candidatos.push(limpo);
  }
  const saida = [];
  let caracteres = 0;
  for (let i = candidatos.length - 1; i >= 0; i--) {
    const item = candidatos[i];
    const custo = item.question.length + item.answer.length;
    if (caracteres + custo > LIMITES_MEMORIA.exemplosTexto) continue;
    saida.unshift(item);
    caracteres += custo;
  }
  return saida.slice(-LIMITES_MEMORIA.exemplos);
}

function limparNotas(lista) {
  if (!Array.isArray(lista)) return [];
  return lista.slice(-LIMITES_MEMORIA.notas).flatMap(item => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return [];
    const text = textoMemoriaSeguro(item.text, LIMITES_MEMORIA.nota);
    if (!text) return [];
    const source = ["user_explicit", "imported_backup", "legacy"].includes(item.source)
      ? item.source
      : "legacy";
    return [{
      text,
      at: Number.isFinite(item.at) && item.at > 0 ? item.at : 0,
      source
    }];
  });
}

function adicionarNotaImportada(text, at) {
  const nota = textoMemoriaSeguro(text, LIMITES_MEMORIA.nota);
  if (!nota) return false;
  const timestamp = Number.isFinite(at) && at > 0 ? at : Date.now();
  const existente = data.notes.findIndex(item => normalize(item.text) === normalize(nota));
  if (existente >= 0) {
    const atual = data.notes[existente];
    // Notas locais (explícitas ou legadas) têm prioridade sobre cópias do backup.
    if (atual.source !== "imported_backup" || timestamp <= (Number(atual.at) || 0)) return false;
    data.notes[existente] = { text: nota, at: timestamp, source: "imported_backup" };
    return true;
  }
  if (data.notes.length >= LIMITES_MEMORIA.notas) {
    // Substitui somente uma nota importada; nunca expulsa uma nota local para abrir espaço.
    const removivel = data.notes.findIndex(item => item.source === "imported_backup");
    if (removivel < 0) return false;
    data.notes.splice(removivel, 1);
  }
  data.notes.push({ text: nota, at: timestamp, source: "imported_backup" });
  return true;
}

function limparTopicos(lista) {
  if (!Array.isArray(lista)) return [];
  return lista.slice(-LIMITES_MEMORIA.topicos).flatMap(item => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return [];
    const topic = textoMemoriaSeguro(item.topic, LIMITES_MEMORIA.topico);
    return topic ? [{ topic, at: Number.isFinite(item.at) && item.at > 0 ? item.at : 0 }] : [];
  });
}

function limparMetaFatos(meta, facts) {
  const out = {};
  if (!meta || typeof meta !== "object" || Array.isArray(meta)) return out;
  for (const key of Object.keys(facts || {})) {
    const item = meta[key];
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    out[key] = {
      source: ["user_explicit", "imported_backup", "legacy"].includes(item.source) ? item.source : "legacy",
      updatedAt: Number.isFinite(item.updatedAt) && item.updatedAt > 0 ? item.updatedAt : 0,
      revised: Boolean(item.revised),
      conflict: Boolean(item.conflict)
    };
  }
  return out;
}

function limparHistoricoFatos(history, facts) {
  const out = {};
  if (!history || typeof history !== "object" || Array.isArray(history)) return out;
  for (const key of Object.keys(facts || {})) {
    if (!Array.isArray(history[key])) continue;
    const entries = history[key].slice(-3).flatMap(item => {
      if (!item || typeof item !== "object" || Array.isArray(item)) return [];
      const value = item.value;
      const valido = typeof value === "string"
        ? Boolean(textoMemoriaSeguro(value, LIMITES_MEMORIA.valor))
        : typeof value === "number" ? Number.isFinite(value) : typeof value === "boolean";
      if (!valido || (typeof value === "string" && ehDadoSensivel(value))) return [];
      return [{
        value,
        source: ["user_explicit", "imported_backup", "legacy"].includes(item.source) ? item.source : "legacy",
        updatedAt: Number.isFinite(item.updatedAt) && item.updatedAt > 0 ? item.updatedAt : 0,
        conflict: Boolean(item.conflict)
      }];
    });
    if (entries.length) out[key] = entries;
  }
  return out;
}

function limparExclusoes(src) {
  const out = {};
  if (!src || typeof src !== "object" || Array.isArray(src)) return out;
  const chavesPerfil = new Set(["city", "age", "profession", "workShift", "likes", "dislikes", "projects", "favorites"]);
  const chavesOrdenadas = Object.keys(src).sort((a, b) =>
    (Number(src[b]?.deletedAt) || 0) - (Number(src[a]?.deletedAt) || 0)
  ).slice(0, 1000);
  for (const key of chavesOrdenadas) {
    const item = src[key];
    if (!item || typeof item !== "object" || Array.isArray(item) ||
        !Number.isFinite(item.deletedAt) || item.deletedAt <= 0) continue;
    const tipo = key.split(":")[0];
    const alvo = key.slice(tipo.length + 1);
    if (tipo === "fact" && alvo.length <= LIMITES_MEMORIA.chave &&
        !PROIBIDAS.has(alvo) && !ehChaveSensivel(alvo)) {
      out[key] = { deletedAt: item.deletedAt, source: ["user_explicit", "imported_backup"].includes(item.source) ? item.source : "user_explicit" };
    } else if ((tipo === "note" || tipo === "example") && /^[a-f0-9]{8}$/.test(alvo)) {
      out[key] = { deletedAt: item.deletedAt, source: ["user_explicit", "imported_backup"].includes(item.source) ? item.source : "user_explicit" };
    } else if (tipo === "profile" && chavesPerfil.has(alvo)) {
      out[key] = { deletedAt: item.deletedAt, source: ["user_explicit", "imported_backup"].includes(item.source) ? item.source : "user_explicit" };
    }
  }
  return out;
}

function limparMetaPerfil(src) {
  const out = {};
  if (!src || typeof src !== "object" || Array.isArray(src)) return out;
  const permitidas = /^(city|age|profession|workShift|likes|dislikes|projects|favorites|favorites:[a-z0-9_-]{1,40})$/;
  for (const key of Object.keys(src).slice(0, 100)) {
    const item = src[key];
    if (!permitidas.test(key) || !item || typeof item !== "object" || Array.isArray(item)) continue;
    if (Number.isFinite(item.updatedAt) && item.updatedAt > 0) out[key] = { updatedAt: item.updatedAt };
  }
  return out;
}

function hashNota(texto) {
  const s = String(texto || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
  let hash = 2166136261;
  for (let i = 0; i < s.length; i++) {
    hash ^= s.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

function exclusaoMaisNova(chave, timestamp = 0) {
  const marca = data.deletedMemory?.[chave];
  return Boolean(marca && marca.deletedAt >= (Number.isFinite(timestamp) ? timestamp : 0));
}

function marcarExclusao(chave, source = "user_explicit") {
  if (!Object.hasOwn(data.deletedMemory, chave) && Object.keys(data.deletedMemory).length >= 1000) return false;
  data.deletedMemory[chave] = {
    deletedAt: Date.now(),
    source: source === "imported_backup" ? "imported_backup" : "user_explicit"
  };
  return true;
}

function aplicarExclusoesImportadas() {
  for (const [chave, marca] of Object.entries(data.deletedMemory || {})) {
    if (chave.startsWith("fact:")) {
      const fato = chave.slice(5);
      const atualizado = Number(data.factMeta?.[fato]?.updatedAt) || 0;
      if (atualizado <= marca.deletedAt) {
        delete data.facts[fato];
        delete data.factMeta[fato];
        delete data.factHistory[fato];
      }
      continue;
    }
    if (chave.startsWith("note:")) {
      const hash = chave.slice(5);
      data.notes = data.notes.filter(n => hashNota(n.text) !== hash || (Number(n.at) || 0) > marca.deletedAt);
      continue;
    }
    if (chave.startsWith("example:")) {
      const hash = chave.slice(8);
      data.examples = data.examples.filter(item =>
        hashNota(applySyn(item.question)) !== hash || (Number(item.updatedAt) || 0) > marca.deletedAt
      );
      continue;
    }
    if (chave.startsWith("profile:")) {
      const campo = chave.slice(8);
      let atualizado = Number(data.profileMeta?.[campo]?.updatedAt) || 0;
      if (campo === "favorites") {
        for (const [metaKey, meta] of Object.entries(data.profileMeta || {})) {
          if (metaKey.startsWith("favorites:")) atualizado = Math.max(atualizado, Number(meta?.updatedAt) || 0);
        }
      }
      if (atualizado > marca.deletedAt) continue;
      if (campo === "favorites") {
        data.profile.favorites = {};
        for (const metaKey of Object.keys(data.profileMeta)) {
          if (metaKey.startsWith("favorites:")) delete data.profileMeta[metaKey];
        }
      }
      else if (campo === "likes" || campo === "dislikes" || campo === "projects") data.profile[campo] = [];
      else if (["city", "age", "profession", "workShift"].includes(campo)) data.profile[campo] = null;
      delete data.profileMeta[campo];
    }
  }
}

function permitirImportacao(chave, timestamp = 0) {
  const marca = data.deletedMemory?.[chave];
  return !marca || (Number.isFinite(timestamp) && timestamp > marca.deletedAt);
}

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && typeof s === "object" && !Array.isArray(s)) {
      const perfil = s.profile && typeof s.profile === "object" && !Array.isArray(s.profile) ? s.profile : {};
      const facts = limparObjPlano(s.facts, LIMITES_MEMORIA.valor, LIMITES_MEMORIA.factos, true);
      const humor = Number.isFinite(perfil.humorScore) ? Math.max(-4, Math.min(4, perfil.humorScore)) : 0;
      return {
        ...BASE,
        ...s,
        name: "BACH AI",
        version: 17,
        facts,
        factMeta: limparMetaFatos(s.factMeta, facts),
        factHistory: limparHistoricoFatos(s.factHistory, facts),
        deletedMemory: limparExclusoes(s.deletedMemory),
        profileMeta: limparMetaPerfil(s.profileMeta),
        examples: limparExemplos(s.examples),
        synonyms: limparObjPlano(s.synonyms, 80, LIMITES_MEMORIA.sinonimos),
        notes: limparNotas(s.notes),
        profile: {
          ...BASE.profile,
          likes: limparListaTexto(perfil.likes, LIMITES_MEMORIA.listaPerfil, LIMITES_MEMORIA.itemPerfil),
          dislikes: limparListaTexto(perfil.dislikes, LIMITES_MEMORIA.listaPerfil, LIMITES_MEMORIA.itemPerfil),
          projects: limparListaTexto(perfil.projects, 25, 120),
          city: textoMemoriaSeguro(perfil.city, 45) || null,
          age: Number.isInteger(perfil.age) && perfil.age >= 1 && perfil.age <= 120 ? perfil.age : null,
          profession: textoMemoriaSeguro(perfil.profession, 80) || null,
          workShift: textoMemoriaSeguro(perfil.workShift, 80) || null,
          favorites: limparObjPlano(perfil.favorites, 80, 20, true),
          humorScore: humor,
          interactions: Number.isFinite(perfil.interactions) ? Math.max(0, Math.floor(perfil.interactions)) : 0
        },
        topics: limparTopicos(s.topics)
      };
    }
  } catch (e) {
    console.warn("Erro ao carregar:", e);
  }
  return JSON.parse(JSON.stringify(BASE));
}

let data = load();
aplicarExclusoesImportadas();
let pending = null;
let pendingError = null;

function defaultSession() {
  return {
    emotion: "neutro",
    emotionAt: 0,
    neutralStreak: 0,
    activeThread: null,
    situation: null,
    lastEvents: [],
    lastBotQuestion: "",
    lastBotIntent: "",
    lastTopic: "",
    lastItems: [],
    threadLog: [],
    updatedAt: Date.now()
  };
}

function loadSession() {
  try {
    const s = JSON.parse(sessionStorage.getItem(KEY_SESSION) || "null");
    if (s && typeof s === "object" && !Array.isArray(s)) {
      const emocao = ["neutro", "triste", "frustrado", "descontraido", "serio", "cansado", "animado"].includes(s.emotion) ? s.emotion : "neutro";
      const sit = s.situation && typeof s.situation === "object" && !Array.isArray(s.situation) ? s.situation : null;
      const situacao = sit && !ehDadoSensivel(JSON.stringify(sit)) ? {
        tipo: textoMemoriaSeguro(sit.tipo, 60) || "",
        turnoNovo: textoMemoriaSeguro(sit.turnoNovo, 30) || "",
        turnoAntigo: textoMemoriaSeguro(sit.turnoAntigo, 30) || "",
        resumo: textoMemoriaSeguro(sit.resumo, 120) || "",
        at: Number.isFinite(sit.at) ? sit.at : 0
      } : null;
      return {
        ...defaultSession(),
        ...s,
        emotion: emocao,
        activeThread: textoMemoriaSeguro(s.activeThread, 80) || null,
        situation: situacao,
        lastBotQuestion: textoMemoriaSeguro(s.lastBotQuestion, 220),
        lastBotIntent: textoMemoriaSeguro(s.lastBotIntent, 40),
        lastTopic: textoMemoriaSeguro(s.lastTopic, 120),
        neutralStreak: Number.isFinite(s.neutralStreak) ? Math.max(0, s.neutralStreak) : 0,
        lastEvents: limparListaTexto(s.lastEvents, 16, 140),
        lastItems: limparListaTexto(s.lastItems, 10, 80),
        threadLog: Array.isArray(s.threadLog) ? s.threadLog.slice(-40).flatMap(item => {
          if (!item || typeof item !== "object" || Array.isArray(item)) return [];
          const qOriginal = typeof item.q === "string" ? item.q : "";
          const topicOriginal = typeof item.topic === "string" ? item.topic : "";
          const q = textoMemoriaSeguro(qOriginal, 120);
          const topic = textoMemoriaSeguro(topicOriginal, 80);
          const intent = textoMemoriaSeguro(item.intent, 40);
          if ((qOriginal && !q) || (topicOriginal && !topic)) return [];
          return q || topic ? [{ q, topic, intent, at: Number.isFinite(item.at) ? item.at : 0 }] : [];
        }) : []
      };
    }
  } catch {}
  return defaultSession();
}

let sessionState = loadSession();

function saveSession() {
  try {
    sessionState.updatedAt = Date.now();
    sessionStorage.setItem(KEY_SESSION, JSON.stringify(sessionState));
  } catch {}
}

function getSessionState() {
  if (sessionState.emotion !== "neutro" && sessionState.emotionAt && (Date.now() - sessionState.emotionAt) > 12 * 60 * 1000) {
    sessionState.emotion = "neutro";
    sessionState.neutralStreak = 0;
    saveSession();
  }
  return {
    ...sessionState,
    situation: sessionState.situation ? { ...sessionState.situation } : null,
    lastEvents: [...(sessionState.lastEvents || [])],
    lastItems: [...(sessionState.lastItems || [])],
    threadLog: [...(sessionState.threadLog || [])]
  };
}

function updateSessionState(patch = {}) {
  if (!patch || typeof patch !== "object") return getSessionState();
  if (typeof patch.emotion === "string") {
    sessionState.emotion = patch.emotion;
    sessionState.emotionAt = Date.now();
    sessionState.neutralStreak = 0;
  }
  if (patch.activeThread !== undefined) {
    sessionState.activeThread = typeof patch.activeThread === "string"
      ? (textoMemoriaSeguro(patch.activeThread, 80) || null)
      : null;
  }
  if (patch.situation !== undefined) {
    const sit = patch.situation && typeof patch.situation === "object" && !Array.isArray(patch.situation) ? patch.situation : null;
    if (!sit || ehDadoSensivel(JSON.stringify(sit))) sessionState.situation = null;
    else {
      const anterior = sessionState.situation || {};
      sessionState.situation = {
        tipo: textoMemoriaSeguro(sit.tipo ?? anterior.tipo, 60) || "",
        turnoNovo: textoMemoriaSeguro(sit.turnoNovo ?? anterior.turnoNovo, 30) || "",
        turnoAntigo: textoMemoriaSeguro(sit.turnoAntigo ?? anterior.turnoAntigo, 30) || "",
        resumo: textoMemoriaSeguro(sit.resumo ?? anterior.resumo, 120) || "",
        at: Date.now()
      };
    }
  }
  if (typeof patch.lastBotQuestion === "string" && !ehDadoSensivel(patch.lastBotQuestion)) sessionState.lastBotQuestion = patch.lastBotQuestion.slice(0, 220);
  if (typeof patch.lastBotIntent === "string") sessionState.lastBotIntent = patch.lastBotIntent.slice(0, 40);
  if (typeof patch.lastTopic === "string" && !ehDadoSensivel(patch.lastTopic)) sessionState.lastTopic = patch.lastTopic.slice(0, 120);
  if (Array.isArray(patch.lastItems)) {
    sessionState.lastItems = patch.lastItems
      .slice(0, 10)
      .map(x => textoMemoriaSeguro(x, 80))
      .filter(Boolean);
  }
  if (typeof patch.addEvent === "string" && patch.addEvent.trim() && !ehDadoSensivel(patch.addEvent)) {
    sessionState.lastEvents = [...(sessionState.lastEvents || []), patch.addEvent.trim().slice(0, 140)].slice(-16);
  }
  if (patch.addThread && typeof patch.addThread === "object") {
    const item = {
      q: textoMemoriaSeguro(String(patch.addThread.q || ""), 120),
      intent: textoMemoriaSeguro(String(patch.addThread.intent || ""), 40),
      topic: textoMemoriaSeguro(String(patch.addThread.topic || ""), 80),
      at: Date.now()
    };
    if (item.q || item.topic) {
      sessionState.threadLog = [...(sessionState.threadLog || []), item].slice(-40);
    }
  }
  saveSession();
  return getSessionState();
}

function resetSessionState() {
  sessionState = defaultSession();
  saveSession();
}

let suspenderPersistencia = false;

function save() {
  if (suspenderPersistencia) return true;
  try {
    const serial = JSON.stringify(data);
    if (serial.length > LIMITES_MEMORIA.jsonChars) {
      console.warn("Memória não salva: limite total de armazenamento atingido.");
      return false;
    }
    localStorage.setItem(KEY, serial);
    return true;
  } catch (e) {
    console.warn("Erro ao salvar memória:", e);
    return false;
  }
}

function persistirCampo(objeto, chave, valor) {
  const existia = Object.hasOwn(objeto, chave);
  const anterior = objeto[chave];
  let marcadorKey = null, metaKey = null;
  if (objeto === data.profile) {
    marcadorKey = "profile:" + chave;
    metaKey = chave;
  } else if (objeto === data.profile.favorites) {
    marcadorKey = "profile:favorites";
    metaKey = "favorites:" + chave;
  }
  const marcadorAnterior = marcadorKey ? data.deletedMemory[marcadorKey] : undefined;
  const metaAnterior = metaKey ? data.profileMeta[metaKey] : undefined;
  objeto[chave] = valor;
  if (marcadorKey) delete data.deletedMemory[marcadorKey];
  if (metaKey) data.profileMeta[metaKey] = { updatedAt: Date.now() };
  if (save()) return true;
  if (existia) objeto[chave] = anterior;
  else delete objeto[chave];
  if (marcadorKey) {
    if (marcadorAnterior) data.deletedMemory[marcadorKey] = marcadorAnterior;
    else delete data.deletedMemory[marcadorKey];
  }
  if (metaKey) {
    if (metaAnterior) data.profileMeta[metaKey] = metaAnterior;
    else delete data.profileMeta[metaKey];
  }
  return false;
}

function transacaoMemoria(operacao) {
  const original = data;
  let copia;
  try { copia = JSON.parse(JSON.stringify(data)); }
  catch { return false; }

  data = copia;
  const suspensaoAnterior = suspenderPersistencia;
  suspenderPersistencia = true;
  let resultado = false;
  try { resultado = operacao() === true; }
  catch (e) { console.warn("Transação de memória cancelada:", e); resultado = false; }
  finally { suspenderPersistencia = suspensaoAnterior; }

  if (!resultado || (!suspensaoAnterior && !save())) {
    data = original;
    return false;
  }
  return true;
}

function normalize(t) {
  return String(t || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\bqm\b/g, "quem")
    .replace(/\bvc\b/g, "voce")
    .replace(/\b(oq|oqe|oque)\b/g, "o que")
    .replace(/\bpq\b/g, "porque")
    .replace(/\b(tb|tbm|tmb)\b/g, "tambem")
    .replace(/\bcvs\b/g, "conversar")
    .replace(/\bnd\b/g, "nada")
    .replace(/\bq\b/g, "que")
    .replace(/\b(blz|blza)\b/g, "beleza")
    .replace(/\bhj\b/g, "hoje")
    .replace(/\bagr\b/g, "agora")
    .replace(/\bdps\b/g, "depois")
    .replace(/\b(tdbem|tudobem)\b/g, "tudo bem")
    .replace(/\b(pfv|pfvr)\b/g, "por favor")
    .replace(/\bdms\b/g, "demais")
    .replace(/\bcomorar\b/g, "comprar")
    .replace(/\bpesquiza\b/g, "pesquisa")
    .replace(/\bprogamar\b/g, "programar")
    .replace(/\b(obgd|obg|obgda|obgdo)\b/g, "obrigado")
    .replace(/\b(vlw|vlws)\b/g, "valeu")
    .replace(/\bmelho\b/g, "melhor")
    .replace(/\bmuinto\b/g, "muito")
    .replace(/\bss+\b/g, "sim")
    .replace(/\bnn+\b/g, "nao")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const pick = arr => arr[Math.floor(Math.random() * arr.length)];

const stemPt = w => {
  if (w.length <= 4) return w;
  return w.replace(/(coes|oes|aes)$/, "ao").replace(/(ando|endo|indo|mente)$/, "").replace(/s$/, "");
};

function applySyn(t) {
  return normalize(t)
    .split(" ")
    .map(w => (w && !PROIBIDAS.has(w) && Object.hasOwn(data.synonyms, w)) ? data.synonyms[w] : w)
    .join(" ");
}

function lev(a, b) {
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

function similarity(a, b) {
  if (!a || !b) return 0;
  const A = new Set(a.split(" ").map(stemPt).filter(Boolean));
  const B = new Set(b.split(" ").map(stemPt).filter(Boolean));
  const inter = [...A].filter(w => B.has(w)).length;
  const uniao = new Set([...A, ...B]).size;
  const jac = uniao ? inter / uniao : 0;
  const maior = Math.max(a.length, b.length);
  if (maior > 120) return jac * 0.92;
  const ratio = 1 - lev(a, b) / maior;
  return Math.max(ratio, jac * 0.92);
}

const CORE_WORDS = (
  "oi ola eai opa bom dia tarde noite quem criou voce fez desenvolveu bach " +
  "faz sabe fazer pode consegue capacidades funcoes tudo bem como vai esta obrigado obrigada valeu tchau " +
  "ate mais horas hora agora data hoje amanha ontem meu minha nome beleza legal massa show bora vamos partiu " +
  "pesquisa pesquisas pesquisar procura procurar explicar explica resume resumir traduz traduzir significa significado " +
  "sinonimo antonimo dicionario idioma lingua ingles espanhol frances italiano alemao japones " +
  "filme filmes serie series anime animes desenho animado jogo jogos musica livro historia ciencia tecnologia " +
  "programacao codigo javascript python html css sql github arquivo pasta imagem foto video texto " +
  "ajuda ajudar aprender ensinar estudar escrever falar ouvir ler ver assistir pensar lembrar esquecer memoria " +
  "gosto adoro curto odeio moro cidade idade trabalho profissao projeto ideia problema solucao resposta pergunta " +
  "turno noite dia dialogo conversa triste cansado odio raiva aprendeu ensinei " +
  "energia solar bateria wifi bluetooth gps vacina consumidor rescisao fgts curriculo entrevista habitos comunicacao redes neurais privacidade " +
  "hello hi hey thanks please sorry bye hola gracias adios bonjour merci ciao hallo danke"
).split(" ");

function vocab() {
  const v = new Set(CORE_WORDS);
  for (const ex of data.examples) {
    normalize(ex.question).split(" ").forEach(w => v.add(w));
  }
  return v;
}

function fixTypos(text) {
  const v = vocab();
  return normalize(text).split(" ").map(w => {
    if (w.length < 5 || v.has(w) || Object.hasOwn(data.synonyms, w)) return w;
    const max = w.length >= 8 ? 2 : 1;
    let best = w, bd = max + 1;
    for (const c of v) {
      if (c.length < 4 || c[0] !== w[0] || Math.abs(c.length - w.length) > max) continue;
      const d = lev(w, c);
      if (d < bd) { bd = d; best = c; }
    }
    return bd <= max ? best : w;
  }).join(" ");
}

function ehSegredo(texto) {
  const s = String(texto || "").trim();
  const reCmd = /^\/(?:adm|admsenha|gerarhash|ghconfig|chave|erroremoto)\b/i;
  const reTok = /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9_]{12,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9_-]{16,}|AIza[0-9A-Za-z\-_]{20,}\b/;
  return reCmd.test(s) || reTok.test(s) || /@rizik2442/i.test(s);
}

function ehChaveSensivel(chave) {
  const s = String(chave || "")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[_-]+/g, " ")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
  return /(?:^| )(?:e mail|email|telefone|celular|phone|mobile|cpf|cnpj|senha|password|passcode|token|api key|secret|private key|cartao|credit card)(?:$| )/.test(s);
}

function ehDadoSensivel(texto) {
  const s = String(texto || "").trim();
  if (!s) return false;
  return ehSegredo(s) ||
    /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i.test(s) ||
    /\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/.test(s) ||
    /(?:\+?55\s*)?(?:\(?\d{2}\)?[ .-]?)9?\d{4}[ .-]?\d{4}\b/.test(s) ||
    /\b(?:\d[ -]?){13,19}\b/.test(s) ||
    /\b(?:e-?mail|telefone|celular|cpf|cart[aã]o|senha|password|passcode|token|api[_ -]?key|chave privada|secret)\s*(?:é|e|:|=)\s*\S{4,}/i.test(s) ||
    /\b(?:meu|minha|seu|sua)\s+(?:e-?mail|telefone|celular|cpf|senha|password|token|chave privada)\s+(?:é|e|:|=)\s*\S{4,}/i.test(s);
}

function learn(q, a, source = "user_explicit", importUpdatedAt = 0) {
  q = String(q || "").trim().slice(0, LIMITES_MEMORIA.pergunta);
  a = String(a || "").trim().slice(0, LIMITES_MEMORIA.resposta);
  if (!q || !a || ehDadoSensivel(q) || ehDadoSensivel(a)) return false;
  const key = applySyn(q);
  const marcaKey = "example:" + hashNota(key);
  const marcaAnterior = data.deletedMemory[marcaKey];
  const importTs = Number.isFinite(importUpdatedAt) && importUpdatedAt > 0 ? importUpdatedAt : 0;
  if (source === "imported_backup" && marcaAnterior && importTs <= marcaAnterior.deletedAt) return true;

  const anteriores = data.examples;
  const novaLista = [...data.examples];
  let indice = novaLista.findIndex(x => applySyn(x.question) === key);
  const exemploAnterior = indice >= 0 ? novaLista[indice] : null;
  if (source === "imported_backup" && exemploAnterior &&
      (exemploAnterior.source === "user_explicit" || !importTs || importTs <= (Number(exemploAnterior.updatedAt) || 0))) {
    return true;
  }
  if (source === "user_explicit") delete data.deletedMemory[marcaKey];
  const item = {
    question: q,
    answer: a,
    updatedAt: source === "imported_backup" && importTs ? importTs : Date.now(),
    uses: indice >= 0 ? novaLista[indice].uses || 0 : 0,
    source: source === "imported_backup" ? "imported_backup" : "user_explicit",
    conflict: false
  };
  if (indice >= 0) novaLista[indice] = item;
  else { novaLista.push(item); indice = novaLista.length - 1; }

  const tamanho = () => novaLista.reduce((soma, x) => soma + x.question.length + x.answer.length, 0);
  while (novaLista.length > LIMITES_MEMORIA.exemplos || tamanho() > LIMITES_MEMORIA.exemplosTexto) {
    const remover = indice === 0 ? (novaLista.length > 1 ? 1 : -1) : 0;
    if (remover < 0) return false;
    novaLista.splice(remover, 1);
    if (remover < indice) indice--;
  }
  if (indice < 0 || !novaLista[indice] || applySyn(novaLista[indice].question) !== key) return false;
  // Só revoga tombstone depois que a nova amostra cabe nos limites; se o aprendizado
  // for recusado por tamanho, a exclusão anterior permanece válida.
  if (source === "user_explicit") delete data.deletedMemory[marcaKey];
  data.examples = novaLista;
  if (!save()) {
    data.examples = anteriores;
    if (marcaAnterior) data.deletedMemory[marcaKey] = marcaAnterior;
    else if (source === "user_explicit") delete data.deletedMemory[marcaKey];
    return false;
  }
  return true;
}

function learnSynonym(from, to) {
  const a = normalize(from).replace(/\s+/g, "");
  const b = normalize(to);
  if (!a || !b || b.includes(" ") || a.length > 40 || b.length > 40 || PROIBIDAS.has(a) || PROIBIDAS.has(b) || ehDadoSensivel(from) || ehDadoSensivel(to)) return false;
  const antigo = Object.hasOwn(data.synonyms, a) ? data.synonyms[a] : undefined;
  const removeu = [];
  if (!Object.hasOwn(data.synonyms, a) && Object.keys(data.synonyms).length >= LIMITES_MEMORIA.sinonimos) {
    const maisAntigo = Object.keys(data.synonyms)[0];
    if (maisAntigo) { removeu.push([maisAntigo, data.synonyms[maisAntigo]]); delete data.synonyms[maisAntigo]; }
  }
  data.synonyms[a] = b;
  if (!save()) {
    if (antigo === undefined) delete data.synonyms[a]; else data.synonyms[a] = antigo;
    for (const [chave, valor] of removeu) data.synonyms[chave] = valor;
    return false;
  }
  return true;
}
function forgetFact(chave) {
  if (typeof chave !== "string") return false;
  const key = chave.trim();
  if (!key || key.length > LIMITES_MEMORIA.chave || PROIBIDAS.has(key) || ehChaveSensivel(key)) return false;
  return transacaoMemoria(() => {
    if (!Object.hasOwn(data.facts, key) && !Object.hasOwn(data.deletedMemory, "fact:" + key)) return false;
    if (!marcarExclusao("fact:" + key)) return false;
    delete data.facts[key];
    delete data.factMeta[key];
    delete data.factHistory[key];
    return true;
  });
}

function forgetNote(texto) {
  if (typeof texto !== "string") return false;
  const alvo = normalize(texto);
  if (!alvo || ehDadoSensivel(texto)) return false;
  return transacaoMemoria(() => {
    const encontrados = data.notes.filter(n => normalize(n.text) === alvo);
    if (!encontrados.length && !Object.hasOwn(data.deletedMemory, "note:" + hashNota(texto))) return false;
    if (!marcarExclusao("note:" + hashNota(texto))) return false;
    data.notes = data.notes.filter(n => normalize(n.text) !== alvo);
    return true;
  });
}

function forgetProfileField(campoInformado) {
  if (typeof campoInformado !== "string") return false;
  const campo = normalize(campoInformado).trim();
  if (campo === "nome") return forgetFact("userName");
  const aliases = {
    cidade: "city", "localizacao": "city",
    idade: "age",
    profissao: "profession", trabalho: "profession",
    turno: "workShift", horario: "workShift",
    gostos: "likes", preferencias: "likes", "o que gosto": "likes",
    "nao gosto": "dislikes", desgostos: "dislikes",
    projetos: "projects",
    favoritos: "favorites"
  };
  const chave = aliases[campo];
  if (!chave) return false;
  return transacaoMemoria(() => {
    if (!marcarExclusao("profile:" + chave)) return false;
    if (chave === "likes" || chave === "dislikes" || chave === "projects") data.profile[chave] = [];
    else if (chave === "favorites") {
      data.profile.favorites = {};
      for (const metaKey of Object.keys(data.profileMeta)) {
        if (metaKey.startsWith("favorites:")) delete data.profileMeta[metaKey];
      }
    }
    else data.profile[chave] = null;
    delete data.profileMeta[chave];
    return true;
  });
}

function forget(q) {
  const key = applySyn(q);
  const marcaKey = "example:" + hashNota(key);
  const anteriores = data.examples;
  const marcaAnterior = data.deletedMemory[marcaKey];
  data.examples = data.examples.filter(x => applySyn(x.question) !== key);
  const removidos = anteriores.length - data.examples.length;
  if (!removidos && !marcaAnterior) return 0;
  if (!marcarExclusao(marcaKey)) { data.examples = anteriores; return -1; }
  if (!save()) {
    data.examples = anteriores;
    if (marcaAnterior) data.deletedMemory[marcaKey] = marcaAnterior;
    else delete data.deletedMemory[marcaKey];
    return -1;
  }
  return removidos;
}

function remember(k, v, source = "user_explicit", importUpdatedAt = 0) {
  if (typeof k !== "string") return false;
  const key = k.trim();
  if (!key || key.length > LIMITES_MEMORIA.chave || PROIBIDAS.has(key) || ehChaveSensivel(key)) return false;
  let valor = v;
  if (typeof valor === "string") {
    valor = valor.trim().slice(0, LIMITES_MEMORIA.valor);
    if (!valor || ehDadoSensivel(valor)) return false;
  } else if (typeof valor !== "number" && typeof valor !== "boolean") return false;
  else if (typeof valor === "number" && !Number.isFinite(valor)) return false;

  const marcaKey = "fact:" + key;
  const marcaAnterior = data.deletedMemory[marcaKey];
  const importTs = Number.isFinite(importUpdatedAt) && importUpdatedAt > 0 ? importUpdatedAt : 0;
  if (source === "imported_backup" && marcaAnterior && importTs <= marcaAnterior.deletedAt) return true;
  const tinha = Object.hasOwn(data.facts, key);
  const valorAnterior = data.facts[key], metaAnterior = data.factMeta[key];
  const historicoAnterior = data.factHistory[key] ? [...data.factHistory[key]] : undefined;
  const removido = [];
  const revisado = tinha && JSON.stringify(valorAnterior) !== JSON.stringify(valor);
  if (source === "user_explicit") delete data.deletedMemory[marcaKey];
  if (tinha && source === "imported_backup" && metaAnterior?.source === "user_explicit") {
    if (!revisado) return true;
    const historico = data.factHistory[key] || [];
    const jaExiste = historico.some(item => item.conflict && item.source === "imported_backup" && JSON.stringify(item.value) === JSON.stringify(valor));
    if (!jaExiste) historico.push({ value: valor, source: "imported_backup", updatedAt: Date.now(), conflict: true });
    data.factHistory[key] = historico.slice(-3);
    data.factMeta[key] = { ...metaAnterior, conflict: true };
    if (!save()) {
      if (marcaAnterior) data.deletedMemory[marcaKey] = marcaAnterior;
      else delete data.deletedMemory[marcaKey];
      if (historicoAnterior) data.factHistory[key] = historicoAnterior;
      else delete data.factHistory[key];
      if (metaAnterior) data.factMeta[key] = metaAnterior;
      else delete data.factMeta[key];
      return false;
    }
    return true;
  }
  if (!tinha && Object.keys(data.facts).length >= LIMITES_MEMORIA.factos) {
    const chaveAntiga = Object.keys(data.facts)[0];
    removido.push([chaveAntiga, data.facts[chaveAntiga], data.factMeta[chaveAntiga], data.factHistory[chaveAntiga]]);
    delete data.facts[chaveAntiga];
    delete data.factMeta[chaveAntiga];
    delete data.factHistory[chaveAntiga];
  }
  if (revisado) {
    const historico = data.factHistory[key] || [];
    historico.push({
      value: valorAnterior,
      source: metaAnterior?.source || "legacy",
      updatedAt: Number(metaAnterior?.updatedAt) || 0
    });
    data.factHistory[key] = historico.slice(-3);
  }
  data.facts[key] = valor;
  data.factMeta[key] = {
    source: ["user_explicit", "imported_backup", "legacy"].includes(source) ? source : "user_explicit",
    updatedAt: source === "imported_backup" && importTs ? importTs : Date.now(),
    revised: Boolean(revisado),
    conflict: false
  };
  if (!save()) {
    if (marcaAnterior) data.deletedMemory[marcaKey] = marcaAnterior;
    else if (source === "user_explicit") delete data.deletedMemory[marcaKey];
    if (tinha) {
      data.facts[key] = valorAnterior;
      if (metaAnterior) data.factMeta[key] = metaAnterior; else delete data.factMeta[key];
      if (historicoAnterior) data.factHistory[key] = historicoAnterior; else delete data.factHistory[key];
    } else {
      delete data.facts[key]; delete data.factMeta[key]; delete data.factHistory[key];
    }
    for (const [chave, antigo, meta, historico] of removido) {
      data.facts[chave] = antigo;
      if (meta) data.factMeta[chave] = meta;
      if (historico) data.factHistory[chave] = historico;
    }
    return false;
  }
  return true;
}

function recall(k) {
  const key = String(k || "");
  if (!key || PROIBIDAS.has(key) || !Object.hasOwn(data.facts, key)) return null;
  return data.facts[key] ?? null;
}

function recallWithMetadata(k) {
  const key = String(k || "");
  if (!key || PROIBIDAS.has(key) || !Object.hasOwn(data.facts, key)) return null;
  const meta = data.factMeta?.[key] || {};
  return {
    value: data.facts[key],
    source: meta.source || "legacy",
    updatedAt: Number(meta.updatedAt) || 0,
    revised: Boolean(meta.revised),
    conflict: Boolean(meta.conflict),
    history: (data.factHistory?.[key] || []).map(item => ({ ...item }))
  };
}

function listarConflitosMemoria() {
  return Object.keys(data.factMeta || {})
    .filter(chave => data.factMeta[chave]?.conflict === true && Object.hasOwn(data.facts, chave))
    .map(chave => ({
      chave,
      valorAtual: data.facts[chave],
      origemAtual: data.factMeta[chave].source || "legacy",
      atualizadoEm: Number(data.factMeta[chave].updatedAt) || 0,
      alternativas: (data.factHistory?.[chave] || [])
        .filter(item => item.conflict === true)
        .map(item => ({
          valor: item.value,
          origem: item.source || "legacy",
          atualizadoEm: Number(item.updatedAt) || 0
        }))
    }));
}

function formatarConflitosMemoria() {
  const conflitos = listarConflitosMemoria();
  if (!conflitos.length) {
    return "✅ Não há conflitos pendentes na memória. Os fatos confirmados não têm alternativas importadas aguardando revisão.";
  }
  const exibirValor = valor => String(valor)
    .replace(/[\r\n\x00-\x1f\x7f*_#\[\]()<>]/g, " ")
    .replace(/\u0060/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 160);
  const linhas = conflitos.slice(0, 10).map(item => {
    const alternativas = item.alternativas.length
      ? item.alternativas.map(alt => "   • Alternativa do backup: " + exibirValor(alt.valor)).join("\n")
      : "   • O backup trouxe outro valor, mas a alternativa detalhada não está disponível.";
    return "• " + exibirValor(item.chave) + "\n   • Valor confirmado neste aparelho: " + exibirValor(item.valorAtual) +
      "\n" + alternativas;
  });
  const restantes = conflitos.length > 10 ? "\n\nMais " + (conflitos.length - 10) + " conflito(s) não exibidos." : "";
  return "⚠️ **Encontrei informações conflitantes em backups:**\n\n" + linhas.join("\n\n") + restantes +
    "\n\nO valor confirmado neste aparelho foi preservado. Para corrigir, reafirme a informação na conversa (por exemplo: meu nome é ...).";
}

function logTopic(topic) {
  if (typeof topic !== "string") return false;
  const clean = textoMemoriaSeguro(topic, LIMITES_MEMORIA.topico);
  if (!clean || clean.length < 2) return false;
  const anteriores = data.topics;
  data.topics = [...data.topics.filter(x => normalize(x.topic) !== normalize(clean)), { topic: clean, at: Date.now() }].slice(-LIMITES_MEMORIA.topicos);
  if (!save()) { data.topics = anteriores; return false; }
  return true;
}

function getRecentTopics(limit = 10) {
  const n = Number.isFinite(limit) ? Math.max(0, Math.min(LIMITES_MEMORIA.topicos, Math.floor(limit))) : 10;
  return n ? data.topics.slice(-n).reverse().map(x => ({ ...x })) : [];
}

function getProfile() {
  return {
    ...data.profile,
    likes: [...data.profile.likes],
    dislikes: [...data.profile.dislikes],
    projects: [...data.profile.projects],
    favorites: { ...data.profile.favorites },
    userName: recall("userName")
  };
}

function contarConflitosMemoria() {
  // Fonte única para a UI, estatísticas e auditoria. A lista também garante
  // que só entram conflitos associados a fatos ainda existentes.
  return listarConflitosMemoria().length +
    data.examples.filter(item => item.conflict === true).length;
}

function getStats() {
  return {
    examples: data.examples.length,
    synonyms: Object.keys(data.synonyms || {}).length,
    facts: Object.keys(data.facts || {}).length,
    notes: data.notes.length,
    deletionMarkers: Object.keys(data.deletedMemory || {}).length,
    conflicts: contarConflitosMemoria()
  };
}

function getMemoryDiagnostics(agora = Date.now()) {
  const porTipo = { fact: 0, note: 0, example: 0, profile: 0 };
  for (const chave of Object.keys(data.deletedMemory || {})) {
    const tipo = chave.split(":")[0];
    if (Object.hasOwn(porTipo, tipo)) porTipo[tipo]++;
  }
  const fatos = Object.values(data.factMeta || {});
  const datas = [
    ...fatos.map(meta => Number(meta?.updatedAt) || 0),
    ...data.examples.map(item => Number(item.updatedAt) || 0),
    ...data.notes.map(item => Number(item.at) || 0)
  ].filter(at => at > 0);
  return Object.freeze({
    schemaVersion: 17,
    counts: Object.freeze({
      facts: Object.keys(data.facts || {}).length,
      examples: data.examples.length,
      notes: data.notes.length,
      synonyms: Object.keys(data.synonyms || {}).length,
      conflicts: contarConflitosMemoria(),
      deletionMarkers: Object.keys(data.deletedMemory || {}).length
    }),
    deletionsByType: Object.freeze({ ...porTipo }),
    oldestActiveTimestamp: datas.length ? Math.min(...datas) : null,
    checkedAt: Number.isFinite(agora) ? agora : Date.now()
  });
}

function searchMemory(query) {
  if (typeof query !== "string" || query.length > 500 || ehDadoSensivel(query)) return [];
  const q = applySyn(query);
  if (!q || q.length < 3) return [];
  const resultados = [];

  for (const ex of data.examples) {
    if (ex.conflict) continue;
    const s = similarity(q, applySyn(ex.question));
    if (s >= 0.45) resultados.push({
      camada: "aprendizado", score: s, texto: ex.question + " → " + ex.answer,
      source: ex.source || "legacy", updatedAt: Number(ex.updatedAt) || 0,
      conflict: false
    });
  }
  for (const n of data.notes) {
    const s = similarity(q, applySyn(n.text));
    if (s >= 0.4) resultados.push({
      camada: "nota", score: s, texto: n.text,
      source: n.source || "legacy", updatedAt: Number(n.at) || 0,
      conflict: false
    });
  }
  return resultados.sort((a, b) => b.score - a.score).slice(0, 4);
}

/* ---------- Termômetro Adaptativo de Humor, Emoção & Situação ---------- */

function detectTone(raw) {
  const s = String(raw || "");
  const n = normalize(s);
  const rindo = /😂|🤣|😄|😆|😜|🤪|\b(k{3,}|ha{2,}h?a?|rsrs+|hehe+|hue+)\b/i.test(s);
  const brincadeira = /\b(piada|charada|brincar|diverte|engracado|zoeira|humor)\b/.test(n);
  const frustrado = /\b(burro|burra|idiota|inutil|lixo|errou|errado|errada|nada a ver|nada haver|nao entende|nao entendeu|nunca entende|pqp|crlh|merda|porra|chato|chata|ruim|horrivel|droga|para de errar|muitos erros|esperava melhoras|tudo errado|que odio|odio disso|saco cheio|que saco|nao quero testar|q pergunta)\b/.test(n);
  const triste = /\b(triste|mal|ansioso|ansiosa|chorando|deprimido|deprimida|cansado|cansada|desanimado|desanimada|chateado|chateada|exausto|exausta|sozinho|sozinha|solidao|morrer|suicid|fui mandado|mandaram embora|demitido|demitida|perdi o emprego)\b/.test(n);
  const serio = /\b(codigo|erro|bug|problema|configuracao|trabalho|curriculo|revisar|contrato|golpe|imc|medico|resumo|estudar|turno)\b/.test(n);

  if (triste) return "triste";
  if (frustrado) return "frustrado";
  if (rindo || brincadeira) return "descontraido";
  if (serio || s.length > 180) return "serio";
  return "neutro";
}

function extractSituationalContext(raw) {
  const s = String(raw || "").trim();
  const n = normalize(s);
  if (!n || ehDadoSensivel(s) || s.length > 260) return;

  const mTurnoAtual = n.match(/\b(?:fui mandad[oa]|me mandaram|me mudaram|me colocaram|me passaram|mudei|mudaram|trocaram|vou trabalhar|trabalho|estou|to)\s+(?:para o |pro |no |de )?(?:turno\s+(?:de |da |do )?)?(dia|manha|tarde|noite|madrugada)\b/);
  const mTurnoAnt = n.match(/\b(?:eu\s+)?(?:trabalhava|estava|ficava|era)\s+(?:a |de |na |no )?(?:turno\s+(?:de |da |do )?)?(noite|madrugada|dia|manha|tarde)\b/);

  if ((/\b(turno|trabalh\w*|escala|horario|servico|emprego)\b/.test(n)) && (mTurnoAtual || mTurnoAnt)) {
    const sitAtual = sessionState.situation?.tipo === "trabalho_turno" ? { ...sessionState.situation } : { tipo: "trabalho_turno" };
    if (mTurnoAtual) {
      sitAtual.turnoNovo = mTurnoAtual[1];
      const novoTurno = "turno " + (mTurnoAtual[1] === "noite" || mTurnoAtual[1] === "manha" || mTurnoAtual[1] === "tarde" ? "da " : "do ") + mTurnoAtual[1];
      persistirCampo(data.profile, "workShift", novoTurno);
    }
    if (mTurnoAnt) sitAtual.turnoAntigo = mTurnoAnt[1];
    sitAtual.resumo = sitAtual.turnoAntigo && sitAtual.turnoNovo
      ? `saiu do turno da ${sitAtual.turnoAntigo} para o turno do ${sitAtual.turnoNovo}`
      : sitAtual.turnoNovo
        ? `foi colocado no turno do ${sitAtual.turnoNovo}`
        : `trabalhava no turno da ${sitAtual.turnoAntigo}`;
    updateSessionState({ activeThread: "trabalho_turno", situation: sitAtual, addEvent: s });
    return;
  }

  if (/\b(estou|to|tou|me sinto)\s+(?:muito\s+)?(triste|mal|chatead[oa]|ansios[oa]|desanimad[oa]|cansad[oa]|exaust[oa]|estressad[oa])\b/.test(n)) {
    const mEm = n.match(/\b(triste|mal|chatead[oa]|ansios[oa]|desanimad[oa]|cansad[oa]|exaust[oa]|estressad[oa])\b/);
    updateSessionState({
      emotion: /cansad|exaust/.test(mEm?.[1] || "") ? "cansado" : "triste",
      activeThread: sessionState.activeThread || "desabafo",
      addEvent: s
    });
    return;
  }

  if (/\b(que odio|odio|raiva|revoltado|revoltada|nao aguento|saco cheio)\b/.test(n)) {
    updateSessionState({ emotion: sessionState.emotion === "triste" ? "triste" : "frustrado", addEvent: s });
    return;
  }

  if (/\b(estou bem|to bem|melhorei|fiquei feliz|to feliz|animad[oa])\b/.test(n)) {
    updateSessionState({ emotion: "animado", addEvent: s });
  }
}

function updateTone(raw) {
  const s = String(raw || "").trim();
  const n = normalize(s);
  const instant = detectTone(raw);
  let score = Number(data.profile.humorScore || 0);

  if (instant === "frustrado") score = Math.max(-4, score - 2);
  else if (instant === "triste") score = Math.max(-3, score - 1.5);
  else if (instant === "serio") score = Math.max(-3, score - 0.5);
  else if (instant === "descontraido") score = Math.min(4, score + 1.5);
  else score = score > 0 ? Math.max(0, score - 0.15) : Math.min(0, score + 0.15);

  const humorAnterior = data.profile.humorScore;
  const interacoesAnteriores = data.profile.interactions;
  data.profile.humorScore = Number(score.toFixed(2));
  data.profile.interactions = (data.profile.interactions || 0) + 1;
  if (!save()) {
    data.profile.humorScore = humorAnterior;
    data.profile.interactions = interacoesAnteriores;
    score = Number(humorAnterior || 0);
  }

  extractSituationalContext(raw);

  if (instant === "triste") {
    updateSessionState({ emotion: "triste" });
  } else if (instant === "frustrado" && sessionState.emotion !== "triste") {
    updateSessionState({ emotion: "frustrado" });
  } else if (instant === "descontraido" || /^(obrigado|obrigada|valeu|tchau|boa noite|bom dia|boa tarde)\b/.test(n)) {
    updateSessionState({ emotion: "neutro" });
  } else if (instant === "neutro" || instant === "serio") {
    if (sessionState.emotion !== "neutro") {
      sessionState.neutralStreak = (sessionState.neutralStreak || 0) + 1;
      if (sessionState.neutralStreak >= 3 || s.startsWith("/")) {
        sessionState.emotion = "neutro";
        sessionState.neutralStreak = 0;
      }
      saveSession();
    }
  }

  const mood =
    instant === "frustrado" ? "frustrado" :
    instant === "triste" ? "triste" :
    instant === "serio" ? "serio" :
    sessionState.emotion === "triste" ? "triste" :
    score >= 1.2 || instant === "descontraido" ? "descontraido" :
    score <= -1.2 ? "serio" : "neutro";

  return { mood, instant, score: data.profile.humorScore, session: getSessionState() };
}

function getMood() {
  const score = Number(data.profile.humorScore || 0);
  const sess = getSessionState();
  const mood =
    sess.emotion === "triste" ? "triste" :
    sess.emotion === "frustrado" ? "frustrado" :
    score >= 1.2 ? "descontraido" :
    score <= -1.2 ? "serio" : "neutro";
  return {
    score,
    mood,
    emotion: sess.emotion,
    humorAllowed: score >= 0.8 && sess.emotion !== "triste" && sess.emotion !== "frustrado"
  };
}

function setPendingError(question, botResponse = "") {
  const pergunta = typeof question === "string" ? question.trim() : "";
  const resposta = typeof botResponse === "string" ? botResponse : "";
  if (!pergunta || pergunta.length > 400 || ehDadoSensivel(pergunta) || ehDadoSensivel(resposta)) return;
  pendingError = {
    question: pergunta,
    botResponse: resposta.slice(0, 200),
    at: Date.now()
  };
}

function getPendingError() {
  if (pendingError && (Date.now() - pendingError.at) > 5 * 60 * 1000) {
    pendingError = null;
  }
  return pendingError;
}

function clearPendingError() {
  pendingError = null;
}

/* ---------- Captura contínua de memória ---------- */

function pushUnique(arr, val, max = 50, source = "user_explicit", importUpdatedAt = 0) {
  if (typeof val !== "string") return false;
  const v = val.trim().replace(/[.!]+$/, "");
  if (!v || v.length < 2 || ehDadoSensivel(v)) return false;
  if (!arr.some(x => normalize(x) === normalize(v))) {
    const anteriores = [...arr];
    let campo = arr === data.profile.likes ? "likes" :
      arr === data.profile.dislikes ? "dislikes" :
      arr === data.profile.projects ? "projects" : null;
    const marcadorKey = campo ? "profile:" + campo : null;
    const marcadorAnterior = marcadorKey ? data.deletedMemory[marcadorKey] : undefined;
    const metaAnterior = campo ? data.profileMeta[campo] : undefined;
    arr.push(v);
    if (arr.length > max) arr.shift();
    if (campo && source === "user_explicit") {
      delete data.deletedMemory[marcadorKey];
      data.profileMeta[campo] = { updatedAt: Date.now() };
    } else if (campo && source === "imported_backup") {
      const importAt = Number.isFinite(importUpdatedAt) && importUpdatedAt > 0 ? importUpdatedAt : 0;
      if (!permitirImportacao(marcadorKey, importAt)) {
        arr.splice(0, arr.length, ...anteriores);
        return false;
      }
      if (importAt > 0) data.profileMeta[campo] = { updatedAt: importAt };
    }
    if (!save()) {
      arr.splice(0, arr.length, ...anteriores);
      if (marcadorKey) {
        if (marcadorAnterior) data.deletedMemory[marcadorKey] = marcadorAnterior;
        else delete data.deletedMemory[marcadorKey];
      }
      if (campo) {
        if (metaAnterior) data.profileMeta[campo] = metaAnterior;
        else delete data.profileMeta[campo];
      }
      return false;
    }
    return true;
  }
  return false;
}

const PROFISSOES_RE = /\b(programador\w*|desenvolvedor\w*|dev|mecanico|mecanica|eletricista|professor\w*|medico\w*|enfermeir\w*|advogad\w*|engenheir\w*|designer|motorista|entregador\w*|vendedor\w*|estudante|pedreiro|carpinteiro|barbeiro|cabeleireir\w*|cozinheir\w*|padeiro|contador\w*|tecnic[oa]|autonom[oa]|empreendedor\w*|freelancer|analista|garcom|porteiro|vigilante|operador\w*|atendente|balconista|soldador\w*|pintor\w*|marceneiro|agricultor\w*|music[oa]|fotograf[oa]|editor\w*|streamer|youtuber|policial|bombeiro|militar|psicolog[oa]|dentista|veterinari[oa]|farmaceutic[oa]|arquiteto|arquitetura|jornalista|auxiliar|assistente|gerente|supervisor\w*|diretor\w*|estagiari[oa]|aprendiz|servente|ajudante|webdesigner|suporte)\b/i;

const BLOQUEIO_PROFISSAO_RE = /\b(seu dono|seu criador|de boa|tranquilo|tranquila|cansado|cansada|triste|feliz|de|do|da|rizik|novo|nova|timid[oa]|legal|chato|chata|burr[oa]|assim|amigo|amiga|fa|fã|solteir[oa]|casad[oa]|homem|mulher|jovem|crianca|brasileir[oa]|adult[oa]|otimo|otima|pessimo|pessima|aqui|muito|pouco)\b/i;

function captureUserMemory(original) {
  const raw = String(original || "").trim();
  if (!raw || raw.includes("?") || raw.length > 140 || ehDadoSensivel(raw)) return null;

  let m = raw.match(/^(?:eu\s+)?(?:gosto muito de|gosto de|adoro|curto|amo)\s+(.+)$/i);
  if (m && !/^(te|voce|vc|ele|ela|que|quando|como|se|saber|ver|perguntar|disso|isso)\b/i.test(m[1])) {
    const item = m[1].trim().replace(/[.!]+$/, "");
    if (pushUnique(data.profile.likes, item)) {
      return `Anotado — vou lembrar que você gosta de ${item}.`;
    }
  }

  m = raw.match(/^(?:eu\s+)?(?:nao gosto de|não gosto de|detesto)\s+(.+)$/i);
  if (m && !/^(disso|isso|nada|de nada|que)\b/i.test(m[1])) {
    const item = m[1].trim().replace(/[.!]+$/, "");
    if (pushUnique(data.profile.dislikes, item)) {
      return `Certo, vou lembrar que você não curte ${item}.`;
    }
  }

  const naoCidade = /^(boa|paz|maior|menor|ferro|aco|verdade|mentira|familia|casa|longe|perto|volta|acordo|novo|confianca|palavra|respeito|noite|dia|turno)$/i;
  m = raw.match(/^(?:eu\s+)?(?:moro em|moro no|moro na|sou de|sou do|sou da|vivo em)\s+(.+)$/i);
  if (m && m[1].split(/\s+/).length <= 5 && !naoCidade.test(normalize(m[1]))) {
    const city = m[1].trim().replace(/[.!]+$/, "").slice(0, 45);
    if (!persistirCampo(data.profile, "city", city)) return "Não consegui salvar essa informação no armazenamento local. Tente novamente após liberar espaço.";
    return `Guardei que você é de ${data.profile.city}.`;
  }

  m = raw.match(/^(?:eu\s+)?tenho\s+(\d{1,2})\s+anos$/i);
  if (m) {
    const age = Number(m[1]);
    if (age < 1 || age > 120) return "A idade informada precisa estar entre 1 e 120 anos.";
    if (!persistirCampo(data.profile, "age", age)) return "Não consegui salvar essa informação no armazenamento local. Tente novamente após liberar espaço.";
    return `Anotado: ${data.profile.age} anos.`;
  }

  m = raw.match(/^(?:eu\s+)?(?:trabalho como|minha profiss[aã]o [eé]|sou)\s+(?:um\s+|uma\s+)?([A-Za-zÀ-ÿ\s]{3,40})$/i);
  if (m) {
    const prof = m[1].trim().replace(/[.!]+$/, "");
    const veioDeSou = /^(?:eu\s+)?sou\b/i.test(raw);
    const profNorm = normalize(prof);
    const ehProfReal = PROFISSOES_RE.test(profNorm);
    const bloqueada = BLOQUEIO_PROFISSAO_RE.test(profNorm);

    if (prof.split(/\s+/).length <= 4 && !bloqueada && (!veioDeSou || ehProfReal)) {
      if (!persistirCampo(data.profile, "profession", prof)) return "Não consegui salvar essa informação no armazenamento local. Tente novamente após liberar espaço.";
      return `Guardei que você atua como ${prof}.`;
    }
  }

  m = raw.match(/^(?:eu\s+)?(?:estou|to)\s+(?:criando|fazendo|desenvolvendo|estudando|aprendendo)\s+(.+)$/i);
  if (m && !/^(nada|isso|testando|tentando)\b/i.test(m[1])) {
    const proj = m[1].trim().replace(/[.!]+$/, "");
    if (pushUnique(data.profile.projects, proj, 25)) {
      return `Legal — anotei que você está trabalhando em ${proj}.`;
    }
  }

  m = raw.match(/^meu\s+(filme|jogo|anime|livro|time|cantor|banda|cor|comida|linguagem)\s+favorit[oa]\s+(?:e|é)\s+(.+)$/i);
  if (m) {
    const cat = m[1].toLowerCase();
    const val = m[2].trim().replace(/[.!]+$/, "");
    if (!PROIBIDAS.has(cat)) {
      if (!persistirCampo(data.profile.favorites, cat, val)) return "Não consegui salvar esse favorito no armazenamento local. Tente novamente após liberar espaço.";
    }
    return `Guardei: seu ${cat} favorito é ${val}.`;
  }

  return null;
}

function bestExample(text) {
  const key = applySyn(fixTypos(text));
  if (key.length < 3) return { item: null, score: 0 };
  let best = null, score = 0;
  for (const ex of data.examples) {
    const s = similarity(key, applySyn(ex.question));
    if (s > score) { score = s; best = ex; }
  }
  return { item: best, score };
}

function classify(message) {
  const t = fixTypos(message);
  const c = t.replace(/\s/g, "");

  if (/(?:que dia|quando|em que ano)\s+(?:voce|a bach|bach)\s+foi\s+criad[oa]/.test(t)) return "created";
  if (/quem criou voce|quem te criou|quem fez voce|quem te fez|quem desenvolveu voce|quem criou bach|quem criou a bach|quem e (?:o )?(?:seu|teu) criador|quem e voce/.test(t) ||
    /quemcriouvoce|quemfezvoce|quemcrioubach/.test(c)) return "identity";
  if (/^(?:quais|que)\s+pesquisas?\s+(?:voce\s+)?(?:faz|realiza|consegue\s+fazer|sabe\s+fazer)/.test(t) ||
      /^o\s+que\s+(?:voce\s+)?(?:pesquisa|busca)$/.test(t)) return "searchCapabilities";
  if (/o que (?:voce )?(?:faz|pode fazer|consegue fazer|da pra fazer|sabe fazer)|oque (?:voce )?(?:faz|pode fazer|sabe fazer)|que voce sabe fazer|faz de bom|suas capacidades|suas funcoes/.test(t) ||
    /oquevocefaz|oquevocepode|quevocefaz/.test(c)) return "capabilities";
  if (/^(voce )?sabe (ler|resolver|entender|interpretar|analisar)/.test(t)) return "canread";
  if (/^(oi|ola|eai|opa|bom dia|boa tarde|boa noite|hello|hi|hey|hola|bonjour|ciao|hallo)$/.test(t)) return "greeting";
  if (/^(bora|vamos|partiu|vambora|vamos nessa|bora la)$/.test(t)) return "encouragement";
  if (/^(beleza|blz|legal|massa|show|bacana|top|otimo|otima)$/.test(t)) return "positive";
  if (/^(e voce|e vc)$/.test(t)) return "reciprocal";
  if (/^(tudo bem|como vai|como voce esta|bem e voce|bem e vc|to bem e voce|estou bem e voce|tudo certo)$/.test(t)) return "wellbeing";
  if (/^(obrigado|obrigada|valeu|agradecido|agradecida|thanks|gracias|merci|danke)$/.test(t)) return "thanks";
  if (/^(tchau|ate mais|falou|fui|ate logo|bye|adios)$/.test(t)) return "goodbye";
  if (/^(?:que horas sao|que horas e|que hora e|qual (?:e )?(?:a )?hora(?: agora)?|hora agora|me diz as horas|diz as horas)$/.test(t)) return "time";
  if (/^(?:que dia (?:e )?hoje|hoje e que dia|qual (?:e )?(?:a )?data(?: de hoje)?|data de hoje|que data e hoje)$/.test(t)) return "date";
  if (/^(?:(?:voce )?(?:lembra|sabe) )?(?:qual (?:e )?(?:o )?|como (?:se )?chama (?:o )?)?meu nome$/.test(t) ||
      /^(?:(?:voce )?(?:lembra|sabe) )?quem (?:eu sou|e eu|sou eu)$/.test(t) ||
      /^(?:voce )?(?:me conhece|lembra o meu nome|sabe o meu nome)$/.test(t)) return "name";
  if (/^(onde (eu )?moro|qual (e )?(a )?minha cidade)$/.test(t)) return "city";
    if (/^(quantos anos (eu )?tenho|qual (e )?(a )?minha idade)$/.test(t)) return "age";
  if (/^(do que eu gosto|quais (sao )?(os )?meus gostos)$/.test(t)) return "likes";
  if (/^(do que eu nao gosto|o que eu nao curto|o que eu detesto)$/.test(t)) return "dislikes";
  if (/^(qual (e )?(a )?minha profissao|no que eu trabalho|qual (e )?(o )?meu trabalho)$/.test(t)) return "profession";
  if (/^(quais (sao )?(os )?meus projetos|o que eu estou criando|no que estou trabalhando)$/.test(t)) return "projects";
  if (/^(?:mostr[ae]\s+)?(?:o que|quais coisas)\s+(?:voce\s+)?(?:ja\s+)?(?:aprendeu|aprendendo|memorizou|te ensinei|eu te ensinei)(?:\s+(?:comigo|ate agora|ate aqui|hoje|de mim|sobre mim))?$/.test(t)) return "learnedSummary";
  if (/^(?:(?:voce )?(?:lembra|sabe) de mim|o que voce lembra de mim|o que voce sabe de mim|o que voce sabe sobre mim|(?:voce )?lembra do que falamos|do que falamos|quais assuntos falamos)$/.test(t)) return "memorySummary";
  return "unknown";
}

const R = (text, intent) => ({ handled: true, intent, text });

function analyzeText(txt) {
  const words = txt.trim().split(/\s+/).length;
  const code = /(\bconst\b|\bfunction\b|=>|<\/?[a-z]+>|\bimport\b|\bexport\b|\breturn\b)/.test(txt);
  return "Recebi um texto grande: " + words + " palavras e " + txt.length + " caracteres." +
    (code ? " Parece código de programação." : "") +
    "\n\nPosso resumir, explicar o funcionamento, pesquisar trechos com `/rag` ou revisar o código.";
}

const HELP =
  "Posso te ajudar de várias formas:\n\n" +
  "💬 **Conversar e ensinar**\n" +
  "• `ensine: pergunta => resposta` • `corrija: pergunta => nova resposta`\n" +
  "• `esqueça: pergunta` remove uma resposta aprendida; `esqueça fato: chave`, `esqueça nota: texto` e `esqueça perfil: cidade` removem outras memórias.\n" +
  "• Exclusões ficam registradas para não serem restauradas por backups antigos.\n" +
  "• `/conflitos memoria` mostra informações de backup divergentes e orienta a reafirmar o valor correto.\n" +
  "• `sinônimo: gíria = palavra`\n" +
  "• `meu nome é ...` / `eu gosto de ...` / `moro em ...`\n\n" +
  "🔎 **Pesquisar, arquivos e traduzir**\n" +
  "• `pesquise sobre ...` / `/rag pergunta` nos seus arquivos salvos\n" +
  "• `o que significa ...` / `como se diz ... em inglês` / `clima em Cidade`\n\n" +
  "🛠️ **Ferramentas rápidas**\n" +
  "• `/ajuda` • `/app pomodoro` • `/calc` • `/converter` • `/revisar` • `/executar`";

function buildLearnedSummary() {
  const syns = Object.entries(data.synonyms || {});
  const out = ["🧠 **O QUE EU JÁ APRENDI ATÉ AGORA:**\n"];

  if (data.examples.length) {
    out.push("📚 **Respostas ensinadas (" + data.examples.length + "):**");
    for (const ex of data.examples.slice(-8).reverse()) {
      out.push("• “" + ex.question + "” → " + String(ex.answer).slice(0, 90) + (ex.answer.length > 90 ? "…" : ""));
    }
    out.push("");
  } else {
    out.push("📚 **Respostas ensinadas:** nenhuma ainda (use `ensine: pergunta => resposta`).\n");
  }

  if (syns.length) {
    out.push("🔁 **Sinônimos aprendidos (" + syns.length + "):** " + syns.slice(-10).map(([a, b]) => a + " = " + b).join(", ") + "\n");
  }

  if (data.notes.length) {
    out.push("📝 **Notas guardadas (" + data.notes.length + "):** " + data.notes.slice(-5).map(n => n.text).join(" | ") + "\n");
  }

  out.push(buildMemorySummary());
  return out.join("\n");
}

function buildMemorySummary() {
  const nome = recall("userName");
  const p = data.profile;
  const sess = getSessionState();
  const parts = [];
  parts.push("**Camada 1 — Sessão Atual:**");
  parts.push("• Tom atual: " + (sess.emotion || "neutro"));
  if (sess.lastTopic) parts.push("• Assunto ativo: " + sess.lastTopic);
  if (sess.situation?.resumo) parts.push("• Situação citada: " + sess.situation.resumo);
  if (sess.lastEvents?.length) parts.push("• Eventos recentes: " + sess.lastEvents.slice(-3).join(" | "));

  parts.push("\n**Camada 2 — Perfil:**");
  if (nome) parts.push("• Nome: " + nome);
  if (p.age) parts.push("• Idade: " + p.age + " anos");
  if (p.city) parts.push("• Cidade: " + p.city);
  if (p.profession) parts.push("• Profissão: " + p.profession);
  if (p.workShift) parts.push("• Turno / trabalho citado: " + p.workShift);
  if (p.likes.length) parts.push("• Gostos: " + p.likes.join(", "));
  if (p.dislikes.length) parts.push("• Não curte: " + p.dislikes.join(", "));
  if (p.projects.length) parts.push("• Projetos/estudos: " + p.projects.join(", "));
  const favs = Object.entries(p.favorites || {});
  if (favs.length) parts.push("• Favoritos: " + favs.map(([k, v]) => k + " = " + v).join("; "));

  parts.push("\n**Camada 3 — Memória Semântica & Tópicos:**");
  parts.push("• Respostas ensinadas: " + data.examples.length + " • Notas: " + data.notes.length);
  if (data.topics.length) parts.push("• Assuntos recentes (" + data.topics.length + "): " + data.topics.slice(-10).map(x => x.topic).join(", "));
  const conflitosPendentes = listarConflitosMemoria().length;
  if (conflitosPendentes) parts.push("• Conflitos de backup aguardando confirmação: " + conflitosPendentes + " (use /conflitos memoria)");

  return "🧠 **MEMÓRIA EM 3 CAMADAS:**\n\n" + parts.join("\n");
}

function importarMemoriaSegura(d) {
  if (!d || typeof d !== "object" || Array.isArray(d)) return false;
  return transacaoMemoria(() => {
    if (Array.isArray(d.examples)) {
      for (const e of d.examples.slice(-LIMITES_MEMORIA.exemplos)) {
        if (e && typeof e === "object" && typeof e.question === "string" && typeof e.answer === "string") {
          learn(e.question, e.answer, "imported_backup", Number(e.updatedAt) || 0);
        }
      }
    }
    if (d.deletedMemory && typeof d.deletedMemory === "object" &&
        !Array.isArray(d.deletedMemory) && Object.keys(d.deletedMemory).length > 1000) {
      return false;
    }
    const exclusoesBackup = limparExclusoes(d.deletedMemory);
    for (const [chave, marca] of Object.entries(exclusoesBackup)) {
      const atual = data.deletedMemory[chave];
      if (!atual && Object.keys(data.deletedMemory).length >= 1000) return false;
      if (!atual || marca.deletedAt > atual.deletedAt) data.deletedMemory[chave] = marca;
    }
    aplicarExclusoesImportadas();

    const fatosImportados = limparObjPlano(d.facts, LIMITES_MEMORIA.valor, LIMITES_MEMORIA.factos, true);
    for (const [chave, valor] of Object.entries(fatosImportados)) {
      const updatedAt = Number(d.factMeta?.[chave]?.updatedAt) || 0;
      remember(chave, valor, "imported_backup", updatedAt);
    }

    if (d.factHistory && typeof d.factHistory === "object") {
      const historico = limparHistoricoFatos(d.factHistory, data.facts);
      for (const [chave, entradas] of Object.entries(historico)) {
        data.factHistory[chave] = [...(data.factHistory[chave] || []), ...entradas].slice(-3);
      }
    }

    if (d.synonyms && typeof d.synonyms === "object" && !Array.isArray(d.synonyms)) {
      for (const k of Object.keys(d.synonyms)) {
        if (!PROIBIDAS.has(k) && typeof d.synonyms[k] === "string") learnSynonym(k, d.synonyms[k]);
      }
    }

    if (Array.isArray(d.notes)) {
      for (const n of d.notes.slice(-LIMITES_MEMORIA.notas)) {
        if (!n || typeof n !== "object" || Array.isArray(n)) continue;
        const note = textoMemoriaSeguro(n.text, LIMITES_MEMORIA.nota);
        if (!note) continue;
        const at = Number.isFinite(n.at) && n.at > 0 ? n.at : Date.now();
        const marker = data.deletedMemory["note:" + hashNota(note)];
        if (marker && at <= marker.deletedAt) continue;
        adicionarNotaImportada(note, at);
      }
    }

    if (d.profile && typeof d.profile === "object" && !Array.isArray(d.profile)) {
      const metaBackup = limparMetaPerfil(d.profileMeta);
      const ts = campo => Number(metaBackup[campo]?.updatedAt) || 0;
      if (!exclusaoMaisNova("profile:likes", ts("likes")) && Array.isArray(d.profile.likes)) {
        d.profile.likes.slice(-LIMITES_MEMORIA.listaPerfil).forEach(x => pushUnique(data.profile.likes, x, LIMITES_MEMORIA.listaPerfil, "imported_backup", ts("likes")));
      }
      if (!exclusaoMaisNova("profile:dislikes", ts("dislikes")) && Array.isArray(d.profile.dislikes)) {
        d.profile.dislikes.slice(-LIMITES_MEMORIA.listaPerfil).forEach(x => pushUnique(data.profile.dislikes, x, LIMITES_MEMORIA.listaPerfil, "imported_backup", ts("dislikes")));
      }
      if (!exclusaoMaisNova("profile:projects", ts("projects")) && Array.isArray(d.profile.projects)) {
        d.profile.projects.slice(-25).forEach(x => pushUnique(data.profile.projects, x, 25, "imported_backup", ts("projects")));
      }
      const city = textoMemoriaSeguro(d.profile.city, 45);
      const profession = textoMemoriaSeguro(d.profile.profession, 80);
      const workShift = textoMemoriaSeguro(d.profile.workShift, 80);
      const campos = [["city", city], ["profession", profession], ["workShift", workShift]];
      // Backup só preenche lacunas e respeita exclusões explícitas mais recentes neste aparelho.
      for (const [campo, valor] of campos) {
        if (valor && !data.profile[campo] && permitirImportacao("profile:" + campo, ts(campo))) {
          data.profile[campo] = valor;
          data.profileMeta[campo] = { updatedAt: ts(campo) || Date.now() };
        }
      }
      if (!data.profile.age && Number.isInteger(d.profile.age) && d.profile.age >= 1 && d.profile.age <= 120 &&
          permitirImportacao("profile:age", ts("age"))) {
        data.profile.age = d.profile.age;
        data.profileMeta.age = { updatedAt: ts("age") || Date.now() };
      }
      const favoritosImportados = limparObjPlano(d.profile.favorites, 80, 20, true);
      if (!exclusaoMaisNova("profile:favorites", ts("favorites"))) {
        for (const [categoria, favorito] of Object.entries(favoritosImportados)) {
          const metaFav = Number(metaBackup["favorites:" + categoria]?.updatedAt) || ts("favorites");
          if (!Object.hasOwn(data.profile.favorites, categoria) && permitirImportacao("profile:favorites", metaFav)) {
            data.profile.favorites[categoria] = favorito;
            data.profileMeta["favorites:" + categoria] = { updatedAt: metaFav || Date.now() };
          }
        }
      }
    }
    return true;
  });
}

function think(message) {
  const original = String(message || "").trim();
  const t = normalize(original);
  if (!t) return R("Pode escrever sua mensagem!", "empty");

  if (pending) {
    const p = pending;
    pending = null;
    if (/^(sim|s|isso|exato|isso mesmo|pode ser)$/.test(t)) {
      learn(p.original, p.answer);
      return R(p.answer, "autocorrected");
    }
    if (/^(nao|n|nope)$/.test(t)) {
      return R("Certo. Se quiser ensinar a resposta certa: `ensine: pergunta => resposta`.", "declined");
    }
  }

  let m = original.match(/^(?:ensine|corrija|corrigir)\s*:\s*(.+?)\s*=>\s*(.+)$/is);
  if (m) {
    if (!learn(m[1], m[2])) return R("Não foi possível salvar esse conteúdo na memória.", "learning");
    clearPendingError();
    return R("Aprendi! Guardei essa resposta na memória e já vou usar daqui pra frente.", "learning");
  }

  m = original.match(/^(?:esque[cç]a|apague|exclua)\s+(fato|nota|perfil)\s*:\s*(.+)$/i);
  if (m) {
    const tipo = normalize(m[1]);
    const sucesso = tipo === "fato" ? forgetFact(m[2]) :
      tipo === "nota" ? forgetNote(m[2]) : forgetProfileField(m[2]);
    if (!sucesso) return R("Não encontrei essa informação ou não consegui registrar a exclusão no armazenamento.", "forget");
    return R("Pronto. Apaguei essa informação da memória e registrei a exclusão para que backups antigos não a restaurem.", "forget");
  }

  m = original.match(/^(?:esque[cç]a|apague)\s*:\s*(.+)$/i);
  if (m) {
    const n = forget(m[1]);
    if (n < 0) return R("Não consegui salvar a alteração. A resposta continua na memória.", "forget");
    return R(n ? "Pronto, esqueci essa resposta." : "Não encontrei isso na minha memória.", "forget");
  }

  m = original.match(/^sin[oô]nimos?\s*:\s*(.+?)\s*=\s*(.+)$/i);
  if (m) {
    const ladoA = [...new Set(m[1].split(",").map(normalize).filter(Boolean))];
    const b = normalize(m[2]);
    if (!ladoA.length || ladoA.length > 50 || !b || b.includes(" ") || ladoA.some(a => a.includes(" ") || PROIBIDAS.has(a)) || PROIBIDAS.has(b)) {
      return R("Use até 50 palavras simples e sem espaços. Ex: `sinônimo: blz = beleza`", "synonym");
    }
    const anterior = { ...data.synonyms };
    for (const a of ladoA) {
      if (!learnSynonym(a, b)) {
        data.synonyms = anterior;
        save();
        return R("Não consegui salvar o sinônimo no armazenamento local.", "synonym");
      }
    }
    return R(`Entendi: ${ladoA.map(x => `"${x}"`).join(", ")} passa a significar "${b}".`, "synonym");
  }

  m = original.match(/^(?:meu nome [eé]|me chamo|pode me chamar de)\s+(.+)$/i);
  if (m) {
    const limpo = m[1]
      .replace(/\s+(?:sabia|viu|ta|tá|ok|hein|po|pô|cara|mano|vei|véi|nmrl)\s*[!.]*$/i, "")
      .trim()
      .replace(/[.!]+$/, "")
      .slice(0, 40);
    const nome = limpo ? limpo.charAt(0).toUpperCase() + limpo.slice(1) : "";
    if (nome) {
      remember("userName", nome);
      return R(`Prazer, ${nome}. Vou lembrar do seu nome nas próximas conversas.`, "name-set");
    }
  }

  m = original.match(/^lembre\s*:\s*(.+)$/i);
  if (m) {
    if (ehDadoSensivel(m[1])) return R("Por segurança, não guardo senhas, tokens, contatos ou documentos pessoais nas notas. 🔒", "note");
    const anteriores = data.notes;
    const nota = m[1].trim().slice(0, 300);
    const marcaKey = "note:" + hashNota(nota);
    const marcaAnterior = data.deletedMemory[marcaKey];
    delete data.deletedMemory[marcaKey];
    data.notes = [...data.notes, { text: nota, at: Date.now(), source: "user_explicit" }].slice(-LIMITES_MEMORIA.notas);
    if (!save()) {
      data.notes = anteriores;
      if (marcaAnterior) data.deletedMemory[marcaKey] = marcaAnterior;
      else delete data.deletedMemory[marcaKey];
      return R("Não consegui salvar a nota: o armazenamento local pode estar cheio.", "note");
    }
    return R("Anotado.", "note");
  }
  if (/^(o que voce lembra|oque voce lembra|minhas notas)$/.test(t)) {
    return R(
      data.notes.length
        ? "Notas guardadas:\n" + data.notes.slice(-10).map((n, i) => (i + 1) + ". " + n.text).join("\n")
        : "Ainda não há notas salvas. Use `lembre: algo`.",
      "notes"
    );
  }

  if (/^\/(exportar|backup)$/i.test(original.trim())) {
    return R("Copie e guarde este backup:\n\n" + JSON.stringify(data), "export");
  }
  m = original.match(/^importar mem[oó]ria\s*:\s*(\{[\s\S]+\})$/i);
  if (m) {
    if (m[1].length > LIMITES_MEMORIA.backupChars) return R("Backup grande demais. O limite para importar é de 500 mil caracteres.", "import");
    try {
      const d = JSON.parse(m[1]);
      if (!importarMemoriaSegura(d)) return R("Não foi possível importar: o backup é inválido ou o armazenamento está sem espaço. A memória anterior foi preservada.", "import");
      return R("Memória importada com sucesso.", "import");
    } catch {
      return R("Esse backup não está válido. Copie o texto completo.", "import");
    }
  }

  const comandoConflitos = original.trim().toLowerCase();
  if (
    comandoConflitos === "/conflitos" ||
    comandoConflitos === "/conflitos memoria" ||
    t === "conflitos memoria" ||
    t === "conflitos de memoria" ||
    t === "ver conflitos de memoria"
  ) {
    return R(formatarConflitosMemoria(), "memory-conflicts");
  }

  if (/^(estatisticas|status|memoria)$/.test(t)) {
    const s = getStats();
    const mInfo = getMood();
    return R(
      `🧠 Respostas aprendidas: ${s.examples}\nSinônimos: ${s.synonyms}\nFatos: ${s.facts}\nNotas: ${s.notes}\nAssuntos lembrados: ${data.topics.length}\nTom atual: ${mInfo.mood}`,
      "stats"
    );
  }
  if (/^(ajuda|comandos|help)$/.test(t)) return R(HELP, "help");

  const pareceCodigo = /(\bconst\b|\bfunction\b|=>|<\/?[a-z]+>|\bimport\b|\bexport\b|\bdef\s+\w+\(|\bclass\s+\w+)/i.test(original);
  const muitasLinhas = original.split("\n").length >= 5;
  if (original.length > 600 || (pareceCodigo && original.length > 140) || (muitasLinhas && original.length > 220)) {
    return R(analyzeText(original), "longtext");
  }

  const memResp = captureUserMemory(original);
  if (memResp) return R(memResp, "profile-memory");

  const intent = classify(original);

  if (intent === "created") return R("Fui criada por Rizik em 2026 e sigo recebendo atualizações constantes.", "identity");
  if (intent === "identity") return R("Sou a BACH AI 🧠, criada por Rizik para rodar leve e gratuita com motor próprio, memória em 3 camadas, leitura de mídia/códigos e pesquisa na web.", "identity");
  if (intent === "searchCapabilities") {
    return R(
      "🌐 **As pesquisas que eu faço direto para você:**\n\n" +
      "• **Web Geral & Notícias:** Yahoo Brasil, Bing, DuckDuckGo, Wikipédia, Wikidata e BBC Brasil (com filtragem anti-propaganda).\n" +
      "• **YouTube & GitHub:** busco links de vídeos (`busca no youtube ...`) e repositórios/códigos (`procura no github ...`).\n" +
      "• **Animes, Séries & Mídias Livres:** MyAnimeList (Jikan), TVmaze, Openverse, Wikimedia Commons e Internet Archive.\n" +
      "• **Locais & Clima:** previsão de 7 dias e endereços no mapa/GPS.\n• **Seus Arquivos (RAG):** pesquisa local com `/rag sua pergunta`.",
      "capabilities"
    );
  }

  const { item, score } = bestExample(original);
  if (item && score >= 0.85) {
    item.uses = (item.uses || 0) + 1;
    save();
    return R(item.answer, "learned");
  }
  if (item && score >= 0.72 && t.split(" ").length >= 3) {
    pending = { original, answer: item.answer };
    return R(`Você quis dizer “${item.question}”? (sim/não)`, "confirm");
  }

  const nome = recall("userName");
  switch (intent) {
    case "greeting":
      return R(pick([
        nome ? `Olá, ${nome}. Como você está hoje?` : "Olá! Como você está hoje?",
        nome ? `Oi, ${nome}. Em que posso ajudar?` : "Oi! Em que posso ajudar?"
      ]), intent);
    case "encouragement":
      return R("Certo — o que vamos fazer agora?", intent);
    case "positive":
      return R("Ótimo.", intent);
    case "reciprocal":
    case "wellbeing":
      return { handled: false, intent, text: null };
    case "thanks":
      return R("Por nada! Se precisar de mais alguma coisa, é só chamar.", intent);
    case "goodbye":
      return R("Até logo. O que conversamos continua salvo aqui.", intent);
    case "capabilities":
      return R("Converso mantendo o fio da conversa, lembro do seu perfil e contexto, pesquiso na internet (Bing, Yahoo BR, Wikipédia, YouTube, GitHub, músicas e fotos livres), crio apps (`/app`), executo JS (`/executar`), reviso textos e códigos (`/revisar`), traduzo idiomas, leio fotos/vídeos e monto guias práticos. Digite `/ajuda` para ver todos os comandos!", intent);
    case "canread":
      return R("Sim — leio textos, códigos, links, fotos (incluindo OCR em prints) e vídeos.", intent);
    case "time":
      return R("Agora são " + new Date().toLocaleTimeString("pt-BR") + ".", intent);
    case "date":
      return R("Hoje é " + new Date().toLocaleDateString("pt-BR") + ".", intent);
    case "name":
      return R(nome ? "Seu nome é **" + nome + "**." + (data.profile.city ? " Você comentou que é de " + data.profile.city + "." : "") : "Ainda não sei seu nome. Se quiser que eu lembre, diga `meu nome é ...`.", intent);
    case "city":
      return R(data.profile.city ? "Você me disse que é de " + data.profile.city + "." : "Ainda não sei onde você mora.", intent);
    case "age":
      return R(data.profile.age ? "Você me disse que tem " + data.profile.age + " anos." : "Ainda não sei sua idade.", intent);
    case "likes":
      return R(data.profile.likes.length ? "Você comentou que gosta de: " + data.profile.likes.join(", ") + "." : "Ainda não sei do que você gosta.", intent);
    case "dislikes":
      return R(data.profile.dislikes.length ? "Você comentou que não curte: " + data.profile.dislikes.join(", ") + "." : "Você ainda não me disse algo que não gosta.", "likes");
    case "profession":
      return R(data.profile.profession ? "Você me disse que atua como **" + data.profile.profession + "**." : (data.profile.workShift ? "Você comentou que está no " + data.profile.workShift + "." : "Ainda não sei com o que você trabalha."), "memorySummary");
    case "projects":
      return R(data.profile.projects.length ? "Você comentou que está trabalhando/estudando em: " + data.profile.projects.join(", ") + "." : "Ainda não anotamos nenhum projeto seu por aqui.", "memorySummary");
    case "learnedSummary":
      return R(buildLearnedSummary(), "memorySummary");
    case "memorySummary":
      return R(buildMemorySummary(), intent);
    default:
      return { handled: false, intent, text: null };
  }
}

export const RizikBrain = {
  think,
  learn,
  learnSynonym,
  forget,
  forgetFact,
  forgetNote,
  forgetProfileField,
  remember,
  recall,
  logTopic,
  getRecentTopics,
  getProfile,
  getStats,
  getMemoryDiagnostics,
  searchMemory,
  recallWithMetadata,
  listarConflitosMemoria,
  normalize,
  updateTone,
  getMood,
  detectTone,
  getSessionState,
  updateSessionState,
  resetSessionState,
  setPendingError,
  getPendingError,
  clearPendingError
};
