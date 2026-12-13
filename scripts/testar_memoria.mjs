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
    ...Array.from({ length: 20 }, (_, i) => ({ text: "nota segura " + i, at: i + 1, source: "legacy" })),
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

const storagePrincipal = criarStorage({ rizik_brain_v1: JSON.stringify(seed) });
const sessionPrincipal = criarStorage({ bach_session_state_v1: JSON.stringify(sessionSeed) });
globalThis.localStorage = storagePrincipal;
globalThis.sessionStorage = sessionPrincipal;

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
const notaExplicita = RizikBrain.searchMemory("revisar testes da BACH").find(item => item.camada === "nota");
assert.equal(notaExplicita?.source, "user_explicit", "Notas criadas na conversa devem registrar sua origem.");
assert.ok(notaExplicita && !Object.hasOwn(notaExplicita, "stale"), "Não declarar uma nota atual sem política de validade.");
const notaLegada = RizikBrain.searchMemory("nota segura 504").find(item => item.camada === "nota");
assert.equal(notaLegada?.source, "legacy", "Notas antigas sem proveniência devem permanecer identificadas como legadas.");
assert.ok(notaLegada && !Object.hasOwn(notaLegada, "stale"));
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
    { text: "revisar testes da BACH", at: 1 },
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
const conflitosPendentes = RizikBrain.listarConflitosMemoria();
assert.equal(conflitosPendentes.length, 1);
assert.equal(conflitosPendentes[0].chave, "preferencia");
assert.equal(conflitosPendentes[0].valorAtual, "respostas detalhadas");
assert.ok(conflitosPendentes[0].alternativas.some(x => x.valor === "backup antigo" && x.origem === "imported_backup"));
const respostaConflitos = RizikBrain.think("conflitos de memória").text;
assert.match(respostaConflitos, /informações conflitantes/i);
assert.match(respostaConflitos, /respostas detalhadas/);
assert.match(respostaConflitos, /backup antigo/);
assert.match(RizikBrain.think("o que você sabe de mim").text, /Conflitos de backup aguardando confirmação/);
const diagnosticoComConflito = RizikBrain.getMemoryDiagnostics(1234);
assert.equal(diagnosticoComConflito.schemaVersion, 17);
assert.equal(diagnosticoComConflito.checkedAt, 1234);
assert.ok(diagnosticoComConflito.counts.conflicts >= 1, "Conflito entre memória explícita e backup deve aparecer na auditoria.");
assert.ok(!JSON.stringify(diagnosticoComConflito).includes("pessoa@example.com"), "Diagnóstico agrega contagens e não expõe conteúdo pessoal.");

assert.equal(RizikBrain.remember("preferencia", "respostas detalhadas"), true, "Reconfirmação do usuário deve resolver o conflito.");
assert.equal(RizikBrain.listarConflitosMemoria().length, 0);
assert.equal(RizikBrain.getMemoryDiagnostics(1234).counts.conflicts, 0, "Conflito resolvido não deve continuar na auditoria.");
assert.match(RizikBrain.think("/conflitos memoria").text, /não há conflitos pendentes/i);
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
const diagnosticoMemoria = RizikBrain.getMemoryDiagnostics(1234);
assert.equal(diagnosticoMemoria.counts.conflicts, 0);
const hitMemoria = RizikBrain.searchMemory("pergunta segura").find(item => item.camada === "aprendizado");
assert.equal(hitMemoria?.source, "user_explicit");
assert.ok(hitMemoria?.updatedAt > 0);
assert.equal(Object.hasOwn(hitMemoria, "stale"), false, "Sem política TTL/freshness, não marcar a lembrança como atual.");
assert.equal(hitMemoria?.conflict, false);
const notaImportada = RizikBrain.searchMemory("nota importada").find(item => item.camada === "nota");
assert.equal(notaImportada?.source, "imported_backup", "Nota vinda de backup não pode parecer criada neste dispositivo.");
assert.equal(Object.hasOwn(notaImportada || {}, "stale"), false);
const notaLocalPreservada = RizikBrain.searchMemory("revisar testes da BACH").find(item => item.camada === "nota");
assert.equal(notaLocalPreservada?.source, "user_explicit", "Uma nota local explícita não deve ser substituída por cópia antiga do backup.");
assert.ok(
  JSON.parse(localStorage.getItem("rizik_brain_v1")).notes.some(n => n.text === "revisar testes da BACH" && n.source === "user_explicit"),
  "A proveniência local precisa continuar preservada no armazenamento depois da importação."
);

