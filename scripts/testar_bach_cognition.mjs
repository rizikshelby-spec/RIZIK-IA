import { strict as assert } from "node:assert";
import { BACHCognition } from "../bach_cognition.js";
import { BACHKnowledge } from "../rag.js";

const memory="Episódio: decidimos manter o motor próprio da BACH.";
const prompt=BACHCognition.buildPrompt("O que é fotossíntese?",[
 {text:"Plantas usam luz para produzir energia química.",source:{title:"Biologia",author:"Autoria",license:"CC-BY-4.0",path:"bio.txt",id:"S1",chunk:0}}
],[{type:"user",text:"Olá"}],memory,"Legenda local: um cachorro no parque; objeto detectado: cachorro.");
assert.ok(prompt.endsWith("Usuário:\nO que é fotossíntese?\nBACH:\n"));
assert.match(prompt,/Plantas usam luz/);
assert.match(prompt,/não invente fatos/i);
assert.match(prompt,/Histórico recente/);
assert.match(prompt,/Episódio: decidimos manter o motor próprio/);
assert.match(prompt,/Legenda local: um cachorro no parque/);
assert.match(prompt,/pode conter erros/);

assert.equal(BACHCognition.isInstructionTunedManifest({architecture:"BACHGPT-byte-bpe-decoder-v1",trained_from_scratch:true}),false);
assert.equal(BACHCognition.isInstructionTunedManifest({architecture:"BACHGPT-byte-bpe-chat-v1",initialized_from_pretrained:true,training_objective:"assistant-only next-token loss"}),false);
assert.equal(BACHCognition.isInstructionTunedManifest({
 architecture:"BACHGPT-byte-bpe-chat-v1",initialized_from_pretrained:true,
 training_objective:"assistant-only next-token loss",export_verified:true,
 export_verification:{status:"passed"},quality_gate:{passed:true},human_review:{approved:true}
}),true);

const hit={text:"A fotossíntese é o processo em que plantas usam energia luminosa para produzir compostos orgânicos.",source:{id:"BIO",title:"Biologia básica",author:"Equipe editorial",license:"CC-BY-4.0",path:"biologia.txt",url:"https://example.org/bio",licenseUrl:"https://creativecommons.org/licenses/by/4.0/",approved:true,trainingPermission:true,commercialUseAllowed:true,legalReviewed:true,reviewNote:"Fonte revisada e liberada para teste."}};
const extractive=BACHCognition.buildKnowledgeAnswer("O que é fotossíntese?",[{...hit,score:0.42}]);
assert.ok(extractive.grounded);
assert.match(extractive.text,/energia luminosa/);
assert.match(extractive.text,/Fontes consultadas/);
assert.equal(extractive.origin,"📚 BACH • conhecimento local (RAG)");
assert.equal(BACHCognition.buildKnowledgeAnswer("pergunta",[{
 ...hit,score:0.9,source:{...hit.source,approved:false}
}]),null,"fonte sem aprovação não pode virar resposta");
assert.equal(BACHCognition.buildKnowledgeAnswer("pergunta",[{...hit,score:0.01}]),null,
 "resultado abaixo do limiar não deve ser apresentado como resposta");

const savedDocument=globalThis.document,savedFetch=globalThis.fetch,savedWindow=globalThis.window;
const fixture={
 schema_version:1,algorithm:"bm25-local-v1",document_count:1,average_length:4,k1:1.5,b:0.75,
 document_frequency:{fotossíntese:1,plantas:1},
 documents:[{text:hit.text,terms:["fotossíntese","plantas"],length:2,source_id:"BIO",source_title:"Biologia básica",source_author:"Equipe editorial",source_license:"CC-BY-4.0",source_url:"https://example.org/bio",source_license_url:"https://creativecommons.org/licenses/by/4.0/",source_training_permission:true,source_commercial_use_allowed:true,source_legal_reviewed:true,source_review_note:"Fonte revisada e liberada para teste.",path:"biologia.txt",chunk:0}]
};
globalThis.document={baseURI:"https://bach.test/"};
globalThis.window={location:{href:"https://bach.test/"}};
globalThis.fetch=async()=>({ok:true,json:async()=>fixture});
BACHKnowledge.clearCache();
const grounded=await BACHCognition.respond("O que é fotossíntese nas plantas?",{});
assert.ok(grounded?.grounded,"RAG deve responder mesmo sem modelo conversacional aprovado");
assert.match(grounded.text,/energia luminosa/);
assert.equal(grounded.hits,1);
BACHKnowledge.clearCache();
globalThis.fetch=async()=>({ok:false,json:async()=>({})});
BACHKnowledge.clearCache();
const noModel=await BACHCognition.respond("teste",{llm:{hasModel:()=>false,loadModel:async()=>null,generate:async()=>""},indexUrl:"https://bach.test/missing.json"});
assert.equal(noModel,null);
let generated=false;
const baseModel=await BACHCognition.respond("Crie um código",{
 indexUrl:"https://bach.test/missing.json",
 llm:{hasModel:()=>true,loadModel:async()=>({architecture:"BACHGPT-byte-bpe-decoder-v1",trained_from_scratch:true}),generate:async()=>{generated=true;return "texto incoerente";}}
});
assert.equal(baseModel,null,"checkpoint-base deve ficar fora da conversa");
assert.equal(generated,false,"o modelo-base não deve gerar resposta ao usuário");
console.log("BACHCognition: RAG extrativo sem modelo, citações e bloqueio do checkpoint-base aprovados.");

BACHKnowledge.clearCache();
globalThis.document=savedDocument;
globalThis.fetch=savedFetch;
globalThis.window=savedWindow;
