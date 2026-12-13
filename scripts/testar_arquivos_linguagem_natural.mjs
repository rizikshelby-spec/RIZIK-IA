import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Arquivos } from "../arquivos.js";
import { EditorADM } from "../editor_adm.js";

const lista = Arquivos.comando("mostre meus arquivos");
assert.match(lista, /Você ainda não tem arquivos|MEUS ARQUIVOS/);

const busca = Arquivos.comando("pesquise nos meus arquivos sobre segurança");
assert.match(busca, /Não encontrei trechos relacionados|Encontrei estes trechos/);

const abre = Arquivos.comando("abra o arquivo exemplo.txt");
assert.match(abre, /Não encontrei o arquivo/);

const apaga = Arquivos.comando("apague o arquivo exemplo.txt");
assert.match(apaga, /Não encontrei o arquivo/);

const pesquisaPalavra = Arquivos.comando("procure nos meus arquivos por roblox");
assert.match(pesquisaPalavra, /Não encontrei|Encontrei em/);

const ajuda = EditorADM.ajudaComandos(false);
assert.match(ajuda, /Não precisa decorar comandos/);
assert.equal(["/app", "/calc", "/arquivos", "/ajuda", "/raciocinio", "/neural"].some(cmd => ajuda.toLowerCase().includes(cmd)), false);

const ajudaAdm = EditorADM.ajudaComandos(true);
assert.match(ajudaAdm, /Área do criador/);
assert.equal(["/evoluir", "/admsenha", "/adm", "/editar", "/tudotxt"].some(cmd => ajudaAdm.toLowerCase().includes(cmd)), false);

const modulosConversacionais = await Promise.all(
  ["brain.js", "conversa.js", "mente.js", "raciocinio_ia.js"].map(path => readFile(new URL("../" + path, import.meta.url), "utf8"))
);
for (const fonte of modulosConversacionais) {
  for (const exemploAntigo of ["`/app", "`/calc", "`/rag", "`/ajuda", "`/executar", "`/revisar", "`/preview", "`/humor", "`/simulado", "`/imc", "`/agua", "`/calorias", "`/juros", "`/respiracao", "`/flashcard", "`/auditar", "`/arquivos", "`/apagar"]) {
    assert.equal(fonte.includes(exemploAntigo), false, "não deve sugerir comandos com barra: " + exemploAntigo);
  }
}

console.log("OK: arquivos e guia de ajuda funcionam por linguagem natural, sem exigir comandos com barra.");
