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
assert.equal(multi.minimumIndependentDomains, 3, "lei/IPVA e consulta atual exigem três domínios independentes");
assert.equal(multi.requiresCrossCheck, true);
const insufficientCurrent = AgenteCognitivo.assess({
  conf: "alta",
  fontes: [
    { url: "https://manual.exemplo.com.br/guia", readStatus: "read", evidenceContributed: true },
    { url: "https://docs.fabricante.org/manual", readStatus: "read", evidenceContributed: true }
  ]
}, multi);
assert.equal(insufficientCurrent.confidence, "baixa", "duas fontes não bastam para uma consulta atual e legal");
assert.equal(insufficientCurrent.minimumIndependentDomains, 3);
assert.equal(insufficientCurrent.needsCaution, true);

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

console.log("OK: resolução contextual, perguntas novas, decomposição, intenção de pesquisa e confiança baseada em páginas lidas.");
