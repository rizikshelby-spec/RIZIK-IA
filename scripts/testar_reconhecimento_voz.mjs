import assert from "node:assert/strict";
import { criarControladorReconhecimentoVoz } from "../reconhecimento_voz.mjs";

class ReconhecimentoFalso {
  static instancias = [];
  static falharNoStart = false;
  static naoIniciar = false;
  constructor() {
    this.lang = "";
    this.interimResults = false;
    this.continuous = true;
    this.startCalls = 0;
    this.stopCalls = 0;
    this.abortCalls = 0;
    ReconhecimentoFalso.instancias.push(this);
  }
  start() {
    this.startCalls++;
    if (ReconhecimentoFalso.falharNoStart) throw new Error("microfone bloqueado");
    if (ReconhecimentoFalso.naoIniciar) return;
  }
  stop() {
    this.stopCalls++;
    if (this.endSyncOnStop) this.onend?.();
  }
  abort() { this.abortCalls++; }
  emitirResultado(...transcricoes) {
    this.onresult?.({
      results: transcricoes.map(transcript => [{ transcript }])
    });
  }
}

const estados = [];
const transcricoes = [];
const controlador = criarControladorReconhecimentoVoz({
  Recognition: ReconhecimentoFalso,
  maxChars: 100,
  onState: evento => estados.push(evento),
  onTranscript: evento => transcricoes.push(evento)
});

assert.equal(controlador.getState().state, "idle");
assert.equal(controlador.start().ok, true);
const primeira = ReconhecimentoFalso.instancias.at(-1);
assert.equal(primeira.lang, "pt-BR");
assert.equal(primeira.interimResults, true);
assert.equal(controlador.getState().active, true);
assert.equal(controlador.getState().state, "starting");
assert.equal(controlador.start().reason, "busy", "Duas gravações não podem iniciar em paralelo.");

primeira.onstart?.();
assert.equal(controlador.getState().state, "recording");
primeira.emitirResultado("Olá BACH", " estou testando a voz.");
assert.equal(transcricoes.at(-1).text, "Olá BACH estou testando a voz.");
assert.equal(controlador.getState().transcript, "Olá BACH estou testando a voz.");

primeira.emitirResultado("x".repeat(140));
assert.equal(transcricoes.at(-1).text.length, 100);
assert.equal(transcricoes.at(-1).truncated, true);

assert.equal(controlador.stop(), true);
assert.equal(primeira.stopCalls, 1);
assert.equal(controlador.getState().state, "stopping");
primeira.onend?.();
assert.equal(controlador.getState().state, "idle");
assert.equal(controlador.getState().active, false);

// Eventos da sessão anterior não podem afetar uma gravação nova.
assert.equal(controlador.start().ok, true);
const segunda = ReconhecimentoFalso.instancias.at(-1);
segunda.onstart?.();
const estadoAntesEventoAntigo = controlador.getState().state;
primeira.onerror?.({ error: "not-allowed" });
primeira.onend?.();
assert.equal(controlador.getState().state, estadoAntesEventoAntigo);
assert.equal(controlador.getState().active, true);

// Erro de permissão libera a sessão imediatamente e deixa mensagem consultável.
segunda.onerror?.({ error: "not-allowed" });
assert.equal(controlador.getState().state, "idle");
assert.equal(controlador.getState().active, false);
assert.equal(controlador.getState().lastError.code, "not-allowed");
assert.match(controlador.getState().lastError.message, /permissão/i);
assert.equal(segunda.abortCalls, 1);
segunda.onend?.();
assert.equal(controlador.getState().lastError.code, "not-allowed", "onend tardio não deve apagar o erro de permissão.");

// start() síncrono pode lançar; o controlador deve liberar o botão e ficar reiniciável.
ReconhecimentoFalso.falharNoStart = true;
const falhaStart = controlador.start();
assert.equal(falhaStart.ok, false);
assert.equal(falhaStart.reason, "start-failed");
assert.equal(controlador.getState().active, false);
assert.equal(controlador.getState().state, "idle");
assert.equal(controlador.getState().lastError.code, "start-failed");
ReconhecimentoFalso.falharNoStart = false;

// O toggle inicia e depois interrompe, sem duplicar sessões.
assert.equal(controlador.toggle().ok, true);
const terceira = ReconhecimentoFalso.instancias.at(-1);
assert.equal(controlador.toggle().ok, true);
assert.equal(controlador.getState().state, "stopping");
terceira.onend?.();
assert.equal(controlador.getState().active, false);

// Alguns engines disparam onend de forma síncrona durante stop(); a trava deve evitar timer órfão.
assert.equal(controlador.start().ok, true);
const sincrona = ReconhecimentoFalso.instancias.at(-1);
sincrona.endSyncOnStop = true;
assert.equal(controlador.stop(), true);
assert.equal(controlador.getState().active, false);
assert.equal(controlador.getState().state, "idle");

// Engine pode aceitar start() e nunca emitir onstart/onerror: o watchdog libera o estado.
ReconhecimentoFalso.naoIniciar = true;
const semEvento = criarControladorReconhecimentoVoz({
  Recognition: ReconhecimentoFalso,
  startTimeoutMs: 100
});
assert.equal(semEvento.start().ok, true);
const semEventoInstancia = ReconhecimentoFalso.instancias.at(-1);
await new Promise(resolve => setTimeout(resolve, 150));
assert.equal(semEvento.getState().active, false);
assert.equal(semEvento.getState().state, "idle");
assert.equal(semEvento.getState().lastError.code, "start-timeout");
assert.equal(semEventoInstancia.abortCalls, 1);
ReconhecimentoFalso.naoIniciar = false;

// Callback de interface com erro não pode corromper o controlador.
const callbackQuebrado = criarControladorReconhecimentoVoz({
  Recognition: ReconhecimentoFalso,
  onTranscript: () => { throw new Error("UI desmontada"); },
  onState: () => { throw new Error("UI desmontada"); }
});
assert.equal(callbackQuebrado.start().ok, true);
const quarta = ReconhecimentoFalso.instancias.at(-1);
quarta.emitirResultado("continua funcionando");
assert.equal(callbackQuebrado.getState().transcript, "continua funcionando");
callbackQuebrado.destroy();
assert.equal(callbackQuebrado.getState().active, false);
assert.equal(quarta.abortCalls, 1);
quarta.onresult?.({ results: [[{ transcript: "evento atrasado" }]] });
assert.equal(callbackQuebrado.getState().transcript, "");

// Navegador sem SpeechRecognition retorna estado explícito, sem lançar.
const semSuporte = criarControladorReconhecimentoVoz({ Recognition: null });
assert.equal(semSuporte.start().reason, "unsupported");
assert.equal(semSuporte.getState().state, "idle");
assert.equal(semSuporte.getState().active, false);

console.log("OK: ciclo STT, permissão, start/stop, transcrição limitada, erros síncronos, eventos atrasados e callbacks UI.");
