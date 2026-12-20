import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const [html, css] = await Promise.all([
  readFile(new URL("../index.html", import.meta.url), "utf8"),
  readFile(new URL("../interface_viva.css", import.meta.url), "utf8")
]);

assert.doesNotMatch(html, /<canvas[^>]+id=["']orb-bg["']/i,
  "o canvas orbital de tela inteira não deve ser renderizado na conversa");
assert.doesNotMatch(html, /getElementById\(["']orb-bg["']\)/,
  "a animação orbital contínua deve estar removida");
assert.match(html, /function criarTurno\(/,
  "cada mensagem deve ter um wrapper de turno");
assert.match(html, /turno\.appendChild\(acoes\(texto, user\)\)/,
  "as ações precisam pertencer ao wrapper da mensagem");
assert.match(html, /chat\.appendChild\(criarTurno\(mensagem, h\.text \|\| "", u\)\)/,
  "o histórico restaurado também deve usar o wrapper");
assert.doesNotMatch(html, /chat\.appendChild\(acoes\(textoFinal/,
  "os botões não podem ser inseridos soltos no container principal");

const talkStart = html.indexOf("function falar(");
const restoreStart = html.indexOf("function restaurar()", talkStart);
assert.ok(talkStart >= 0 && restoreStart > talkStart, "funções de renderização devem existir");
const talk = html.slice(talkStart, restoreStart);
assert.match(talk, /turno\.appendChild\(w\)/);
assert.match(talk, /chat\.appendChild\(turno\)/);
assert.match(talk, /posicionarMensagem\(chat, turno,/);

assert.match(css, /\.chat-turn\s*\{/);
assert.match(css, /\.chat-turn \.acoes\s*\{/);
assert.match(css, /overflow-wrap:\s*anywhere/);
assert.match(css, /\.bach-activity::before,\.bach-activity::after\s*\{[^}]*display:none!important/s);
console.log("Layout de conversa BACH: canvas removido, ações agrupadas, histórico e loading delimitados.");
