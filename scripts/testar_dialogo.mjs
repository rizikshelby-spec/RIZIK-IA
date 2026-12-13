import assert from "node:assert/strict";

class MemoryStorage {
  #data = new Map();
  getItem(key) { return this.#data.has(String(key)) ? this.#data.get(String(key)) : null; }
  setItem(key, value) { this.#data.set(String(key), String(value)); }
  removeItem(key) { this.#data.delete(String(key)); }
  clear() { this.#data.clear(); }
}

globalThis.localStorage = new MemoryStorage();
globalThis.sessionStorage = new MemoryStorage();

const { GerenciadorDialogo } = await import("../gerenciador_dialogo.js?v=84");
const { ResolvedorContexto } = await import("../resolvedor_contexto.js?v=84");
const { ConstrutorRespostas } = await import("../construtor_respostas.js?v=84");

GerenciadorDialogo.resetar();

let estado = GerenciadorDialogo.atualizarComRespostaBot(
  "Para seguir, você prefere **Python** ou **JavaScript**?",
  "💻 conversa",
  "estudar programação"
);
assert.equal(estado.assunto, "estudar programação");
assert.deepEqual(estado.opcoesOferecidas, ["Python", "JavaScript"]);

const escolha = ResolvedorContexto.resolver("JavaScript");
assert.equal(escolha?.reescrever, "JavaScript", "deve resolver opção mencionada pelo nome");

const esclarecimento = ConstrutorRespostas.construirEsclarecimento("isso", {
  history: [
    { type: "user", text: "quero estudar programação" },
    { type: "bot", text: "Para seguir, você prefere **Python** ou **JavaScript**?" }
  ]
});
assert.ok(esclarecimento, "deve pedir esclarecimento quando a resposta curta é ambígua");

estado = GerenciadorDialogo.atualizarComRespostaBot(
  "Não peguei direito o que você quis dizer. Pode explicar de outra forma?",
  "💬 conversa",
  ""
);
assert.equal(estado.ultimaAcao, "fallback");
assert.deepEqual(estado.opcoesOferecidas, []);
assert.equal(
  ConstrutorRespostas.construirEsclarecimento("isso", { history: [] }),
  null,
  "não deve repetir pedido de esclarecimento depois de fallback"
);

GerenciadorDialogo.resetar();
GerenciadorDialogo.atualizarComRespostaBot(
  "Você quer continuar o projeto do app de tarefas?",
  "💻 conversa",
  "app de tarefas"
);
estado = GerenciadorDialogo.atualizarComEntradaUsuario("vamos mudar de assunto");
assert.equal(estado.assunto, "");
assert.equal(estado.pilha.length, 1);
const anterior = GerenciadorDialogo.voltarAssuntoAnterior();
assert.equal(anterior?.assunto, "app de tarefas", "deve recuperar assunto anterior");
assert.equal(anterior?.pilha.length, 0);

console.log("OK: opções curtas, fallback sem loop e pilha de assuntos do diálogo.");
