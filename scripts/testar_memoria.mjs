import assert from "node:assert/strict";

const exemplos = Array.from({ length: 2005 }, (_, i) => ({
  question: "pergunta exemplo " + i,
  answer: "resposta exemplo " + i,
  updatedAt: i + 1,
  uses: 0
}));
const fatos = {
  email: "pessoa@example.com",
  apiToken: "ghp_123456789012345678901234",
  ...Object.fromEntries(Array.from({ length: 205 }, (_, i) => ["fato" + i, "valor" + i]))
};
const sinonimos = Object.fromEntries(Array.from({ length: 510 }, (_, i) => ["syn" + i, "word" + i]));
sinonimos.secret = "ghp_123456789012345678901234";

const seed = {
  facts: fatos,
  examples: exemplos,
  synonyms: sinonimos,
  notes: [
    ...Array.from({ length: 505 }, (_, i) => ({ text: "nota segura " + i, at: i + 1 })),
    { text: "contato pessoa@example.com", at: 9999 },
    null
  ],
  profile: {
    city: "pessoa@example.com",
    age: 999,
    likes: [
      ...Array.from({ length: 55 }, (_, i) => "gosto " + i),
      "email pessoa@example.com",
      null
    ],
    dislikes: ["filme", 5],
    projects: ["BACH AI"],
    // Profession is intentionally absent so the import test can prove gap-filling.
    workShift: null,
    favorites: { cor: "roxo", email: "pessoa@example.com" }
  },
  topics: [
    ...Array.from({ length: 305 }, (_, i) => ({ topic: "assunto " + i, at: i + 1 })),
    { topic: "telefone 11999999999", at: 9999 },
    null
  ]
};
const sessionSeed = {
  emotion: "nao-validada",
  activeThread: "thread segura",
  situation: {
    tipo: "trabalho_turno",
    resumo: "email pessoa@example.com",
    turnoNovo: "noite"
  },
  lastBotQuestion: "meu email é pessoa@example.com",
  lastBotIntent: "chat",
  lastTopic: "telefone 11999999999",
  lastEvents: ["assunto seguro", "email pessoa@example.com"],
  lastItems: ["resumo seguro", "token: ghp_123456789012345678901234"],
  threadLog: [
    { q: "pergunta segura", topic: "BACH", intent: "chat", at: 1 },
    { q: "email pessoa@example.com", topic: "BACH", intent: "chat", at: 2 }
  ]
};

function criarStorage(inicial = {}) {
  const mapa = new Map(Object.entries(inicial));
  return {
    getItem: key => mapa.has(key) ? mapa.get(key) : null,
    setItem: (key, value) => mapa.set(key, String(value)),
    removeItem: key => mapa.delete(key),
    clear: () => mapa.clear(),
    key: index => [...mapa.keys()][index] ?? null,
    get length() { return mapa.size; }
  };
}

globalThis.localStorage = criarStorage({ rizik_brain_v1: JSON.stringify(seed) });
globalThis.sessionStorage = criarStorage({ bach_session_state_v1: JSON.stringify(sessionSeed) });

const { RizikBrain } = await import("../brain.js?test=memoria-guardrails");
const statsInicial = RizikBrain.getStats();
assert.equal(statsInicial.facts, 200, "Fatos antigos devem ser limitados e dados sensíveis removidos.");
assert.equal(statsInicial.examples, 2000, "Exemplos carregados devem respeitar o limite.");
assert.equal(statsInicial.synonyms, 500, "Sinônimos carregados devem respeitar o limite.");
assert.ok(statsInicial.notes <= 500, "Notas carregadas devem respeitar o limite.");
assert.ok(RizikBrain.getRecentTopics(999).length <= 300, "Tópicos carregados devem respeitar o limite.");
assert.equal(RizikBrain.recall("email"), null);
assert.equal(RizikBrain.recall("apiToken"), null);

const perfil = RizikBrain.getProfile();
assert.equal(perfil.city, null, "Cidade com e-mail não deve permanecer na memória.");
assert.equal(perfil.age, null, "Idade fora do intervalo plausível deve ser descartada.");
assert.ok(perfil.likes.length <= 50, "Lista de gostos deve ser limitada.");
assert.ok(!perfil.likes.some(x => /@|email/i.test(x)), "Contato não pode permanecer no perfil.");
assert.equal(perfil.favorites.email, undefined, "Chaves de contato não podem entrar nos favoritos.");

