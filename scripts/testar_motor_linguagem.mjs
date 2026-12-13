import assert from "node:assert/strict";

class MemoryStorage {
  #data = new Map();
  getItem(key) { return this.#data.has(String(key)) ? this.#data.get(String(key)) : null; }
  setItem(key, value) { this.#data.set(String(key), String(value)); }
  removeItem(key) { this.#data.delete(String(key)); }
}
globalThis.localStorage = new MemoryStorage();

const { LLM } = await import("../llm.js?v=84");
assert.equal(LLM.hasModel(), false);
assert.equal(LLM.getStatus().generativeModelLoaded, false);
assert.equal(LLM.getStatus().neuralClassifier.intentClasses, 12);
assert.match(LLM.label(), /sem LLM generativo/);

const status = LLM.command("/ia status");
assert.equal(status?.handled, true);
assert.match(status.text, /MLP 384 → 64 → 12/);
assert.match(status.text, /ainda não implementada\/carregada/);
assert.match(status.text, /nenhum usado como motor de conversa/);

const profundidade = LLM.command("/ia profundo");
assert.equal(profundidade?.handled, true);
assert.equal(LLM.getConfig().reasoningDepth, "profundo");
LLM.command("/ia normal");
assert.equal(LLM.getConfig().reasoningDepth, "normal");

const chave = LLM.command("/chave");
assert.equal(chave?.secret, true);
assert.match(chave.text, /não usa chaves de provedores de IA/);

await assert.rejects(
  LLM.generate("Olá"),
  /LLM generativo próprio ainda não implementado/
);

console.log("OK: status do núcleo, classificação vs. geração, profundidade e ausência de dependência de provedor de IA.");
