import assert from "node:assert/strict";
import { AgenteCognitivo } from "../agente_cognitivo.js";


const implicitAudio=AgenteCognitivo.plan("Quando estou gravando áudio, a BACH não entende o que eu falo.");
assert.equal(implicitAudio.intent,"implicit_help","relato de falha deve ser entendido como pedido implícito de ajuda");
assert.equal(implicitAudio.responseMode,"diagnose_and_help");
assert.equal(implicitAudio.implicitIntent,true);
const feedback=AgenteCognitivo.plan("A opção de abrir áudio ficou do lado da BACH e isso me incomoda.");
assert.equal(feedback.intent,"feedback","incômodo deve ser tratado como feedback, não como pergunta factual");
assert.equal(feedback.responseMode,"acknowledge_and_adjust");
const action=AgenteCognitivo.plan("Remove o botão duplicado do meu chat.");
assert.equal(action.intent,"explicit_action");
assert.equal(action.responseMode,"execute");
const factualQuestion=AgenteCognitivo.plan("Qual é a diferença entre memória RAM e armazenamento?");
assert.equal(factualQuestion.intent,"information_request");
assert.equal(factualQuestion.responseMode,"answer");
const greeting=AgenteCognitivo.plan("Oi, tudo bem?");
assert.equal(greeting.intent,"social");
assert.equal(greeting.responseMode,"converse");

const history = [
  { type: "user", text: "Meu iPhone 13 está descarregando a bateria muito rápido?" },
  { type: "bot", text: "Pode ser desgaste da bateria, atividade em segundo plano ou sinal fraco." },
  { type: "user", text: "sim" }
];

const follow = AgenteCognitivo.plan("Isso é normal?", { history });
assert.equal(follow.referenceResolved, true, "referência curta deve recuperar o tópico real");
assert.match(follow.query, /iphone 13|bateria/i, "o contexto resolvido deve manter iPhone/bateria");
assert.equal(follow.retrieval, "web+memory", "pergunta factual deve permitir verificar a informação");

const unrelated = AgenteCognitivo.plan("Qual é a capital do Chile?", { history });
assert.equal(unrelated.referenceResolved, false, "pergunta completa e independente não deve herdar assunto anterior");

const price = AgenteCognitivo.plan("Qual é o preço atual do iPhone 13?", { history: [] });
assert.equal(price.current, true, "preço atual exige dados recentes");
assert.equal(price.mustReadPages, true, "preço atual deve ativar leitura de páginas");
assert.equal(price.primarySources, true, "preços exigem prioridade a fontes primárias");
assert.equal(price.minimumIndependentDomains, 3, "preços atuais devem exigir três domínios independentes");

const medical = AgenteCognitivo.plan("Quais são os riscos e efeitos de um medicamento?", { history: [] });
assert.equal(medical.primarySources, true, "tema médico deve priorizar fontes primárias");
assert.equal(medical.mustReadPages, true, "tema médico deve ativar leitura de páginas");
assert.equal(medical.minimumIndependentDomains, 3, "tema médico deve exigir checagem reforçada");

const comparison = AgenteCognitivo.plan("Compare iPhone 13 e iPhone 14", { history: [] });
assert.equal(comparison.compare, true);
assert.equal(comparison.responseShape, "comparison");
assert.equal(comparison.minimumIndependentDomains, 3);
assert.equal(comparison.mustReadPages, true, "comparação deve ativar leitura de páginas");

const todayNews=AgenteCognitivo.plan("Pesquise as notícias de hoje sobre tecnologia.");
assert.equal(todayNews.freshnessWindowDays,1,"notícias de hoje exigem metadados de até um dia");
const latestNews=AgenteCognitivo.plan("Pesquise as últimas notícias sobre tecnologia.");
assert.equal(latestNews.freshnessWindowDays,7,"últimas notícias exigem metadados de até sete dias");
assert.equal(price.freshnessWindowDays,30,"preços exigem metadados de até 30 dias");
const currentLaw=AgenteCognitivo.plan("Quais são as regras atuais de licenciamento no Paraná.");
assert.equal(currentLaw.freshnessWindowDays,180,"legislação atual exige janela editorial de seis meses");
const generalCurrent=AgenteCognitivo.plan("Qual é a situação atual da inteligência artificial.");
assert.equal(generalCurrent.freshnessWindowDays,365,"atualidade geral usa janela anual");

const facets = AgenteCognitivo.splitQuestion(
  "Pesquise a bateria do iPhone 13 e também compare com o iPhone 14; verifique também o custo do reparo."
);
assert.ok(facets.length >= 2 && facets.length <= 4, "pergunta multifacetada deve virar subperguntas controladas");

