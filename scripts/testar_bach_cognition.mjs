import { strict as assert } from "node:assert";
import { BACHCognition } from "../bach_cognition.js";

const memory="Episódio: decidimos manter o motor próprio da BACH.";
const prompt=BACHCognition.buildPrompt("O que é fotossíntese?",[
 {text:"Plantas usam luz para produzir energia química.",source:{title:"Biologia",author:"Autoria",license:"CC-BY-4.0",path:"bio.txt",id:"S1",chunk:0}}
],[{type:"user",text:"Olá"}],memory,"Legenda local: um cachorro no parque; objeto detectado: cachorro.");
assert.ok(prompt.endsWith("Usuário:\nO que é fotossíntese?\nBACH:\n"),"o prompt precisa terminar com os marcadores usados no fine-tuning");
assert.match(prompt,/Plantas usam luz/);
assert.match(prompt,/não invente fatos/i);
assert.match(prompt,/divida tarefas complexas em etapas/i);
assert.match(prompt,/confira cálculos, unidades e premissas/i);
assert.match(prompt,/sem expor raciocínio interno privado/i);
assert.match(prompt,/Histórico recente/);
assert.match(prompt,/Episódio: decidimos manter o motor próprio/);
assert.match(prompt,/Legenda local: um cachorro no parque/);
assert.match(prompt,/pode conter erros/);


assert.equal(BACHCognition.isMediaQuestion("O que foi dito nesse áudio?", "audio"),true,"perguntas sobre fala precisam recuperar a transcrição do áudio");
assert.equal(BACHCognition.isMediaQuestion("Qual é o assunto principal?", "audio"),true,"perguntas de assunto devem usar a transcrição ativa");
assert.equal(BACHCognition.isMediaQuestion("Qual é a capital da França?", "audio"),false,"uma pergunta independente não deve ser confundida com o áudio");
assert.equal(BACHCognition.isMediaQuestion("Descreva essa imagem", "imagem"),true,"perguntas referenciais devem recuperar a evidência visual");
assert.equal(BACHCognition.isMediaQuestion("Quais objetos aparecem na foto?", "imagem"),true,"perguntas sobre objetos devem recuperar a detecção visual");
assert.equal(BACHCognition.isMediaQuestion("Qual é a capital da França?", "imagem"),false,"perguntas independentes não devem ser desviadas para a imagem");
assert.equal(BACHCognition.isMediaQuestion("x".repeat(501), "audio"),false,"perguntas excessivamente longas não devem entrar no roteador de mídia");

assert.equal(BACHCognition.isInstructionTunedManifest({
 architecture:"BACHGPT-byte-bpe-decoder-v1",
 trained_from_scratch:true
}),false,"checkpoint-base não pode ser tratado como chat ajustado");
assert.equal(BACHCognition.isInstructionTunedManifest({
 architecture:"BACHGPT-byte-bpe-chat-v2",
 initialized_from_pretrained:true,
 training_objective:"assistant-only next-token loss with explicit EOS target",
 tokenizer_type:"byte-bpe-v2",vocab_size:257,eos_token_id:256
}),false,"fine-tuning sem gate e revisão humana não pode entrar no chat");
assert.equal(BACHCognition.isInstructionTunedManifest({
 architecture:"BACHGPT-byte-bpe-chat-v2",
 initialized_from_pretrained:true,
 training_objective:"assistant-only next-token loss with explicit EOS target",
 tokenizer_type:"byte-bpe-v2",vocab_size:257,eos_token_id:256,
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
console.log("BACHCognition: prompt, memória, fontes e bloqueio do checkpoint-base aprovados.");