// Exclusões persistentes: backups antigos não podem ressuscitar fatos, exemplos,
// notas ou campos do perfil apagados explicitamente.
assert.match(RizikBrain.think("esqueça fato: preferencia").text, /Apaguei essa informação/i);
assert.equal(RizikBrain.recall("preferencia"), null);
assert.equal(RizikBrain.getStats().deletionMarkers >= 1, true);
assert.match(RizikBrain.think("esqueça nota: guia para configurar um e-mail profissional").text, /Apaguei essa informação/i);
assert.match(RizikBrain.think("esqueça perfil: cidade").text, /Apaguei essa informação/i);
assert.equal(RizikBrain.getProfile().city, null);
assert.match(RizikBrain.think("esqueça: pergunta segura").text, /esqueci essa resposta/i);
assert.ok(!JSON.parse(localStorage.getItem("rizik_brain_v1")).examples.some(x => x.question === "pergunta segura"));
const snapshotComTombstones = JSON.parse(localStorage.getItem("rizik_brain_v1"));
assert.ok(snapshotComTombstones.deletedMemory["fact:preferencia"]);
assert.ok(Object.keys(snapshotComTombstones.deletedMemory).some(k => k.startsWith("note:")));
assert.ok(snapshotComTombstones.deletedMemory["profile:city"]);
assert.ok(Object.keys(snapshotComTombstones.deletedMemory).some(k => k.startsWith("example:")));

// Simula outro dispositivo recebendo um backup que contém tombstones e também
// dados antigos conflitantes. A ordem da importação não pode ressuscitar o conteúdo.
const backupComTombstones = JSON.parse(JSON.stringify(snapshotComTombstones));
backupComTombstones.facts.preferencia = "backup antigo";
backupComTombstones.factMeta.preferencia = { source: "user_explicit", updatedAt: 10 };
backupComTombstones.examples.push({
  question: "pergunta segura", answer: "resposta antiga", updatedAt: 10, source: "user_explicit"
});
backupComTombstones.notes.push({ text: "guia para configurar um e-mail profissional", at: 10 });
backupComTombstones.profile.city = "Maringá";
backupComTombstones.profileMeta.city = { updatedAt: 10 };
globalThis.localStorage = criarStorage();
globalThis.sessionStorage = criarStorage();
const { RizikBrain: BrainOutroDispositivo } = await import("../brain.js?test=tombstones-portabilidade");
assert.match(BrainOutroDispositivo.think("importar memória: " + JSON.stringify(backupComTombstones)).text, /importada com sucesso/i);
assert.equal(BrainOutroDispositivo.recall("preferencia"), null, "Tombstone importado deve bloquear fato obsoleto.");
assert.equal(BrainOutroDispositivo.getProfile().city, null, "Tombstone importado deve bloquear campo de perfil obsoleto.");
const estadoOutroDispositivo = JSON.parse(localStorage.getItem("rizik_brain_v1"));
assert.ok(!estadoOutroDispositivo.examples.some(x => x.question === "pergunta segura"));
assert.ok(!estadoOutroDispositivo.notes.some(x => x.text === "guia para configurar um e-mail profissional"));

// Retorna ao armazenamento do dispositivo original para verificar a persistência local.
globalThis.localStorage = storagePrincipal;
globalThis.sessionStorage = sessionPrincipal;

// Recarregar o módulo simula fechar e abrir a BACH no mesmo dispositivo.
const { RizikBrain: BrainRecarregada } = await import("../brain.js?test=tombstones-reload");
assert.equal(BrainRecarregada.recall("preferencia"), null);
assert.equal(BrainRecarregada.getProfile().city, null);
const backupAntigo = {
  facts: { preferencia: "backup antigo" },
  factMeta: { preferencia: { source: "user_explicit", updatedAt: 10 } },
  examples: [{ question: "pergunta segura", answer: "resposta antiga", updatedAt: 10, source: "user_explicit" }],
  notes: [{ text: "guia para configurar um e-mail profissional", at: 10 }],
  profile: { city: "Maringá" },
  profileMeta: { city: { updatedAt: 10 } }
};
assert.match(BrainRecarregada.think("importar memória: " + JSON.stringify(backupAntigo)).text, /importada com sucesso/i);
assert.equal(BrainRecarregada.recall("preferencia"), null, "Backup antigo não pode restaurar fato apagado.");
assert.equal(BrainRecarregada.getProfile().city, null, "Backup antigo não pode restaurar cidade apagada.");
assert.ok(!JSON.parse(localStorage.getItem("rizik_brain_v1")).examples.some(x => x.question === "pergunta segura"),
  "Backup antigo não pode restaurar resposta ensinada apagada.");