const sessao = RizikBrain.getSessionState();
assert.equal(sessao.emotion, "neutro", "Estado emocional desconhecido deve voltar ao padrão.");
assert.equal(sessao.lastBotQuestion, "", "Perguntas com contato não devem ser restauradas.");
assert.equal(sessao.lastTopic, "", "Tópicos com telefone não devem ser restaurados.");
assert.equal(sessao.situation, null, "Situação com dado sensível deve ser descartada.");
assert.ok(!sessao.lastEvents.some(x => /@/.test(x)));
assert.ok(!sessao.lastItems.some(x => /ghp_/.test(x)));
assert.equal(sessao.threadLog.length, 1, "Entradas de diálogo sensíveis devem ser filtradas.");

assert.equal(RizikBrain.remember("userEmail", "pessoa@example.com"), false);
assert.equal(RizikBrain.remember("telefone", "11999999999"), false);
assert.equal(RizikBrain.remember("__proto__", "valor"), false);
assert.equal(RizikBrain.remember("objeto", { valor: 1 }), false);
assert.equal(RizikBrain.remember("preferencia", "respostas curtas"), true);
assert.equal(RizikBrain.recall("preferencia"), "respostas curtas");
assert.equal(RizikBrain.recallWithMetadata("preferencia").source, "user_explicit");
assert.equal(RizikBrain.remember("preferencia", "respostas detalhadas"), true);
assert.equal(RizikBrain.recallWithMetadata("preferencia").revised, true);
assert.equal(RizikBrain.recallWithMetadata("preferencia").history.length, 1);
assert.equal(RizikBrain.recallWithMetadata("preferencia").history[0].value, "respostas curtas");

assert.equal(RizikBrain.learn("pergunta de contato", "pessoa@example.com"), false);
assert.equal(RizikBrain.learn("pergunta segura", "resposta segura"), true);
assert.equal(RizikBrain.learnSynonym("abc", "senha"), true, "Palavra educativa 'senha' deve ser permitida como vocabulário.");
assert.equal(RizikBrain.learnSynonym("segredo", "ghp_123456789012345678901234"), false);
const sinonimosAntesDoComando = RizikBrain.getStats().synonyms;
const aliasesExcessivos = Array.from({ length: 51 }, (_, i) => "alias" + i).join(", ");
assert.match(RizikBrain.think("sinônimos: " + aliasesExcessivos + " = palavra").text, /até 50/i);
assert.equal(RizikBrain.getStats().synonyms, sinonimosAntesDoComando, "Comando acima do limite não deve gravar parcialmente.");
const respostaSinonimos = RizikBrain.think("sinônimos: apelido, apelido, codinome = nome").text;
assert.match(respostaSinonimos, /"apelido", "codinome"/, "Aliases repetidos devem aparecer uma única vez.");
assert.equal(RizikBrain.getStats().synonyms, Math.min(500, sinonimosAntesDoComando + 2), "O catálogo não pode ultrapassar 500 sinônimos.");
assert.equal(RizikBrain.logTopic("email pessoa@example.com"), false);
assert.equal(RizikBrain.logTopic("projeto BACH AI"), true);
RizikBrain.setPendingError("meu telefone 11999999999", "resposta");
assert.equal(RizikBrain.getPendingError(), null);

const noteBlocked = RizikBrain.think("lembre: meu email é pessoa@example.com");
assert.match(noteBlocked.text, /não guardo/i);
assert.match(RizikBrain.think("lembre: revisar testes da BACH").text, /Anotado/);
assert.match(RizikBrain.think("lembre: guia para configurar um e-mail profissional").text, /Anotado/,
  "Conteúdo educativo sobre e-mail não deve ser confundido com dado pessoal.");

assert.match(RizikBrain.think("moro em Nova Esperança").text, /Guardei que você é de Nova Esperança/);
assert.match(RizikBrain.think("tenho 27 anos").text, /27 anos/);
assert.match(RizikBrain.think("meu jogo favorito é xadrez").text, /xadrez/);

