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

const { RaciocinioIA } = await import("../raciocinio_ia.js?v=84");

const comparacao = RaciocinioIA.analisarIntencaoProfunda(
  "notebook usado vs notebook novo barato para iniciante"
);
assert.equal(comparacao?.tipo, "comparacao");
assert.ok(comparacao.restricoes.includes("baixo_custo"));
assert.ok(comparacao.restricoes.includes("iniciante"));

const saidaComparacao = RaciocinioIA.processar(
  "notebook usado vs notebook novo barato para iniciante"
);
assert.ok(saidaComparacao?.texto);
assert.match(saidaComparacao.texto, /não vou declarar um vencedor/i);
assert.match(saidaComparacao.texto, /custo zero|econômico/i);

const diagnostico = RaciocinioIA.analisarIntencaoProfunda(
  "meu celular está lento e travando"
);
assert.equal(diagnostico?.tipo, "problema_tecnico");
assert.ok(diagnostico.restricoes.includes("celular"));

const plano = RaciocinioIA.analisarIntencaoProfunda(
  "como eu posso organizar meus estudos do zero?"
);
assert.equal(plano?.tipo, "planejamento");
assert.ok(plano.restricoes.includes("iniciante"));

assert.match(saidaComparacao.texto, /só os nomes das opções não bastam/i);

const fence = String.fromCharCode(96).repeat(3);
const bruto = "Com certeza! Aqui vai uma resposta!!\n\n" + fence + "js\nconst exemplo = 1;\n" + fence + "\n\nTexto final.";
const refinado = RaciocinioIA.verificarERefinarFala(bruto, { mood: "neutro" });
assert.match(refinado, /const exemplo = 1;/, "não deve alterar código dentro de fence");
assert.doesNotMatch(refinado, /!{2,}/);

const analiseNatural = RaciocinioIA.comando("analise profundamente se vale a pena comprar notebook usado ou novo");
assert.match(analiseNatural, /Decomposição Cognitiva/);
const statusNatural = RaciocinioIA.comando("mostre o status do raciocinio");
assert.match(statusNatural, /MOTOR COGNITIVO/);
const compatibilidade = RaciocinioIA.comando("/raciocinio status");
assert.match(compatibilidade, /MOTOR COGNITIVO/);

const analiseNatural = RaciocinioIA.comando("analise profundamente se vale a pena comprar notebook usado ou novo");
assert.match(analiseNatural, /Decomposição Cognitiva/);
const statusNatural = RaciocinioIA.comando("mostre o status do raciocinio");
assert.match(statusNatural, /MOTOR COGNITIVO/);
const compatibilidade = RaciocinioIA.comando("/raciocinio status");
assert.match(compatibilidade, /MOTOR COGNITIVO/);

assert.ok(RaciocinioIA.totalGuias > 0);
console.log("OK: comparação prudente, diagnóstico, planejamento, restrições e preservação de código.");
