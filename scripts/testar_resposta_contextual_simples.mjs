import { strict as assert } from "node:assert";

const values = new Map();
globalThis.localStorage = {
  get length() { return values.size; },
  getItem(key) { return values.has(key) ? values.get(key) : null; },
  setItem(key, value) { values.set(String(key), String(value)); },
  removeItem(key) { values.delete(String(key)); },
  key(index) { return [...values.keys()][index] ?? null; },
  clear() { values.clear(); }
};

const { CerebroAvancado } = await import("../cerebro_avancado.js");

function context(topic, answer = "") {
  return {
    ultimoTema: topic,
    ultimoBot: answer,
    history: [
      { type: "user", text: topic },
      ...(answer ? [{ type: "bot", text: answer }] : [])
    ],
    session: {
      lastTopic: topic,
      lastBotQuestion: "Quer que eu explique de forma mais simples?",
      lastItems: []
    }
  };
}

const known = await CerebroAvancado.responder(
  "explica mais simples",
  context("memória RAM", "RAM é uma memória temporária usada pelos programas.")
);
assert.ok(known?.texto, "um tema coberto pela base local deve produzir uma resposta");
assert.match(known.texto, /RAM|mem[oó]ria/i, "a explicação precisa continuar no tema original");
assert.doesNotMatch(
  known.texto,
  /destrava sua rotina|gastar o mínimo de tempo e energia/i,
  "não pode substituir a explicação por uma frase pronta sem relação com o tema"
);

const unknownTopic = "computação quântica em sensores de diamante";
const unknown = await CerebroAvancado.responder(
  "explica mais simples",
  context(unknownTopic)
);
assert.ok(unknown?.pesquisarTema, "tema fora da base local deve virar pesquisa contextual");
assert.match(unknown.pesquisarTema, /computação quântica em sensores de diamante/i);
assert.match(unknown.pesquisarTema, /exemplo prático/i);
assert.equal(unknown.ultimoTema, unknownTopic);
assert.equal(unknown.aprofundarOpts?.semResumir, true);

console.log("Diálogo contextual: explicação simples preserva o tema, usa a base local ou encaminha pesquisa específica.");
