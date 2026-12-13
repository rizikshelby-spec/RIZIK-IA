import assert from "node:assert/strict";
import { executarHandlerSincrono } from "../handler_sincrono.mjs";

const eventos = [];
const callbacks = {
  onError: evento => eventos.push({ ...evento, channel: "sync" }),
  onAsyncError: evento => eventos.push({ ...evento, channel: "async" })
};

assert.equal(executarHandlerSincrono(() => "resposta correta", [], callbacks), "resposta correta");
assert.deepEqual(eventos, [], "Handler síncrono válido não deve produzir erro.");

const objeto = { texto: "resposta estruturada" };
assert.equal(executarHandlerSincrono(() => objeto, [], callbacks), objeto,
  "Objetos síncronos estruturados devem continuar válidos.");

assert.equal(executarHandlerSincrono(() => { throw new Error("erro síncrono"); }, [], callbacks), null);
assert.equal(eventos.at(-1).phase, "sync-execution");

const invalido = executarHandlerSincrono(null, [], callbacks);
assert.equal(invalido, null);
assert.equal(eventos.at(-1).phase, "invalid-handler");

let resolvePromise;
const promessaOk = new Promise(resolve => { resolvePromise = resolve; });
assert.equal(executarHandlerSincrono(() => promessaOk, [], callbacks), null,
  "Promise nunca pode virar texto nem ser devolvida à interface síncrona.");
assert.equal(eventos.at(-1).phase, "async-return-in-sync-handler");
resolvePromise("resultado tardio");
await Promise.resolve();
await Promise.resolve();
assert.equal(eventos.filter(x => x.phase === "async-rejection").length, 0);

assert.equal(executarHandlerSincrono(() => Promise.reject(new Error("falha assíncrona")), [], callbacks), null);
await new Promise(resolve => setTimeout(resolve, 0));
assert.ok(eventos.some(x => x.channel === "async" && x.phase === "async-rejection" &&
  /falha assíncrona/.test(x.error.message)), "Rejeição da Promise precisa ser observada.");

const thenQuebrado = Object.defineProperty({}, "then", {
  get() { throw new Error("getter then quebrado"); }
});
assert.equal(executarHandlerSincrono(() => thenQuebrado, [], callbacks), null);
assert.equal(eventos.at(-1).phase, "thenable-inspection");

console.log("OK: contrato síncrono, objetos válidos, exceções, Promise inesperada, rejeição e getter then malformado.");
