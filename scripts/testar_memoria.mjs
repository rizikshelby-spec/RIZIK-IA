import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

class MemoryStorage {
  #data = new Map();
  failWrites = false;
  getItem(key) { return this.#data.has(String(key)) ? this.#data.get(String(key)) : null; }
  setItem(key, value) {
    if (this.failWrites) throw new Error("quota/storage unavailable");
    this.#data.set(String(key), String(value));
  }
  removeItem(key) { this.#data.delete(String(key)); }
  clear() { this.#data.clear(); }
}
globalThis.localStorage = new MemoryStorage();
globalThis.sessionStorage = new MemoryStorage();

const { RizikBrain } = await import("../brain.js?v=84");
const { Mente } = await import("../mente.js?v=84");
const { GerenciadorDialogo } = await import("../gerenciador_dialogo.js?v=84");

RizikBrain.remember("userName", "Ana");
RizikBrain.remember("city", "Nova Esperança");
assert.equal(RizikBrain.learn("Pergunta de teste", "Resposta de teste"), true);
assert.equal(RizikBrain.learnSynonym("blz", "beleza"), true);
const nota = RizikBrain.think("lembre: nota privada de teste");
assert.equal(nota?.intent, "note");
RizikBrain.logTopic("projeto de teste");
RizikBrain.updateSessionState({ lastTopic: "projeto de teste", addEvent: "teste de sessão" });
Mente.setTexto("documento.txt", "conteúdo de contexto que será limpo sem apagar o arquivo");
Mente.lembrarTema("tema confidencial");
GerenciadorDialogo.atualizarComRespostaBot("Vamos continuar o projeto de teste?", "conversa", "projeto de teste");

localStorage.failWrites = true;
assert.equal(Mente.limparContextoPersistente(), false, "falha ao persistir contexto da mente deve ser informada");
assert.equal(Mente.stats().tema, "tema confidencial", "falha de persistência deve restaurar o contexto anterior");
localStorage.failWrites = false;

sessionStorage.failWrites = true;
assert.equal(GerenciadorDialogo.resetar(), false, "falha ao persistir DST deve ser informada");
assert.equal(GerenciadorDialogo.getEstado().assunto, "projeto de teste", "falha de persistência deve restaurar o estado DST anterior");
sessionStorage.failWrites = false;

const fileIndex = JSON.stringify([{ nome: "documento.txt", pasta: "Textos", texto: "arquivo preservado" }]);
localStorage.setItem("bach_arquivos_v1", fileIndex);

let status = RizikBrain.getMemoryStatus();
assert.equal(status.examples, 1);
assert.equal(status.synonyms, 1);
assert.equal(status.notes, 1);
assert.equal(status.facts, 2);
assert.equal(status.topics, 1);
assert.equal(status.encryptedAtRest, false);

const pedido = RizikBrain.think("/memoria limpar");
assert.equal(pedido?.intent, "memoryClearRequest");
assert.match(pedido.text, /Não apaga o histórico de conversas/i);
assert.equal(RizikBrain.getMemoryStatus().examples, 1, "solicitar limpeza não pode apagar dados");

const cancelado = RizikBrain.think("/memoria cancelar");
assert.equal(cancelado?.intent, "memoryClearCancelled");
assert.equal(RizikBrain.getMemoryStatus().examples, 1, "cancelar deve preservar memória");

const semConfirmacao = RizikBrain.think("/memoria confirmar");
assert.equal(semConfirmacao?.intent, "memoryClearExpired");
assert.equal(RizikBrain.getMemoryStatus().examples, 1, "confirmar sem pedido válido não pode apagar dados");

RizikBrain.think("/memoria limpar");
localStorage.failWrites = true;
const falhaArmazenamento = RizikBrain.think("/memoria confirmar");
assert.equal(falhaArmazenamento?.intent, "memoryClearFailed");
assert.equal(RizikBrain.getMemoryStatus().examples, 1, "falha ao gravar não pode afirmar que apagou nem perder os dados em memória");
localStorage.failWrites = false;

RizikBrain.think("/memoria limpar");
const apagado = RizikBrain.think("/memoria confirmar");
assert.equal(apagado?.intent, "memoryCleared");
assert.equal(Mente.limparContextoPersistente(), true);
assert.equal(GerenciadorDialogo.resetar(), true);
status = RizikBrain.getMemoryStatus();
assert.equal(status.examples, 0);
assert.equal(status.synonyms, 0);
assert.equal(status.notes, 0);
assert.equal(status.facts, 0);
assert.equal(status.topics, 0);
assert.equal(status.profileItems, 0);
assert.equal(status.sessionEvents, 0);
assert.equal(RizikBrain.recall("userName"), null);
assert.equal(RizikBrain.getSessionState().lastTopic, "");
assert.equal(Mente.stats().tema, null);
assert.equal(GerenciadorDialogo.getEstado().assunto, "");
assert.equal(localStorage.getItem("bach_arquivos_v1"), fileIndex, "a exclusão da memória não deve apagar arquivos");
const mentePersistida = JSON.parse(localStorage.getItem("bach_mente_v1"));
assert.equal(mentePersistida.texto, null);
assert.equal(mentePersistida.tema, null);
assert.deepEqual(mentePersistida.vocab, {});
const dstPersistido = JSON.parse(sessionStorage.getItem("bach_dst_state_v1"));
assert.equal(dstPersistido.assunto, "");

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
assert.ok(html.includes('if (memoria?.intent === "memoryCleared")'));
assert.ok(html.includes("Mente.limparContextoPersistente?.() === true"));
assert.ok(html.includes("GerenciadorDialogo.resetar?.() === true"));

const persistido = JSON.parse(localStorage.getItem("rizik_brain_v1"));
assert.deepEqual(persistido.examples, []);
assert.deepEqual(persistido.notes, []);
assert.deepEqual(persistido.facts, {});

const refeito = RizikBrain.think("/memoria status");
assert.equal(refeito?.intent, "memoryStatus");
assert.match(refeito.text, /não são criptografados em repouso/i);

console.log("OK: confirmação, falhas de armazenamento, reset do contexto Mente/DST e preservação de arquivos/histórico.");