const importData = {
  facts: {
    origem: "importado com segurança",
    email: "pessoa@example.com",
    senha: "abc12345",
    preferencia: "backup antigo"
  },
  examples: [
    { question: "pergunta importada", answer: "resposta importada" },
    { question: "pergunta privada", answer: "email pessoa@example.com" }
  ],
  notes: [
    { text: "nota importada", at: 2 },
    { text: "telefone 11999999999", at: 3 }
  ],
  profile: {
    city: "Maringá",
    age: 31,
    profession: "motorista",
    workShift: "turno da noite",
    likes: ["leitura", "telefone 11999999999"],
    projects: ["BACH AI"],
    favorites: { jogo: "damas", cor: "roxo", email: "pessoa@example.com" }
  }
};
const importado = RizikBrain.think("importar memória: " + JSON.stringify(importData));
assert.match(importado.text, /importada com sucesso/i);
assert.equal(RizikBrain.recall("origem"), "importado com segurança");
assert.equal(RizikBrain.recallWithMetadata("origem").source, "imported_backup");
assert.equal(RizikBrain.recall("preferencia"), "respostas detalhadas", "Backup antigo não deve sobrescrever fato confirmado nesta sessão.");
assert.equal(RizikBrain.recallWithMetadata("preferencia").conflict, true, "Conflito deve ficar marcado para revisão.");
assert.ok(RizikBrain.recallWithMetadata("preferencia").history.some(item =>
  item.conflict && item.source === "imported_backup" && item.value === "backup antigo"
), "Valor conflitante importado deve ficar no histórico, sem substituir o atual.");
assert.equal(RizikBrain.recall("email"), null);
assert.equal(RizikBrain.recall("senha"), null);
assert.equal(RizikBrain.getProfile().age, 27, "Backup antigo não deve substituir idade já informada nesta sessão.");
assert.equal(RizikBrain.getProfile().city, "Nova Esperança", "Backup antigo não deve substituir cidade atual.");
assert.equal(RizikBrain.getProfile().favorites.jogo, "xadrez", "Backup antigo não deve substituir favorito já salvo.");
assert.equal(RizikBrain.getProfile().favorites.cor, "roxo", "Backup pode preencher um favorito ainda ausente.");
assert.equal(RizikBrain.getProfile().profession, "motorista", "Backup pode preencher a profissão que estava ausente no aparelho.");
assert.equal(RizikBrain.getProfile().workShift, "turno da noite", "Backup pode preencher turno ausente.");
assert.ok(!RizikBrain.getProfile().likes.some(x => /telefone/.test(x)));
assert.equal(RizikBrain.searchMemory("pessoa@example.com").length, 0);

const enorme = "importar memória: " + JSON.stringify({ notes: [{ text: "x" }] }).repeat(80000);
assert.match(RizikBrain.think(enorme).text, /grande demais/i);

for (let i = 0; i < 140; i++) {
  assert.equal(RizikBrain.learn("pergunta longa " + i + " " + "q".repeat(350), "resposta " + "r".repeat(2200)), true);
}
const memoriaSalva = JSON.parse(localStorage.getItem("rizik_brain_v1"));
const totalTextoAprendido = memoriaSalva.examples.reduce((n, item) => n + item.question.length + item.answer.length, 0);
assert.ok(totalTextoAprendido <= 300000, "A aprendizagem deve respeitar o orçamento total de texto.");
assert.ok(memoriaSalva.examples.length <= 2000);

let falharGravacao = true;
const storageComQuota = {
  getItem: () => null,
  setItem: () => { if (falharGravacao) throw new Error("QuotaExceededError"); },
  removeItem: () => {},
  clear: () => {},
  key: () => null,
  get length() { return 0; }
};
globalThis.localStorage = storageComQuota;
globalThis.sessionStorage = storageComQuota;
const { RizikBrain: BrainSemStorage } = await import("../brain.js?test=quota-e-rollback");
assert.equal(BrainSemStorage.remember("naoPersistido", "valor"), false);
assert.equal(BrainSemStorage.recall("naoPersistido"), null, "Falha de gravação não pode deixar fato fantasma em memória.");
assert.equal(BrainSemStorage.learn("naoPersistida", "resposta"), false);
assert.equal(BrainSemStorage.learnSynonym("teste", "sinonimo"), false);
assert.equal(BrainSemStorage.logTopic("assunto não persistido"), false);
assert.match(BrainSemStorage.think("lembre: nota sem espaço").text, /Não consegui salvar/i);
const importFalhou = BrainSemStorage.think("importar memória: " + JSON.stringify({ facts: { transacao: "não salvar" } }));
assert.match(importFalhou.text, /memória anterior foi preservada/i);
assert.equal(BrainSemStorage.recall("transacao"), null);

console.log("OK: saneamento, limites, histórico de correções, proveniência, PII, importação atômica e falhas de quota.");