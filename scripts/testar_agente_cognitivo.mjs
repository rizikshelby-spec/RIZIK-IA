import assert from "node:assert/strict";
import { AgenteCognitivo } from "../agente_cognitivo.js";

const history = [
  { type: "user", text: "Estou comparando uma Honda CG 160 usada com uma Yamaha Fazer 150." },
  { type: "bot", text: "Podemos comparar preço, consumo e manutenção." },
  { type: "user", text: "E o preço?" }
];

const follow = AgenteCognitivo.plan("E o preço?", { history });
assert.equal(follow.referenceResolved, true, "pergunta curta deve recuperar o assunto recente");
assert.match(follow.query, /honda|fazer/i, "consulta de continuação deve manter o tema anterior de forma objetiva");
assert.doesNotMatch(follow.query, /contexto recente/i, "marcador interno de contexto não deve ir para a consulta");
assert.match(follow.query, /honda|fazer/i);

const fullWhy = AgenteCognitivo.plan("Por que o céu é azul?", { history });
assert.equal(fullWhy.referenceResolved,false,"pergunta completa iniciada por por que não é continuação");
const fullHow = AgenteCognitivo.plan("Como funciona a fotossíntese?", { history });
assert.equal(fullHow.referenceResolved,false,"pergunta completa com objeto novo não herda conversa anterior");
assert.equal(AgenteCognitivo.resolveReference("Por quê?",history).resolved,true,"por quê isolado pode continuar a conversa");

const percentageQuestion = AgenteCognitivo.plan("Quanto é 18% de 250?");
assert.equal(percentageQuestion.execution.route, "deterministic",
  "perguntas naturais de porcentagem devem chegar ao solucionador local");
assert.equal(percentageQuestion.shouldResearch, false,
  "uma porcentagem com dados fornecidos não deve acionar pesquisa externa");

const decimalPercentage = AgenteCognitivo.plan("Quanto é 12,5% de 80?");
assert.equal(decimalPercentage.execution.route, "deterministic");
assert.equal(decimalPercentage.shouldResearch, false);

const newQuestion = AgenteCognitivo.plan("Qual é a capital do Chile?", { history });
assert.equal(newQuestion.referenceResolved, false, "pergunta factual nova não pode herdar o tópico anterior");
assert.doesNotMatch(newQuestion.query, /honda|fazer|contexto recente/i, "pergunta nova não pode herdar o tópico anterior");
assert.equal(newQuestion.shouldResearch, true, "consulta factual sobre capital de um país deve acionar pesquisa automaticamente");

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



const independentContext = [
  { type: "user", text: "Estou criando um projeto de IA chamado BACH AI." },
  { type: "bot", text: "Entendi, BACH AI é seu projeto." }
];
const embeddedIsso = AgenteCognitivo.resolveReference(
  "Pesquise os dados do município de Barretos e, se não conseguir acessar alguma informação, informe isso claramente.",
  independentContext
);
assert.equal(embeddedIsso.resolved, false, "a palavra isso dentro de uma instrução não pode sequestrar uma pergunta independente");

const saveIsso = AgenteCognitivo.resolveReference(
  "Quero que você guarde isso como informação importante.",
  independentContext
);
assert.equal(saveIsso.resolved, false, "isso no meio/fim de uma frase não deve ativar contexto");

const standalonePrice = AgenteCognitivo.resolveReference(
  "E o preço do iPhone 14?",
  history
);
assert.equal(standalonePrice.resolved, false, "uma entidade nova explícita deve impedir herança de contexto anterior");

