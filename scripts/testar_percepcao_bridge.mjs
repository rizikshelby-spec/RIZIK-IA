import { strict as assert } from "node:assert";
import { BACHPercepcao } from "../bach_percepcao.js";

const workers=[];
class FakeWorker {
 constructor(url,options){this.url=String(url);this.options=options;this.terminated=false;workers.push(this);}
 postMessage(message,transfer=[]){
  this.message=message;this.transfer=transfer;
  queueMicrotask(()=>this.onmessage?.({data:{
   kind:"done",task:message.task,
   text:"Legenda local: uma bicicleta na rua. Objetos detectados: bicicleta.",
   objects:[{label:"bicycle",score:0.91,box:{xmin:2,ymin:3,xmax:90,ymax:80}}]
  }}));
 }
 terminate(){this.terminated=true;}
}
globalThis.Worker=FakeWorker;

const picture=new Blob(["png fake"],{type:"image/png"});
const visual=await BACHPercepcao.descreverImagem(picture);
assert.match(visual.text,/bicicleta/);
assert.equal(visual.objects[0].label,"bicycle");
assert.equal(visual.engine,"ViT-GPT2 + YOLOS-Tiny / ONNX WASM local");
assert.match(visual.scope,/não é VQA/);
assert.equal(workers[0].message.task,"descrever-imagem");
assert.equal(workers[0].message.image,picture);
assert.equal(workers[0].terminated,true,"o worker deve ser encerrado após concluir a análise visual");

await assert.rejects(()=>BACHPercepcao.descreverImagem(new Blob(["x"],{type:"text/plain"})),/imagem válida/);
console.log("BACHPercepcao: ponte de imagem, normalização de evidências e encerramento de worker aprovados (worker simulado).");
