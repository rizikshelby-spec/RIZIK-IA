import assert from "node:assert/strict";
import { Saber } from "../saber.js";

import { BACHSources } from "../fontes_ui.js";

assert.equal(Saber.normalizarConsultaOpiniao("Pesquisa prometheus e bim?"),"Pesquisa prometheus e bom?",
 "erro comum de digitação/fala no fim da pergunta deve preservar o sentido de opinião");
assert.equal(Saber.wikiFallbackRelevante("Prometheus (film)","prometheus"),true,
 "o fallback deve aceitar resultado cujo título contenha a entidade pesquisada");
assert.equal(Saber.wikiFallbackRelevante("The Hunger Games (film)","prometheus"),false,
 "o fallback em inglês não pode substituir a entidade por um resultado sem correspondência no título");

assert.equal(BACHSources.summarizeSourceCount([
 {domain:"en.wikipedia.org",status:"read",evidenceContributed:true},
 {domain:"pt.wikipedia.org",status:"read",evidenceContributed:true},
 {domain:"reviews.example.com",status:"search_result",evidenceContributed:false}
 ]),"1 fonte independente com evidência",
 "subdomínios do mesmo domínio não contam como fontes independentes");
assert.equal(BACHSources.summarizeSourceCount([
 {domain:"review.example.org",status:"read",evidenceContributed:true},
 {domain:"critic.example.net",status:"read",evidenceContributed:true}
 ]),"2 fontes independentes com evidência");
assert.equal(BACHSources.summarizeSourceCount([
 {domain:"example.com",status:"search_result",evidenceContributed:false}
 ]),"1 resultado listado");

const texto = [
  "Fonte principal: https://example.com/artigo.",
  "Duplicada: https://example.com/artigo",
  "Não acessar: http://localhost:8080/admin",
  "Não acessar: http://127.0.0.1/segredo",
  "Não acessar: http://192.168.1.10/painel",
  "Não acessar: javascript:alert(1)"
].join("\n");

const extractedPreview=Saber.extractPreviewImage([
  '![Logo da página](https://cdn.example.com/logo.png)',
  '![Capa do artigo](https://cdn.example.com/media/capa-artigo.webp)',
  '![Capa local](http://127.0.0.1/private/cover.jpg)'
].join("\\n"),"https://example.com/artigo");
assert.equal(extractedPreview,"https://cdn.example.com/media/capa-artigo.webp",
 "deve preferir imagem de artigo e ignorar logo e URL privada");
assert.equal(Saber.extractPreviewImage('![imagem](http://localhost/cover.jpg)',"https://example.com"),"",
 "não deve aceitar imagem hospedada em endereço local");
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

// Perguntas simples leem duas páginas; tarefas complexas recebem três.
 // Atualidade, saúde, comparação, pesquisa aprofundada e pedidos que exigem
 // cruzamento mantêm a leitura reforçada e o mínimo de domínios independentes.
assert.equal(Saber.limitePaginasPesquisa({}),2);
assert.equal(Saber.limitePaginasPesquisa({complex:true}),3);
assert.equal(Saber.limitePaginasPesquisa({mustReadPages:false,minimumIndependentDomains:3}),7);
assert.equal(Saber.limitePaginasPesquisa({mustReadPages:true,minimumIndependentDomains:2}),2,
  "pesquisa comum continua lendo páginas, mas limita a leitura a duas fontes");
assert.equal(Saber.limitePaginasPesquisa({mustReadPages:true,minimumIndependentDomains:2,complex:true}),3,
  "pergunta complexa com dois domínios lê três páginas");
assert.equal(Saber.limitePaginasPesquisa({mustReadPages:true,minimumIndependentDomains:3}),7);
assert.equal(Saber.limitePaginasPesquisa({}, {aprofundar:true}),6);
assert.equal(Saber.limitePaginasPesquisa({}, {querLinks:true}),6);

