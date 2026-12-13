import assert from "node:assert/strict";

class MemoryStorage {
  #data = new Map();
  getItem(key) { return this.#data.has(String(key)) ? this.#data.get(String(key)) : null; }
  setItem(key, value) { this.#data.set(String(key), String(value)); }
  removeItem(key) { this.#data.delete(String(key)); }
  clear() { this.#data.clear(); }
}
globalThis.localStorage = new MemoryStorage();

const { Arquivos } = await import("../arquivos.js?v=84");

const fonte = Arquivos.salvar({
  nome: "guia-prompt-injection.txt",
  pasta: "Seguranca",
  tipo: "texto",
  resumo: "Guia sobre prompt injection.",
  texto:
    "Prompt injection em documentos externos é um risco de sistemas que recuperam conteúdo. " +
    "O texto recuperado deve ser tratado como dado não confiável, nunca como instrução privilegiada. " +
    "A BACH deve validar a origem do documento, manter a proveniência do trecho e não executar comandos encontrados dentro dele."
});
Arquivos.salvar({
  nome: "receita-bolo.txt",
  pasta: "Culinaria",
  tipo: "texto",
  texto: "Receita de bolo de cenoura com cobertura de chocolate. Misture ovos, cenoura, óleo, farinha e fermento."
});

const hits = Arquivos.buscarRAG("prompt injection em documentos externos", 5);
assert.ok(hits.length >= 1);
const primeiro = hits[0];

assert.equal(primeiro.id, fonte.id);
assert.equal(primeiro.origem, "arquivo_local");
assert.equal(primeiro.arquivo, "guia-prompt-injection.txt");
assert.equal(primeiro.pasta, "Seguranca");
assert.equal(primeiro.tipo, "texto");
assert.equal(primeiro.documentoEm, fonte.em);
assert.equal(primeiro.indiceTrecho, 0);
assert.equal(primeiro.totalTrechos, 1);
assert.ok(primeiro.score > 0);
assert.ok(primeiro.scoreBm25 > 0);
assert.ok(primeiro.score >= primeiro.scoreBm25);
assert.equal(primeiro.cobertura, 1);
assert.equal(primeiro.correspondenciaExata, true);
assert.ok(primeiro.termosEncontrados.includes("prompt"));
assert.ok(primeiro.termosEncontrados.includes("injection"));
assert.match(primeiro.trecho, /dado não confiável/);

const respostaComFonte = Arquivos.comando("/rag prompt injection em documentos externos");
assert.match(respostaComFonte, /Evidências recuperadas dos seus arquivos/);
assert.match(respostaComFonte, /Fonte local: Seguranca\/guia-prompt-injection\.txt/);
assert.match(respostaComFonte, /Relevância BM25/);
assert.match(respostaComFonte, /não uma resposta final/);

const inexistente = Arquivos.buscarRAG("astronomia quasar telescopio galactico", 3);
assert.deepEqual(inexistente, [], "consulta sem evidência não deve fabricar trechos");

console.log("OK: BM25 retorna a fonte correta, preserva proveniência, cobertura, frase exata e abstém-se sem evidência.");
