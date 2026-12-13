import { strict as assert } from "node:assert";
import { BACHPercepcao } from "../bach_percepcao.js";

const workers=[];
class FakeWorker {
 constructor(url,options){this.url=String(url);this.options=options;this.terminated=false;workers.push(this);}
 postMessage(message,transfer=[]){
  this.message=message;this.transfer=transfer;
  queueMicrotask(()=>this.onmessage?.({data:{
   kind:"done",task:message.task,
   text:message.task==="transcrever"?"A BACH recebeu a transcrição de teste.":"Legenda local: uma bicicleta na rua. Objetos detectados: bicicleta.",
   objects:message.task==="descrever-imagem"?[{label:"bicycle",score:0.91,box:{xmin:2,ymin:3,xmax:90,ymax:80}}]:[]
  }}));
 }
 terminate(){this.terminated=true;}
}
globalThis.Worker=FakeWorker;
globalThis.AudioContext=class {
 async decodeAudioData(){
  const channel=new Float32Array(48000).fill(0.1);
  return {duration:1,sampleRate:48000,length:channel.length,numberOfChannels:1,getChannelData:()=>channel};
 }
 async close(){}
};

const audio=new Blob(["audio fake"],{type:"audio/wav"});
const transcript=await BACHPercepcao.transcrever(audio);
assert.equal(transcript.text,"A BACH recebeu a transcrição de teste.");
assert.equal(transcript.sampleRate,16000);
assert.equal(transcript.engine,"Whisper tiny / ONNX WASM local");
assert.equal(workers[0].message.task,"transcrever");
assert.ok(workers[0].message.audio instanceof ArrayBuffer);
assert.equal(workers[0].message.audio.byteLength,16000*4);
assert.equal(workers[0].terminated,true,"o worker deve ser encerrado após concluir a transcrição");

const picture=new Blob(["png fake"],{type:"image/png"});
const visual=await BACHPercepcao.descreverImagem(picture);
assert.match(visual.text,/bicicleta/);
assert.equal(visual.objects[0].label,"bicycle");
assert.equal(visual.engine,"ViT-GPT2 + YOLOS-Tiny / ONNX WASM local");
assert.match(visual.scope,/não é VQA/);
assert.equal(workers[1].message.task,"descrever-imagem");
assert.equal(workers[1].message.image,picture);
assert.equal(workers[1].terminated,true,"o worker deve ser encerrado após concluir a análise visual");

await assert.rejects(()=>BACHPercepcao.descreverImagem(new Blob(["x"],{type:"text/plain"})),/imagem válida/);
await assert.rejects(()=>BACHPercepcao.transcrever("não é um Blob"),/arquivo de áudio válido/);
console.log("BACHPercepcao: ponte de áudio, imagem, normalização de evidências e encerramento de workers aprovados (worker simulado).");
