import assert from "node:assert/strict";

function criarStorage(seed = {}, falhaEscrita = false) {
  const dados = new Map(Object.entries(seed));
  return {
    getItem: chave => dados.has(chave) ? dados.get(chave) : null,
    setItem: (chave, valor) => {
      if (falhaEscrita) throw new Error("QuotaExceededError");
      dados.set(chave, String(valor));
    },
    removeItem: chave => dados.delete(chave),
    clear: () => dados.clear(),
    key: indice => [...dados.keys()][indice] ?? null,
    get length() { return dados.size; },
    _dados: dados
  };
}

const seed = {
  assunto: "BACH e programação",
  entidade: "Mecânica",
  veiculo: "moto",
  cidade: "pessoa@example.com",
  itensLista: ["Opção segura", "telefone 11999999999", 5, "Segunda opção"],
  opcoesOferecidas: ["Mecânica", "Localização", "token: ghp_12345678901234567890"],
  perguntaAberta: "Qual sua senha: segredo123?",
  ultimaAcao: "ação-inventada",
  turnosNoAssunto: -8,
  pilha: [
    {
      assunto: "Assunto anterior",
      entidade: "Mecânica",
      itensLista: ["Bateria", "Pneu"],
      opcoesOferecidas: ["Oficina", "Borracharia"],
      perguntaAberta: "Você prefere oficina ou borracharia?",
      ultimaAcao: "mecanica",
      turnosNoAssunto: 4
    },
    {
      assunto: "contato pessoa@example.com",
      entidade: "email pessoa@example.com",
      itensLista: ["opção segura"],
      opcoesOferecidas: [],
      perguntaAberta: "",
      ultimaAcao: "local",
      turnosNoAssunto: 2
    },
    null
  ]
};
const storage = criarStorage({ bach_dst_state_v1: JSON.stringify(seed) });
globalThis.sessionStorage = storage;
globalThis.localStorage = criarStorage();

const { GerenciadorDialogo } = await import("../gerenciador_dialogo.js?test=dst-guardrails");
const carregado = GerenciadorDialogo.getEstado();
assert.equal(carregado.assunto, "BACH e programação");
assert.equal(carregado.cidade, "", "Cidade com e-mail não pode voltar do sessionStorage.");
assert.equal(carregado.ultimaAcao, "conversa", "Ação desconhecida deve ser normalizada.");
assert.equal(carregado.turnosNoAssunto, 0, "Contador negativo deve ser normalizado.");
assert.deepEqual(carregado.itensLista, ["Opção segura", "Segunda opção"]);
assert.deepEqual(carregado.opcoesOferecidas, ["Mecânica", "Localização"]);
assert.equal(carregado.perguntaAberta, "", "Pergunta que contém credencial deve ser descartada.");
assert.equal(carregado.pilha.length, 1, "Frames inválidos ou sensíveis não devem ser restaurados.");
assert.equal(carregado.pilha[0].assunto, "Assunto anterior");

const copia = GerenciadorDialogo.getEstado();
copia.pilha[0].assunto = "alterado fora do DST";
copia.pilha[0].itensLista.push("invasão");
copia.opcoesOferecidas.push("opção externa");
assert.equal(GerenciadorDialogo.getEstado().pilha[0].assunto, "Assunto anterior",
  "getEstado deve retornar cópias profundas, não referências internas.");
assert.deepEqual(GerenciadorDialogo.getEstado().pilha[0].itensLista, ["Bateria", "Pneu"]);
assert.deepEqual(GerenciadorDialogo.getEstado().opcoesOferecidas, ["Mecânica", "Localização"]);

const antesPII = GerenciadorDialogo.getEstado();
GerenciadorDialogo.atualizarComEntradaUsuario("meu telefone é 11999999999");
assert.deepEqual(GerenciadorDialogo.getEstado(), antesPII,
  "Entrada sensível não deve alterar o contexto persistente.");
GerenciadorDialogo.atualizarComEntradaUsuario("mudar assunto");
assert.equal(GerenciadorDialogo.getEstado().assunto, "");
assert.equal(GerenciadorDialogo.getEstado().pilha.length, 2);
const retornado = GerenciadorDialogo.voltarAssuntoAnterior();
assert.equal(retornado.assunto, "BACH e programação");
assert.equal(retornado.pilha.length, 1);
assert.equal(retornado.pilha[0].assunto, "Assunto anterior");

GerenciadorDialogo.resetar();
GerenciadorDialogo.atualizarComRespostaBot(
  "Você prefere **Mecânica** ou **Localização**?",
  "conversa",
  "Mecânica"
);
const depoisResposta = GerenciadorDialogo.getEstado();
assert.deepEqual(depoisResposta.opcoesOferecidas, ["Mecânica", "Localização"]);
assert.equal(depoisResposta.assunto, "Mecânica");

GerenciadorDialogo.atualizarComRespostaBot(
  "Seu e-mail pessoa@example.com está registrado. Prefere **Mecânica** ou **Localização**?",
  "conversa",
  "Mecânica"
);
const semPII = JSON.stringify(GerenciadorDialogo.getEstado());
assert.equal(semPII.includes("pessoa@example.com"), false,
  "A pergunta aberta não pode persistir e-mail.");
assert.equal(semPII.includes("11999999999"), false);
assert.equal(semPII.includes("Mecânica"), true);

const storageQuebrado = criarStorage({}, true);
globalThis.sessionStorage = storageQuebrado;
const { GerenciadorDialogo: DSTSemStorage } = await import("../gerenciador_dialogo.js?test=dst-quota");
assert.doesNotThrow(() => DSTSemStorage.atualizarComRespostaBot(
  "Você prefere **Oficina** ou **Borracharia**?",
  "mecanica",
  "Mecânica"
));
assert.equal(DSTSemStorage.getEstado().opcoesOferecidas.length, 2,
  "Falha de persistência não deve destruir o contexto em memória.");

const storageGrande = criarStorage({
  bach_dst_state_v1: JSON.stringify({
    assunto: "X".repeat(150000),
    pilha: Array.from({ length: 100 }, (_, i) => ({
      assunto: "assunto " + i,
      entidade: "",
      itensLista: Array.from({ length: 100 }, (_, n) => "item " + n),
      opcoesOferecidas: ["A", "B"],
      perguntaAberta: "qual?",
      ultimaAcao: "conversa",
      turnosNoAssunto: 2
    }))
  })
});
globalThis.sessionStorage = storageGrande;
const { GerenciadorDialogo: DSTGrande } = await import("../gerenciador_dialogo.js?test=dst-limites");
const grande = DSTGrande.getEstado();
assert.ok(grande.assunto.length <= 100);
assert.ok(grande.pilha.length <= 12);
assert.ok(grande.pilha.every(frame => frame.itensLista.length <= 12));
assert.ok(grande.pilha.every(frame => frame.opcoesOferecidas.length <= 6));

console.log("OK: DST legado saneado, PII removida, cópias profundas, stack isolada, retorno de assunto, storage cheio e limites de tamanho.");
