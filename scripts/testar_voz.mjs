import assert from "node:assert/strict";

const storage = new Map();
globalThis.localStorage = {
  getItem: key => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, String(value)),
  removeItem: key => storage.delete(key)
};

class FakeUtterance {
  constructor(text) {
    this.text = text;
    this.rate = 1;
    this.volume = 1;
    this.lang = "";
    this.voice = null;
    this.onend = null;
    this.onerror = null;
  }
}
globalThis.SpeechSynthesisUtterance = FakeUtterance;

const vozPT = { name: "Luciana", lang: "pt-BR" };
const synthesizer = {
  utterances: [],
  paused: false,
  speaking: false,
  pending: false,
  cancelled: 0,
  listeners: new Map(),
  getVoices() { return [vozPT]; },
  addEventListener(name, callback) { this.listeners.set(name, callback); },
  resume() { this.paused = false; },
  speak(utterance) {
    this.utterances.push(utterance);
    this.speaking = true;
  },
  cancel() {
    this.cancelled++;
    this.speaking = false;
    this.pending = false;
  }
};
globalThis.speechSynthesis = synthesizer;
globalThis.window = { speechSynthesis: synthesizer };

const { Voz } = await import("../voz.js?test=tts-fila-resistente");
assert.equal(Voz.getStats().voiceAvailable, true);
assert.equal(Voz.getStats().supported, true, "O harness deve fornecer todas as APIs TTS exigidas pelo motor.");

// Desbloqueio não deve ser declarado concluído antes do evento real do browser.
const antesUnlock = synthesizer.utterances.length;
Voz.desbloquear();
assert.equal(synthesizer.utterances.length, antesUnlock + 1);
assert.equal(Voz.getStats().unlocked, false);
assert.equal(Voz.getStats().unlocking, true);
Voz.desbloquear();
assert.equal(synthesizer.utterances.length, antesUnlock + 1, "Chamadas repetidas não podem empilhar vários desbloqueios.");
synthesizer.utterances.at(-1).onend();
assert.equal(Voz.getStats().unlocked, true);
assert.equal(Voz.getStats().unlocking, false);
Voz.desbloquear();
assert.equal(synthesizer.utterances.length, antesUnlock + 1, "Desbloqueio concluído deve ser idempotente.");

// Respostas longas são lidas até o limite explícito, sem corte prematuro de 30 frases.
const botao = { textContent: "🔊 Ouvir", isConnected: true };
const frases = Array.from({ length: 101 }, (_, i) => "Frase " + i + " " + "palavra ".repeat(10) + ".");
const leituraLongaIniciada = Voz.ler(frases.join(" "), botao);
assert.equal(leituraLongaIniciada, true, "Falha ao iniciar TTS: " + JSON.stringify(Voz.getStats()));
assert.equal(botao.textContent, "⏹ Parar");
assert.equal(Voz.getStats().falando, true);
assert.equal(Voz.getStats().truncated, true, "Fila acima de 100 trechos deve informar truncamento.");
const primeiro = synthesizer.utterances.at(-1);
const totalAntesPrimeiroFim = synthesizer.utterances.length;
primeiro.onend();
assert.equal(synthesizer.utterances.length, totalAntesPrimeiroFim + 1);
primeiro.onerror?.({ error: "duplicate-event" });
assert.equal(synthesizer.utterances.length, totalAntesPrimeiroFim + 1, "onend/onerror duplicados não podem pular duas frases.");

while (Voz.getStats().falando) {
  const atual = synthesizer.utterances.at(-1);
  atual?.onend?.();
}
assert.equal(synthesizer.utterances.length - (antesUnlock + 1), 100, "Fila deve respeitar o teto de 100 trechos.");
assert.match(synthesizer.utterances.at(-1).text, /leitura foi limitada/i, "A fala deve anunciar quando parte do texto foi omitida.");
assert.equal(Voz.getStats().queued, 0);
assert.equal(Voz.getStats().truncated, true);
assert.equal(botao.textContent, "🔊 Ouvir");
assert.match(synthesizer.utterances.at(-1).text, /A leitura foi limitada/, "O aviso de truncamento deve ser falado como último trecho.");
assert.equal(Voz.ler("   "), false, "Texto vazio deve ser recusado sem travar o estado da voz.");
assert.equal(Voz.getStats().falando, false);

// Erro de um trecho precisa liberar o próximo em vez de deixar falando=true para sempre.
assert.equal(Voz.ler("Primeira frase. Segunda frase. Terceira frase. " + "palavra ".repeat(60)), true);
const primeiroComErro = synthesizer.utterances.at(-1);
const antesErro = synthesizer.utterances.length;
primeiroComErro.onerror?.({ error: "synthesis-failed" });
assert.equal(synthesizer.utterances.length, antesErro + 1);
assert.equal(Voz.getStats().falando, true);

