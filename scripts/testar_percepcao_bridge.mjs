import { strict as assert } from "node:assert";
import { BACHPercepcao } from "../bach_percepcao.js";

let closed=false;
globalThis.createImageBitmap=async()=>({width:2,height:1,close(){closed=true;}});
globalThis.OffscreenCanvas=class{
 constructor(width,height){this.width=width;this.height=height;}
 getContext(){return{
  drawImage(){},
  getImageData(){return{data:new Uint8ClampedArray([255,0,0,255,0,0,255,255])};}
 };}
};
const image=new Blob(["pixels"],{type:"image/png"});
const visual=await BACHPercepcao.analisarImagem(image);
assert.match(visual.summary,/2 × 1 px/);
assert.deepEqual(visual.averageRgb,{r:128,g:0,b:128});
assert.equal(visual.objects.length,0);
assert.match(visual.scope,/não identifica objetos/);
assert.equal(visual.engine,"BACH • análise determinística de pixels");
assert.equal(closed,true,"bitmap deve ser liberado após a análise");

const samples=Float32Array.from([0,0.5,0,-0.5,0,0.25,0,-0.25]);
const audioBuffer={duration:1,sampleRate:8,numberOfChannels:1,length:samples.length,getChannelData:()=>samples};
globalThis.AudioContext=class{
 async decodeAudioData(){return audioBuffer;}
 async close(){}
};
const audio=new Blob(["audio"],{type:"audio/wav"});
const acoustic=await BACHPercepcao.analisarAudio(audio);
assert.equal(acoustic.duration,1);
assert.equal(acoustic.channels,1);
assert.match(acoustic.scope,/não reconhece fala/);
assert.match(acoustic.summary,/RMS/);
await assert.rejects(()=>BACHPercepcao.transcrever(audio),error=>
 error?.code==="BACH_ASR_NOT_READY"&&/ainda não foi treinado e aprovado/.test(error.message));
await assert.rejects(()=>BACHPercepcao.analisarImagem(new Blob(["x"],{type:"text/plain"})),/imagem válida/);
await assert.rejects(()=>BACHPercepcao.analisarAudio(new Blob(["x"],{type:"text/plain"})),/áudio válido/);
delete globalThis.createImageBitmap;delete globalThis.OffscreenCanvas;delete globalThis.AudioContext;
console.log("BACHPercepcao: medições determinísticas locais e bloqueio transparente de ASR não treinado.");
