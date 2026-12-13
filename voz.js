/* BACH AI 5.2 — Motor de Voz Natural (TTS)
 * Corrige travamentos do iOS/Safari, inclui desbloquear() para leitura automática mobile,
 * divide textos longos em frases curtas, limpa markdown/emojis e escolhe voz pt-BR.
 */

const K_RATE = "bach_voz_rate_v1";

let falando = false;
let btnAtual = null;
let fila = [];
let sessaoId = 0;
let vozEscolhida = null;
let desbloqueado = false;
let desbloqueioPendente = false;
let timerDesbloqueio = null;
let timerTrecho = null;
let desbloqueioId = 0;
let leituraTruncada = false;
let ultimoEstadoLeitura = "idle";
const MAX_TRECHOS_VOZ = 100;
const MAX_TEXTO_VOZ = 16000;
const TIMEOUT_DESBLOQUEIO_MS = 7000;
const TIMEOUT_TRECHO_MS = 30000;

function limparParaFala(texto) {
  return String(texto || "")
    .replace(/```[\s\S]*?```/g, " (bloco de código na tela). ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/https?:\/\/\S+/g, " link ")
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, " ")
    .replace(/[*_#>|•↩]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function escolherVoz() {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  let vozes = [];
  try { vozes = speechSynthesis.getVoices() || []; }
  catch { return vozEscolhida; }
  if (!vozes.length) return vozEscolhida;

  const ptBR = vozes.filter(v => /pt[-_]br/i.test(v.lang));
  const ptGeral = vozes.filter(v => /^pt/i.test(v.lang));
  const candidatas = ptBR.length ? ptBR : ptGeral;
  if (!candidatas.length) return null;

  const preferidas = /(google português|luciana|francisca|thalita|antonio|joana|maria|felipe|natural|enhanced|premium)/i;
  vozEscolhida = candidatas.find(v => preferidas.test(v.name)) || candidatas[0];
  return vozEscolhida;
}

if (typeof window !== "undefined" && "speechSynthesis" in window) {
  escolherVoz();
  try {
    speechSynthesis.addEventListener?.("voiceschanged", escolherVoz);
  } catch {}
}

function desbloquear() {
  if (desbloqueado || desbloqueioPendente || typeof window === "undefined" || !("speechSynthesis" in window)) return;
  if (typeof SpeechSynthesisUtterance !== "function") return;
  try {
    escolherVoz();
    const u = new SpeechSynthesisUtterance(" ");
    u.volume = 0;
    u.rate = 1;
    u.lang = "pt-BR";
    desbloqueioPendente = true;
    const id = ++desbloqueioId;
    let finalizado = false;
    const finalizar = (sucesso, cancelarPendente = false) => {
      if (finalizado || id !== desbloqueioId) return;
      finalizado = true;
      if (timerDesbloqueio !== null) clearTimeout(timerDesbloqueio);
      timerDesbloqueio = null;
      desbloqueioPendente = false;
      desbloqueado = Boolean(sucesso);
      // Se o navegador não confirmar o desbloqueio, remove o utterance vazio
      // pendente para não contaminar a próxima tentativa ou a fila real.
      if (cancelarPendente) {
        try { speechSynthesis.cancel(); } catch {}
      }
    };
    u.onstart = () => finalizar(true);
    u.onend = () => finalizar(true);
    u.onerror = () => finalizar(false);
    timerDesbloqueio = setTimeout(() => finalizar(false, true), TIMEOUT_DESBLOQUEIO_MS);
    speechSynthesis.resume?.();
    speechSynthesis.speak(u);
  } catch {
    if (timerDesbloqueio !== null) clearTimeout(timerDesbloqueio);
    timerDesbloqueio = null;
    try { speechSynthesis.cancel(); } catch {}
    desbloqueado = false;
    desbloqueioPendente = false;
    desbloqueioId++;
  }
}

function getRate() {
  try {
    const r = Number(localStorage.getItem(K_RATE));
    return r >= 0.7 && r <= 1.5 ? r : 1.03;
  } catch {
    return 1.03;
  }
}

function setRate(v) {
  try { localStorage.setItem(K_RATE, String(v)); } catch {}
}

function quebrarEmTrechos(texto) {
  let limpo = limparParaFala(texto);
  if (!limpo) return { trechos: [], truncado: false };
  const truncadoPorTamanho = limpo.length > MAX_TEXTO_VOZ;
  if (truncadoPorTamanho) {
    const corte = limpo.lastIndexOf(" ", MAX_TEXTO_VOZ);
    limpo = limpo.slice(0, corte > MAX_TEXTO_VOZ * 0.75 ? corte : MAX_TEXTO_VOZ);
  }

  const frases = limpo.match(/[^.!?;:\n]+[.!?;:\n]*/g) || [limpo];
  const out = [];
  let buf = "";

  for (const f of frases) {
    const t = f.trim();
    if (!t) continue;
    if ((buf + " " + t).length <= 170) {
      buf = buf ? buf + " " + t : t;
    } else {
      if (buf) out.push(buf);
      if (t.length <= 170) {
        buf = t;
      } else {
        const palavras = t.split(/\s+/);
        let sub = "";
        for (const p of palavras) {
          if ((sub + " " + p).length > 165) {
            if (sub) out.push(sub);
            sub = p;
          } else {
            sub = sub ? sub + " " + p : p;
          }
        }
        buf = sub;
      }
    }
  }
  if (buf) out.push(buf);

  const truncadoPorTrechos = out.length > MAX_TRECHOS_VOZ;
  const truncado = truncadoPorTamanho || truncadoPorTrechos;
  if (!truncado) return { trechos: out, truncado: false };

  // Reserva o último trecho para avisar por áudio que parte do conteúdo ficou de fora.
  const aviso = "A leitura foi limitada a " + MAX_TRECHOS_VOZ + " trechos ou " +
    MAX_TEXTO_VOZ + " caracteres. O restante continua visível na conversa.";
  return {
    trechos: [...out.slice(0, MAX_TRECHOS_VOZ - 1), aviso],
    truncado: true
  };
}

function restaurarBotao() {
  if (!btnAtual) return;
  try {
    if (!("isConnected" in btnAtual) || btnAtual.isConnected) btnAtual.textContent = "🔊 Ouvir";
  } catch {}
  btnAtual = null;
}

function parar(preservarDesbloqueio = false) {
  sessaoId++;
  falando = false;
  fila = [];
  leituraTruncada = false;
  if (timerTrecho !== null) clearTimeout(timerTrecho);
  timerTrecho = null;
  if (!preservarDesbloqueio) {
    if (timerDesbloqueio !== null) clearTimeout(timerDesbloqueio);
    timerDesbloqueio = null;
    desbloqueioId++;
    desbloqueioPendente = false;
  }
  restaurarBotao();
  if (!preservarDesbloqueio && typeof window !== "undefined" && "speechSynthesis" in window) {
    try { speechSynthesis.cancel(); } catch {}
  }
}

function falarProximo(id) {
  if (id !== sessaoId) return;
  if (!fila.length) {
    falando = false;
    restaurarBotao();
    return;
  }
  if (typeof SpeechSynthesisUtterance !== "function") {
    fila = [];
    falando = false;
    restaurarBotao();
    return;
  }

  const trecho = fila.shift();
  let u;
  try {
    u = new SpeechSynthesisUtterance(trecho);
    const voz = vozEscolhida || escolherVoz();
    if (voz) u.voice = voz;
    u.lang = voz?.lang || "pt-BR";
    u.rate = getRate();
    u.pitch = 1.0;
    u.volume = 1.0;
  } catch {
    falarProximo(id);
    return;
  }

  let finalizado = false;
  const finalizarTrecho = (cancelar = false) => {
    if (finalizado || id !== sessaoId) return;
    finalizado = true;
    if (timerTrecho !== null) clearTimeout(timerTrecho);
    timerTrecho = null;
    if (cancelar) {
      try { speechSynthesis.cancel(); } catch {}
    }
    falarProximo(id);
  };
  // Alguns navegadores podem emitir mais de um evento de término.
  // O guard evita pular frases e avançar duas vezes a fila.
  u.onend = () => finalizarTrecho(false);
  u.onerror = () => finalizarTrecho(false);

  try {
    timerTrecho = setTimeout(() => finalizarTrecho(true), TIMEOUT_TRECHO_MS);
    speechSynthesis.resume?.();
    speechSynthesis.speak(u);
  } catch {
    finalizarTrecho(true);
  }
}

function suporteTTSDisponivel() {
  try {
    return typeof window !== "undefined" &&
      Boolean(window && "speechSynthesis" in window) &&
      typeof SpeechSynthesisUtterance === "function" &&
      typeof speechSynthesis !== "undefined" &&
      typeof speechSynthesis.speak === "function";
  } catch {
    return false;
  }
}

function ler(texto, btn = null) {
  if (!suporteTTSDisponivel()) {
    ultimoEstadoLeitura = "unsupported";
    return false;
  }

  if (falando && btn && btn === btnAtual) {
    parar();
    ultimoEstadoLeitura = "cancelled-by-toggle";
    return false;
  }

  const resultado = quebrarEmTrechos(texto);
  const trechos = Array.isArray(resultado?.trechos) ? resultado.trechos : [];
  // Se o clique já iniciou o desbloqueio silencioso, não cancele essa utterance:
  // a leitura seguinte deve entrar na fila logo atrás dela.
  parar(desbloqueioPendente);
  leituraTruncada = Boolean(resultado?.truncado);
  if (!trechos.length) {
    ultimoEstadoLeitura = "empty";
    return false;
  }

  falando = true;
  btnAtual = btn || null;
  if (btnAtual) btnAtual.textContent = "⏹ Parar";

  fila = trechos;
  const id = sessaoId;
  ultimoEstadoLeitura = "started";
  falarProximo(id);
  return true;
}

function comando(raw) {
  const t = String(raw || "").trim().toLowerCase();
  if (/^\/voz\s+(lenta|devagar)$/i.test(t)) {
    setRate(0.88);
    return "🔊 Velocidade da voz ajustada para **mais calma** (0.88x).";
  }
  if (/^\/voz\s+normal$/i.test(t)) {
    setRate(1.03);
    return "🔊 Velocidade da voz ajustada para **natural** (1.03x).";
  }
  if (/^\/voz\s+(rapida|rápida)$/i.test(t)) {
    setRate(1.2);
    return "🔊 Velocidade da voz ajustada para **rápida** (1.2x).";
  }
  if (/^\/voz\s+teste$/i.test(t)) {
    desbloquear();
    ler("Olá! Eu sou a BACH AI. Minha voz está funcionando perfeitamente agora!");
    return "🔊 Testando a voz da BACH AI em português!";
  }
  return null;
}

function getStats() {
  return Object.freeze({
    falando,
    queued: fila.length,
    unlocked: desbloqueado,
    unlocking: desbloqueioPendente,
    truncated: leituraTruncada,
    lastReadState: ultimoEstadoLeitura,
    supported: suporteTTSDisponivel(),
    voiceAvailable: Boolean(vozEscolhida || escolherVoz())
  });
}

export const Voz = { ler, parar, desbloquear, comando, getRate, getStats };
