import assert from "node:assert/strict";
import { AgenteCognitivo } from "../agente_cognitivo.js";

const history = [
  { type: "user", text: "Estou comparando uma Honda CG 160 usada com uma Yamaha Fazer 150." },
  { type: "bot", text: "Podemos comparar preço, consumo e manutenção." },
  { type: "user", text: "E o preço?" }
];

const follow = AgenteCognitivo.plan("E o preço?", { history });
assert.equal(follow.referenceResolved, true, "pergunta curta deve recuperar o assunto recente");
assert.match(follow.query, /contexto recente/i);
assert.match(follow.query, /honda|fazer/i);

const newQuestion = AgenteCognitivo.plan("Qual é a capital do Chile?", { history });
assert.equal(newQuestion.referenceResolved, false, "pergunta factual nova não pode herdar o tópico anterior");
assert.equal(newQuestion.query, "Qual é a capital do Chile?");

const pronounFollow = AgenteCognitivo.resolveReference("Isso também serve para estrada?", history);
assert.equal(pronounFollow.resolved, true);
assert.match(pronounFollow.query, /contexto recente/i);

const split = AgenteCognitivo.splitQuestion(
  "Pesquise as especificações oficiais da Honda CG 160 e também compare o consumo com a Yamaha Fazer 150; mostre as diferenças de manutenção."
);
assert.equal(split.length, 3, "tarefas distintas devem ser preservadas como subtarefas");
assert.ok(split.every(part => part.length >= 18));

const multi = AgenteCognitivo.plan(
  "Pesquise as leis atuais sobre licenciamento de veículos e também compare os custos de IPVA no Paraná."
);
assert.equal(multi.current, true);
assert.equal(multi.explicit, true);
assert.equal(multi.primarySources, true);
assert.equal(multi.facets.length, 2);
assert.equal(multi.retrieval, "web+memory");
assert.equal(multi.responseShape, "comparison");
assert.ok(multi.requiredEvidence.includes("primary_or_official_sources"));
assert.ok(multi.requiredEvidence.includes("read_pages_not_only_search_snippets"));
assert.equal(multi.minimumIndependentDomains, 3);
assert.equal(multi.requiresCrossCheck, true);
const vehicleLaw=AgenteCognitivo.plan("Pesquise as regras atuais de licenciamento e IPVA no Paraná.");
assert.equal(vehicleLaw.current,true);
assert.equal(vehicleLaw.primarySources,true,"licenciamento e IPVA exigem fontes oficiais");
assert.equal(vehicleLaw.minimumIndependentDomains,3);
assert.equal(vehicleLaw.mustReadPages,true);
assert.equal(vehicleLaw.freshnessWindowDays,180,"legislação e dados de veículos atuais usam janela editorial de até 180 dias");

const currentPrices=AgenteCognitivo.plan("Pesquise preços atuais da Honda CG 160.");
assert.equal(currentPrices.freshnessWindowDays,30,"preços voláteis exigem datas editoriais recentes");
const recentDate=new Date(Date.now()-2*86400000).toISOString();
const oldDate=new Date(Date.now()-60*86400000).toISOString();
const datedSources=[
  {url:"https://a.exemplo.com.br/preco",readStatus:"read",evidenceContributed:true,publishedAt:recentDate},
  {url:"https://b.fabricante.org/preco",readStatus:"read",evidenceContributed:true,updatedAt:recentDate},
  {url:"https://c.gov.br/preco",readStatus:"read",evidenceContributed:true,publishedAt:recentDate}
];
const freshAudit=AgenteCognitivo.assess({conf:"alta",fontes:datedSources},currentPrices);
assert.equal(freshAudit.confidence,"alta");
assert.equal(freshAudit.freshDateEvidenceCount,3);
assert.equal(freshAudit.staleDateEvidenceCount,0);
assert.equal(freshAudit.needsCaution,false);