const barretosPrompt = "Pesquise no site oficial do IBGE os dados do município de Barretos, São Paulo. Quero população do Censo 2022, área territorial e localização regional. Apresente os links oficiais e os dados encontrados. Se não conseguir acessar alguma informação, informe isso claramente.";
const barretosPlan = AgenteCognitivo.plan(barretosPrompt, { history: independentContext });
assert.equal(barretosPlan.referenceResolved, false, "consulta completa não deve herdar assunto antigo");
assert.equal(barretosPlan.shouldResearch, true, "dados municipais e fonte oficial devem acionar pesquisa automaticamente");
assert.match(barretosPlan.query, /Barretos/i);
assert.match(barretosPlan.query, /popula[cç][aã]o/i);
assert.doesNotMatch(barretosPlan.query, /apresente|informe isso claramente|se nao conseguir/i, "instruções de resposta não podem contaminar a consulta");
assert.equal(barretosPlan.searchQueries.length, 4, "os três indicadores devem gerar consultas específicas mais uma consulta de cruzamento");
assert.ok(barretosPlan.searchQueries.some(q => /popula[cç][aã]o.*Censo 2022.*site:ibge.gov.br/i.test(q)));
assert.ok(barretosPlan.searchQueries.some(q => /[áa]rea territorial.*site:ibge.gov.br/i.test(q)));
assert.ok(barretosPlan.searchQueries.some(q => /regi[aã]o geogr[aá]fica.*site:ibge.gov.br/i.test(q)));


const inlineInstructions = AgenteCognitivo.extractResearchTopic(
  "Quero a população de Barretos e apresente os links oficiais."
);
assert.doesNotMatch(inlineInstructions.query,/apresente|links oficiais/i,"instruções no fim da mesma frase não contaminam a consulta");

const capitalPlan = AgenteCognitivo.plan("Qual é a capital do Chile?");
assert.equal(capitalPlan.shouldResearch,true,"pergunta factual sobre dado de uma entidade deve pesquisar automaticamente");

const skyPlan = AgenteCognitivo.plan("Explique por que o céu é azul usando palavras simples e um exemplo cotidiano.");
assert.equal(skyPlan.shouldResearch, false, "explicação científica geral e estável deve ir para a conversa, sem pesquisa obrigatória");

assert.equal(skyPlan.retrieval, "memory-first");

const personPlan = AgenteCognitivo.plan("Quem foi Machado de Assis?");
assert.equal(personPlan.shouldResearch, true, "pergunta sobre pessoa identificável deve buscar fontes para evitar resposta desatualizada ou inventada");

const aboutPersonPlan = AgenteCognitivo.plan("Me conte sobre Machado de Assis.");
assert.equal(aboutPersonPlan.shouldResearch, true, "pedido para falar sobre entidade nomeada deve consultar fontes");

const weatherPlan = AgenteCognitivo.plan("Qual a previsão do tempo em Nova Esperança?");
assert.equal(weatherPlan.shouldResearch, true, "previsão meteorológica deve consultar dados atuais mesmo sem a palavra hoje");
assert.equal(weatherPlan.researchReason, "previsao_meteorologica");
assert.equal(weatherPlan.freshnessWindowDays, 1);

const liveScorePlan = AgenteCognitivo.plan("Qual o placar do jogo do Corinthians agora?");
assert.equal(liveScorePlan.shouldResearch, true, "placar ao vivo deve consultar a web");
assert.equal(liveScorePlan.researchReason, "evento_esportivo_atual");

const softCurrentRequest = AgenteCognitivo.plan("Queria saber quem é o presidente atual do Brasil.");
assert.equal(softCurrentRequest.intent, "soft_request");
assert.equal(softCurrentRequest.shouldResearch, true, "pedido formulado com delicadeza não pode bloquear pesquisa factual atual");
assert.equal(AgenteCognitivo.shouldSkipAutomaticRetrieval(softCurrentRequest), false,
  "o roteador deve permitir pesquisa quando o pedido suave exige informação atual");

const softStableRequest = AgenteCognitivo.plan("Gostaria de saber como funciona a fotossíntese.");
assert.equal(softStableRequest.intent, "soft_request");
assert.equal(softStableRequest.shouldResearch, false, "pedido suave sobre conhecimento estável continua sem pesquisa desnecessária");

const stableSciencePlan = AgenteCognitivo.plan("Explique o que é fotossíntese em palavras simples.");
assert.equal(stableSciencePlan.shouldResearch, false, "explicação científica estável não deve pesquisar sem necessidade");


const greetingPlan = AgenteCognitivo.plan("Como você está?");
assert.equal(greetingPlan.shouldResearch, false, "conversa casual não deve acionar a internet");

