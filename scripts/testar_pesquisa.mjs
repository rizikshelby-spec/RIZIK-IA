import assert from "node:assert/strict";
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

const destinosBloqueados = [
  "http://10.2.3.4/admin",
  "http://100.64.0.1/metadata",
  "http://127.0.0.1/segredo",
  "http://169.254.169.254/latest/meta-data",
  "http://172.31.0.1/painel",
  "http://192.168.1.1/admin",
  "http://224.0.0.1/multicast",
  "http://[::1]/",
  "http://[fd00::1]/",
  "http://[fe80::1]/",
  "http://[::ffff:192.168.1.5]/",
  "http://impressora.local/",
  "http://servico.internal/",
  "http://usuario:senha@example.org/privado"
];
for (const destino of destinosBloqueados) {
  assert.equal(Saber.urlPublicaSegura(destino), null, "destino privado/local deve ser bloqueado: " + destino);
}
assert.equal(Saber.urlPublicaSegura("https://example.com/artigo"), "https://example.com/artigo");
assert.equal(Saber.urlPublicaSegura("javascript:alert(1)"), null);
assert.equal(Saber.urlPublicaSegura("file:///etc/passwd"), null);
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

// O planejador cognitivo precisa realmente acionar leitura ampliada, não só marcar intenção.
assert.equal(Saber.limitePaginasPesquisa({}),5);
assert.equal(Saber.limitePaginasPesquisa({mustReadPages:false,minimumIndependentDomains:3}),5);
assert.equal(Saber.limitePaginasPesquisa({mustReadPages:true,minimumIndependentDomains:2}),6);
assert.equal(Saber.limitePaginasPesquisa({mustReadPages:true,minimumIndependentDomains:3}),7);

const fontePassos=[{
  nome:"Manual de manutenção",
  tituloLink:"Manual de manutenção",
  dominio:"manual.exemplo.com.br",
  url:"https://manual.exemplo.com.br/bateria",
  primario:true,
  frases:[
    "Primeiro, desligue o aparelho e desconecte todos os cabos antes de abrir a tampa traseira.",
    "Depois, remova o conector da bateria com uma ferramenta adequada e sem puxar os fios.",
    "Por fim, instale a bateria compatível e confira o encaixe antes de fechar o aparelho."
  ]
}];
const respostaPassos=Saber.compor("como trocar a bateria do aparelho passo a passo",fontePassos,8,false,false,"",[],true,false,false,{answerShape:"steps"});
assert.match(respostaPassos.corpo,/Etapas encontradas nas fontes/);
assert.match(respostaPassos.corpo,/1\. Primeiro/);
assert.match(respostaPassos.corpo,/2\. Depois/);

const fonteComparacao=[{
  nome:"Ficha técnica",
  tituloLink:"Ficha técnica",
  dominio:"fabricante.exemplo.com.br",
  url:"https://fabricante.exemplo.com.br/fichas",
  primario:true,
  frases:[
    "A Honda CG 160 usa motor de 162,7 cm³ e tem consumo informado conforme o ciclo de teste do fabricante.",
    "A Yamaha Fazer 150 possui motor de 149 cm³ e os dados de consumo dependem da versão e das condições de medição."
  ]
}];
const respostaComparacao=Saber.compor("comparar consumo Honda CG 160 e Yamaha Fazer 150",fonteComparacao,8,false,false,"",[],true,true,false,{answerShape:"comparison"});
assert.match(respostaComparacao.corpo,/Pontos de comparação encontrados nas fontes/);
assert.match(respostaComparacao.corpo,/não infiro preços, características ou vantagens/);

// Uma página grande deve informar truncamento em vez de parecer uma leitura integral.
const unsafeUrls = [
  "http://localhost:8080/admin",
  "https://localhost./",
  "http://127.0.0.1/secret",
  "http://127.1/secret",
  "http://2130706433/secret",
  "http://10.0.0.1/",
  "http://172.16.0.1/",
  "http://192.168.1.1/",
  "http://192.0.2.10/",
  "http://169.254.169.254/latest/meta-data/",
  "http://[::1]/",
  "http://[fc00::1]/",
  "http://[fd12::1]/",
  "http://[fe80::1]/",
  "http://[::ffff:192.168.1.2]/",
  "https://intranet/",
  "https://example.test/",
  "https://example.invalid/",
  "https://user:password@example.com/"
];
for (const url of unsafeUrls) {
  assert.equal(Saber.urlPublicaSegura(url), null, "destino local/reservado ou URL com credenciais deve ser bloqueado: " + url);
}
assert.ok(Saber.urlPublicaSegura("https://example.com/artigo"), "domínio HTTPS público deve continuar permitido");

