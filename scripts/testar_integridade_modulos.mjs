import assert from "node:assert/strict";
import fs from "node:fs";

const read = p => fs.readFileSync(new URL("../" + p, import.meta.url), "utf8");
const index = read("index.html");
const editor = read("editor_adm.js");
const base = read("base.js");
const required = ["neural_core.mjs", "dataset_intencoes.mjs", "aprendizado.js", "devstudio.js"];
for (const file of required) {
  assert.ok(editor.includes('"' + file + '"'), "MODULOS_SITE precisa incluir " + file);
  assert.ok(base.includes('["' + file + '"'), "ARQUIVOS precisa incluir " + file);
}
assert.match(editor, /EXT_PERMITIDAS\s*=\s*\/\\\.\(m\?js\|/);
assert.match(editor, /replace\(\/\\\.\(m\?js\|html\)\$\/i/);
assert.match(index, /const APP_VER = "7\.13"/);
assert.match(index, /id="verBadge"[^>]*>v7\.13/);
for (const match of index.matchAll(/loadMod\("[^"]+", "\.\/[^"]+\?v=(\d+)"/g)) {
  assert.equal(match[1], "84", "Todos os módulos da entrada devem usar v84");
}
const modulos = [...editor.matchAll(/^\s*"([^"]+\.(?:m?js))",?$/gm)].map(m => m[1]);
const identidades = new Map();
for (const file of modulos) {
  const source = read(file);
  for (const match of source.matchAll(/(?:from\s*|import\s*\()\s*["'](\.\/[^"']+)["']/g)) {
    const spec = match[1];
    const path = spec.split("?")[0];
    if (!identidades.has(path)) identidades.set(path, new Set());
    identidades.get(path).add(spec);
    assert.match(spec, /\?v=84$/, file + " deve importar " + path + " com v84");
  }
}
const modulos = [...editor.matchAll(/^\s*"([^"]+\.(?:m?js))",?$/gm)].map(m => m[1]);
const identidades = new Map();
for (const file of modulos) {
  const source = read(file);
  for (const match of source.matchAll(/(?:from\s*|import\s*\()\s*["'](\.\/[^"']+)["']/g)) {
    const spec = match[1];
    const path = spec.split("?")[0];
    if (!identidades.has(path)) identidades.set(path, new Set());
    identidades.get(path).add(spec);
    assert.match(spec, /\?v=84$/, file + " deve importar " + path + " com v84");
  }
}

assert.equal((index.match(/split\(\/\\\\r\?\\\\n\/\)/g) || []).length, 0, "Não pode haver regex de quebra de linha com barras duplicadas");
assert.match(index, /texto\.split\(\/\\r\?\\n\/\)/);
assert.match(index, /textoBase\.split\(\/\\r\?\\n\/\)/);
console.log("OK: imports versionados, inventários completos, MJS aceito, versão visual e contagem de linhas alinhados.");
