import { strict as assert } from "node:assert";
import { BACHCognition } from "../bach_cognition.js";

const evidence={
 passages:[
  {id:"E1",text:"O aparelho tem bateria de 5.000 mAh.",title:"Ficha A",domain:"fabricante-a.com",url:"https://fabricante-a.com/ficha"},
  {id:"E2",text:"O aparelho tem bateria de 5.200 mAh.",title:"Ficha B",domain:"fabricante-b.org",url:"https://fabricante-b.org/ficha"}
 ],
 agreements:[],
 contradictions:[{evidence:["E1","E2"],kind:"numeric_value_mismatch",valueA:"5.000 mAh",valueB:"5.200 mAh",reason:"valores divergentes"}],
 singleSource:[]
};
const researchPrompt=BACHCognition.buildPrompt("Qual é a capacidade da bateria?",[],[], "", "", evidence);
assert.match(researchPrompt,/\[E1\] TRECHO LITERAL/);
assert.match(researchPrompt,/\[E2\] TRECHO LITERAL/);
assert.match(researchPrompt,/Conflitos detectados entre fontes/);
assert.match(researchPrompt,/não escolha um lado/i);
assert.match(researchPrompt,/5.000 mAh/);
assert.match(researchPrompt,/5.200 mAh/);

const validDraft=BACHCognition.validateEvidenceCitations(
 "As fontes divergem sobre a capacidade. [E1] A primeira informa 5.000 mAh. [E1] A segunda informa 5.200 mAh. [E2]",
 evidence
);
assert.equal(validDraft.valid,true);
assert.equal(validDraft.citationCount,2);
assert.equal(BACHCognition.validateEvidenceCitations("A capacidade é de 5.000 mAh.",evidence).reason,"missing_citations");
assert.equal(BACHCognition.validateEvidenceCitations("A capacidade é de 5.000 mAh. [E9]",evidence).reason,"unknown_citations");
assert.equal(BACHCognition.validateEvidenceCitations(
 "A capacidade é de 5.000 mAh. [E1] A segunda informa 5.200 mAh. [E2]",evidence
).reason,"unacknowledged_contradictions");
assert.equal(BACHCognition.validateEvidenceCitations(
 "A capacidade é de 5.000 mAh. [E1] Outra informação importante sem citação que passa de cinquenta e cinco caracteres e deve ser rejeitada.",evidence
).reason,"uncited_factual_segments");

const memory="Episódio: decidimos manter o motor próprio da BACH.";
const prompt=BACHCognition.buildPrompt("O que é fotossíntese?",[
 {text:"Plantas usam luz para produzir energia química.",source:{title:"Biologia",author:"Autoria",license:"CC-BY-4.0",path:"bio.txt",id:"S1",chunk:0}}
],[{type:"user",text:"Olá"}],memory,"Legenda local: um cachorro no parque; objeto detectado: cachorro.");
assert.ok(prompt.endsWith("Usuário:\nO que é fotossíntese?\nBACH:\n"),"o prompt precisa terminar com os marcadores usados no fine-tuning");
assert.match(prompt,/Plantas usam luz/);
assert.match(prompt,/não invente fatos/i);
assert.match(prompt,/Histórico recente/);
assert.match(prompt,/Episódio: decidimos manter o motor próprio/);
assert.match(prompt,/Legenda local: um cachorro no parque/);
assert.match(prompt,/pode conter erros/);