const socialIntent = AgenteCognitivo.plan("Oi, tudo bem?");
assert.equal(socialIntent.intent, "social");
assert.equal(socialIntent.responseMode, "converse");
assert.equal(socialIntent.shouldResearch, false);

const feedbackIntent = AgenteCognitivo.plan("A opção de abrir áudio ficou do lado da BACH e isso me incomoda.");
assert.equal(feedbackIntent.intent, "feedback");
assert.equal(feedbackIntent.responseMode, "acknowledge_and_adjust");
assert.equal(feedbackIntent.shouldResearch, false, "feedback não deve disparar RAG nem pesquisa");
assert.equal(AgenteCognitivo.shouldSkipAutomaticRetrieval(feedbackIntent), true);

const explicitResearchAfterFeedback = AgenteCognitivo.plan("Isso me incomoda; pesquise as regras atuais de gravação de áudio no navegador.");
assert.equal(explicitResearchAfterFeedback.intent, "feedback");
assert.equal(explicitResearchAfterFeedback.explicit, true);
assert.equal(AgenteCognitivo.shouldSkipAutomaticRetrieval(explicitResearchAfterFeedback), false,
  "pedido explícito de pesquisa deve prevalecer mesmo quando também contém feedback");

const implicitHelpIntent = AgenteCognitivo.plan("A BACH não está entendendo os áudios que eu envio.");
assert.equal(implicitHelpIntent.intent, "implicit_help");
assert.equal(implicitHelpIntent.responseMode, "diagnose_and_help");
assert.equal(implicitHelpIntent.shouldResearch, false, "pedido implícito de ajuda deve seguir o fluxo conversacional");

const implicitMedicalHelp = AgenteCognitivo.plan("Não consigo entender se esse remédio é seguro.");
assert.equal(implicitMedicalHelp.intent, "implicit_help");
assert.equal(implicitMedicalHelp.shouldResearch, true, "dúvida médica implícita deve consultar fontes confiáveis");
assert.equal(AgenteCognitivo.shouldSkipAutomaticRetrieval(implicitMedicalHelp), false,
  "a rota de ajuda implícita não pode bloquear pesquisa médica necessária");

const implicitLegalHelp = AgenteCognitivo.plan("Não estou conseguindo entender meus direitos neste processo.");
assert.equal(implicitLegalHelp.intent, "implicit_help");
assert.equal(implicitLegalHelp.shouldResearch, true, "dúvida jurídica implícita deve consultar fontes atualizadas");

const explicitActionIntent = AgenteCognitivo.plan("Remove o botão duplicado do meu chat.");
assert.equal(explicitActionIntent.intent, "explicit_action");
assert.equal(explicitActionIntent.responseMode, "execute");
assert.equal(explicitActionIntent.shouldResearch, false, "ação explícita não deve ser confundida com pesquisa");
assert.equal(AgenteCognitivo.shouldSkipAutomaticRetrieval(socialIntent), true);
assert.equal(AgenteCognitivo.shouldSkipAutomaticRetrieval(implicitHelpIntent), true);
assert.equal(AgenteCognitivo.shouldSkipAutomaticRetrieval(explicitActionIntent), true);


const currentPlan = AgenteCognitivo.plan("O que aconteceu hoje na política do Brasil?");
assert.equal(currentPlan.shouldResearch, true, "assunto temporal deve acionar pesquisa sem comando explícito");

const populationPlan = AgenteCognitivo.plan("Qual é a população de Barretos?");
assert.equal(populationPlan.shouldResearch, true, "pergunta de dado estatístico municipal deve pesquisar automaticamente");

const reasoningPlan = AgenteCognitivo.plan("Compare as frações 1/2 e 2/3 e explique o raciocínio.");
assert.equal(reasoningPlan.shouldResearch, false, "comparação matemática não precisa de pesquisa externa");

const followPrice = AgenteCognitivo.plan("E o preço?", { history });
assert.equal(followPrice.referenceResolved, true);
assert.equal(followPrice.shouldResearch, true);
assert.match(followPrice.query, /honda|fazer/i);