// Consultas complementares são construídas antes da rede e executadas em um lote,
// evitando uma segunda rodada sequencial para fontes oficiais e fallback.
assert.deepEqual(
 Saber.montarConsultasPesquisa({
  primaryQuery:"bateria iPhone 13 autonomia",
  fallbackQuery:"bateria iPhone 13 autonomia atual"
 }),
 ["bateria iPhone 13 autonomia","bateria iPhone 13 autonomia atual"]
);
assert.deepEqual(
 Saber.montarConsultasPesquisa({
  primaryQuery:"regra de licenciamento Paraná",
  primaryFilter:" (site:gov.br OR site:planalto.gov.br)",
  fallbackQuery:"licenciamento Paraná passo a passo"
 }),
 [
  "regra de licenciamento Paraná",
  "regra de licenciamento Paraná (site:gov.br OR site:planalto.gov.br)",
  "licenciamento Paraná passo a passo"
 ]
);
assert.deepEqual(
 Saber.montarConsultasPesquisa({
  planned:["bateria iphone 13","autonomia iphone 13","saúde da bateria iphone 13","ciclo de carga iphone 13"],
  primaryQuery:"bateria iphone 13",
  primaryFilter:" (site:apple.com)",
  fallbackQuery:"bateria iphone 13 atual"
 }),
 ["bateria iphone 13","autonomia iphone 13","saúde da bateria iphone 13","bateria iphone 13 (site:apple.com)"],
 "quando há várias subperguntas, a fonte primária substitui a consulta excedente e o lote não passa de quatro"
);
assert.deepEqual(
 Saber.montarConsultasPesquisa({
  planned:["Pesquisa A"," Pesquisa A ","Pesquisa B","Pesquisa C","Pesquisa D"],
  primaryQuery:"Pesquisa raiz",
  fallbackQuery:"Pesquisa extra"
 }),
 ["Pesquisa A","Pesquisa B","Pesquisa C","Pesquisa D"],
 "consultas devem ser normalizadas, deduplicadas e limitadas a quatro"
);
assert.match(Saber.filtroBuscaPrimaria("lei de trânsito no Paraná"),/site:gov\.br/);
assert.match(Saber.filtroBuscaPrimaria("preço e taxa de juros"),/site:bcb\.gov\.br/);
assert.equal(Saber.filtroBuscaPrimaria("pergunta geral sem categoria oficial"),"");