assert.equal(BACHCognition.isMediaQuestion("O que foi dito nesse áudio?", "audio"),true,"perguntas sobre áudio devem chegar ao aviso seguro de transcrição indisponível");
assert.equal(BACHCognition.isMediaQuestion("Qual é o assunto desse áudio?", "audio"),true,"perguntas referenciais sobre o áudio devem ser reconhecidas");
assert.equal(BACHCognition.isMediaQuestion("Qual é o assunto principal?", "audio"),false,"uma pergunta sem referência ao áudio não deve ser desviada");
assert.equal(BACHCognition.isMediaQuestion("Qual é a capital da França?", "audio"),false,"uma pergunta independente não deve ser confundida com o áudio");
assert.equal(BACHCognition.isMediaQuestion("Descreva essa imagem", "imagem"),true,"perguntas referenciais devem recuperar a evidência visual");
assert.equal(BACHCognition.isMediaQuestion("Quais objetos aparecem na foto?", "imagem"),true,"perguntas sobre objetos devem recuperar a detecção visual");
assert.equal(BACHCognition.isMediaQuestion("Qual é a capital da França?", "imagem"),false,"perguntas independentes não devem ser desviadas para a imagem");
assert.equal(BACHCognition.isMediaQuestion("Imagine que você encontrou um objeto desconhecido e formule três hipóteses.", "arquivo"),false,"um arquivo de texto anterior não pode capturar uma pergunta abstrata sobre objetos");
assert.equal(BACHCognition.isMediaQuestion("Como identificaria o objeto problemático usando observações e testes?", "arquivo"),false,"palavras visuais isoladas não devem desviar perguntas para a leitura de um arquivo de texto");
assert.equal(BACHCognition.isMediaQuestion("Explique o conteúdo deste arquivo.", "arquivo"),false,"arquivos de texto não são evidência visual e devem seguir o fluxo de documentos");
assert.equal(BACHCognition.isMediaQuestion("O que tem aqui?", "imagem"),true,"referências demonstrativas continuam válidas quando existe imagem atual");
assert.equal(BACHCognition.isMediaQuestion("x".repeat(501), "audio"),false,"perguntas excessivamente longas não devem entrar no roteador de mídia");

assert.equal(BACHCognition.isInstructionTunedManifest({
 architecture:"BACHGPT-byte-bpe-decoder-v1",
 trained_from_scratch:true
}),false,"checkpoint-base não pode ser tratado como chat ajustado");
assert.equal(BACHCognition.isInstructionTunedManifest({
 architecture:"BACHGPT-byte-bpe-chat-v1",
 initialized_from_pretrained:true,
 training_objective:"assistant-only next-token loss"
}),false,"fine-tuning sem gate e revisão humana não pode entrar no chat");
assert.equal(BACHCognition.isInstructionTunedManifest({
 architecture:"BACHGPT-byte-bpe-chat-v1",
 base_architecture:"BACHGPT-byte-bpe-decoder-v1",
 initialized_from_pretrained:true,
 trained_from_scratch:false,
 base_checkpoint_sha256:"a".repeat(64),
 base_tokenizer_sha256:"b".repeat(64),
 dataset_sha256:"c".repeat(64),
 training_objective:"assistant-only next-token loss",
 export_verified:true,
 export_verification:{status:"passed"},
 quality_gate:{passed:true},
 human_review:{approved:true}
}),true,"somente modelo exportado, aprovado no gate e revisado pode entrar no chat");

const noModel=await BACHCognition.respond("teste",{llm:{hasModel:()=>false,loadModel:async()=>null}});
assert.equal(noModel,null);
let generated=false;
const baseModel=await BACHCognition.respond("Crie um código",{
 llm:{
  hasModel:()=>true,
  loadModel:async()=>({architecture:"BACHGPT-byte-bpe-decoder-v1",trained_from_scratch:true}),
  generate:async()=>{generated=true;return "texto incoerente";}
 }
});
assert.equal(baseModel,null,"checkpoint-base deve ficar fora da conversa");
assert.equal(generated,false,"o modelo-base não deve gerar resposta ao usuário");

