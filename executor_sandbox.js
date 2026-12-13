/* BACH AI 7.9 — Executor de Scripts e Preview em iframe isolado por origem.
 * Limite importante: não é sandbox de sistema operacional; código síncrono infinito pode travar a aba.
 * - Não captura "abrir" solto nem "abrir arquivo.js" (só abre preview/app/script quando explícito).
 * - Aceita "/preview", "quero testar", "testar", "testa pra mim" para abrir HTML ou rodar JS.
 */

const MAX_CODE_CHARS = 150000;
const MAX_LOGS = 120;
const MAX_LOG_LEN = 1000;
const CSP_PREVIEW = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none';">`;
const CSP_JS = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; connect-src 'none'; base-uri 'none'; object-src 'none';">`;

function extrairCodigoDoTexto(raw) {
  const s = String(raw || "").trim();
  const bloco = s.match(/`{3,}(?:[\w+-]*)\r?\n([\s\S]*?)`{3,}/);
  if (bloco) return bloco[1].trim();
  return s
    .replace(/^\/(?:executar|rodar|run|preview)\s*:?\s*/i, "")
    .trim();
}

function pareceModuloOuScriptJS(codigo) {
  const s = String(codigo || "").trim();
  const semComentarios = s.replace(/^(\s*\/\*[\s\S]*?\*\/|\s*\/\/[^\n]*\n)+/, "").trim();
  if (/^\s*<!doctype\s+html/i.test(semComentarios) || /^\s*<html\b/i.test(semComentarios)) {
    return false;
  }
  return /^(?:import|export|const|let|var|function|async\s+function|class)\b/.test(semComentarios) ||
    /\bexport\s+(?:const|let|function|default|\{)/.test(semComentarios);
}

function ehHTML(codigo) {
  const s = String(codigo || "").trim();
  if (!s || pareceModuloOuScriptJS(s)) return false;
  return /^\s*(?:<!doctype\s+html|<html\b|<head\b|<body\b|<div\b|<section\b|<main\b|<header\b|<form\b|<button\b|<canvas\b|<style\b|<h[1-6]\b|<p\b|<ul\b|<table\b|<script\b)/i.test(s);
}

function pareceTextoComum(codigo) {
  const s = String(codigo || "").trim();
  if (!s) return true;
  if (/^===\s*(?:CENTRAL DE ERROS|CONVERSA BACH AI)/i.test(s)) return true;
  if (/^🐙 \*\*Repositório GitHub:/i.test(s)) return true;
  if (ehHTML(s) || pareceModuloOuScriptJS(s)) return false;
  const temSintaxeJS = /[;{}()]/.test(s) && /(\b(?:const|let|var|function|return|if|for|while|console|Math|JSON|alert)\b|=>)/.test(s);
  return !temSintaxeJS;
}

function pareceBashOuPython(codigo) {
  const s = String(codigo || "");
  if (/^#!\/.*(bash|sh|python)/m.test(s) || /\b(pkg install|apt update|apt-get|chmod \+x|pip install|npm install|termux-)\b/.test(s)) {
    return "bash";
  }
  if (/\bdef\s+\w+\([^)]*\)\s*:|\bimport\s+(?:os|sys|math|random|requests|json)\b|\bprint\s*\(/.test(s) && !/;/.test(s)) {
    return "python";
  }
  return null;
}

function prepararHtmlPreview(html) {
  const limpo = String(html || "")
    .slice(0, MAX_CODE_CHARS)
    .replace(/<meta[^>]+http-equiv\s*=\s*["']?(?:Content-Security-Policy|refresh)["']?[^>]*>/gi, "");

  if (/<head\b[^>]*>/i.test(limpo)) {
    return limpo.replace(/<head\b[^>]*>/i, m => m + "\n" + CSP_PREVIEW);
  }
  if (/<html\b[^>]*>/i.test(limpo)) {
    return limpo.replace(/<html\b[^>]*>/i, m => m + "\n<head>" + CSP_PREVIEW + "</head>");
  }
  return "<!DOCTYPE html><html><head><meta charset=\"UTF-8\">" + CSP_PREVIEW + "</head><body>" + limpo + "</body></html>";
}

function executarJS(codigo, timeoutMs = 4000) {
  const src = String(codigo || "");
  if (src.length > MAX_CODE_CHARS) {
    return Promise.resolve({ ok: false, logs: [], erro: "Código grande demais (limite de 150 KB)." });
  }

  return new Promise(resolve => {
    const id = "sb_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    const frame = document.createElement("iframe");
    frame.setAttribute("sandbox", "allow-scripts");
    frame.style.display = "none";

    let terminado = false;
    const logs = [];

    const limpar = () => {
      window.removeEventListener("message", onMsg);
      clearTimeout(timer);
      frame.remove();
    };

    const onMsg = ev => {
      if (ev.source !== frame.contentWindow) return;
      if (!ev.data || ev.data.id !== id) return;
      if (ev.data.tipo === "log") {
        if (logs.length < MAX_LOGS) {
          logs.push(String(ev.data.txt || "").slice(0, MAX_LOG_LEN));
        } else if (logs.length === MAX_LOGS) {
          logs.push("... [limite de " + MAX_LOGS + " linhas de log atingido]");
        }
      } else if (ev.data.tipo === "fim") {
        if (terminado) return;
        terminado = true;
        limpar();
        resolve({ ok: true, logs, retorno: ev.data.retorno, ms: ev.data.ms });
      } else if (ev.data.tipo === "erro") {
        if (terminado) return;
        terminado = true;
        limpar();
        resolve({ ok: false, logs, erro: ev.data.erro });
      }
    };

    const timer = setTimeout(() => {
      if (terminado) return;
      terminado = true;
      limpar();
      resolve({ ok: false, logs, erro: "Tempo limite de " + (timeoutMs / 1000) + "s atingido (possível loop infinito)." });
    }, timeoutMs);

    window.addEventListener("message", onMsg);

    const safeCode = JSON.stringify(src).replace(/</g, "\\u003c").replace(/>/g, "\\u003e");
    const safeId = JSON.stringify(id).replace(/</g, "\\u003c");
    frame.srcdoc = `<!DOCTYPE html><html><head>${CSP_JS}</head><body><script>
const ID = ${safeId};
let logCount = 0;
const fmt = v => {
  if (typeof v === "string") return v.slice(0, ${MAX_LOG_LEN});
  try { return JSON.stringify(v).slice(0, ${MAX_LOG_LEN}); } catch { return String(v).slice(0, ${MAX_LOG_LEN}); }
};
const enviar = (tipo, dados) => parent.postMessage(Object.assign({ id: ID, tipo }, dados), "*");
const emitirLog = prefixo => (...a) => {
  if (logCount > ${MAX_LOGS}) return;
  logCount++;
  enviar("log", { txt: prefixo + a.map(fmt).join(" ") });
};
console.log = emitirLog("");
console.warn = emitirLog("⚠️ ");
console.error = emitirLog("❌ ");
const t0 = performance.now();
try {
  const fn = new Function(${safeCode});
  const res = fn();
  enviar("fim", { retorno: res === undefined ? null : fmt(res), ms: Math.round(performance.now() - t0) });
} catch (e) {
  enviar("erro", { erro: ((e && e.name ? e.name + ": " : "") + (e && e.message ? e.message : String(e))).slice(0, 400) });
}
<\/script></body></html>`;

    document.body.appendChild(frame);
  });
}

function abrirTelaCheiaSegura(htmlSeguro, titulo) {
  const back = document.createElement("div");
  back.style.cssText = "position:fixed;inset:0;z-index:99;background:rgba(8,9,18,.94);display:flex;flex-direction:column;padding:10px;gap:8px";

  const bar = document.createElement("div");
  bar.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:8px;color:#fff;font-size:14px;font-weight:bold";

  const span = document.createElement("span");
  span.textContent = String(titulo || "Preview").slice(0, 80);

  const btnFechar = document.createElement("button");
  btnFechar.textContent = "✕ Fechar";
  btnFechar.style.cssText = "padding:6px 12px;border-radius:10px;border:0;background:#c0392b;color:#fff;font-weight:bold;cursor:pointer";
  btnFechar.onclick = () => back.remove();

  bar.append(span, btnFechar);

  const iframe = document.createElement("iframe");
  iframe.setAttribute("sandbox", "allow-scripts allow-forms");
  iframe.setAttribute("referrerpolicy", "no-referrer");
  iframe.style.cssText = "flex:1;width:100%;border:1px solid rgba(138,118,255,.35);border-radius:12px;background:#0e1020";
  iframe.srcdoc = htmlSeguro;

  back.append(bar, iframe);
  document.body.appendChild(back);
}

function criarCardPreview(html, titulo = "▶️ Preview ao vivo (Sandbox)") {
  const htmlSeguro = prepararHtmlPreview(html);
  const wrap = document.createElement("div");
  wrap.className = "cartao";
  wrap.style.width = "100%";

  const top = document.createElement("div");
  top.className = "topo";
  const span = document.createElement("span");
  span.textContent = String(titulo || "Preview").slice(0, 80);

  const btnRecarregar = document.createElement("button");
  btnRecarregar.textContent = "🔄 Reiniciar";
  const btnTela = document.createElement("button");
  btnTela.textContent = "⛶ Tela cheia";

  top.append(span, btnRecarregar, btnTela);

  const iframe = document.createElement("iframe");
  iframe.setAttribute("sandbox", "allow-scripts allow-forms");
  iframe.setAttribute("referrerpolicy", "no-referrer");
  iframe.style.width = "100%";
  iframe.style.height = "360px";
  iframe.style.border = "0";
  iframe.style.background = "#0e1020";
  iframe.style.display = "block";
  iframe.srcdoc = htmlSeguro;

  btnRecarregar.onclick = () => { iframe.srcdoc = htmlSeguro; };
  btnTela.onclick = () => abrirTelaCheiaSegura(htmlSeguro, titulo);

  wrap.append(top, iframe);
  return wrap;
}

function detectarPedido(raw) {
  const s = String(raw || "").trim();
  if (/^\/(executar|rodar|run|preview)\b/i.test(s)) return true;
  if (/^(?:pode\s+|quero\s+|vamos\s+)?(?:roda|rode|rodar|executa|execute|executar|testa|teste|testar|abre|abrir)\s+(?:esse|este|o)?\s*(?:codigo|código|script|app|html|programa|preview)\b/i.test(s)) return true;
  if (/^(?:(?:eu\s+)?quero\s+|pode\s+|vamos\s+)?(?:testa[r]?|roda[r]?)(?:\s+(?:isso|ele|agora|aqui|o\s+preview|no\s+preview|pra\s+mim|para\s+mim))?$/i.test(s)) return true;
  if (/^(?:(?:eu\s+)?quero\s+|pode\s+|vamos\s+)?abri[r]?\s+(?:o\s+preview|no\s+preview|o\s+app)$/i.test(s)) return true;
  return false;
}

async function executar(raw, ctx = {}) {
  const s = String(raw || "").trim();
  const pediuPreviewExplicito = /^\/preview\b/i.test(s) || /\b(html|preview|site|pagina|página|app|tela)\b/i.test(s);
  const pediuScriptExplicito = /^\/(executar|rodar|run)\b/i.test(s) || /\b(script|js|javascript)\b/i.test(s);
  let codigo = extrairCodigoDoTexto(s);
  let veioDeArquivo = false;

  const ehPedidoSemCodigoInline = !codigo ||
    /^(?:esse|este|o)?\s*(?:codigo|código|script|app|html|programa|preview)$/i.test(codigo) ||
    /^(?:(?:eu\s+)?quero\s+|pode\s+|vamos\s+)?(?:testa[r]?|roda[r]?|abri[r]?)(?:\s+(?:isso|ele|agora|aqui|o\s+preview|no\s+preview|o\s+app|pra\s+mim|para\s+mim))?$/i.test(codigo);

  if (ehPedidoSemCodigoInline) {
    const temHtml = Boolean(ctx.ultimoHtml && ehHTML(ctx.ultimoHtml));
    const arqTexto = ctx.ultimoArquivo?.texto || "";
    const arqEhCodigo = Boolean(arqTexto && !pareceTextoComum(arqTexto));

    if (pediuPreviewExplicito && temHtml) {
      codigo = ctx.ultimoHtml;
    } else if (pediuScriptExplicito && arqEhCodigo) {
      codigo = arqTexto;
      veioDeArquivo = true;
    } else if (temHtml) {
      codigo = ctx.ultimoHtml;
    } else if (arqTexto) {
      codigo = arqTexto;
      veioDeArquivo = true;
    } else {
      codigo = "";
    }
  }

  if (!codigo) {
    return {
      texto: "▶️ **Executor JavaScript em iframe isolado:**\n" +
        "Cole o código depois do comando para testar:\n" +
        "• `/executar console.log(2 + 2)` — roda JavaScript em iframe sem acesso direto ao DOM principal e com rede bloqueada pela política do iframe\n" +
        "• `/preview <h1>Oi!</h1>` — abre HTML/CSS/JS em preview isolado\n" +
        "• Ou peça um app (ex.: `/app pomodoro`) para abrir o preview.\n\n" +
        "⚠️ Isto não é isolamento de sistema operacional. Código desconhecido pode travar a aba; o limite de tempo não consegue interromper com garantia um loop síncrono infinito. Não execute código de origem não confiável."
    };
  }

  if (veioDeArquivo && pareceTextoComum(codigo)) {
    return {
      texto: "📄 O último arquivo salvo (**" + (ctx.ultimoArquivo?.nome || "texto") + "**) é texto comum/relatório, não código executável.\n\n" +
        "Cole o script depois de `/executar` (ex.: `/executar console.log(2 + 2)`) ou peça `/app pomodoro`."
    };
  }

  if (codigo.length > MAX_CODE_CHARS) {
    return {
      texto: "⚠️ Esse código passa do limite de 150 KB para execução no iframe."
    };
  }

  const outro = pareceBashOuPython(codigo);
  if (outro === "bash") {
    return {
      texto: "📱 **Script Termux / Bash detectado:**\n" +
        "Por segurança do navegador, não executo comandos diretamente no sistema.\n\n" +
        "Para rodar no seu **Termux**:\n````bash\ncat << 'EOF' > script.sh\n" + codigo.slice(0, 4000) + "\nEOF\nchmod +x script.sh && ./script.sh\n````"
    };
  }
  if (outro === "python") {
    return {
      texto: "🐍 **Script Python detectado:**\n" +
        "O navegador não tem interpretador Python nativo embutido aqui, mas no **Termux** você roda em 1 comando:\n````bash\ncat << 'EOF' > app.py\n" + codigo.slice(0, 4000) + "\nEOF\npython app.py\n````"
    };
  }

  if (ehHTML(codigo) || (pediuPreviewExplicito && !pareceModuloOuScriptJS(codigo))) {
    return {
      texto: "▶️ **Preview HTML/CSS/JS aberto em iframe isolado.** Teste direto abaixo ou toque em **⛶ Tela cheia**.\n\n⚠️ O preview não é uma sandbox de sistema operacional; não use código desconhecido como se fosse seguro.",
      previewHtml: codigo,
      previewTitle: "▶️ Preview em iframe isolado"
    };
  }

  if (/\bexport\s+(?:const|let|function|default|\{)|\bimport\s+[^'"]+\s+from\s+['"]/i.test(codigo)) {
    return {
      texto: "📦 **Módulo ES (`import`/`export`) detectado:**\n" +
        "Arquivos de módulo precisam ser importados dentro de uma página HTML com `<script type=\"module\">` — não rodam isolados via `new Function()`.\n\n" +
        "Se quiser auditar erros de sintaxe nele, use `/revisar`."
    };
  }

  const res = await executarJS(codigo);
  if (!res.ok) {
    return {
      texto: "❌ **Erro ao executar JavaScript (" + (res.logs.length ? res.logs.length + " log(s) antes do erro" : "falha") + "):**\n\n" +
        (res.logs.length ? "📋 **Console:**\n````txt\n" + res.logs.join("\n") + "\n````\n\n" : "") +
        "🚨 `" + res.erro + "`"
    };
  }

  const saida = [];
  if (res.logs.length) saida.push("📋 **Console (`console.log`):**\n````txt\n" + res.logs.join("\n") + "\n````");
  if (res.retorno !== null) saida.push("↩️ **Retorno:** `" + res.retorno + "`");
  if (!saida.length) saida.push("✅ Código executado sem erros (nenhum `console.log` ou retorno exibido).");

  return {
    texto: "▶️ **Script JavaScript executado no iframe** (" + res.ms + " ms):\n\n" + saida.join("\n\n") + "\n\n⚠️ Isolamento de navegador não equivale a sandbox de sistema operacional; loops síncronos podem travar a aba."
  };
}

export const ExecutorSandbox = {
  detectarPedido,
  executar,
  executarJS,
  criarCardPreview
};