const staleSources=datedSources.map((source)=>({...source,publishedAt:oldDate,updatedAt:undefined}));
const staleAudit=AgenteCognitivo.assess({conf:"alta",fontes:staleSources},currentPrices);
assert.equal(staleAudit.confidence,"média","três fontes independentes antigas não autorizam confiança alta para preços atuais");
assert.equal(staleAudit.freshDateEvidenceCount,0);
assert.equal(staleAudit.staleDateEvidenceCount,3);
assert.equal(staleAudit.needsCaution,true);
assert.ok(staleAudit.warnings.some(item=>/fora da janela de 30 dias/.test(item)));

const undatedAudit=AgenteCognitivo.assess({
  conf:"alta",
  fontes:datedSources.map(({publishedAt,updatedAt,...source})=>source)
},currentPrices);
assert.equal(undatedAudit.dateEvidenceCount,0);
assert.equal(undatedAudit.needsCaution,true,"data de acesso não substitui data editorial");

const comparison = AgenteCognitivo.plan("Compare Honda CG 160 e Yamaha Fazer 150.");
assert.equal(comparison.compare, true);
assert.equal(comparison.responseShape, "comparison");

const sources = [
  { url: "https://manual.exemplo.com.br/guia", readStatus: "read", evidenceContributed: true },
  { url: "https://docs.fabricante.org/manual", readStatus: "read", evidenceContributed: true },
  { url: "https://busca.exemplo.net/resultado", readStatus: "search_result", evidenceContributed: false }
];
const audited = AgenteCognitivo.assess({ conf: "alta", fontes: sources });
assert.equal(audited.confidence, "média", "duas páginas lidas em domínios independentes limitam a confiança a média");
assert.equal(audited.readSourceCount, 2);
assert.equal(audited.snippetOnlyCount, 1);
assert.equal(audited.domainCount, 2);
assert.equal(audited.needsCaution, false);

const onePage = AgenteCognitivo.assess({
  conf: "alta",
  fontes: [{ url: "https://manual.exemplo.com.br/guia", readStatus: "read", evidenceContributed: true }]
});
assert.equal(onePage.confidence, "baixa", "uma única página lida não autoriza confiança alta");
assert.equal(onePage.needsCaution, true);

const snippetsOnly = AgenteCognitivo.assess({
  conf: "alta",
  fontes: [{ url: "https://resultado.exemplo.com.br", readStatus: "search_result", evidenceContributed: false }]
});
assert.equal(snippetsOnly.confidence, "baixa", "snippets não contam como páginas lidas");
assert.equal(snippetsOnly.readSourceCount, 0);
assert.equal(snippetsOnly.needsCaution, true);

const threePages = AgenteCognitivo.assess({
  conf: "alta",
  fontes: [
    { url: "https://a.exemplo.com.br/x", readStatus: "read", evidenceContributed: true },
    { url: "https://b.fabricante.org/y", readStatus: "read", evidenceContributed: true },
    { url: "https://c.gov.br/z", readStatus: "read", evidenceContributed: true }
  ]
});
assert.equal(threePages.confidence, "alta");
assert.equal(threePages.domainCount, 3);

const conflictingAudit=AgenteCognitivo.assess({
  conf:"alta",
  fontes:[
    {url:"https://a.exemplo.com.br/x",readStatus:"read",evidenceContributed:true},
    {url:"https://b.fabricante.org/y",readStatus:"read",evidenceContributed:true},
    {url:"https://c.gov.br/z",readStatus:"read",evidenceContributed:true}
  ],
  sintese:{
    conflictCount:1,
    corroboratedCount:0,
    singleSourceCount:0,
    groups:[{status:"possible_conflict"}]
  }
});
assert.equal(conflictingAudit.confidence,"média","divergência de evidências impede confiança alta");
assert.equal(conflictingAudit.conflictCount,1);
assert.equal(conflictingAudit.needsCaution,true);
assert.ok(conflictingAudit.warnings.some(item=>/divergentes/.test(item)));

console.log("OK: resolução contextual, perguntas novas, decomposição, intenção de pesquisa e confiança baseada em páginas lidas.");
