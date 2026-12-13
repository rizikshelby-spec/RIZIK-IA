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

const { NLUNeural } = await import("../nlu_neural.js?v=84");
const validar = NLUNeural.avaliarPredicao;

assert.equal(typeof validar, "function");

assert.deepEqual(validar({ intent: "saudacao", confidence: 0.9 }), {
  aceita: true, motivo: "aceita", confidence: 0.9, intent: "saudacao", limiar: 0.78
});
assert.equal(validar({ intent: "saudacao", confidence: 0.77 }).motivo, "abaixo_do_limiar");
assert.equal(validar({ intent: "invasao", confidence: 0.99 }).motivo, "intencao_desconhecida");
assert.equal(validar({ intent: "saudacao", confidence: Number.NaN }).motivo, "confianca_invalida");
assert.equal(validar({ intent: "saudacao", confidence: Infinity }).motivo, "confianca_invalida");
assert.equal(validar({ intent: "saudacao", confidence: -0.1 }).motivo, "confianca_invalida");
assert.equal(validar({ intent: "saudacao", confidence: 1.1 }).motivo, "confianca_invalida");
assert.equal(validar(null).motivo, "predicao_invalida");
assert.equal(validar({ intent: "saudacao", confidence: "0.99" }).motivo, "confianca_invalida");
assert.equal(validar({ intent: "saudacao", confidence: 0.8 }, 1.5).limiar, 0.78);
assert.equal(validar({ intent: "saudacao", confidence: 0.78 }).aceita, true);

console.log("OK: roteador rejeita intenção desconhecida, confiança inválida e valores fora do limiar.");
