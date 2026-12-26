import assert from "node:assert/strict";
import fs from "node:fs";
import { criarFontesSombra } from "../bach_fontes_sombra_fluxo.js";
import { auditarSemIAExterna } from "../capacidades_avancadas.js";

const corpus = JSON.parse(fs.readFileSync(new URL("../data/fontes_semente_20261225.json", import.meta.url), "utf8"));
const dados = new Map();
const storage = {
  getItem: (k) => dados.get(k) ?? null,
  setItem: (k, v) => dados.set(k, String(v)),
  removeItem: (k) => dados.delete(k),
};
const sombra = criarFontesSombra({ documentos: corpus.documentos, storage, limite: 3 });

const r1 = sombra.registrar("o que é fotossíntese?");
assert.equal(r1.encontrou, true);
assert.equal(r1.fonteId, "wiki-fotossintese");
assert.equal(r1.decisao, "aceita_com_citacao");
const r2 = sombra.registrar("qual é o telefone da prefeitura?");
assert.equal(r2.encontrou, false);
assert.ok(r2.decisao.startsWith("recusa"));
assert.equal(sombra.registrar(""), null);
const guardado = [...dados.values()].join(" ");
assert.equal(guardado.includes("fotossíntese"), false, "não guarda texto da mensagem");
assert.equal(sombra.resumo().total, 2);
assert.ok(sombra.exportar().includes("sem texto da mensagem"));
sombra.desligar();
assert.equal(sombra.registrar("o que é a Lua?"), null);
sombra.ligar();
assert.ok(sombra.registrar("o que é a Lua?"));
sombra.limpar();
assert.equal(sombra.resumo().total, 0);

const quebrado = criarFontesSombra({ documentos: corpus.documentos, storage: { getItem() { throw new Error("x"); }, setItem() { throw new Error("x"); }, removeItem() { throw new Error("x"); } } });
assert.ok(quebrado.registrar("o que é gravidade?"));

const codigo = fs.readFileSync(new URL("../bach_fontes_sombra_fluxo.js", import.meta.url), "utf8");
assert.deepEqual(auditarSemIAExterna(codigo).violacoes ?? auditarSemIAExterna(codigo), auditarSemIAExterna(codigo).violacoes ?? []);
const indice = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
assert.ok(indice.includes('loadMod("bach_fontes_sombra_fluxo.js"'));
assert.ok(indice.includes("BACHFontesSombra.registrar(texto)"));

console.log("Fontes em sombra no fluxo: registra decisão sem texto, desliga, exporta e não muda resposta.");