// Cancelamento invalida callbacks atrasados da sessão anterior.
const antigo = synthesizer.utterances.at(-1);
Voz.parar();
const aposParar = synthesizer.utterances.length;
assert.equal(Voz.getStats().falando, false);
assert.equal(Voz.getStats().queued, 0);
assert.equal(botao.textContent, "🔊 Ouvir");
antigo.onend?.();
antigo.onerror?.({ error: "late-event" });
assert.equal(synthesizer.utterances.length, aposParar, "Callback tardio não pode reiniciar fila cancelada.");

// Erro síncrono ao chamar speak() não pode deixar a UI presa em estado de fala.
const speakOriginal = synthesizer.speak;
synthesizer.speak = () => { throw new Error("speech engine unavailable"); };
assert.equal(Voz.ler("Uma frase curta."), true);
assert.equal(Voz.getStats().falando, false);
assert.equal(Voz.getStats().truncated, false, "Parar deve limpar o indicador de truncamento.");
assert.equal(botao.textContent, "🔊 Ouvir");
synthesizer.speak = speakOriginal;

Voz.parar();

// Uma sessão independente verifica o cancelamento enquanto o desbloqueio ainda está pendente.
const { Voz: VozCancelamento } = await import("../voz.js?test=unlock-cancel");
const inicioCancelamento = synthesizer.utterances.length;
VozCancelamento.desbloquear();
assert.equal(VozCancelamento.getStats().unlocking, true);
const desbloqueioAntigo = synthesizer.utterances.at(-1);
VozCancelamento.parar();
assert.equal(VozCancelamento.getStats().unlocking, false, "Cancelar deve limpar o estado pendente de desbloqueio.");
assert.equal(VozCancelamento.getStats().unlocked, false);
const aposCancelarDesbloqueio = synthesizer.utterances.length;
desbloqueioAntigo.onstart?.();
desbloqueioAntigo.onend?.();
desbloqueioAntigo.onerror?.({ error: "late-unlock-event" });
assert.equal(VozCancelamento.getStats().unlocked, false, "Eventos atrasados não podem desbloquear uma sessão cancelada.");
assert.equal(synthesizer.utterances.length, aposCancelarDesbloqueio);
VozCancelamento.desbloquear();
assert.equal(synthesizer.utterances.length, inicioCancelamento + 2, "Um novo desbloqueio deve funcionar depois do cancelamento.");
synthesizer.utterances.at(-1).onstart?.();
assert.equal(VozCancelamento.getStats().unlocked, true);
assert.equal(VozCancelamento.getStats().unlocking, false);
VozCancelamento.parar();

// O desbloqueio acionado por gesto deve permanecer na fila antes da fala real.
const { Voz: VozComFila } = await import("../voz.js?test=unlock-before-speech");
const antesFilaDesbloqueio = synthesizer.utterances.length;
const cancelamentosAntesFila = synthesizer.cancelled;
VozComFila.desbloquear();
const utteranceDesbloqueio = synthesizer.utterances.at(-1);
const botaoFila = { textContent: "🔊 Ouvir", isConnected: true };
assert.equal(VozComFila.ler("A BACH está pronta para falar.", botaoFila), true);
assert.equal(synthesizer.utterances.length, antesFilaDesbloqueio + 2, "A fala real deve ser enfileirada após o desbloqueio silencioso.");
assert.equal(synthesizer.cancelled, cancelamentosAntesFila, "Iniciar leitura não pode cancelar o desbloqueio acionado pelo usuário.");
assert.equal(VozComFila.getStats().unlocking, true);
utteranceDesbloqueio.onstart?.();
assert.equal(VozComFila.getStats().unlocked, true);
assert.equal(VozComFila.getStats().unlocking, false);
utteranceDesbloqueio.onend?.();
synthesizer.utterances.at(-1).onend?.();
assert.equal(VozComFila.getStats().falando, false);
assert.equal(botaoFila.textContent, "🔊 Ouvir");
VozComFila.parar();

// Limite de caracteres é testado separadamente do teto de trechos.
const { Voz: VozLimiteTexto } = await import("../voz.js?test=tts-limite-caracteres");
const leituraExtensa = "Frase segura de teste. ".repeat(1200);
assert.equal(VozLimiteTexto.ler(leituraExtensa), true);
assert.equal(VozLimiteTexto.getStats().truncated, true,
  "Texto acima de 16 mil caracteres deve informar truncamento em vez de tentar falar tudo.");
assert.ok(VozLimiteTexto.getStats().queued <= 99,
  "A fila deve respeitar o teto de 100 trechos, incluindo o aviso de corte.");
VozLimiteTexto.parar();
assert.equal(VozLimiteTexto.getStats().falando, false);

console.log("OK: desbloqueio real, preservação do gesto antes da fala, fila longa, limite de texto, eventos duplicados, falha de síntese, cancelamento, timeouts e callbacks tardios do TTS.");
