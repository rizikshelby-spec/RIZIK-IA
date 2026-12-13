import assert from "node:assert/strict";
import { Arquivos } from "../arquivos.js";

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

console.log("OK: listar, abrir, pesquisar e remover arquivos por linguagem natural.");
