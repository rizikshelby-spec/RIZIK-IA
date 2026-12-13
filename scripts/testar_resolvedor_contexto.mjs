import assert from "node:assert/strict";

const dados = new Map();
globalThis.sessionStorage = {
  getItem: chave => dados.get(chave) ?? null,
  setItem: (chave, valor) => dados.set(chave, String(valor)),
  removeItem: chave => dados.delete(chave),
  clear: () => dados.clear(),
  key: indice => [...dados.keys()][indice] ?? null,
  get length() { return dados.size; }
};
globalThis.localStorage = globalThis.sessionStorage;

const { GerenciadorDialogo } = await import("../gerenciador_dialogo.js?v=84");
const { ResolvedorContexto } = await import("../resolvedor_contexto.js?v=84");

GerenciadorDialogo.resetar();
GerenciadorDialogo.atualizarComRespostaBot(
  "Você prefere **Python** ou **JavaScript**?",
  "conversa",
  "programação"
);
assert.deepEqual(GerenciadorDialogo.getEstado().opcoesOferecidas, ["Python", "JavaScript"]);

assert.equal(
  ResolvedorContexto.resolver("não gosto de Python")?.reescrever,
  undefined,
  "Uma rejeição com palavra de opção não pode virar escolha."
);
assert.equal(
  ResolvedorContexto.resolver("como funciona Python?")?.reescrever,
  undefined,
  "Uma pergunta completa sobre uma opção deve continuar sendo pergunta."
);
assert.equal(
  ResolvedorContexto.resolver("Python é difícil")?.reescrever,
  undefined,
  "Uma frase descritiva não pode ser sequestrada como seleção."
);
assert.equal(
  ResolvedorContexto.resolver("prefiro Python")?.reescrever,
  "Python",
  "Seleção afirmativa explícita deve ser reconhecida."
);
assert.equal(
  ResolvedorContexto.resolver("quero JavaScript")?.reescrever,
  "JavaScript"
);
assert.equal(
  ResolvedorContexto.resolver("a segunda")?.reescrever,
  "JavaScript",
  "Seleção ordinal deve continuar funcionando."
);
assert.equal(
  ResolvedorContexto.resolver("Python")?.reescrever,
  "Python",
  "Nome exato de opção deve continuar funcionando."
);

GerenciadorDialogo.atualizarComEntradaUsuario("mudar assunto");
assert.deepEqual(GerenciadorDialogo.getEstado().opcoesOferecidas, []);
assert.equal(
  ResolvedorContexto.resolver("Python"),
  null,
  "Depois de mudar de assunto, opções antigas não podem capturar respostas novas."
);

GerenciadorDialogo.atualizarComRespostaBot(
  "Você prefere **No celular** ou **No computador**?",
  "conversa",
  "programação"
);
assert.deepEqual(
  GerenciadorDialogo.getEstado().opcoesOferecidas,
  ["No celular", "No computador"],
  "O DST preserva os rótulos exatos das opções em negrito."
);
assert.equal(
  ResolvedorContexto.resolver("no celular")?.reescrever,
  "No celular",
  "A palavra distintiva deve selecionar o rótulo exato que foi oferecido."
);
assert.equal(
  ResolvedorContexto.resolver("no computador")?.reescrever,
  "No computador",
  "A segunda opção composta também deve preservar seu rótulo exato."
);
assert.equal(
  ResolvedorContexto.resolver("não quero celular")?.reescrever,
  undefined,
  "Negação não deve ativar seleção parcial por palavra."
);

console.log("OK: seleção exata/afirmativa/ordinal preservada; pergunta, descrição, negação e opções antigas não desviam o assunto.");
