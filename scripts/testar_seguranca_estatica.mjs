import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const executor = readFileSync(new URL("../executor_sandbox.js", import.meta.url), "utf8");

function blocoEntre(fonte, inicio, fim, rotulo) {
  const a = fonte.indexOf(inicio);
  assert.notEqual(a, -1, rotulo + ": início não encontrado");
  const b = fonte.indexOf(fim, a + inicio.length);
  assert.notEqual(b, -1, rotulo + ": fim não encontrado");
  return fonte.slice(a, b);
}

// Renderização: conteúdo do usuário deve virar texto/nós DOM, nunca HTML executável.
const mk = blocoEntre(html, "function mk(", "const fmtLinhas", "mk");
assert.match(mk, /e\.textContent\s*=\s*txt/);

const url = blocoEntre(html, "function urlSegura(", "async function sha256Hex", "urlSegura");
assert.match(url, /parsed\.protocol\s*===\s*"https:"/);
assert.match(url, /parsed\.protocol\s*===\s*"http:"/);
assert.match(url, /permitirBlob\s*=\s*false/);

const inline = blocoEntre(html, "function anexarInline(", "function renderTextoFormatado", "anexarInline");
assert.match(inline, /document\.createTextNode/);
assert.match(inline, /urlSegura\(/);
assert.match(inline, /a\.rel\s*=\s*"noopener noreferrer"/);
assert.doesNotMatch(inline, /\.innerHTML\s*=|document\.write\s*\(|insertAdjacentHTML\s*\(/);

const renderer = blocoEntre(html, "function renderTextoFormatado(", "function preencherConteudoMsg", "renderTextoFormatado");
assert.match(renderer, /anexarInline\(/);
assert.match(renderer, /document\.createTextNode/);
assert.doesNotMatch(renderer, /\.innerHTML\s*=|document\.write\s*\(|insertAdjacentHTML\s*\(/);

const content = blocoEntre(html, "function preencherConteudoMsg(", "function montar(", "preencherConteudoMsg");
assert.match(content, /renderTextoFormatado\(/);
assert.match(content, /cartao\(/);
assert.doesNotMatch(content, /\.innerHTML\s*=|document\.write\s*\(|insertAdjacentHTML\s*\(/);

// Sandbox: cada iframe permanece sem same-origin e sem navegação/popup privilegiados.
assert.match(executor, /frame\.setAttribute\("sandbox",\s*"allow-scripts"\)/);
assert.match(executor, /iframe\.setAttribute\("sandbox",\s*"allow-scripts allow-forms"\)/);
assert.doesNotMatch(executor, /allow-same-origin|allow-top-navigation|allow-popups/);
assert.match(executor, /default-src 'none'/);
assert.match(executor, /connect-src 'none'/);
assert.match(executor, /object-src 'none'/);
assert.match(executor, /base-uri 'none'/);

// Mensagens do iframe só são aceitas da janela criada e com o ID aleatório daquela execução.
assert.match(executor, /ev\.source !== frame\.contentWindow/);
assert.match(executor, /ev\.data\.id !== id/);
assert.match(executor, /const ID = \$\{safeId\}/);

// Alertas conhecidos que ainda exigem uma migração separada, não uma falsa aprovação.
const csp = html.match(/<meta[^>]+http-equiv="Content-Security-Policy"[^>]*>/i)?.[0] || "";
assert.ok(csp, "CSP da página principal não encontrada");
const alertas = [];
if (/script-src[^>]*'unsafe-inline'/.test(csp)) alertas.push("CSP principal ainda permite unsafe-inline");
if (/script-src[^>]*'unsafe-eval'/.test(csp)) alertas.push("CSP principal ainda permite unsafe-eval");
if (/<script[^>]+src="https:\/\/cdn\.jsdelivr\.net\/npm\/tesseract\.js/i.test(html) &&
    !/<script[^>]+src="https:\/\/cdn\.jsdelivr\.net\/npm\/tesseract\.js[^>]+integrity=/i.test(html)) {
  alertas.push("Tesseract CDN sem SRI explícito");
}

console.log("OK: renderização DOM segura, URLs validadas, sandbox restrito e origem/ID de mensagens verificados.");
for (const alerta of alertas) console.warn("ALERTA CONHECIDO (não corrigido por este teste): " + alerta);