const factualFollowup = AgenteCognitivo.plan("Isso é normal?", { history: [
  { type: "user", text: "Meu iPhone 13 está descarregando a bateria muito rápido?" },
  { type: "bot", text: "Pode ser desgaste da bateria, atividade em segundo plano ou sinal fraco." }
] });
assert.equal(factualFollowup.referenceResolved, true);
assert.equal(factualFollowup.followupFact, true, "pergunta factual ancorada em contexto recente deve ser reconhecida como continuação");
assert.equal(factualFollowup.shouldResearch, true, "continuação factual deve verificar a informação");
assert.equal(factualFollowup.retrieval, "web+memory");


const localCorpusQuestion=AgenteCognitivo.plan("Bentinho e Capitu?");
assert.equal(localCorpusQuestion.shouldResearch,false,
  "pergunta sobre personagens de obra literária deve tentar o conhecimento local antes de iniciar pesquisa web");
assert.equal(localCorpusQuestion.execution.route,"conversation",
  "a pergunta coberta por biblioteca local não deve ser forçada à rota de pesquisa");

const routeResearch = AgenteCognitivo.plan("Qual é a capital do Chile?");
assert.equal(routeResearch.execution.route,"research","fatos que exigem confirmação devem ir para a rota de pesquisa");
assert.equal(routeResearch.route,"research");
assert.equal(routeResearch.execution.requiresEvidence,true);
assert.ok(routeResearch.execution.stages.includes("read_source_pages"));
assert.equal(routeResearch.execution.externalAIAllowed,false);

const routeConversation = AgenteCognitivo.plan("Explique por que o céu é azul em palavras simples.");
assert.equal(routeConversation.execution.route,"conversation","conhecimento estável deve seguir a conversa com memória e cérebro próprio");
assert.ok(routeConversation.execution.stages.includes("use_own_model_only_if_approved"));

const routeCode = AgenteCognitivo.plan("Escreva um código JavaScript que some dois números.");
assert.equal(routeCode.execution.route,"code","pedido de programação deve selecionar a rota de código");
assert.ok(routeCode.execution.stages.includes("run_relevant_tests"));

const routeFiles = AgenteCognitivo.plan("Leia o conteúdo do arquivo relatorio.pdf.");
assert.equal(routeFiles.execution.route,"files","pedido sobre arquivo deve selecionar as ferramentas locais de arquivos");

const routeMedia = AgenteCognitivo.plan("Descreva esta imagem anexada.");
assert.equal(routeMedia.execution.route,"media","pedido sobre mídia deve verificar evidência multimodal local");

const routeDeterministic = AgenteCognitivo.plan("Calcule 18% de 250.");
assert.equal(routeDeterministic.execution.route,"deterministic","cálculos devem preferir o resolvedor determinístico");

const noResearch = AgenteCognitivo.plan("Não pesquise o preço atual; explique o conceito de preço médio.");
assert.equal(noResearch.researchForbidden,true,"uma proibição explícita de pesquisa deve ser reconhecida");
assert.equal(noResearch.shouldResearch,false,"termos como preço atual não podem anular a proibição explícita");
assert.notEqual(noResearch.execution.route,"research");

const noResearchImplicit = AgenteCognitivo.plan("Não é necessário pesquisar; responda com conhecimento geral.");
assert.equal(noResearchImplicit.researchForbidden,true);
assert.equal(noResearchImplicit.shouldResearch,false);

const suppliedInterest = AgenteCognitivo.plan("Calcule juros compostos: capital R$ 1.000, taxa 2% por 3 meses.");
assert.equal(suppliedInterest.execution.route,"deterministic");
assert.equal(suppliedInterest.shouldResearch,false,"juros com capital, taxa e prazo fornecidos são um cálculo local");

const routeConversion = AgenteCognitivo.plan("Converta 2 quilômetros para metros.");
assert.equal(routeConversion.execution.route,"deterministic");

const routeFractions = AgenteCognitivo.plan("Compare as frações 1/2 e 2/3.");
assert.equal(routeFractions.execution.route,"deterministic");

const routeBareArithmetic = AgenteCognitivo.plan("125 * 8");
assert.equal(routeBareArithmetic.execution.route,"deterministic");

