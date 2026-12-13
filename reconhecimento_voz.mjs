/* BACH AI — controlador de ciclo de vida de SpeechRecognition.
 * Protege contra permissões negadas, start() síncrono, eventos atrasados,
 * duplicação de sessão e resultados excessivamente longos.
 */
function notificar(callback, payload) {
  if (typeof callback !== "function") return;
  try { callback(Object.freeze({ ...payload })); } catch {}
}

export function criarControladorReconhecimentoVoz(opcoes = {}) {
  const Construtor = opcoes.Recognition;
  const idioma = typeof opcoes.lang === "string" && opcoes.lang.trim() ? opcoes.lang : "pt-BR";
  const limite = Number.isInteger(opcoes.maxChars) ? Math.max(100, Math.min(20000, opcoes.maxChars)) : 8000;
  const timeoutInicio = Number.isInteger(opcoes.startTimeoutMs)
    ? Math.max(100, Math.min(30000, opcoes.startTimeoutMs))
    : 12000;
  const onTranscript = opcoes.onTranscript;
  const onState = opcoes.onState;

  let atual = null;
  let sessao = 0;
  let estado = "idle";
  let ultimoErro = null;
  let ultimoTexto = "";
  let timerEncerramento = null;
  const TIMEOUT_ENCERRAMENTO_MS = 2500;

  function publicar(extra = {}) {
    notificar(onState, {
      state: estado,
      active: Boolean(atual),
      lastError: ultimoErro,
      transcriptLength: ultimoTexto.length,
      ...extra
    });
  }

  function ehSessao(id, instancia) {
    return sessao === id && atual === instancia;
  }

  function finalizar(id, instancia, motivo = "ended") {
    if (!ehSessao(id, instancia)) return false;
    if (timerEncerramento !== null) clearTimeout(timerEncerramento);
    timerEncerramento = null;
    atual = null;
    estado = "idle";
    publicar({ reason: motivo });
    return true;
  }

  function start() {
    if (atual) return { ok: false, reason: "busy", state: estado };
    if (typeof Construtor !== "function") {
      ultimoErro = { code: "unsupported", message: "Reconhecimento de voz não está disponível neste navegador." };
      estado = "error";
      publicar();
      estado = "idle";
      publicar({ reason: "unsupported" });
      return { ok: false, reason: "unsupported", state: estado };
    }

    let instancia;
    const id = ++sessao;
    ultimoErro = null;
    ultimoTexto = "";
    try {
      instancia = new Construtor();
      instancia.lang = idioma;
      instancia.interimResults = true;
      instancia.continuous = false;
      atual = instancia;
      estado = "starting";
      publicar();

      instancia.onstart = () => {
        if (!ehSessao(id, instancia) || estado === "stopping") return;
        if (timerEncerramento !== null) clearTimeout(timerEncerramento);
        timerEncerramento = null;
        estado = "recording";
        publicar();
      };

      instancia.onresult = evento => {
        if (!ehSessao(id, instancia)) return;
        try {
          const resultados = evento?.results;
          if (!resultados || !Number.isFinite(resultados.length)) return;
          const partes = [];
          for (let i = 0; i < resultados.length; i++) {
            const texto = resultados[i]?.[0]?.transcript;
            if (typeof texto === "string" && texto.trim()) partes.push(texto.trim());
          }
          ultimoTexto = partes.join(" ").slice(0, limite);
          notificar(onTranscript, {
            text: ultimoTexto,
            length: ultimoTexto.length,
            truncated: partes.join(" ").length > limite,
            sessionId: id
          });
          publicar();
        } catch (error) {
          ultimoErro = { code: "invalid-result", message: String(error?.message || error).slice(0, 160) };
          publicar();
        }
      };

      instancia.onerror = evento => {
        if (!ehSessao(id, instancia)) return;
        const code = typeof evento?.error === "string" ? evento.error : "recognition-error";
        ultimoErro = {
          code,
          message: ({
            "not-allowed": "Permissão do microfone negada.",
            "service-not-allowed": "O serviço de reconhecimento de voz foi bloqueado.",
            "audio-capture": "Não foi possível acessar o microfone.",
            "no-speech": "Nenhuma fala foi detectada.",
            "network": "O reconhecimento de voz falhou por problema de rede.",
            "aborted": "A gravação foi interrompida."
          })[code] || "O reconhecimento de voz apresentou uma falha."
        };
        estado = "error";
        publicar({ reason: "recognition-error" });
        // Libera a sessão mesmo se o navegador não emitir onend após onerror.
        finalizar(id, instancia, "recognition-error");
        try { instancia.abort?.(); } catch {}
      };

      instancia.onend = () => finalizar(id, instancia, "ended");

      // Protege contra motores que aceitam start(), mas nunca emitem onstart/onerror.
      timerEncerramento = setTimeout(() => {
        if (!ehSessao(id, instancia) || estado !== "starting") return;
        ultimoErro = { code: "start-timeout", message: "O navegador não iniciou a captura do microfone. Tente novamente." };
        finalizar(id, instancia, "start-timeout");
        try { instancia.abort?.(); } catch {}
      }, timeoutInicio);
      instancia.start();
      return { ok: true, state: estado, sessionId: id };
    } catch (error) {
      if (timerEncerramento !== null) clearTimeout(timerEncerramento);
      timerEncerramento = null;
      if (instancia && atual === instancia && sessao === id) atual = null;
      estado = "idle";
      ultimoErro = {
        code: "start-failed",
        message: String(error?.message || error || "Falha ao iniciar o microfone.").slice(0, 160)
      };
      publicar({ reason: "start-failed" });
      return { ok: false, reason: "start-failed", state: estado, error: ultimoErro };
    }
  }

  function stop() {
    if (!atual) return false;
    const instancia = atual;
    const id = sessao;
    estado = "stopping";
    publicar();
    try {
      if (typeof instancia.stop === "function") {
        if (timerEncerramento !== null) clearTimeout(timerEncerramento);
        timerEncerramento = setTimeout(() => finalizar(id, instancia, "stop-timeout"), TIMEOUT_ENCERRAMENTO_MS);
        instancia.stop();
        return true;
      }
      finalizar(id, instancia, "stop-unavailable");
      return false;
    } catch (error) {
      ultimoErro = { code: "stop-failed", message: String(error?.message || error).slice(0, 160) };
      finalizar(id, instancia, "stop-failed");
      return false;
    }
  }

  function abort() {
    if (!atual) return false;
    const instancia = atual;
    const id = sessao;
    estado = "stopping";
    publicar();
    try {
      if (typeof instancia.abort === "function") {
        if (timerEncerramento !== null) clearTimeout(timerEncerramento);
        timerEncerramento = setTimeout(() => finalizar(id, instancia, "abort-timeout"), TIMEOUT_ENCERRAMENTO_MS);
        instancia.abort();
        return true;
      }
      return stop();
    } catch (error) {
      ultimoErro = { code: "abort-failed", message: String(error?.message || error).slice(0, 160) };
      finalizar(id, instancia, "abort-failed");
      return false;
    }
  }

  function toggle() {
    return atual
      ? { ok: stop(), reason: "stopping", state: estado }
      : start();
  }

  function destroy() {
    const instancia = atual;
    const id = sessao;
    sessao++;
    if (timerEncerramento !== null) clearTimeout(timerEncerramento);
    timerEncerramento = null;
    atual = null;
    estado = "idle";
    if (instancia) {
      try { instancia.abort?.(); } catch {}
    }
    ultimoTexto = "";
    publicar({ reason: "destroyed" });
    return Boolean(instancia && id >= 0);
  }

  function getState() {
    return Object.freeze({
      state: estado,
      active: Boolean(atual),
      lastError: ultimoErro ? { ...ultimoErro } : null,
      transcript: ultimoTexto,
      sessionId: sessao
    });
  }

  return Object.freeze({ start, stop, abort, toggle, destroy, getState });
}
