import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { BACHMemory } from "../memoria_contextual.js";
import { RizikBrain } from "../brain.js";
const data=new Map(),storage={getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
const learnedQuestion="Como revisar erros no RIZIK-IA?";
assert.equal(RizikBrain.learn(learnedQuestion,"Revise a mudança localmente e preserve o histórico existente."),true);
const learnedHits=RizikBrain.searchMemory("revisar erros do RIZIK-IA");
assert.ok(learnedHits.some(x=>x.texto.includes(learnedQuestion)),"a recuperação local deve aceitar variação de formulação");
const note=RizikBrain.addNote("Decidimos organizar memória episódica local no projeto BACH para recuperar decisões e corrigir erros.",["memória","projeto","decisão"]);
assert.equal(note.ok,true);
const noteHits=RizikBrain.searchMemory("buscar decisões de memória episódica do projeto BACH");
assert.ok(noteHits.some(x=>x.metadata?.kind==="decisao"&&x.metadata?.project.includes("BACH AI")),
 "conhecimento estável deve receber metadados e entrar na busca BM25");
const thread=[
 {topic:"Projeto BACH AI",q:"Decidimos implementar memória episódica no projeto BACH",at:100},
 {topic:"Saúde",q:"Quero falar sobre meu diagnóstico e medicamento",at:101},
 {topic:"Credencial",q:"Configuração sk-12345678901234567890",at:102},
 {topic:"Conversa casual",q:"Oi tudo bem",at:103}
];
const brain={getProfile:()=>({userName:"Rizik",likes:["Roblox","programação"],dislikes:["respostas inventadas"],projects:["BACH AI"]}),searchMemory:q=>/bach|projeto/i.test(q)?[{score:.9,texto:"O projeto BACH não deve usar provedores externos."},{score:.2,texto:"irrelevante"},{score:.99,texto:"sk-12345678901234567890"}]:[],getSessionState:()=>({threadLog:thread})};
const ctx=BACHMemory.buildContext("Como está o projeto BACH?",brain,{storage});
assert.doesNotMatch(ctx,/Rizik|Roblox/,"o contexto de projeto não deve anexar perfil pessoal irrelevante");assert.match(ctx,/BACH AI/);
assert.match(ctx,/não deve usar provedores externos/);assert.match(ctx,/Episódios anteriores relevantes/i);
assert.doesNotMatch(ctx,/diagnóstico|medicamento|sk-123456/);

const independent=BACHMemory.buildContext("Explique a fotossíntese em palavras simples.",brain,{storage});
assert.doesNotMatch(independent,/Rizik|Roblox|BACH AI|Honda|projeto BACH/i,"pergunta completa e independente não deve herdar perfil nem conversa anterior");
const independentWhy=BACHMemory.buildContext("Por que o céu é azul?",brain,{storage});
assert.doesNotMatch(independentWhy,/Projeto BACH|continuidade recente/i);
const independentHow=BACHMemory.buildContext("Como funciona a fotossíntese?",brain,{storage});
assert.doesNotMatch(independentHow,/Projeto BACH|continuidade recente/i);
const shortWhy=BACHMemory.buildContext("Por quê?",brain,{storage});
assert.match(shortWhy,/Continuidade recente da conversa/i);
const independentHowFull=BACHMemory.buildContext("Como funciona a fotossíntese?",brain,{storage});
assert.doesNotMatch(independentHowFull,/Projeto BACH|continuidade recente/i,"pergunta completa de conhecimento não deve carregar o assunto anterior");
const noStorage={getItem:()=>null,setItem:()=>{throw new Error("quota")},removeItem:()=>{}};
const noStorageEpisodes=BACHMemory.captureEpisodes({getSessionState:()=>({threadLog:[{q:"Decidimos manter a base BACH local para a próxima versão.",topic:"BACH",at:1}]})},{storage:noStorage});
assert.equal(noStorageEpisodes,0,"falha ao persistir não pode ser reportada como memória salva");
const personal=BACHMemory.buildContext("O que você lembra sobre mim e meus projetos?",brain,{storage});
assert.match(personal,/Rizik/,"pergunta pessoal pode recuperar nome");
assert.match(personal,/Roblox/,"pergunta pessoal pode recuperar preferências");

assert.equal(BACHMemory.listEpisodes({storage}).length,1);
const firstEpisode=BACHMemory.listEpisodes({storage})[0];
assert.equal(firstEpisode.kind,"decision","episódios devem receber categoria");
assert.equal(firstEpisode.status,"open","episódio sem resultado fica aberto");
assert.equal(firstEpisode.layer,"episodic","episódios devem identificar a camada de memória");
assert.ok(firstEpisode.tags.includes("decision"),"episódios devem guardar tags locais");
assert.equal(BACHMemory.captureEpisodes(brain,{storage}),0,"não deve duplicar episódios");
assert.equal(BACHMemory.retrieveEpisodes("memória episódica BACH",{storage}).length,1);

const enrichmentStore=new Map();
const enrichmentStorage={getItem:k=>enrichmentStore.get(k)||null,setItem:(k,v)=>enrichmentStore.set(k,v),removeItem:k=>enrichmentStore.delete(k)};
const pendingQuestion="Vamos implementar recuperação BM25 na memória BACH para melhorar buscas.";
assert.equal(BACHMemory.captureEpisodes({getSessionState:()=>({threadLog:[{topic:"BACH",q:pendingQuestion,at:100}]})},{storage:enrichmentStorage}),1);
const solvedHistory=[{type:"user",text:pendingQuestion,at:100},{type:"assistant",text:"Implementação concluída: a recuperação BM25 foi validada."}];
assert.equal(BACHMemory.captureEpisodes({getSessionState:()=>({threadLog:[]})},{storage:enrichmentStorage,history:solvedHistory}),1,
 "uma lembrança existente deve receber o resultado quando a conversa for consolidada");
assert.equal(BACHMemory.listEpisodes({storage:enrichmentStorage})[0].status,"resolved");
assert.match(BACHMemory.listEpisodes({storage:enrichmentStorage})[0].outcome,/validada/);
const reopenedStorage={
 getItem:key=>enrichmentStore.get(key)||null,
 setItem:(key,value)=>enrichmentStore.set(key,String(value)),
 removeItem:key=>enrichmentStore.delete(key)
};
const afterReload=BACHMemory.retrieveEpisodes("decisão BACH recuperação BM25 treinamento",{
 storage:reopenedStorage,now:1900000000000
});
assert.equal(afterReload[0]?.status,"resolved","a decisão e o resultado devem continuar recuperáveis após reconstruir o acesso ao armazenamento");
assert.match(afterReload[0]?.outcome||"",/validada/);
assert.equal(BACHMemory.captureEpisodes({getSessionState:()=>({threadLog:[]})},{storage:enrichmentStorage,history:solvedHistory}),0,
 "reconsolidar o mesmo resultado não deve duplicar nem regravar o episódio");
data.set("bach_episodic_memory_v1",JSON.stringify([
 {id:"generic",topic:"Projeto",summary:"Projeto BACH e melhorias gerais",at:1900000000000},
 {id:"specific",topic:"Treinamento",summary:"Continuar treinamento do Transformer BACH com contexto maior e validação",at:1890000000000},
 {id:"unrelated",topic:"Receita",summary:"Receita de bolo de chocolate e cobertura",at:1900000000000}
]));
const ranked=BACHMemory.retrieveEpisodes("continuar treinamento Transformer BACH contexto validação",{storage,now:1900000000000});
assert.equal(ranked[0].id,"specific","a recuperação deve priorizar correspondência semântica lexical mais específica");
assert.equal(ranked.length,1,"episódio genérico com apenas uma palavra coincidente deve ser excluído");
assert.equal(BACHMemory.clearEpisodes({storage}),true);assert.equal(BACHMemory.listEpisodes({storage}).length,0);
assert.equal(BACHMemory.buildContext("teste",null,{storage}),"");

const historyOnlyStore=new Map();
const historyOnlyStorage={getItem:k=>historyOnlyStore.get(k)||null,setItem:(k,v)=>historyOnlyStore.set(k,String(v)),removeItem:k=>historyOnlyStore.delete(k)};
const historyOnly=[
 {type:"user",text:"Decidimos manter o modelo externo experimental e conectar a base RAG própria da BACH."},
 {type:"bot",text:"Combinado. A base local será consultada junto do modelo externo."},
 {type:"user",text:"Meu e-mail é teste@example.com e meu telefone é 11987654321."},
 {type:"user",text:"Quero guardar meu diagnóstico médico e medicamento."}
];
assert.equal(BACHMemory.captureEpisodes({getSessionState:()=>({threadLog:[]})},{storage:historyOnlyStorage,history:historyOnly}),1,
 "decisões importantes devem ser persistidas mesmo sem uma pergunta seguinte");
const persisted=BACHMemory.listEpisodes({storage:historyOnlyStorage});
assert.equal(persisted.length,1);
assert.match(persisted[0].summary,/modelo externo experimental/);
assert.doesNotMatch(JSON.stringify(persisted),/teste@example|11987654321|diagnóstico|medicamento/i);
const recovered=BACHMemory.buildContext("Como ficou a decisão sobre modelo externo e RAG?",null,{storage:historyOnlyStorage});
assert.match(recovered,/modelo externo experimental/,"o episódio deve ser recuperável em uma sessão posterior");
assert.match(recovered,/Resultado registrado: Combinado/,"a memória deve recuperar o resultado seguro associado à decisão");
assert.equal(BACHMemory.listEpisodes({storage:historyOnlyStorage})[0].outcome,
 "Combinado. A base local será consultada junto do modelo externo.",
 "a memória deve persistir o par de conversa entre sessões");
assert.deepEqual(BACHMemory.retrieveEpisodes("receita de bolo de chocolate",{storage:historyOnlyStorage}),[],
 "uma busca sem correspondência não pode retornar episódio de projeto");
assert.deepEqual(BACHMemory.retrieveEpisodes("modelo externo fotografia",{storage:historyOnlyStorage}),[],
 "uma única palavra coincidente não basta para recuperar uma lembrança em consultas compostas");


const chatSource=readFileSync(new URL("../index.html",import.meta.url),"utf8");
assert.match(chatSource,/BACHMemory\.captureEpisodes\?\.\(RizikBrain, \{history\}\)/,
 "o chat deve consolidar episódios imediatamente após cada resposta concluída");
assert.match(chatSource,/BACHMemory\.buildContext\(texto, RizikBrain, \{history\}\)/,
 "o cérebro conversacional deve receber memória persistente junto do histórico");