assert.ok(!JSON.parse(localStorage.getItem("rizik_brain_v1")).notes.some(x => x.text === "guia para configurar um e-mail profissional"),
  "Backup antigo não pode restaurar nota apagada.");

// Uma nova declaração explícita cria um valor mais recente e revoga o tombstone daquele campo.
assert.equal(BrainRecarregada.remember("preferencia", "nova preferência"), true);
assert.equal(BrainRecarregada.learn("pergunta segura", "resposta atualizada"), true);
assert.match(BrainRecarregada.think("lembre: guia para configurar um e-mail profissional").text, /Anotado/i);
assert.match(BrainRecarregada.think("moro em Londrina").text, /Guardei que você é de Londrina/i);
assert.match(BrainRecarregada.think("importar memória: " + JSON.stringify(backupAntigo)).text, /importada com sucesso/i);
assert.equal(BrainRecarregada.recall("preferencia"), "nova preferência");
assert.equal(BrainRecarregada.getProfile().city, "Londrina");
const snapshotDepoisReimportacao = JSON.parse(localStorage.getItem("rizik_brain_v1"));
assert.equal(snapshotDepoisReimportacao.examples.find(x => x.question === "pergunta segura")?.answer, "resposta atualizada");
assert.ok(snapshotDepoisReimportacao.notes.some(x => x.text === "guia para configurar um e-mail profissional"));

// O limite de tombstones deve falhar fechado: não apagar o dado se não for possível
// registrar de forma durável que ele foi apagado.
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

const storageDeleteQuotaMap = new Map([["rizik_brain_v1", JSON.stringify({
  facts: { protegido: "valor permanece" },
  factMeta: { protegido: { source: "user_explicit", updatedAt: 100 } },
  factHistory: {}, deletedMemory: {}, examples: [], synonyms: {}, notes: [],
  profile: { likes: [], dislikes: [], city: null, age: null, profession: null, projects: [], workShift: null, favorites: {}, humorScore: 0, interactions: 0 },
  topics: [], version: 16
})]]);
globalThis.localStorage = {
  getItem: key => storageDeleteQuotaMap.get(key) ?? null,
  setItem: () => { throw new Error("QuotaExceededError"); },
  removeItem: key => storageDeleteQuotaMap.delete(key)
};
globalThis.sessionStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
const { RizikBrain: BrainDeleteSemQuota } = await import("../brain.js?test=tombstone-quota-rollback");
assert.equal(BrainDeleteSemQuota.recall("protegido"), "valor permanece");
assert.equal(BrainDeleteSemQuota.forgetFact("protegido"), false);
assert.equal(BrainDeleteSemQuota.recall("protegido"), "valor permanece",
  "Falha ao persistir o tombstone não pode apagar o dado apenas em memória.");

// Limite máximo de tombstones: quando a tabela está cheia, falha fechado.
// Não apagar o dado sem conseguir registrar a exclusão de forma durável.
const estadoCheio = JSON.parse(storagePrincipal.getItem("rizik_brain_v1"));
estadoCheio.facts = { ...(estadoCheio.facts || {}), protegidoPeloLimite: "valor preservado" };
estadoCheio.factMeta = {
  ...(estadoCheio.factMeta || {}),
  protegidoPeloLimite: { source: "user_explicit", updatedAt: 100 }
};
estadoCheio.deletedMemory = Object.fromEntries(
  Array.from({ length: 1000 }, (_, i) => [
    "note:" + i.toString(16).padStart(8, "0"),
    { deletedAt: i + 1, source: "user_explicit" }
  ])
);
globalThis.localStorage = criarStorage({ rizik_brain_v1: JSON.stringify(estadoCheio) });
globalThis.sessionStorage = criarStorage();
const { RizikBrain: BrainTombstonesCheios } = await import("../brain.js?test=tombstone-cap");
assert.equal(BrainTombstonesCheios.getStats().deletionMarkers, 1000);
assert.equal(BrainTombstonesCheios.forgetFact("protegidoPeloLimite"), false);
assert.equal(BrainTombstonesCheios.recall("protegidoPeloLimite"), "valor preservado",
  "A memória não pode apagar o valor se não houver espaço para registrar o tombstone.");

