import assert from "node:assert/strict";
import { fundirResultadosBusca, normalizarUrlPesquisa } from "../fusao_pesquisa.mjs";

const validar = url => {
  try {
    const u = new URL(url);
    return ["http:", "https:"].includes(u.protocol) && !["localhost", "127.0.0.1"].includes(u.hostname) ? u.href : null;
  } catch { return null; }
};

assert.equal(
  normalizarUrlPesquisa("https://www.exemplo.com/artigo/?utm_source=feed&b=2&a=1#top", validar),
  "https://exemplo.com/artigo?a=1&b=2"
);
assert.equal(normalizarUrlPesquisa("javascript:alert(1)", validar), null);
assert.equal(normalizarUrlPesquisa("http://localhost/privado", validar), null);

const listas = [
  { provedor: "bing", itens: [
    { titulo: "Página A", url: "https://www.exemplo.com/a?utm_source=x", snippet: "Trecho A do Bing" },
    { titulo: "Página B", url: "https://site-b.com/b", snippet: "Trecho B" },
    { titulo: "Página C", url: "https://site-c.com/c", snippet: "Trecho C" }
  ]},
  { provedor: "yahoo", itens: [
    { titulo: "Página A duplicada", url: "https://exemplo.com/a#secao", snippet: "Trecho A do Yahoo" },
    { titulo: "Página D", url: "https://site-d.com/d", snippet: "Trecho D" },
    { titulo: "Página B", url: "https://site-b.com/b?utm_medium=web", snippet: "Trecho B" }
  ]},
  { provedor: "ddg", itens: [
    { titulo: "Página D", url: "https://site-d.com/d", snippet: "Trecho D" },
    { titulo: "Página E", url: "https://site-e.com/e", snippet: "Trecho E" }
  ]}
];

const fused = fundirResultadosBusca(listas, { validarUrl: validar, limite: 10, maxPorHost: 1 });
assert.equal(fused.length, 5);
assert.equal(fused[0].url, "https://exemplo.com/a");
assert.deepEqual(fused[0].provedores.sort(), ["bing", "ddg", "yahoo"].filter(x => x !== "ddg").sort());
assert.ok(fused[0].scoreRRF > 0);
assert.equal(new Set(fused.map(x => x.dominio)).size, fused.length, "diversidade limita um resultado por host");
assert.ok(fused.every(x => Array.isArray(x.posicoes) && x.posicoes.length >= 1));

console.log("OK: canonicalização remove rastreadores, fusão RRF combina motores, deduplica e diversifica hosts.");
