/* BACH AI — ponte segura para percepção local. O BACHGPT continua sendo o cérebro. */
const MAX_AUDIO_SECONDS=120;
const SAMPLE_RATE=16000;
function executar(task,payload,onProgress){
  return new Promise((resolve,reject)=>{
    let worker;
    try{worker=new Worker(new URL("./bach_percepcao_worker.js?v=2",import.meta.url),{type:"module"});}
    catch(error){reject(new Error("Este navegador não conseguiu iniciar o worker local: "+error.message));return;}
    let encerrado=false;
    const finish=(fn,value)=>{if(encerrado)return;encerrado=true;worker.terminate();fn(value);};
    worker.onmessage=event=>{
      const msg=event.data||{};
      if(msg.kind==="progress"){onProgress?.(msg);return;}
      if(msg.kind==="done")finish(resolve,{text:String(msg.text||"").trim(),objects:Array.isArray(msg.objects)?msg.objects:[],task});
      else if(msg.kind==="error")finish(reject,new Error(msg.error||"Falha no modelo local."));
    };
    worker.onerror=event=>finish(reject,new Error(event.message||"Falha no worker de percepção."));
    worker.postMessage({task,...payload},payload.audio instanceof ArrayBuffer?[payload.audio]:[]);
  });
}
async function prepararAudio(file){
  const AudioCtx=globalThis.AudioContext||globalThis.webkitAudioContext;
  if(!AudioCtx)throw new Error("Este navegador não oferece AudioContext para preparar o áudio.");
  const context=new AudioCtx();
  try{
    const buffer=await context.decodeAudioData(await file.arrayBuffer());
    if(!Number.isFinite(buffer.duration)||buffer.duration<=0)throw new Error("Duração de áudio inválida.");
    if(buffer.duration>MAX_AUDIO_SECONDS)throw new Error("Para proteger a memória do iPhone, o limite local atual é 120 segundos por áudio.");
    const channels=[];
    for(let c=0;c<buffer.numberOfChannels;c++)channels.push(buffer.getChannelData(c));
    const mono=new Float32Array(buffer.length);
    for(let i=0;i<mono.length;i++){
      let sum=0;for(const channel of channels)sum+=channel[i]||0;
      mono[i]=sum/channels.length;
    }
    const length=Math.max(1,Math.round(mono.length*SAMPLE_RATE/buffer.sampleRate));
    const resampled=new Float32Array(length);
    const ratio=buffer.sampleRate/SAMPLE_RATE;
    for(let i=0;i<length;i++){
      const pos=i*ratio,left=Math.floor(pos),right=Math.min(left+1,mono.length-1),frac=pos-left;
      resampled[i]=mono[left]*(1-frac)+mono[right]*frac;
    }
    return {audio:resampled.buffer,duration:buffer.duration,sampleRate:SAMPLE_RATE};
  }finally{try{await context.close();}catch{}}
}
async function transcrever(file,options={}){
  if(!(file instanceof Blob))throw new TypeError("Envie um arquivo de áudio válido.");
  const prepared=await prepararAudio(file);
  const result=await executar("transcrever",{audio:prepared.audio},options.onProgress);
  if(!result.text)throw new Error("O modelo local não conseguiu reconhecer fala neste áudio.");
  return {...result,duration:prepared.duration,sampleRate:prepared.sampleRate,engine:"Whisper tiny / ONNX WASM local"};
}
async function descreverImagem(file,options={}){
  if(!(file instanceof Blob)||!String(file.type||"").startsWith("image/"))throw new TypeError("Envie uma imagem válida.");
  if(file.size>25*1024*1024)throw new Error("Imagem maior que o limite de 25 MB.");
  const result=await executar("descrever-imagem",{image:file},options.onProgress);
  if(!result.text)throw new Error("O modelo local não conseguiu gerar uma descrição da imagem.");
  return {...result,engine:"ViT-GPT2 + YOLOS-Tiny / ONNX WASM local",scope:"Legenda e detecção de classes conhecidas; não é VQA nem leitura garantida de detalhes."};
}
export const BACHPercepcao={transcrever,descreverImagem,prepararAudio};