const evidence = {
  conf: "alta",
  fontes: [
    { url: "https://docs.gov.br/saude/a", readStatus: "read", evidenceContributed: true },
    { url: "https://www.msdmanuals.com/pt-br/a", readStatus: "read", evidenceContributed: true },
    { url: "https://www.who.int/pt/a", readStatus: "read", evidenceContributed: true },
    { url: "https://resultados.example.org/a", readStatus: "search_result", evidenceContributed: false }
  ]
};
const audit = AgenteCognitivo.assess(evidence, { minimumIndependentDomains: 3 });
assert.equal(audit.confidence, "alta", "três fontes lidas e independentes podem sustentar confiança alta");
assert.equal(audit.readSourceCount, 3);
assert.equal(audit.domainCount, 3);
assert.equal(audit.snippetOnlyCount, 1);
assert.equal(audit.needsCaution, false, "resultado de busca não lido não invalida três páginas efetivamente lidas");

const insufficient = AgenteCognitivo.assess({
  conf: "alta",
  fontes: evidence.fontes.slice(0, 2)
}, { minimumIndependentDomains: 3 });
assert.equal(insufficient.confidence, "média", "duas fontes não devem manter confiança alta quando três são exigidas");
assert.equal(insufficient.needsCaution, true);

const snippetsOnly = AgenteCognitivo.assess({
  conf: "alta",
  fontes: [{ url: "https://example.org/a", readStatus: "search_result", evidenceContributed: false }]
}, { minimumIndependentDomains: 2 });
assert.equal(snippetsOnly.confidence, "baixa", "snippets sem leitura nunca podem sustentar confiança");
assert.equal(snippetsOnly.readSourceCount, 0);
assert.equal(snippetsOnly.needsCaution, true);

const samePublisher = AgenteCognitivo.assess({
  conf: "alta",
  fontes: [
    { url: "https://www.exemplo.com.br/a", readStatus: "read", evidenceContributed: true },
    { url: "https://noticias.exemplo.com.br/b", readStatus: "read", evidenceContributed: true }
  ]
}, { minimumIndependentDomains: 2 });
assert.equal(samePublisher.domainCount, 1, "subdomínios do mesmo editor não contam como fontes independentes");
assert.equal(samePublisher.needsCaution, true);

const currentWithoutDates=AgenteCognitivo.assess({
  conf:"alta",
  fontes:[
    {url:"https://a.gov.br/noticia",readStatus:"read",evidenceContributed:true},
    {url:"https://b.org.br/noticia",readStatus:"read",evidenceContributed:true},
    {url:"https://c.com.br/noticia",readStatus:"read",evidenceContributed:true}
  ]
},{current:true,minimumIndependentDomains:3});
assert.equal(currentWithoutDates.dateEvidenceCount,0);
assert.equal(currentWithoutDates.confidence,"média","consulta atual sem datas editoriais explícitas não recebe confiança alta");
assert.equal(currentWithoutDates.needsCaution,true);
assert.ok(currentWithoutDates.warnings.some(x=>/datas de publicação\/atualização/i.test(x)));

const recentDay=new Date(Date.now()-86400000).toISOString();
const recentNow=new Date().toISOString();
const currentWithDates=AgenteCognitivo.assess({
  conf:"alta",
  fontes:[
    {url:"https://a.gov.br/noticia",readStatus:"read",evidenceContributed:true,publishedAt:recentDay},
    {url:"https://b.org.br/noticia",readStatus:"read",evidenceContributed:true,updatedAt:recentNow},
    {url:"https://c.com.br/noticia",readStatus:"read",evidenceContributed:true,publishedAt:recentDay}
  ]
},{current:true,minimumIndependentDomains:3,freshnessWindowDays:30});
assert.equal(currentWithDates.dateEvidenceCount,3);
assert.equal(currentWithDates.freshDateEvidenceCount,3);
assert.equal(currentWithDates.staleDateEvidenceCount,0);
assert.equal(currentWithDates.confidence,"alta");
assert.equal(currentWithDates.needsCaution,false);

const currentWithOldDates=AgenteCognitivo.assess({
  conf:"alta",
  fontes:[
    {url:"https://a.gov.br/noticia",readStatus:"read",evidenceContributed:true,publishedAt:"2025-10-01T00:00:00.000Z"},
    {url:"https://b.org.br/noticia",readStatus:"read",evidenceContributed:true,updatedAt:"2025-11-01T00:00:00.000Z"},
    {url:"https://c.com.br/noticia",readStatus:"read",evidenceContributed:true,publishedAt:"2025-12-01T00:00:00.000Z"}
  ]
},{current:true,minimumIndependentDomains:3,freshnessWindowDays:30});
assert.equal(currentWithOldDates.dateEvidenceCount,3);
assert.equal(currentWithOldDates.freshDateEvidenceCount,0);
assert.equal(currentWithOldDates.staleDateEvidenceCount,3);
assert.equal(currentWithOldDates.confidence,"média","datas antigas não sustentam confiança alta em pesquisa atual");
assert.equal(currentWithOldDates.needsCaution,true);
assert.ok(currentWithOldDates.warnings.some(x=>/fora da janela/i.test(x)));

console.log("OK: resolução contextual, intenção, subperguntas e auditoria de evidências, datas e atualidade.");
