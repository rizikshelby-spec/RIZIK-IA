import { createByteBPETokenizer } from "./tokenizador_bpe.js?v=1";
/* BACH AI — runtime local do Transformer próprio.
 * Inferência ONNX no navegador; não consulta serviços de IA.
 * iOS/Safari usa WASM CPU porque ONNX Runtime Web não lista WebGPU para Safari iOS.
 */
const ORT_VERSION = "1.23.2";
const ORT_CDN = `https://cdn.jsdelivr.net/npm/onnxruntime-web@${ORT_VERSION}/dist/`;
let ortPromise = null;
let sessionPromise = null;
let tokenizerPromise = null;
let manifestPromise = null;

async function getOrt() {
  if (!ortPromise) ortPromise = import(`https://cdn.jsdelivr.net/npm/onnxruntime-web@${ORT_VERSION}/dist/ort.min.mjs`).then(mod => {
    const ort = mod.default || mod;
    ort.env.wasm.wasmPaths = ORT_CDN;
    // Multithread WASM só é liberado quando o navegador confirma isolamento.
    // Em GitHub Pages/Safari comum, mantém uma thread para evitar falha de SharedArrayBuffer.
    ort.env.wasm.numThreads = self.crossOriginIsolated ? 0 : 1;
    ort.env.wasm.proxy = false;
    return ort;
  }).catch(error=>{ortPromise=null;throw error;});
  return ortPromise;
}
function baseUrl(value) {
  const root=typeof document!=="undefined"?document.baseURI:self.location.href;
  return new URL(value || "./artifacts/bach-core/", root);
}
async function loadManifest(base) {
  if (!manifestPromise) manifestPromise = fetch(new URL("manifest.json",base),{cache:"no-cache"}).then(r=>{
    if(!r.ok) throw new Error("Manifesto do modelo não encontrado. O BACH ainda não foi treinado/exportado.");
    return r.json();
  }).catch(error=>{manifestPromise=null;throw error;});
  return manifestPromise;
}
async function loadTokenizer(base, manifest) {
  if (!tokenizerPromise) tokenizerPromise = fetch(new URL(manifest.tokenizer_file || "tokenizer.json",base)).then(r=>{
    if(!r.ok) throw new Error("Tokenizer do BACH não encontrado.");
    return r.json();
  }).then(obj=>{
    if(obj.type==="byte-bpe-v1") return createByteBPETokenizer(obj);
    if(!Array.isArray(obj.itos)||!obj.itos.length) throw new Error("Tokenizer legado inválido.");
    const map=new Map(obj.itos.map((ch,i)=>[ch,i]));
    return {type:"char-v1",vocabSize:obj.itos.length,encode:s=>Array.from(String(s),ch=>map.has(ch)?map.get(ch):0),
      decode:ids=>Array.from(ids,id=>id>0&&id<obj.itos.length?obj.itos[id]:"").join(""),
      decodeToken:id=>id>0&&id<obj.itos.length?obj.itos[id]:"",flush:()=>""};
  }).catch(error=>{tokenizerPromise=null;throw error;});
  return tokenizerPromise;
}
async function load(options={}) {
  const base=baseUrl(options.baseUrl);
  const manifest=await loadManifest(base);
  if(!["onnx-static-context-v1","onnx-dynamic-context-v1","onnx-kv-cache-v1"].includes(manifest.runtime_format)||!manifest.onnx_file) throw new Error("Checkpoint ainda não foi exportado para ONNX.");
  if(!sessionPromise) sessionPromise=(async()=>{
    const ort=await getOrt();
    return ort.InferenceSession.create(new URL(manifest.onnx_file,base).href,{
      executionProviders:["wasm"],
      graphOptimizationLevel:"all"
    });
  })().catch(error=>{sessionPromise=null;throw error;});
  const [session,tokenizer]=await Promise.all([sessionPromise,loadTokenizer(base,manifest)]);
  return {session,tokenizer,manifest,ort:await getOrt()};
}
function sample(logits,temperature=0.8,topK=40){
  const t=Math.max(0.05,Number(temperature)||0.8);
  const values=Array.from(logits, v=>v/t);
  const ranked=values.map((v,i)=>[v,i]).sort((a,b)=>b[0]-a[0]).slice(0,Math.max(1,Math.min(Number(topK)||40,values.length)));
  const max=ranked[0][0],weights=ranked.map(([v])=>Math.exp(v-max)),sum=weights.reduce((a,b)=>a+b,0);
  let pick=Math.random()*sum;
  for(let i=0;i<ranked.length;i++){pick-=weights[i];if(pick<=0)return ranked[i][1];}
  return ranked[0][1];
}
let lastMetrics={};
async function generate(prompt,options={}){
  const {session,tokenizer,manifest,ort}=await load(options);
  const context=Number(manifest.context)||256;
  const requested=Math.max(1,Math.min(512,Number(options.maxNewTokens)||160));
  let ids=tokenizer.encode(prompt).slice(-context);
  if(!ids.length)ids=[0];
  const kv=manifest.runtime_format==="onnx-kv-cache-v1";
  const maxNew=kv?Math.min(requested,Math.max(1,context-ids.length)):requested;
  const layers=Number(manifest.kv_cache_layers)||0;
  let cache=[],generated=[];
  const decoder=new TextDecoder();
  const startedAt=performance.now();let firstTokenMs=null,totalInferenceMs=0;
  for(let step=0;step<maxNew;step++){
    const inputIds=kv?(step===0?ids:[ids[ids.length-1]]):ids.slice(-context);
    const feed={input_ids:new ort.Tensor("int64",BigInt64Array.from(inputIds,x=>BigInt(x)),[1,inputIds.length])};
    if(kv)for(let i=0;i<layers;i++){
      const emptyShape=[1,Number(manifest.kv_cache_heads),0,Number(manifest.kv_cache_head_dim)];
      feed[`past_key_${i}`]=cache[i]?cache[i][0]:new ort.Tensor("float32",new Float32Array(0),emptyShape);
      feed[`past_value_${i}`]=cache[i]?cache[i][1]:new ort.Tensor("float32",new Float32Array(0),emptyShape);
    }
    const tick=performance.now();
    const result=await session.run(feed);
    totalInferenceMs+=performance.now()-tick;
    const vocab=Number(manifest.vocab_size)||tokenizer.vocabSize;
    const offset=(inputIds.length-1)*vocab;
    const next=sample(result.logits.data.slice(offset,offset+vocab),options.temperature,options.topK);
    if(kv){
      cache=[];
      for(let i=0;i<layers;i++)cache.push([result[`present_key_${i}`],result[`present_value_${i}`]]);
    }
    ids.push(next);generated.push(next);
    if(firstTokenMs===null)firstTokenMs=performance.now()-startedAt;
    if(options.onToken)options.onToken(tokenizer.decodeToken(next,decoder));
    if(options.signal?.aborted)break;
  }
  if(options.onToken){const tail=tokenizer.flush(decoder);if(tail)options.onToken(tail);}
  const elapsedMs=performance.now()-startedAt;
  lastMetrics={generatedTokens:generated.length,elapsedMs,inferenceMs:totalInferenceMs,firstTokenMs,
    tokensPerSecond:generated.length/(elapsedMs/1000||1),averageInferenceMs:generated.length?totalInferenceMs/generated.length:0,
    contextUsed:Math.min(tokenizer.encode(prompt).length,context),runtimeFormat:manifest.runtime_format,
    kvCache:kv,wasmThreads:self.crossOriginIsolated?"auto":"1"};
  options.onMetrics?.(lastMetrics);
  return tokenizer.decode(generated);
}
function status(){return {engine:"BACHGPT/ONNX",runtime:"ONNX Runtime Web",backend:"WASM CPU",loaded:!!sessionPromise,...lastMetrics};}
export const BACHRuntime={load,generate,status};
