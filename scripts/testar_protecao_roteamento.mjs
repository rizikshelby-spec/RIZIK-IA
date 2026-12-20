import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../index.html", import.meta.url), "utf8");

assert.match(source, /async function rotear\(texto, profundidadeRoteamento = 0\)/,
  "o roteador deve receber a profundidade de reprocessamento");
assert.match(source, /if \(profundidadeRoteamento > 2\)/,
  "o roteador deve impor um limite para impedir recursão ilimitada");
assert.match(source, /return rotear\(segCorr\.query, profundidadeRoteamento \+ 1\)/,
  "o reprocessamento deve incrementar a profundidade");
assert.doesNotMatch(source, /return rotear\(segCorr\.query\);/,
  "nenhum reprocessamento pode reiniciar a profundidade em zero");

console.log("Proteção de roteamento: limite recursivo e incremento validados.");
