/* BACH AI — percepção local em Web Worker.
 * Áudio/imagem do usuário não são enviados a APIs: somente os pesos públicos
 * e fixados por revisão são baixados na primeira utilização.
 */
const LIB="https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2";
const MODELS={
 audio:{id:"Xenova/whisper-tiny",revision:"5332fcc35e32a33b86612b9a57a89be7906102b1"},
 caption:{id:"Xenova/vit-gpt2-image-captioning",revision:"077550ae0729f9af280c9d885ea9b0380fc8e815"},
 detection:{id:"Xenova/yolos-tiny",revision:"e2f9c7673f0fa61849efe2b56a0d7774779ebb9d"}
};
let runtimePromise=null;
async function runtime(){
 if(!runtimePromise)runtimePromise=import(LIB).then(({pipeline,env})=>{
  env.useBrowserCache=true;env.useWasmCache=true;env.cacheKey="bach-percepcao-v2";
  env.backends.onnx.wasm.numThreads=1;
  return pipeline;
 }).catch(e=>{runtimePromise=null;throw e;});
 return runtimePromise;
}
function progresso(task,data){
 self.postMessage({kind:"progress",task,progress:data?.progress??null,status:data?.status||"carregando",file:data?.file||""});
}
async function carregar(pipeline,model,task,dtype){
 return pipeline(task,model.id,{revision:model.revision,dtype,device:"wasm",progress_callback:data=>progresso(task,data)});
}
self.onmessage=async event=>{
 const msg=event.data||{},task=msg.task;
 try{
  const pipeline=await runtime();
  if(task==="transcrever"){
   const asr=await carregar(pipeline,MODELS.audio,"automatic-speech-recognition","q8");
   const raw=new Float32Array(msg.audio);
   const result=await asr({raw,sampling_rate:16000},{language:"portuguese",task:"transcribe",chunk_length_s:30,stride_length_s:5});
   await asr.dispose?.();
   self.postMessage({kind:"done",task,text:String(result?.text||"").trim()});
   return;
  }
  if(task==="descrever-imagem"){
   const url=URL.createObjectURL(msg.image);
   let caption="",detections=[];
   try{
    const captioner=await carregar(pipeline,MODELS.caption,"image-to-text","q8");
    const result=await captioner(url,{max_new_tokens:48});
    caption=Array.isArray(result)?result.map(x=>x.generated_text||"").join(" ").trim():String(result?.generated_text||"").trim();
    await captioner.dispose?.();
    const detector=await carregar(pipeline,MODELS.detection,"object-detection","q4");
    detections=await detector(url,{threshold:0.35});
    await detector.dispose?.();
   }finally{URL.revokeObjectURL(url);}
   const objects=(Array.isArray(detections)?detections:[]).slice(0,12).map(x=>({
    label:String(x.label||"objeto"),score:Number(x.score)||0,
    box:{xmin:Number(x.box?.xmin)||0,ymin:Number(x.box?.ymin)||0,xmax:Number(x.box?.xmax)||0,ymax:Number(x.box?.ymax)||0}
   }));
   const objectText=objects.length?objects.map(x=>x.label+" ("+(x.score*100).toFixed(0)+"%; caixa "+[x.box.xmin,x.box.ymin,x.box.xmax,x.box.ymax].join(", ")+")").join("; "):"Nenhum objeto acima do limiar foi detectado.";
   const text="Legenda geral (ViT-GPT2): "+(caption||"não gerada")+
    "\nObjetos detectados (YOLOS-Tiny; rótulos e caixas aproximados): "+objectText;
   self.postMessage({kind:"done",task,text,objects});
   return;
  }
  throw new Error("Tarefa de percepção desconhecida.");
 }catch(error){self.postMessage({kind:"error",task,error:String(error?.message||error)});}
};
