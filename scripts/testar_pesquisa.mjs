import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Saber } from "../saber.js";

const texto = [
  "Fonte principal: https://example.com/artigo.",
  "Duplicada: https://example.com/artigo",
  "Não acessar: http://localhost:8080/admin",
  "Não acessar: http://127.0.0.1/segredo",
  "Não acessar: http://192.168.1.10/painel",
  "Não acessar: javascript:alert(1)"
].join("\n");

const urls = Saber.urlsEm(texto);
assert.equal(urls.length, 1, "deve deduplicar URLs e bloquear hosts locais/privados");
assert.equal(new URL(urls[0]).hostname, "example.com");
assert.equal(new URL(urls[0]).protocol, "https:");
assert.equal(Saber.urlsEm("sem links aqui").length, 0);
assert.equal(Saber.dominioRegistravel("https://www.noticias.exemplo.com.br/materia"), "exemplo.com.br");
assert.equal(Saber.dominioRegistravel("https://docs.exemplo.com/guia"), "exemplo.com");
const candidatos = [
  { url: "https://www.exemplo.com.br/a" },
  { url: "https://noticias.exemplo.com.br/b" },
  { url: "https://outro.org.br/c" },
  { url: "https://docs.terceiro.com/d" }
];
assert.equal(Saber.selecionarFontesDiversas(candidatos, 5).length, 3,
  "subdomínios do mesmo editor não devem ocupar vagas de fontes independentes");

const corpus = [
  { q: "bateria iphone 13 autonomia" },
  { q: "receita bolo chocolate" },
  { q: "placa de vídeo GTX 1050 Ti" }
];
const relacionado = Saber.pontuarConhecimento("autonomia bateria iphone 13", corpus[0], corpus);
const irrelevante = Saber.pontuarConhecimento("autonomia bateria iphone 13", corpus[1], corpus);
assert.ok(relacionado >= 0.72, "assunto correspondente deve passar pelo limiar de relevância");
assert.equal(irrelevante, 0, "assunto sem termos suficientes não pode recuperar lembrança errada");
assert.equal(Saber.pontuarConhecimento("oi", corpus[0], corpus), 0,
  "mensagens genéricas não devem recuperar conhecimento temático");
assert.equal(Saber.isCode("const soma = (a, b) => { return a + b; };"), true);
assert.equal(Saber.isCode("Este é um texto comum sobre pesquisa e conhecimento."), false);

for (const file of ["bach_explorar.html", "explorar.html"]) {
  const html = await readFile(new URL("../" + file, import.meta.url), "utf8");
  assert.match(html, /Dailymotion frequentemente bloqueia iframe/,
    file + ": não deve prometer player Dailymotion embutido que costuma retornar Forbidden");
  assert.doesNotMatch(html, /https:\/\/www\.dailymotion\.com\/embed\/video\//,
    file + ": não deve construir iframe Dailymotion");
  assert.match(html, /Busca finalizada:.*resultado\(s\) candidato\(s\)/,
    file + ": deve chamar resultados de candidatos, sem afirmar que foram reproduzidos");
  assert.match(html, /Miniatura do vídeo/,
    file + ": deve oferecer prévia por miniatura quando não houver player");
}
console.log("OK: pesquisa segura, fallback para origem e status honesto no BACH Explorar.");
