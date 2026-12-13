import assert from "node:assert/strict";
import fs from "node:fs";

const read = p => fs.readFileSync(new URL("../" + p, import.meta.url), "utf8");
const index = read("index.html");
const editor = read("editor_adm.js");
const base = read("base.js");
const llm = read("llm.js");
const registry = read("registry.js");
const arquivos = read("arquivos.js");

const required = ["neural_core.mjs", "dataset_intencoes.mjs", "aprendizado.js", "devstudio.js", "previews.js", "calibracao_neural.mjs", "avaliacao_rag.mjs", "promocao_neural.mjs", "auditoria_cadeia.mjs", "handler_sincrono.mjs", "reconhecimento_voz.mjs"];
for (const file of required) {
  assert.ok(editor.includes('"' + file + '"'), "MODULOS_SITE precisa incluir " + file);
  assert.ok(base.includes('["' + file + '"'), "ARQUIVOS precisa incluir " + file);
}
assert.match(editor, /EXT_PERMITIDAS\s*=\s*\/\\\.\(m\?js\|/);
assert.match(editor, /replace\(\/\\\.\(m\?js\|html\)\$\/i/);
assert.match(index, /const APP_VER = "7\.13"/);
assert.match(index, /BACH AI 7\.13 \(Motor Próprio\)/);
assert.doesNotMatch(index, /BACH AI 7\.10|BACH-AI-7\.10|57 módulos/);
assert.match(llm, /BACH AI 7\.13/);
assert.match(registry, /BACH AI 7\.13/);
assert.match(arquivos, /BACH AI 7\.13/);
assert.match(editor, /Atualizado para 68 módulos/);
assert.match(base, /todos os 68 módulos/);
assert.match(index, /id="verBadge"[^>]*>v7\.13/);

for (const match of index.matchAll(/loadMod\("[^"]+", "\.\/[^"]+\?v=(\d+)"/g)) {
  assert.equal(match[1], "84", "Todos os módulos da entrada devem usar v84");
}
const modulos = [...editor.matchAll(/^\s*"([^"]+\.(?:m?js|html?))",?$/gm)].map(m => m[1]);
assert.equal(modulos.length, 68, "A lista do editor deve refletir 68 módulos");
const arquivosBackup = [...base.matchAll(/^\s*\["([^"]+\.(?:m?js|html?))",/gm)].map(m => m[1]);
assert.deepEqual([...modulos].sort(), [...arquivosBackup].sort(), "MODULOS_SITE e ARQUIVOS do backup devem conter exatamente os mesmos módulos");

for (const file of modulos) {
  const source = read(file);
  for (const match of source.matchAll(/(?:from\s*|import\s*\()\s*["'](\.\/[^"']+)["']/g)) {
    assert.match(match[1], /\?v=84$/, file + " deve importar dependências com v84");
  }
}
assert.ok((index.match(/split\(\/\\r\?\\n\/\)/g) || []).length >= 2, "Contagem de linhas deve usar quebras de linha reais");
assert.equal((index.match(/split\(\/\\\\r\?\\\\n\/\)/g) || []).length, 0, "Não pode haver regex com barras duplicadas");
console.log("OK: versão 7.13, 68 módulos, imports v84, inventários, MJS e contagem de linhas.");
