/* BACH AI — Gerenciador de ciclo de vida de previews locais.
 * Mantém URLs blob ativas enquanto qualquer player/modal ainda as utiliza.
 * Não concede acesso à rede nem executa conteúdo.
 */

function ehBlobUrl(url) {
  return typeof url === "string" && /^blob:/i.test(url);
}

export function criarRegistroPreviews({ revokeObjectURL } = {}) {
  const revogar = typeof revokeObjectURL === "function"
    ? revokeObjectURL
    : url => {
        if (typeof URL !== "undefined" && typeof URL.revokeObjectURL === "function") {
          URL.revokeObjectURL(url);
        }
      };
  const registros = new Map();

  function limparElemento(elemento) {
    if (!elemento) return;
    try { elemento.pause?.(); } catch {}
    try { elemento.removeAttribute?.("src"); } catch {}
    if (elemento.tagName === "VIDEO" || elemento.tagName === "AUDIO") {
      try { elemento.load?.(); } catch {}
    }
  }

  function finalizar(url, registro, forcar = false) {
    if (!registro || registro.revogado) return false;
    if (!forcar && (!registro.removido || registro.referencias > 0)) return false;
    registro.revogado = true;
    if (!registro.elementoLimpo) limparElemento(registro.elemento);
    try { revogar(url); } catch {}
    registros.delete(url);
    return true;
  }

  function registrar(url, elemento) {
    if (!ehBlobUrl(url) || !elemento) return false;
    const existente = registros.get(url);
    if (existente) return existente.elemento === elemento && !existente.revogado;
    registros.set(url, {
      elemento,
      referencias: 0,
      removido: false,
      elementoLimpo: false,
      revogado: false
    });
    return true;
  }

  function reter(url) {
    if (!ehBlobUrl(url)) return false;
    const registro = registros.get(url);
    if (!registro || registro.revogado) return false;
    registro.referencias++;
    return true;
  }

  function liberar(url) {
    const registro = registros.get(url);
    if (!registro || registro.revogado) return false;
    if (registro.referencias > 0) registro.referencias--;
    finalizar(url, registro);
    return true;
  }

  function marcarRemovido(url, elemento = null) {
    const registro = registros.get(url);
    if (!registro || (elemento && registro.elemento !== elemento)) return false;
    registro.removido = true;
    if (!registro.elementoLimpo) {
      limparElemento(registro.elemento);
      registro.elementoLimpo = true;
    }
    finalizar(url, registro);
    return true;
  }

  function varrer(continuaNoChat) {
    if (typeof continuaNoChat !== "function") return 0;
    let removidos = 0;
    for (const [url, registro] of [...registros]) {
      let presente = false;
      try { presente = Boolean(continuaNoChat(registro.elemento)); } catch {}
      if (!presente && marcarRemovido(url, registro.elemento)) removidos++;
    }
    return removidos;
  }

  function limparTudo() {
    let total = 0;
    for (const [url, registro] of [...registros]) {
      if (finalizar(url, registro, true)) total++;
    }
    return total;
  }

  function obterEstado(url) {
    const registro = registros.get(url);
    return registro ? {
      referencias: registro.referencias,
      removido: registro.removido,
      revogado: registro.revogado
    } : null;
  }

  return Object.freeze({
    registrar,
    reter,
    liberar,
    marcarRemovido,
    varrer,
    limparTudo,
    obterEstado,
    get size() { return registros.size; }
  });
}

export const PreviewRegistry = Object.freeze({ criar: criarRegistroPreviews });