const fontePassos=[{
  nome:"Manual de manutenção",
  tituloLink:"Manual de manutenção",
  dominio:"manual.exemplo.com.br",
  url:"https://manual.exemplo.com.br/bateria",
  primario:true,
  readStatus:"read",
  evidenceContributed:true,
  readMeta:{characters:2400,wordCount:380,publishedAt:"2026-12-18T00:00:00.000Z",updatedAt:"2026-12-19T00:00:00.000Z"},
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
assert.match(respostaPassos.corpo,/\[E1\]/,"cada etapa precisa apontar para o trecho exato usado");
assert.match(respostaPassos.texto,/Trechos exatos e origem de cada evidência/);
assert.match(respostaPassos.texto,/\[E1\].*Primeiro, desligue o aparelho/);
assert.match(respostaPassos.texto,/publicada: 18\/12\/2026/);
assert.match(respostaPassos.texto,/atualizada: 19\/12\/2026/);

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

// A pesquisa web precisa passar pela mesma camada de autoria contextual.
// A citação/auditoria continua vinculada ao texto original, não à paráfrase.
const fonteLiteraria=[{
 nome:"Capitu — análise literária",tituloLink:"Capitu — análise literária",
 dominio:"literatura.exemplo.org",url:"https://literatura.exemplo.org/capitu",
 primario:true,readStatus:"read",evidenceContributed:true,
 frases:[
  'Capitu, conhecida por seus "olhos de ressaca" e Bentinho com sua insegurança em relação à ninfa (como a chama no primeiro beijo do casal), nos faz lembrar dos nossos próprios medos e receios.',
  "Essa obra é um marco do realismo no Brasil e levanta a polêmica da traição de Capitu com o melhor amigo de Bentinho: Escobar.",
  "Por fim, Capitu e Bentinho se separam, mas ele nunca deixou de acreditar que sua amada o traiu com seu melhor amigo."
 ]
}];
const respostaLiteraria=Saber.compor("Bentinho e Capitu?",fonteLiteraria,8,false,false,"",[],true,false,true,{});
assert.match(respostaLiteraria.corpo,/associa Capitu aos “olhos de ressaca”/);
assert.match(respostaLiteraria.corpo,/coloca em debate a suspeita/);
assert.doesNotMatch(respostaLiteraria.corpo,/Capitu, conhecida por seus|Essa obra é um marco do realismo/);
assert.match(respostaLiteraria.corpo,/\[E1\]/,"a paráfrase precisa preservar a referência à evidência original");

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
  "https://printer.lan/",
  "https://server.corp/",
  "https://router.home/",
  "https://vpn.intranet/",
  "https://host.localdomain/",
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

  const eventOnlyPage=[
    "Title: Relatório do acontecimento",
    "URL Source: https://example.com/evento",
    "Markdown Content:",
    "O evento foi realizado em 18/12/2026 e os resultados foram publicados posteriormente.",
    "Este relatório descreve as atividades, os resultados e as conclusões finais para os leitores."
  ].join("\n");
  globalThis.fetch=async()=>new Response(eventOnlyPage,{status:200,headers:{"content-type":"text/plain; charset=utf-8"}});
  const eventOnly=await Saber.lerLink("https://example.com/evento");
  assert.equal(eventOnly.meta.publishedAt,null,"data citada no corpo do fato não deve virar data de publicação");
  assert.equal(eventOnly.meta.updatedAt,null,"data citada no corpo do fato não deve virar data de atualização");

  globalThis.fetch=async(input)=>{
    calls.push(String(input));
    return new Response(pageText,{status:200,headers:{"content-type":"text/plain; charset=utf-8"}});
  };
  const report = Saber.lerTexto(document.texto, document.meta);
  assert.match(report, /Pontos principais extraídos/);
  assert.match(report, /Números, datas e valores encontrados/);
  assert.match(report, /5.000 mAh/);
  assert.match(report, /Publicação declarada pela fonte/);
  assert.match(report, /Atualização declarada pela fonte/);

  // Página aberta com texto suficiente, porém sem qualquer evidência para a consulta.
  const unrelatedText = [
    "Title: Guia de jardinagem",
    "Markdown Content:",
    "Este guia aborda jardinagem doméstica, irrigação de canteiros, compostagem e poda de árvores em quintais pequenos.",
    "O conteúdo apresenta técnicas de preparo do solo, escolha de espécies ornamentais, adubação orgânica e drenagem.",
    "Também explica como organizar ferramentas manuais, remover ervas daninhas, conservar sementes e planejar o plantio.",
    "As orientações incluem cuidados sazonais, observação da luminosidade, proteção contra geadas e manutenção de vasos.",
    "Há recomendações sobre reaproveitamento de resíduos vegetais, controle de pragas e distribuição de plantas em espaços externos.",
    "O material termina com um calendário anual de tarefas para jardins residenciais, hortas comunitárias e áreas verdes."
  ].join("\n");
  globalThis.fetch = async () => new Response(unrelatedText, { status: 200, headers: { "content-type": "text/plain" } });
  const unrelatedPage = await Saber.readPage({ url: "https://example.com/jardinagem", titulo: "Jardinagem" }, new Set(["bateria", "autonomia"]), false);
  assert.equal(unrelatedPage.ok, true, "a página deve abrir mesmo sem evidência relevante: "+JSON.stringify(unrelatedPage));
  assert.equal(unrelatedPage.status, "read");
  assert.equal(unrelatedPage.evidenceContributed, false, "página aberta sem trecho relevante não conta como evidência");

  globalThis.fetch = async () => new Response("Forbidden", { status: 403, headers: { "content-type": "text/plain" } });
  const forbiddenPage = await Saber.readPage({ url: "https://example.com/privado", titulo: "Privado" }, new Set(["bateria"]), false);
  assert.equal(forbiddenPage.ok, false);
  assert.equal(forbiddenPage.status, "access_denied");

  globalThis.fetch = async () => new Response("%PDF-1.7", { status: 200, headers: { "content-type": "application/pdf" } });
  await assert.rejects(
    Saber.lerLink("https://example.com/relatorio.pdf"),
    /conteudo-binario/,
    "PDF bruto não pode ser tratado como texto; a leitura deve passar por extrator compatível"
  );

  globalThis.fetch = async (input) => {
    const url = String(input);
    if (url === "https://api.github.com/repos/octocat/demo") {
      return new Response(JSON.stringify({ default_branch: "main", stargazers_count: 7, language: "JavaScript" }), {
        status: 200, headers: { "content-type": "application/json" }
      });
    }
    if (url === "https://api.github.com/repos/octocat/demo/contents/docs?ref=main") {
      return new Response(JSON.stringify([{ name: "README.md", type: "file", size: 420 }]), {
        status: 200, headers: { "content-type": "application/json" }
      });
    }
    if (url === "https://api.github.com/repos/octocat/demo/contents/docs/README.md?ref=main") {
      const readme = "# Projeto Demo\n\nEste README descreve o objetivo, a arquitetura, os módulos principais e como executar os testes automatizados do projeto.";
      const encoded = Buffer.from(readme, "utf8").toString("base64");
      return new Response(JSON.stringify({ name: "README.md", encoding: "base64", content: encoded }), {
        status: 200, headers: { "content-type": "application/json" }
      });
    }
    return new Response("not found", { status: 404, headers: { "content-type": "text/plain" } });
  };
  const githubSubfolder = await Saber.lerLink("https://github.com/octocat/demo/tree/main/docs");
  assert.equal(githubSubfolder.meta.status, "read");
  assert.deepEqual(githubSubfolder.meta.filesRead, ["README.md"]);
  assert.match(githubSubfolder.texto, /README \(conteúdo lido pela API\)/);
  assert.match(githubSubfolder.texto, /arquitetura/);


  // Cache curto para pesquisas atemporais: evita repetir os mesmos três motores.
  Saber.clearWebCache();
  let searchFetchCalls=0;
  const searchMarkdown=Array.from({length:8},(_,i)=>
    "[Fonte de teste "+(i+1)+"](https://site"+(i+1)+".example.com/artigo)\nTrecho relevante para a consulta de teste."
  ).join("\n\n");
  globalThis.fetch=async()=>{
    searchFetchCalls++;
    return new Response(searchMarkdown,{status:200,headers:{"content-type":"text/plain; charset=utf-8"}});
  };
  const firstSearch=await Saber.web("como funciona memoria ram");
  const callsAfterFirstSearch=searchFetchCalls;
  assert.ok(firstSearch.length>=8,"a busca simulada deve produzir resultados suficientes para o teste");
  assert.ok(callsAfterFirstSearch>=3,"a primeira busca deve consultar vários motores");
  const cachedSearch=await Saber.web("  COMO funciona   memoria ram  ");
  assert.deepEqual(cachedSearch,firstSearch,"consultas equivalentes devem reutilizar os mesmos resultados");
  assert.equal(searchFetchCalls,callsAfterFirstSearch,"uma pesquisa atemporal repetida não deve chamar motores novamente");

  const dynamicSearch1=await Saber.web("noticias hoje");
  const callsAfterDynamic1=searchFetchCalls;
  const dynamicSearch2=await Saber.web("noticias hoje");
  assert.ok(dynamicSearch1.length>0&&dynamicSearch2.length>0,"a consulta atual simulada deve continuar retornando resultados");
  assert.ok(searchFetchCalls>callsAfterDynamic1,"notícias atuais devem ignorar o cache e consultar a internet novamente");
  Saber.clearWebCache();

  globalThis.fetch = async () => new Response("", { status: 404, headers: { "content-type": "text/plain" } });
  await assert.rejects(Saber.lerLink("https://example.com/ausente"), /HTTP 404/);
} finally {
  globalThis.fetch = originalFetch;
}

console.log("OK: URL segura, leitura real de página simulada, extração estruturada e bloqueio de binários.");
