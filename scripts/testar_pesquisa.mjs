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
  "https://printer.lan/",
  "https://server.corp/",
  "https://router.home/",
  "https://vpn.intranet/",
  "https://host.localdomain/",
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
  assert.ok(document.meta.wordCount > 20);
  assert.match(document.texto, /5.000 mAh/);
  assert.ok(calls[0].startsWith("https://r.jina.ai/https://example.com/"));

  const page = await Saber.readPage({ url: "https://example.com/bateria", titulo: "Guia de bateria" }, new Set(["bateria", "autonomia"]), false);
  assert.equal(page.ok, true);
  assert.equal(page.status, "read");
  assert.equal(page.evidenceContributed, true);
  assert.ok(page.sentences.length > 0);

  globalThis.fetch = async () => new Response([
    "Title: Página sem relação",
    "URL Source: https://example.com/jardim",
    "Markdown Content:",
    "Este texto descreve jardinagem, poda de árvores, irrigação e compostagem em pequenos jardins residenciais.",
    "O material explica cuidados com o solo, escolha de ferramentas, organização dos canteiros e frequência de rega.",
    "Também aborda adubação orgânica, controle de ervas daninhas, luminosidade e planejamento das estações do ano.",
    "Essas orientações servem para manter o jardim saudável e facilitar a manutenção cotidiana."
  ].join("\n"), { status: 200, headers: { "content-type": "text/plain" } });
  const unrelated = await Saber.readPage({ url: "https://example.com/jardim", titulo: "Jardim" }, new Set(["bateria", "autonomia"]), false);
  assert.equal(unrelated.ok, true, "a página pode ser lida mesmo sem evidência útil");
  assert.equal(unrelated.evidenceContributed, false, "conteúdo irrelevante não deve contar como evidência");

  globalThis.fetch = async () => new Response("Forbidden", { status: 403, headers: { "content-type": "text/plain" } });
  const forbidden = await Saber.readPage({ url: "https://example.com/privado", titulo: "Privado" }, new Set(["bateria"]), false);
  assert.equal(forbidden.ok, false);
  assert.equal(forbidden.status, "access_denied");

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

  globalThis.fetch = async () => new Response("%PDF-1.7", { status: 200, headers: { "content-type": "application/pdf" } });
  await assert.rejects(
    Saber.lerLink("https://example.com/relatorio.pdf"),
    /conteudo-binario/,
    "PDF bruto não pode ser confundido com texto; a extração deve vir do leitor"
  );

  const apiCalls = [];
  const readme = "# Projeto Demo\\n\\nEste README descreve o objetivo, a arquitetura e como executar os testes automatizados do projeto.";
  const b64 = btoa(unescape(encodeURIComponent(readme)));
  globalThis.fetch = async (input) => {
    const url = String(input);
    apiCalls.push(url);
    if (url === "https://api.github.com/repos/octocat/demo") {
      return new Response(JSON.stringify({ default_branch: "main", stargazers_count: 7, language: "JavaScript" }), {
        status: 200, headers: { "content-type": "application/json" }
      });
    }
    if (url === "https://api.github.com/repos/octocat/demo/contents/docs?ref=main") {
      return new Response(JSON.stringify([{ name: "README.md", type: "file", size: readme.length }]), {
        status: 200, headers: { "content-type": "application/json" }
      });
    }
    if (url === "https://api.github.com/repos/octocat/demo/contents/docs/README.md?ref=main") {
      return new Response(JSON.stringify({ name: "README.md", encoding: "base64", content: b64 }), {
        status: 200, headers: { "content-type": "application/json" }
      });
    }
    return new Response("not found", { status: 404, headers: { "content-type": "text/plain" } });
  };
  const github = await Saber.lerLink("https://github.com/octocat/demo/tree/main/docs");
  assert.equal(github.meta.status, "read");
  assert.deepEqual(github.meta.filesRead, ["README.md"]);
  assert.ok(apiCalls.includes("https://api.github.com/repos/octocat/demo/contents/docs/README.md?ref=main"));
  assert.match(github.texto, /README \(conteúdo lido pela API\)/);
  assert.match(github.texto, /arquitetura/);

  globalThis.fetch = async () => new Response("", { status: 404, headers: { "content-type": "text/plain" } });
  await assert.rejects(Saber.lerLink("https://example.com/ausente"), /HTTP 404/);
} finally {
  globalThis.fetch = originalFetch;
}

console.log("OK: URL segura, leitura real de página simulada, extração estruturada e bloqueio de binários.");
