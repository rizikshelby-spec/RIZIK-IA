/* BACH AI — Percepção local em Web Worker.
 * O áudio e a imagem permanecem no dispositivo. Somente os pesos dos modelos
 * são baixados na primeira execução e armazenados no cache do navegador.
 */
const LIB="https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2";
let runtimePromise=null;
async function runtime(){
  if(!runtimePromise)runtimePromise=import(LIB).then(({pipeline,env})=>{
    env.useBrowserCache=true;
    env.useWasmCache=true;
    env.cacheKey="bach-percepcao-v1";
    env.backends.onnx.wasm.numThreads=1;
    return pipeline;
  }).catch(e=>{runtimePromise=null;throw e;});
  return runtimePromise;
}
function progresso(task,data){
  self.postMessage({kind:"progress",task,progress:data?.progress??null,status:data?.status||"carregando",file:data?.file||""});
}
self.onmessage=async event=>{
  const msg=event.data||{};
  const task=msg.task;
  try{
    const pipeline=await runtime();
    if(task==="transcrever"){
      const asr=await pipeline("automatic-speech-recognition","Xenova/whisper-tiny",{
        dtype:"q8",device:"wasm",
        progress_callback:data=>progresso(task,data)
      });
      const raw=new Float32Array(msg.audio);
      const result=await asr({raw,sampling_rate:16000},{
        language:"portuguese",task:"transcribe",chunk_length_s:30,stride_length_s:5
      });
      self.postMessage({kind:"done",task,text:String(result?.text||"").trim()});
      return;
    }
    if(task==="descrever-imagem"){
      const captioner=await pipeline("image-to-text","Xenova/vit-gpt2-image-captioning",{
        dtype:"q8",device:"wasm",
        progress_callback:data=>progresso(task,data)
      });
      const url=URL.createObjectURL(msg.image);
      try{
        const result=await captioner(url,{max_new_tokens:48});
        const text=Array.isArray(result)?result.map(x=>x.generated_text||"").join(" ").trim():String(result?.generated_text||"").trim();
        self.postMessage({kind:"done",task,text});
      }finally{URL.revokeObjectURL(url);}
      return;
    }
    throw new Error("Tarefa de percepção desconhecida.");
  }catch(error){
    self.postMessage({kind:"error",task,error:String(error?.message||error)});
  }
};
