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
const BASE = {
  name: "BACH AI",
  facts: {},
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
  version: 15
};

function limparObjPlano(src, maxValLen = 500) {
  const out = {};
  if (!src || typeof src !== "object" || Array.isArray(src)) return out;
  for (const k of Object.keys(src)) {
    if (PROIBIDAS.has(k)) continue;
    const v = src[k];
    if (typeof v === "string") out[k] = v.slice(0, maxValLen);
    else if (typeof v === "number" || typeof v === "boolean") out[k] = v;
  }
  return out;
}

function load() {
  try {
    const storage = globalThis.localStorage;
    if (!storage) return JSON.parse(JSON.stringify(BASE));
    const s = JSON.parse(storage.getItem(KEY));
    if (s && typeof s === "object" && !Array.isArray(s)) {
      return {
        ...BASE,
        ...s,
        name: "BACH AI",
        version: 15,
        facts: limparObjPlano(s.facts, 400),
        examples: Array.isArray(s.examples) ? s.examples : [],
        synonyms: limparObjPlano(s.synonyms, 80),
        notes: Array.isArray(s.notes) ? s.notes : [],
        profile: {
          ...BASE.profile,
          ...(s.profile && typeof s.profile === "object" ? s.profile : {}),
          likes: Array.isArray(s.profile?.likes) ? s.profile.likes : [],
          dislikes: Array.isArray(s.profile?.dislikes) ? s.profile.dislikes : [],
          projects: Array.isArray(s.profile?.projects) ? s.profile.projects : [],
          profession: typeof s.profile?.profession === "string" ? s.profile.profession.slice(0, 80) : null,
          workShift: typeof s.profile?.workShift === "string" ? s.profile.workShift.slice(0, 80) : null,
          favorites: limparObjPlano(s.profile?.favorites, 80),
          humorScore: Number.isFinite(s.profile?.humorScore) ? s.profile.humorScore : 0,
          interactions: Number.isFinite(s.profile?.interactions) ? s.profile.interactions : 0
        },
        topics: Array.isArray(s.topics) ? s.topics : []
      };
    }
  } catch (e) {
    console.warn("Erro ao carregar:", e);
  }
  return JSON.parse(JSON.stringify(BASE));
}

let data = load();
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
    const storage = globalThis.sessionStorage;
    if (!storage) return defaultSession();
    const s = JSON.parse(storage.getItem(KEY_SESSION) || "null");
    if (s && typeof s === "object" && !Array.isArray(s)) {
      return {
        ...defaultSession(),
        ...s,
        neutralStreak: Number.isFinite(s.neutralStreak) ? s.neutralStreak : 0,
        lastEvents: Array.isArray(s.lastEvents) ? s.lastEvents.slice(-16) : [],
        lastItems: Array.isArray(s.lastItems) ? s.lastItems.slice(0, 10) : [],
        threadLog: Array.isArray(s.threadLog) ? s.threadLog.slice(-40) : []
      };
    }
  } catch {}
  return defaultSession();
}

let sessionState = loadSession();