// Integração controlada: quando status, manifesto, hash, gate e revisão humana
// aprovam, o cérebro recebe o ledger web e só devolve síntese com citações válidas.
const previousWindow=globalThis.window;
const previousFetch=globalThis.fetch;
globalThis.window={location:{href:"https://bach.test/index.html"}};
let missingStatusCalls=0;
globalThis.fetch=async input=>{
 if(String(input).includes("status.json")){
  missingStatusCalls++;
  return new Response("",{status:404});
 }
 return new Response("",{status:404});
};
BACHCognition.clearPublishedStatusCache();
assert.equal(await BACHCognition.prepare(),false,"status 404 deve manter o modelo conversacional indisponível");
assert.equal(await BACHCognition.prepare(),false,"status negativo em cache continua bloqueando o modelo");
assert.equal(missingStatusCalls,1,"status 404 não deve ser consultado novamente a cada mensagem");
let modelLoadAttempts=0;
const unavailableModel=await BACHCognition.respond("teste",{
 llm:{hasModel:()=>true,loadModel:async()=>{modelLoadAttempts++;return{};},generate:async()=>"não deve gerar"}
});
assert.equal(unavailableModel,null,"sem status publicado, o fallback local deve continuar ativo");
assert.equal(modelLoadAttempts,0,"a ausência do status não deve disparar carregamento do modelo");
globalThis.fetch=async input=>{
 if(String(input).includes("status.json")){
  return new Response(JSON.stringify({published:true,model_onnx_sha256:"abc123"}),{status:200,headers:{"content-type":"application/json"}});
 }
 return new Response("",{status:404});
};
BACHCognition.clearPublishedStatusCache();
const approvedManifest={
 architecture:"BACHGPT-byte-bpe-chat-v1",
 base_architecture:"BACHGPT-byte-bpe-decoder-v1",
 initialized_from_pretrained:true,
 trained_from_scratch:false,
 base_checkpoint_sha256:"a".repeat(64),
 base_tokenizer_sha256:"b".repeat(64),
 dataset_sha256:"c".repeat(64),
 training_objective:"assistant-only next-token loss",
 export_verified:true,
 export_verification:{status:"passed"},
 quality_gate:{passed:true},
 human_review:{approved:true},
 onnx_sha256:"abc123"
};
let bridgePrompt="";
const bridge=await BACHCognition.respond("Compare os dados das fontes",{
 llm:{
  hasModel:()=>true,
  loadModel:async()=>approvedManifest,
  generate:async prompt=>{
   bridgePrompt=prompt;
   return "As fontes divergem sobre a capacidade. [E1] A primeira ficha informa 5.000 mAh. [E1] A segunda ficha informa 5.200 mAh. [E2]";
  }
 },
 evidence,
 researchMode:true,
 requireKnowledgeIndex:false
});
assert.ok(bridge?.text,"com modelo aprovado, a ponte cognitiva deve retornar a síntese validada");
assert.match(bridgePrompt,/TRECHO LITERAL/);
assert.match(bridge.text,/Trechos exatos e origem de cada evidência/);
assert.equal(bridge.evidenceAudit.valid,true);
const rejectedDraft=await BACHCognition.respond("Compare os dados das fontes",{
 llm:{
  hasModel:()=>true,
  loadModel:async()=>approvedManifest,
  generate:async()=>"A capacidade é 5.000 mAh e a outra fonte está errada."
 },
 evidence,
 researchMode:true,
 requireKnowledgeIndex:false
});
assert.equal(rejectedDraft,null,"rascunho sem citações e sem reconhecer conflito deve cair no fallback determinístico");

const truncatedDraft = await BACHCognition.respond("Analise o conteúdo completo sem omitir etapas.",{
 llm:{
  hasModel:()=>true,
  loadModel:async()=>approvedManifest,
  generate:async(prompt,options)=>{
   options.onMetrics?.({promptTruncated:true,omittedPromptTokens:37});
   return "Resposta provisória baseada em entrada incompleta.";
  }
 },
 requireKnowledgeIndex:false
});
assert.equal(truncatedDraft.promptTruncated,true,
 "o orquestrador deve identificar o aviso de truncamento vindo do runtime");
assert.equal(truncatedDraft.omittedPromptTokens,37);
assert.match(truncatedDraft.text,/não vou usar essa geração cortada/i,
 "uma resposta baseada em mensagem cortada nunca deve ser apresentada como resposta final");

if(previousWindow===undefined)delete globalThis.window;else globalThis.window=previousWindow;
if(previousFetch===undefined)delete globalThis.fetch;else globalThis.fetch=previousFetch;

console.log("BACHCognition: RAG, ponte de evidências, citações e bloqueio do checkpoint-base aprovados.");