const localPlan = {execution:{route:"deterministic"}};
assert.equal(AgenteCognitivo.shouldPreferVerifiedToolResult(localPlan,{
 texto:"18% de 250 = 45",origem:"🔢 cálculo local"
}),true,"resultado matemático local verificado deve prevalecer");
assert.equal(AgenteCognitivo.shouldPreferVerifiedToolResult(localPlan,{
 texto:"2 quilômetros = 2.000 metros",origem:"📏 conversão de unidades"
}),true,"conversão verificada deve prevalecer");
assert.equal(AgenteCognitivo.shouldPreferVerifiedToolResult(localPlan,{
 texto:"Resposta livre",origem:"🧠 conversa geral"
}),false,"resposta livre não é resultado determinístico verificado");
assert.equal(AgenteCognitivo.shouldPreferVerifiedToolResult({execution:{route:"conversation"}},{
 texto:"18% de 250 = 45",origem:"🔢 cálculo local"
}),false,"resultado determinístico não deve sequestrar conversa comum");

const routeDiagnostic = AgenteCognitivo.plan("A BACH não está entendendo os áudios que eu envio.");
assert.equal(routeDiagnostic.execution.route,"diagnostic","relato de falha deve priorizar diagnóstico, não pesquisa ou resposta genérica");

const routeTools = AgenteCognitivo.plan("Remove o botão duplicado do meu chat.");
assert.equal(routeTools.execution.route,"tools","ações explícitas devem selecionar ferramentas locais");
assert.equal(routeTools.execution.confirmBeforeIrreversibleAction,true);

const guidedResearch = AgenteCognitivo.plan("Quero pesquisar uma ideia. Ajude-me a encontrar informações confiáveis e explicar o que encontrar.");
assert.equal(guidedResearch.needsResearchTopic,true,"o texto inicial genérico deve pedir o assunto antes de iniciar a pesquisa");
assert.equal(guidedResearch.shouldResearch,false,"não se deve iniciar pesquisa sem uma ideia definida");
assert.equal(guidedResearch.facets.length,0,"a instrução para explicar os achados não é uma segunda subpesquisa");


const filmOpinion = AgenteCognitivo.plan("Filme prometheus e bom?");
assert.equal(filmOpinion.shouldResearch,true,"opiniões sobre filmes identificados devem consultar fontes externas");
assert.equal(filmOpinion.researchReason,"opiniao_midia","perguntas sobre qualidade de filmes devem usar a rota de pesquisa");
assert.equal(filmOpinion.query,"prometheus filme críticas avaliações","a busca deve usar o assunto do filme, não a frase inteira com palavras de intenção");
assert.deepEqual(filmOpinion.searchTerms,["prometheus"],"termos genéricos como filme e bom não podem contaminar o filtro de relevância");
assert.deepEqual(filmOpinion.searchQueries,["prometheus filme críticas avaliações"]);


const filmOpinionTypo = AgenteCognitivo.plan("Filme prometheus e bim?");
assert.equal(filmOpinionTypo.shouldResearch,true,"variação comum de digitação em 'é bom?' também deve acionar pesquisa");
assert.equal(filmOpinionTypo.researchReason,"opiniao_midia");

const childPlan = AgenteCognitivo.prepareChildResearchPlan({
 query:"tema principal",facets:["subtema A","subtema B"],
 searchQueries:["consulta A","consulta B"],searchTerms:["termo antigo"],
 fields:["campo antigo"],complex:true
},"subtema A");
assert.equal(childPlan.query,"subtema A");
assert.deepEqual(childPlan.facets,[],"subtarefa não pode herdar a decomposição original");
assert.deepEqual(childPlan.searchQueries,["subtema A"],"subtarefa deve carregar somente sua própria consulta");
assert.deepEqual(childPlan.searchTerms,[],"subtarefa não pode herdar os termos da consulta principal");
assert.equal(childPlan.complex,false,"subtarefa não deve reabrir a decomposição como pergunta complexa");

console.log("OK: resolução contextual, perguntas novas, decomposição, intenção de pesquisa e confiança baseada em páginas lidas.");