function saveSession() {
  try {
    sessionState.updatedAt = Date.now();
    const storage = globalThis.sessionStorage;
    if (!storage) return;
    storage.setItem(KEY_SESSION, JSON.stringify(sessionState));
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
  if (patch.activeThread !== undefined) sessionState.activeThread = patch.activeThread;
  if (patch.situation !== undefined) {
    sessionState.situation = patch.situation
      ? { ...(sessionState.situation || {}), ...patch.situation, at: Date.now() }
      : null;
  }
  if (typeof patch.lastBotQuestion === "string") sessionState.lastBotQuestion = patch.lastBotQuestion.slice(0, 220);
  if (typeof patch.lastBotIntent === "string") sessionState.lastBotIntent = patch.lastBotIntent.slice(0, 40);
  if (typeof patch.lastTopic === "string") sessionState.lastTopic = patch.lastTopic.slice(0, 120);
  if (Array.isArray(patch.lastItems)) {
    sessionState.lastItems = patch.lastItems.filter(x => typeof x === "string").slice(0, 10);
  }
  if (typeof patch.addEvent === "string" && patch.addEvent.trim()) {
    sessionState.lastEvents = [...(sessionState.lastEvents || []), patch.addEvent.trim().slice(0, 140)].slice(-16);
  }
  if (patch.addThread && typeof patch.addThread === "object") {
    const item = {
      q: String(patch.addThread.q || "").slice(0, 120),
      intent: String(patch.addThread.intent || "").slice(0, 40),
      topic: String(patch.addThread.topic || "").slice(0, 80),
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

function save() {
  try {
    const storage = globalThis.localStorage;
    if (!storage) return;
    storage.setItem(KEY, JSON.stringify(data));
  } catch (e) {
    console.warn("Erro ao salvar:", e);
  }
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
  const ratio = 1 - lev(a, b) / Math.max(a.length, b.length);
  const A = new Set(a.split(" ").map(stemPt));
  const B = new Set(b.split(" ").map(stemPt));
  const inter = [...A].filter(w => B.has(w)).length;
  const jac = inter / new Set([...A, ...B]).size;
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
  for (const note of data.notes) {
    if (typeof note?.text === "string") normalize(note.text).split(" ").forEach(w => v.add(w));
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

function learn(q, a) {
  q = String(q || "").trim().slice(0, 400);
  a = String(a || "").trim().slice(0, 2500);
  if (!q || !a || ehSegredo(q) || ehSegredo(a)) return false;
  const key = applySyn(q);
  const i = data.examples.findIndex(x => applySyn(x.question) === key);
  const item = {
    question: q,
    answer: a,
    updatedAt: Date.now(),
    uses: i >= 0 ? data.examples[i].uses || 0 : 0
  };
  if (i >= 0) data.examples[i] = item;
  else data.examples.push(item);
  save();
  return true;
}

function learnSynonym(from, to) {
  const a = normalize(from).replace(/\s+/g, "");
  const b = normalize(to);
  if (!a || !b || b.includes(" ") || PROIBIDAS.has(a) || PROIBIDAS.has(b)) return false;
  data.synonyms[a] = b;
  save();
  return true;
}
function forget(q) {
  const key = applySyn(q);
  const n = data.examples.length;
  data.examples = data.examples.filter(x => applySyn(x.question) !== key);
  save();
  return n - data.examples.length;
}

function remember(k, v) {
  const key = String(k || "");
  if (!key || PROIBIDAS.has(key)) return;
  data.facts[key] = v;
  save();
}

function recall(k) {
  const key = String(k || "");
  if (!key || PROIBIDAS.has(key) || !Object.hasOwn(data.facts, key)) return null;
  return data.facts[key] ?? null;
}

function logTopic(topic) {
  const clean = String(topic || "").trim().slice(0, 80);
  if (!clean || clean.length < 2) return;
  data.topics = data.topics.filter(x => normalize(x.topic) !== normalize(clean));
  data.topics.push({ topic: clean, at: Date.now() });
  data.topics = data.topics.slice(-300);
  save();
}

function getRecentTopics(limit = 10) {
  return data.topics.slice(-limit).reverse();
}

function getProfile() {
  return { ...data.profile, userName: recall("userName") };
}

function getStats() {
  return {
    examples: data.examples.length,
    synonyms: Object.keys(data.synonyms || {}).length,
    facts: Object.keys(data.facts || {}).length,
    notes: data.notes.length
  };
}

const MEMORY_STOPWORDS = new Set(
  "a ao aos as com como da das de do dos e ela elas ele eles em essa esse esta este eu foi isso isto ja lhe mais mas me meu minha meus minhas na nas nem no nos nossa nosso o os ou para pela pelas pelo pelos por porque qual quando que quem se seu sua seus suas sem um uma uns umas voce voces".split(" ")
);

function memoryStem(word) {
  if (word.length < 6) return word;
  const suffixes = [
    "amentos", "imentos", "acoes", "icoes", "adoras", "adores",
    "amento", "imento", "acao", "icao", "ando", "endo", "indo",
    "mente", "ados", "adas", "idos", "idas", "ado", "ada", "ido",
    "ida", "oes", "aes", "es", "s"
  ];
  for (const suffix of suffixes) {
    if (word.length - suffix.length >= 3 && word.endsWith(suffix)) {
      return word.slice(0, -suffix.length);
    }
  }
  return word;
}

function memoryTokens(value, correct = false) {
  const base = correct ? fixTypos(value) : normalize(value);
  return applySyn(base).split(/[^a-z0-9]+/)
    .filter(word => word.length > 2 && !MEMORY_STOPWORDS.has(word))
    .map(memoryStem);
}

function memoryTerms(value, correct = false) {
  return [...new Set(memoryTokens(value, correct))];
}

function inferMemoryKind(value) {
  const text = normalize(value);
  if (/\b(decidimos|decisao|decisoes|ficou definido|vamos usar)\b/.test(text)) return "decisao";
  if (/\b(plano|planejamento|roadmap|proximo passo|meta|objetivo)\b/.test(text)) return "plano";
  if (/\b(corrigir|corrigido|correcao|bug|erro|falha)\b/.test(text)) return "correcao";
  if (/\b(prefiro|preferencia|nao quero|quero manter)\b/.test(text)) return "preferencia";
  if (/\b(implementar|implementacao|construir|construindo|adicionar|desenvolver)\b/.test(text)) return "implementacao";
  return "conhecimento";
}

function inferMemoryProject(value) {
  const text = normalize(value);
  const projects = Array.isArray(data.profile?.projects) ? data.profile.projects : [];
  const match = projects
    .filter(project => typeof project === "string" && normalize(project).length > 2)
    .sort((a, b) => normalize(b).length - normalize(a).length)
    .find(project => text.includes(normalize(project)));
  if (match) return String(match).slice(0, 80);
  return /\b(bach|rizik ia|rizik)\b/.test(text) ? "BACH AI / RIZIK-IA" : "";
}

function noteMetadata(text, explicitTags = [], createdAt = Date.now()) {
  const kind = inferMemoryKind(text);
  const project = inferMemoryProject(text);
  const now = Date.now();
  const tags = [];
  const seen = new Set();
  const addTag = value => {
    const tag = String(value || "").trim().replace(/^#/, "").slice(0, 50);
    const key = normalize(tag);
    if (!key || seen.has(key) || ehSegredo(tag)) return;
    seen.add(key);
    tags.push(tag);
  };
  for (const tag of Array.isArray(explicitTags) ? explicitTags : []) addTag(tag);
  addTag(kind);
  if (project) addTag("projeto:" + project);
  const stop = new Set([...MEMORY_STOPWORDS, "projeto", "projetos", "bach", "rizik"]);
  for (const word of normalize(text).split(" ")) {
    if (word.length >= 5 && !stop.has(word)) addTag(word);
    if (tags.length >= 10) break;
  }
  const status = kind === "decisao" ? "decidido"
    : kind === "plano" ? "planejado"
    : kind === "correcao" ? (/\b(corrigido|resolvido|feito)\b/.test(normalize(text)) ? "resolvido" : "em_revisao")
    : "ativo";
  return {
    kind: kind,
    project: project || "",
    status: status,
    tags: tags,
    createdAt: Number(createdAt) || now,
    updatedAt: now,
    at: now,
    layer: "knowledge"
  };
}

function saveNote(text, explicitTags = [], createdAt = Date.now()) {
  const clean = String(text || "").trim().slice(0, 300);
  if (!clean || ehSegredo(clean)) return { ok: false, added: false };
  const metadata = noteMetadata(clean, explicitTags, createdAt);
  const key = normalize(clean);
  const index = data.notes.findIndex(note => note && normalize(note.text) === key);
  if (index >= 0) {
    const previous = data.notes[index];
    const combinedTags = [...(Array.isArray(previous.tags) ? previous.tags : []), ...metadata.tags];
    metadata.tags = [...new Map(combinedTags.map(tag => [normalize(tag), tag])).values()].slice(0, 12);
    metadata.createdAt = Number(previous.createdAt || previous.at) || metadata.createdAt;
    data.notes[index] = { ...previous, text: clean, ...metadata };
  } else {
    data.notes.push({ text: clean, ...metadata });
  }
  data.notes = data.notes.slice(-500);
  save();
  return { ok: true, added: index < 0, note: index < 0 ? data.notes[data.notes.length - 1] : data.notes[index] };
}

function searchMemory(query) {
  const normalizedQuery = applySyn(fixTypos(query));
  const queryTokens = memoryTerms(query, true);
  if (!normalizedQuery || normalizedQuery.length < 3 || !queryTokens.length) return [];

  const docs = [];
  for (const example of data.examples) {
    const title = String(example?.question || "").slice(0, 400);
    const content = String(example?.answer || "").slice(0, 2500);
    if (!title || !content) continue;
    docs.push({
      camada: "aprendizado",
      tipo: "exemplo",
      title: title,
      content: content,
      texto: title + " → " + content,
      tags: Array.isArray(example.tags) ? example.tags : [],
      project: inferMemoryProject(title + " " + content),
      kind: "aprendizado",
      status: "ativo",
      at: Number(example.updatedAt) || 0
    });
  }
  for (const note of data.notes) {
    const content = String(note?.text || "").slice(0, 300);
    if (!content) continue;
    const metadata = noteMetadata(content, note.tags, Number(note.createdAt || note.at) || Date.now());
    docs.push({
      camada: "nota",
      tipo: "conhecimento",
      title: String(note.title || content.slice(0, 90)),
      content: content,
      texto: content,
      tags: Array.isArray(note.tags) ? note.tags : metadata.tags,
      project: String(note.project || metadata.project || ""),
      kind: String(note.kind || metadata.kind),
      status: String(note.status || metadata.status),
      at: Number(note.updatedAt || note.at) || 0
    });
  }
  if (!docs.length) return [];

  const indexes = docs.map(doc => {
    const frequencies = Object.create(null);
    let length = 0;
    const add = (value, weight) => {
      const field = memoryTokens(value);
      for (const term of field) {
        frequencies[term] = (frequencies[term] || 0) + weight;
        length += weight;
      }
    };
    add(doc.title, 2.6);
    add(doc.tags.join(" "), 1.5);
    add(doc.kind + " " + doc.project, 1.25);
    add(doc.content, 1);
    return { doc, frequencies, length: Math.max(length, 1) };
  });

  const documentFrequency = Object.create(null);
  for (const term of queryTokens) {
    documentFrequency[term] = indexes.reduce((count, item) =>
      count + (item.frequencies[term] ? 1 : 0), 0);
  }
  const averageLength = indexes.reduce((sum, item) => sum + item.length, 0) / indexes.length;

  return indexes.map(item => {
    let bm25 = 0;
    let matched = 0;
    for (const term of queryTokens) {
      const frequency = item.frequencies[term] || 0;
      if (!frequency) continue;
      matched += 1;
      const df = documentFrequency[term] || 0;
      const idf = Math.log(1 + (indexes.length - df + 0.5) / (df + 0.5));
      const k1 = 1.35;
      const b = 0.72;
      const denominator = frequency + k1 * (1 - b + b * item.length / Math.max(averageLength, 1));
      bm25 += idf * (frequency * (k1 + 1)) / denominator;
    }

    const coverage = matched / queryTokens.length;
    const normalizedBm25 = bm25 / (bm25 + 0.8);
    const titleTerms = memoryTerms(item.doc.title);
    const tagTerms = memoryTerms(item.doc.tags.join(" "));
    const projectTerms = memoryTerms(item.doc.project);
    const exactFieldMatch = queryTokens.every(term =>
      titleTerms.includes(term) || tagTerms.includes(term) || projectTerms.includes(term));
    if (queryTokens.length === 1 && !exactFieldMatch) return null;

    const titleSimilarity = similarity(normalizedQuery, applySyn(normalize(item.doc.title)));
    const phraseMatch = normalize(item.doc.title) === normalize(normalizedQuery) ||
      (normalizedQuery.length >= 8 && normalize(item.doc.texto).includes(normalize(normalizedQuery)));
    const score = phraseMatch
      ? 1
      : Math.min(1, coverage * 0.68 + normalizedBm25 * 0.25 + titleSimilarity * 0.07);

    return {
      camada: item.doc.camada,
      tipo: item.doc.tipo,
      score: score,
      texto: item.doc.texto,
      metadata: {
        title: item.doc.title,
        kind: item.doc.kind,
        project: item.doc.project,
        status: item.doc.status,
        tags: item.doc.tags.slice(0, 12),
        at: item.doc.at
      },
      _coverage: coverage
    };
  }).filter(item => item && item.score >= 0.36 && item._coverage >= 0.34)
    .sort((a, b) => b.score - a.score || b.metadata.at - a.metadata.at)
    .slice(0, 4)
    .map(({ _coverage, ...item }) => item);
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
  if (!n || ehSegredo(s) || s.length > 260) return;

  const mTurnoAtual = n.match(/\b(?:fui mandad[oa]|me mandaram|me mudaram|me colocaram|me passaram|mudei|mudaram|trocaram|vou trabalhar|trabalho|estou|to)\s+(?:para o |pro |no |de )?(?:turno\s+(?:de |da |do )?)?(dia|manha|tarde|noite|madrugada)\b/);
  const mTurnoAnt = n.match(/\b(?:eu\s+)?(?:trabalhava|estava|ficava|era)\s+(?:a |de |na |no )?(?:turno\s+(?:de |da |do )?)?(noite|madrugada|dia|manha|tarde)\b/);

  if ((/\b(turno|trabalh\w*|escala|horario|servico|emprego)\b/.test(n)) && (mTurnoAtual || mTurnoAnt)) {
    const sitAtual = sessionState.situation?.tipo === "trabalho_turno" ? { ...sessionState.situation } : { tipo: "trabalho_turno" };
    if (mTurnoAtual) {
      sitAtual.turnoNovo = mTurnoAtual[1];
      data.profile.workShift = "turno " + (mTurnoAtual[1] === "noite" || mTurnoAtual[1] === "manha" || mTurnoAtual[1] === "tarde" ? "da " : "do ") + mTurnoAtual[1];
      save();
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

  data.profile.humorScore = Number(score.toFixed(2));
  data.profile.interactions = (data.profile.interactions || 0) + 1;
  save();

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
  if (!question || ehSegredo(question)) return;
  pendingError = {
    question: String(question).trim(),
    botResponse: String(botResponse || "").slice(0, 200),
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

function pushUnique(arr, val, max = 50) {
  const v = val.trim().replace(/[.!]+$/, "");
  if (!v || v.length < 2) return false;
  if (!arr.some(x => normalize(x) === normalize(v))) {
    arr.push(v);
    if (arr.length > max) arr.shift();
    save();
    return true;
  }
  return false;
}

const PROFISSOES_RE = /\b(programador\w*|desenvolvedor\w*|dev|mecanico|mecanica|eletricista|professor\w*|medico\w*|enfermeir\w*|advogad\w*|engenheir\w*|designer|motorista|entregador\w*|vendedor\w*|estudante|pedreiro|carpinteiro|barbeiro|cabeleireir\w*|cozinheir\w*|padeiro|contador\w*|tecnic[oa]|autonom[oa]|empreendedor\w*|freelancer|analista|garcom|porteiro|vigilante|operador\w*|atendente|balconista|soldador\w*|pintor\w*|marceneiro|agricultor\w*|music[oa]|fotograf[oa]|editor\w*|streamer|youtuber|policial|bombeiro|militar|psicolog[oa]|dentista|veterinari[oa]|farmaceutic[oa]|arquiteto|arquitetura|jornalista|auxiliar|assistente|gerente|supervisor\w*|diretor\w*|estagiari[oa]|aprendiz|servente|ajudante|webdesigner|suporte)\b/i;

const BLOQUEIO_PROFISSAO_RE = /\b(seu dono|seu criador|de boa|tranquilo|tranquila|cansado|cansada|triste|feliz|de|do|da|rizik|novo|nova|timid[oa]|legal|chato|chata|burr[oa]|assim|amigo|amiga|fa|fã|solteir[oa]|casad[oa]|homem|mulher|jovem|crianca|brasileir[oa]|adult[oa]|otimo|otima|pessimo|pessima|aqui|muito|pouco)\b/i;

function captureUserMemory(original) {
  const raw = String(original || "").trim();
  if (!raw || raw.includes("?") || raw.length > 140) return null;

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
    data.profile.city = m[1].trim().replace(/[.!]+$/, "").slice(0, 45);
    save();
    return `Guardei que você é de ${data.profile.city}.`;
  }

  m = raw.match(/^(?:eu\s+)?tenho\s+(\d{1,2})\s+anos$/i);
  if (m) {
    data.profile.age = Number(m[1]);
    save();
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
      data.profile.profession = prof;
      save();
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
      data.profile.favorites[cat] = val;
      save();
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
  "• `esqueça: pergunta` • `sinônimo: gíria = palavra`\n" +
  "• `meu nome é ...` / `eu gosto de ...` / `moro em ...`\n\n" +
  "🔎 **Pesquisar, arquivos e traduzir**\n" +
  "• `pesquise sobre ...` / `/rag pergunta` nos seus arquivos salvos\n" +
  "• `lembre [tags]: conteúdo` guarda conhecimento local com metadados\n" +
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

  return "🧠 **MEMÓRIA EM 3 CAMADAS:**\n\n" + parts.join("\n");
}

function importarMemoriaSegura(d) {
  if (!d || typeof d !== "object" || Array.isArray(d)) return false;

  if (Array.isArray(d.examples)) {
    for (const e of d.examples.slice(0, 2000)) {
      if (e && typeof e.question === "string" && typeof e.answer === "string") learn(e.question, e.answer);
    }
  }
  Object.assign(data.facts, limparObjPlano(d.facts, 400));

  if (d.synonyms && typeof d.synonyms === "object" && !Array.isArray(d.synonyms)) {
    for (const k of Object.keys(d.synonyms)) {
      if (!PROIBIDAS.has(k) && typeof d.synonyms[k] === "string") learnSynonym(k, d.synonyms[k]);
    }
  }

  if (Array.isArray(d.notes)) {
    for (const note of d.notes.slice(0, 500)) {
      if (note && typeof note.text === "string" && !ehSegredo(note.text)) {
        saveNote(note.text.slice(0, 300), note.tags, Number(note.createdAt || note.at) || Date.now());
      }
    }
  }

  if (d.profile && typeof d.profile === "object" && !Array.isArray(d.profile)) {
    if (Array.isArray(d.profile.likes)) d.profile.likes.filter(x => typeof x === "string").forEach(x => pushUnique(data.profile.likes, x));
    if (Array.isArray(d.profile.dislikes)) d.profile.dislikes.filter(x => typeof x === "string").forEach(x => pushUnique(data.profile.dislikes, x));
    if (Array.isArray(d.profile.projects)) d.profile.projects.filter(x => typeof x === "string").forEach(x => pushUnique(data.profile.projects, x, 25));
    if (typeof d.profile.city === "string") data.profile.city = d.profile.city.slice(0, 45);
    if (typeof d.profile.profession === "string") data.profile.profession = d.profile.profession.slice(0, 80);
    if (typeof d.profile.workShift === "string") data.profile.workShift = d.profile.workShift.slice(0, 80);
    if (Number.isFinite(d.profile.age)) data.profile.age = d.profile.age;
    Object.assign(data.profile.favorites, limparObjPlano(d.profile.favorites, 80));
  }

  save();
  return true;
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

  m = original.match(/^(?:esque[cç]a|apague)\s*:\s*(.+)$/i);
  if (m) {
    const n = forget(m[1]);
    return R(n ? "Pronto, esqueci essa resposta." : "Não encontrei isso na minha memória.", "forget");
  }

  m = original.match(/^sin[oô]nimos?\s*:\s*(.+?)\s*=\s*(.+)$/i);
  if (m) {
    const ladoA = m[1].split(",").map(normalize).filter(Boolean);
    const b = normalize(m[2]);
    if (!ladoA.length || !b || b.includes(" ") || ladoA.some(a => a.includes(" ") || PROIBIDAS.has(a)) || PROIBIDAS.has(b)) {
      return R("Use palavras simples. Ex: `sinônimo: blz = beleza`", "synonym");
    }
    ladoA.forEach(a => { data.synonyms[a] = b; });
    save();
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

  m = original.match(/^lembre(?:\s*\[([^\]]{1,160})\])?\s*:\s*(.+)$/is);
  if (m) {
    const noteText = String(m[2] || "").trim();
    if (ehSegredo(noteText)) return R("Por segurança, não guardo senhas ou comandos administrativos nas notas. 🔒", "note");
    const tags = m[1] ? m[1].split(",").map(tag => tag.trim()).filter(Boolean).slice(0, 8) : [];
    const result = saveNote(noteText, tags);
    if (!result.ok) return R("Não consegui guardar essa nota com segurança.", "note");
    return R(result.added ? "Anotado na memória de conhecimento local." : "Atualizei essa nota sem criar uma duplicata.", "note");
  }
  if (/^(o que voce lembra|oque voce lembra|minhas notas)$/.test(t)) {
    return R(
      data.notes.length
        ? "Notas guardadas:\n" + data.notes.slice(-10).map((note, i) => {
            const labels = [note.project, note.kind, note.status, ...(Array.isArray(note.tags) ? note.tags.slice(0, 3) : [])].filter(Boolean);
            return (i + 1) + ". " + (labels.length ? "[" + labels.join(" · ") + "] " : "") + note.text;
          }).join("\n")
        : "Ainda não há notas salvas. Use `lembre: algo`.",
      "notes"
    );
  }

  if (/^\/(exportar|backup)$/i.test(original.trim())) {
    return R("Copie e guarde este backup:\n\n" + JSON.stringify(data), "export");
  }
  m = original.match(/^importar mem[oó]ria\s*:\s*(\{[\s\S]+\})$/i);
  if (m) {
    try {
      const d = JSON.parse(m[1]);
      if (!importarMemoriaSegura(d)) return R("Esse backup não está válido.", "import");
      return R("Memória importada com sucesso.", "import");
    } catch {
      return R("Esse backup não está válido. Copie o texto completo.", "import");
    }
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
  remember,
  recall,
  logTopic,
  getRecentTopics,
  getProfile,
  getStats,
  searchMemory,
  addNote: saveNote,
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