const originalFetch = globalThis.fetch;
try {
  const pageText = [
    "Title: Guia de bateria",
    "URL Source: https://example.com/bateria",
    "Published: 18 Dec 2026",
    "Last Updated: 19/12/2026",
    "Markdown Content:",
    "# Capacidade e autonomia",
    "A bateria tem capacidade nominal de 5.000 mAh e foi testada em 2025 em condições controladas.",
    "O fabricante informa autonomia de até 12 horas, dependendo do brilho e da rede utilizada.",
    "A página também explica os ciclos de carga, a temperatura e os cuidados de conservação.",
    "O ensaio independente registrou 87% de capacidade restante após 500 ciclos de carga."
  ].join("\n");
  const calls = [];
  globalThis.fetch = async (input) => {
    calls.push(String(input));
    return new Response(pageText, { status: 200, headers: { "content-type": "text/plain; charset=utf-8" } });
  };
  const document = await Saber.lerLink("https://example.com/bateria");
  assert.equal(document.meta.status, "read");
  assert.equal(document.meta.method, "jina_reader");
  assert.equal(document.meta.title, "Guia de bateria");
  assert.equal(document.meta.publishedAt,"2026-12-18T00:00:00.000Z","data explicitamente publicada deve ser extraída");
  assert.equal(document.meta.updatedAt,"2026-12-19T00:00:00.000Z","data brasileira de atualização deve ser interpretada como DD/MM/AAAA");
  assert.ok(document.meta.wordCount > 20);
  assert.match(document.texto, /5.000 mAh/);
  assert.ok(calls[0].startsWith("https://r.jina.ai/https://example.com/"));

  const page = await Saber.readPage({ url: "https://example.com/bateria", titulo: "Guia de bateria" }, new Set(["bateria", "autonomia"]), false);
  assert.equal(page.ok, true);
  assert.equal(page.status, "read");
  assert.equal(page.evidenceContributed, true);
  assert.equal(page.publishedAt,"2026-12-18T00:00:00.000Z");
  assert.equal(page.updatedAt,"2026-12-19T00:00:00.000Z");
  assert.ok(page.sentences.length > 0);

  const largePage=[
    "Title: Manual extenso de bateria",
    "Markdown Content:",
    ...Array.from({length:1200},(_,i)=>"A bateria e a autonomia foram descritas no capítulo "+i+" com capacidade, ciclos de carga e condições de teste.")
  ].join("\n");
  globalThis.fetch=async()=>new Response(largePage,{status:200,headers:{"content-type":"text/plain; charset=utf-8"}});
  const largeRead=await Saber.readPage({url:"https://example.com/manual-extenso",titulo:"Manual extenso"},new Set(["bateria","autonomia"]),false);
  assert.equal(largeRead.ok,true);
  assert.equal(largeRead.truncated,true,"a leitura parcial precisa ser identificada");
  assert.ok(largeRead.characters<=55000);

  globalThis.fetch=async(input)=>{
    calls.push(String(input));
    return new Response(pageText,{status:200,headers:{"content-type":"text/plain; charset=utf-8"}});
  };
  const report = Saber.lerTexto(document.texto, document.meta);
  assert.match(report, /Pontos principais extraídos/);
  assert.match(report, /Números, datas e valores encontrados/);
  assert.match(report, /5.000 mAh/);

  globalThis.fetch = async () => new Response("binary", { status: 200, headers: { "content-type": "application/octet-stream" } });
  await assert.rejects(
    Saber.lerLink("https://example.com/arquivo.bin"),
    /conteudo-binario/,
    "arquivo binário não pode ser apresentado como texto"
  );

  globalThis.fetch = async () => new Response("", { status: 404, headers: { "content-type": "text/plain" } });
  await assert.rejects(Saber.lerLink("https://example.com/ausente"), /HTTP 404/);
} finally {
  globalThis.fetch = originalFetch;
}

console.log("OK: URL segura, leitura real de página simulada, extração estruturada e bloqueio de binários.");
