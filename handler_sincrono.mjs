/* BACH AI — Contrato síncrono para handlers do roteador.
 * Nunca converte Promise em texto nem deixa rejeição assíncrona sem observação.
 */
function notificar(callback, evento) {
  if (typeof callback !== "function") return;
  try { callback(evento); } catch {}
}

export function executarHandlerSincrono(handler, args = [], opcoes = {}) {
  if (typeof handler !== "function") {
    notificar(opcoes.onError, {
      phase: "invalid-handler",
      error: new TypeError("Handler precisa ser uma função.")
    });
    return null;
  }

  let resultado;
  try {
    resultado = handler(...(Array.isArray(args) ? args : []));
  } catch (error) {
    notificar(opcoes.onError, {
      phase: "sync-execution",
      error
    });
    return null;
  }

  if (resultado === null || (typeof resultado !== "object" && typeof resultado !== "function")) {
    return resultado;
  }

  let then;
  try {
    then = resultado.then;
  } catch (error) {
    notificar(opcoes.onError, {
      phase: "thenable-inspection",
      error
    });
    return null;
  }

  if (typeof then !== "function") return resultado;

  notificar(opcoes.onError, {
    phase: "async-return-in-sync-handler",
    error: new TypeError("O handler retornou Promise, mas o roteador exige resposta síncrona.")
  });

  // Observa rejeições sem aguardar nem alterar o contrato síncrono do chamador.
  try {
    Promise.resolve(resultado).catch(error => {
      notificar(opcoes.onAsyncError, {
        phase: "async-rejection",
        error
      });
    });
  } catch (error) {
    notificar(opcoes.onAsyncError, {
      phase: "async-observer",
      error
    });
  }
  return null;
}