const backupComTombstonesExcessivos = {
  deletedMemory: {
    ...estadoCheio.deletedMemory,
    "fact:marcador-extra": { deletedAt: 5000, source: "user_explicit" }
  },
  facts: { outroFato: "não deve ser importado" }
};
assert.match(
  BrainTombstonesCheios.think("importar memória: " + JSON.stringify(backupComTombstonesExcessivos)).text,
  /não foi possível importar/i
);
assert.equal(BrainTombstonesCheios.recall("outroFato"), null,
  "Backup acima do teto de exclusões deve ser recusado integralmente, sem importação parcial.");


// Limite de leitura de notas legadas: a carga deve continuar limitada a 500.
const notasLegadas = Array.from({ length: 505 }, (_, i) => ({
  text: "nota legada " + i, at: i + 1, source: "legacy"
}));
globalThis.localStorage = criarStorage({
  rizik_brain_v1: JSON.stringify({ notes: notasLegadas })
});
globalThis.sessionStorage = criarStorage();
const { RizikBrain: BrainLimiteNotas } = await import("../brain.js?test=notes-load-cap");
assert.equal(BrainLimiteNotas.getStats().notes, 500);

// Backup não pode expulsar notas locais para abrir espaço na memória cheia.
const notasLocaisCheias = Array.from({ length: 500 }, (_, i) => ({
  text: "nota local " + i, at: i + 1, source: "user_explicit"
}));
globalThis.localStorage = criarStorage({
  rizik_brain_v1: JSON.stringify({ notes: notasLocaisCheias })
});
globalThis.sessionStorage = criarStorage();
const { RizikBrain: BrainNotasCheias } = await import("../brain.js?test=notes-full-local");
assert.match(BrainNotasCheias.think("importar memória: " + JSON.stringify({
  notes: [{ text: "nota de backup não deve expulsar local", at: 999999 }]
})).text, /importada com sucesso/i);
const notasCheiasPersistidas = JSON.parse(localStorage.getItem("rizik_brain_v1")).notes;
assert.equal(notasCheiasPersistidas.length, 500);
assert.equal(notasCheiasPersistidas.filter(x => x.source === "user_explicit").length, 500);
assert.equal(notasCheiasPersistidas.some(x => x.text === "nota de backup não deve expulsar local"), false);

// Quando há notas importadas antigas, somente elas podem ser substituídas por backups mais recentes.
const notasQuaseCheias = [
  ...Array.from({ length: 499 }, (_, i) => ({
    text: "nota local protegida " + i, at: i + 1, source: "user_explicit"
  })),
  { text: "nota de backup antiga", at: 10, source: "imported_backup" }
];
globalThis.localStorage = criarStorage({
  rizik_brain_v1: JSON.stringify({ notes: notasQuaseCheias })
});
globalThis.sessionStorage = criarStorage();
const { RizikBrain: BrainNotasMistas } = await import("../brain.js?test=notes-local-priority");
assert.match(BrainNotasMistas.think("importar memória: " + JSON.stringify({
  notes: [
    { text: "nota de backup intermediária", at: 20 },
    { text: "nota de backup recente", at: 30 }
  ]
})).text, /importada com sucesso/i);
const notasMistas = JSON.parse(localStorage.getItem("rizik_brain_v1")).notes;
assert.equal(notasMistas.length, 500);
assert.equal(notasMistas.filter(x => x.source === "user_explicit").length, 499);
assert.ok(notasMistas.some(x => x.text === "nota de backup recente" && x.source === "imported_backup"));
assert.equal(notasMistas.some(x => x.text === "nota de backup antiga" || x.text === "nota de backup intermediária"), false);
assert.ok(notasMistas.every(x => x.text.startsWith("nota local protegida ") || x.text === "nota de backup recente"));

console.log("OK: saneamento, limites, proveniência de notas, PII, conflitos, exclusões persistentes, portabilidade, não ressurreição por backup, limite fail-closed e rollback de quota.");