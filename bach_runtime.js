import { createByteBPETokenizer } from "./tokenizador_bpe.js?v=2";
/* BACH AI — runtime local do Transformer próprio.
 * Inferência ONNX no navegador; não consulta serviços de IA.
 * iOS/Safari usa WASM CPU porque ONNX Runtime Web não lista WebGPU para Safari iOS.
 */
const ORT_VERSION = "1.23.2";
const ORT_CDN = `https://cdn.jsdelivr.net/npm/onnxruntime-web@${ORT_VERSION}/dist/`;
let ortPromise = null;
// Caches isolados por URL: carregar o checkpoint-base nunca pode contaminar o candidato aprovado.
const sessionPromises = new Map();
const tokenizerPromises = new Map();
const manifestPromises = new Map();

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
export function resolveBaseUrl(value,root) {
  return new URL(value || "./artifacts/bach-core/",root);
}
function baseUrl(value) {
  // Em um Web Worker, self.location.href aponta para bach_worker.js (não para a página).
  // Resolver "./artifacts/..." diretamente contra esse arquivo gera /bach_worker.js/artifacts/.
  // Usa sempre o diretório do worker, preservando subpastas do GitHub Pages.
  const root=typeof document!=="undefined"
    ? document.baseURI
    : new URL("./",self.location.href).href;
  return resolveBaseUrl(value,root);
}
async function loadManifest(base) {
  const url=new URL("manifest.json",base).href;
  if(!manifestPromises.has(url)) manifestPromises.set(url,fetch(url,{cache:"no-cache"}).then(r=>{
    if(!r.ok) throw new Error("Manifesto do BACH não encontrado. O modelo ainda não foi publicado.");
    return r.json();
  }).catch(error=>{manifestPromises.delete(url);throw error;}));
  return manifestPromises.get(url);
}
async function loadTokenizer(base, manifest) {
  const url=new URL(manifest.tokenizer_file || "tokenizer.json",base).href;
  if(!tokenizerPromises.has(url)) tokenizerPromises.set(url,fetch(url,{cache:"no-cache"}).then(r=>{
    if(!r.ok) throw new Error("Tokenizer do BACH não encontrado.");
    return r.json();
  }).then(obj=>{
    if(obj.type==="byte-bpe-v1"||obj.type==="byte-bpe-v2") return createByteBPETokenizer(obj);
    if(!Array.isArray(obj.itos)||!obj.itos.length) throw new Error("Tokenizer legado inválido.");
    const map=new Map(obj.itos.map((ch,i)=>[ch,i]));
    return {type:"char-v1",vocabSize:obj.itos.length,encode:s=>Array.from(String(s),ch=>map.has(ch)?map.get(ch):0),
      decode:ids=>Array.from(ids,id=>id>0&&id<obj.itos.length?obj.itos[id]:"").join(""),
      decodeToken:id=>id>0&&id<obj.itos.length?obj.itos[id]:"",flush:()=>""};
  }).catch(error=>{tokenizerPromises.delete(url);throw error;}));
  return tokenizerPromises.get(url);
}
function validateManifest(manifest){
  if(!manifest||typeof manifest!=="object"||Array.isArray(manifest))throw new Error("Manifesto do BACH inválido.");
  if(!["onnx-static-context-v1","onnx-dynamic-context-v1","onnx-kv-cache-v1"].includes(manifest.runtime_format)||typeof manifest.onnx_file!=="string"||!manifest.onnx_file.trim())throw new Error("Checkpoint ainda não foi exportado para ONNX.");
  if(manifest.export_verified!==true||manifest.export_verification?.status!=="passed"||manifest.export_verification?.method!=="onnxruntime-vs-pytorch")throw new Error("Modelo bloqueado: a exportação ONNX ainda não possui verificação numérica PyTorch/ONNX aprovada.");
  const positiveInt=(value)=>Number.isSafeInteger(Number(value))&&Number(value)>0;
  if(!positiveInt(manifest.context)||!positiveInt(manifest.vocab_size))throw new Error("Manifesto inválido: contexto ou vocabulário ausente.");
  if(manifest.runtime_format==="onnx-kv-cache-v1"){
    for(const key of ["kv_cache_layers","kv_cache_heads","kv_cache_head_dim"])if(!positiveInt(manifest[key]))throw new Error("Manifesto KV Cache inválido: "+key+".");
    if(Number(manifest.kv_cache_heads)*Number(manifest.kv_cache_head_dim)>16384)throw new Error("Dimensão KV Cache fora do limite seguro.");
  }
  if(manifest.tokenizer_type==="byte-bpe-v2"&&
     (!Number.isSafeInteger(manifest.eos_token_id)||manifest.eos_token_id<0||manifest.eos_token_id>=Number(manifest.vocab_size)))
    throw new Error("Manifesto BPE v2 inválido: token EOS fora do vocabulário.");
  if(manifest.tokenizer_type==="byte-bpe-v1"&&manifest.eos_token_id!=null)
    throw new Error("Manifesto BPE v1 não pode declarar token EOS.");
}
async function load(options={}) {
  const base=baseUrl(options.baseUrl);
  const manifest=await loadManifest(base);
  validateManifest(manifest);
  const modelUrl=new URL(manifest.onnx_file,base).href;
  if(!sessionPromises.has(modelUrl)) sessionPromises.set(modelUrl,(async()=>{
    const ort=await getOrt();
    return ort.InferenceSession.create(modelUrl,{
      executionProviders:["wasm"],
      graphOptimizationLevel:"all"
    });
  })().catch(error=>{sessionPromises.delete(modelUrl);throw error;}));
  const [session,tokenizer]=await Promise.all([sessionPromises.get(modelUrl),loadTokenizer(base,manifest)]);
  if(Number(tokenizer.vocabSize)!==Number(manifest.vocab_size))throw new Error("Vocabulário do tokenizer não corresponde ao manifesto do modelo.");
  if(Number(tokenizer.eosTokenId??-1)!==Number(manifest.eos_token_id??-1))
    throw new Error("Token EOS do tokenizer não corresponde ao manifesto do modelo.");
  return {session,tokenizer,manifest,ort:await getOrt()};
}
function sample(logits,temperature=0.8,topK=40){
  const t=Math.max(0.05,Number(temperature)||0.8);
  const limit=Math.max(1,Math.min(Number(topK)||40,logits.length));
  // Min-heap: mantém somente os K melhores logits, evitando ordenar todo o vocabulário
  // a cada token. Memória O(K) e custo O(V log K), em vez de O(V log V).
  const heap=[];
  const worse=(a,b)=>a.score<b.score||(a.score===b.score&&a.id>b.id);
  const siftUp=index=>{
    let i=index;
    while(i>0){const p=(i-1)>>1;if(!worse(heap[i],heap[p]))break;
      [heap[i],heap[p]]=[heap[p],heap[i]];i=p;}
  };
  const siftDown=index=>{
    let i=index;
    for(;;){let w=i,left=i*2+1,right=left+1;
      if(left<heap.length&&worse(heap[left],heap[w]))w=left;
      if(right<heap.length&&worse(heap[right],heap[w]))w=right;
      if(w===i)break;[heap[i],heap[w]]=[heap[w],heap[i]];i=w;}
  };
  for(let id=0;id<logits.length;id++){
    const score=Number(logits[id])/t;
    if(!Number.isFinite(score))continue;
    const item={score,id};
    if(heap.length<limit){heap.push(item);siftUp(heap.length-1);}
    else if(worse(heap[0],item)){heap[0]=item;siftDown(0);}
  }
  if(!heap.length)return 0;
  heap.sort((a,b)=>b.score-a.score||a.id-b.id);
  const max=heap[0].score,weights=heap.map(x=>Math.exp(x.score-max));
  const sum=weights.reduce((a,b)=>a+b,0);
  let pick=Math.random()*sum;
  for(let i=0;i<heap.length;i++){pick-=weights[i];if(pick<=0)return heap[i].id;}
  return heap[0].id;
}
export function applyRepetitionPenalty(logits, history=[], penalty=1.12){
  const adjusted=logits.slice();
  const factor=Number(penalty);
  if(!Number.isFinite(factor)||factor<=1)return adjusted;
  const seen=new Set();
  for(const token of history){
    const id=Number(token);
    if(!Number.isInteger(id)||id<0||id>=adjusted.length||seen.has(id))continue;
    seen.add(id);
    const value=Number(adjusted[id]);
    if(!Number.isFinite(value))continue;
    adjusted[id]=value<0?value*factor:value/factor;
  }
  return adjusted;
}

let lastMetrics={};
function planContextBudget(promptTokenCount,contextSize,requestedNewTokens,useKvCache=true){
 const context=Math.max(1,Math.floor(Number(contextSize)||256));
 const requested=Math.max(1,Math.min(512,Math.floor(Number(requestedNewTokens)||160)));
 const promptTokens=Math.max(0,Math.floor(Number(promptTokenCount)||0));
 if(!useKvCache){
  const promptBudget=context;
  return {maxNewTokens:requested,promptBudget,promptTruncated:promptTokens>promptBudget,
   omittedPromptTokens:Math.max(0,promptTokens-promptBudget)};
 }
 // Para contextos KV, reduz o teto de saída conforme a entrada cresce.
 // Reserva pelo menos 1/8 do contexto (até 32 tokens) para uma resposta.
 const minimumReply=Math.min(requested,Math.max(1,Math.min(32,Math.floor(context/8))));
 const availableReply=context-Math.min(promptTokens,context-minimumReply);
 const maxNewTokens=Math.min(requested,Math.max(minimumReply,availableReply));
 const promptBudget=Math.max(1,context-maxNewTokens);
 return {maxNewTokens,promptBudget,promptTruncated:promptTokens>promptBudget,
  omittedPromptTokens:Math.max(0,promptTokens-promptBudget)};
}

export function truncatePromptIds(promptIds,promptBudget){
 const ids=Array.from(promptIds||[]);
 const budget=Math.max(1,Math.floor(Number(promptBudget)||1));
 if(ids.length<=budget)return ids;
 const headCount=Math.min(budget,Math.max(1,Math.floor(budget*0.35)));
 const tailCount=budget-headCount;
 return tailCount>0?ids.slice(0,headCount).concat(ids.slice(-tailCount)):ids.slice(0,headCount);
}

export function encodePromptSegments(prompt,segments,tokenizer){
  const raw=String(prompt??"");
  if(!tokenizer||typeof tokenizer.encode!=="function")throw new Error("Tokenizer inválido para codificar o prompt.");
  if(segments===undefined||segments===null)return tokenizer.encode(raw);
  if(!Array.isArray(segments)||segments.some(part=>
    typeof part!=="string"&&(!part||typeof part!=="object"||typeof part.text!=="string"||Object.keys(part).some(key=>!["text","appendEos"].includes(key))||("appendEos" in part&&typeof part.appendEos!=="boolean"))
  ))throw new Error("Segmentos do prompt precisam ser textos ou objetos {text, appendEos}.");
  const joined=segments.map(part=>typeof part==="string"?part:part.text).join("");
  if(joined!==raw)throw new Error("Segmentos do prompt não correspondem ao texto enviado.");
  return segments.flatMap(part=>{
    if(typeof part==="string")return tokenizer.encode(part);
    const ids=tokenizer.encode(part.text);
    if(part.appendEos===true){
      if(!Number.isSafeInteger(tokenizer.eosTokenId))throw new Error("O segmento exige EOS, mas o tokenizer não possui token EOS.");
      ids.push(tokenizer.eosTokenId);
    }
    return ids;
  });
}

async function generate(prompt,options={}){
  const {session,tokenizer,manifest,ort}=await load(options);
  const context=Number(manifest.context)||256;
  const requested=Math.max(1,Math.min(512,Number(options.maxNewTokens)||160));
  const promptIds=encodePromptSegments(prompt,options.promptSegments,tokenizer);
  const promptTokenCount=promptIds.length;
  const kv=manifest.runtime_format==="onnx-kv-cache-v1";
  // Reserva espaço para a resposta ANTES de cortar o prompt. Antes, um prompt
  // maior que o contexto ocupava 256/256 posições e deixava só 1 token de saída.
  const contextPlan=planContextBudget(promptTokenCount,context,requested,kv);
  const maxNew=contextPlan.maxNewTokens;
  const promptBudget=contextPlan.promptBudget;
  const ids=truncatePromptIds(promptIds,promptBudget);
  if(!ids.length)ids=[0];
  const promptTokensUsed=ids.length;
  const promptTruncated=promptTokenCount>promptTokensUsed;
  const layers=Number(manifest.kv_cache_layers)||0;
  const rawPenalty=Number(options.repetitionPenalty??1.12);
  const repetitionPenalty=Number.isFinite(rawPenalty)?Math.max(1,Math.min(2,rawPenalty)):1.12;
  const repetitionWindow=Math.max(8,Math.min(256,Math.floor(Number(options.repetitionWindow)||64)));
  let cache=[],generated=[];
  const decoder=new TextDecoder("utf-8",{fatal:true});
  const startedAt=performance.now();let firstTokenMs=null,totalInferenceMs=0,stopReason="max_tokens";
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
    const logits=result.logits.data;
    const adjustedLogits=applyRepetitionPenalty(
      logits.subarray(offset,offset+vocab),
      generated.slice(-repetitionWindow),
      repetitionPenalty
    );
    const next=sample(adjustedLogits,options.temperature,options.topK);
    if(kv){
      cache=[];
      for(let i=0;i<layers;i++)cache.push([result[`present_key_${i}`],result[`present_value_${i}`]]);
    }
    ids.push(next);generated.push(next);
    if(firstTokenMs===null)firstTokenMs=performance.now()-startedAt;
    const tokenText=tokenizer.decodeToken(next,decoder);
    if(options.onToken&&tokenText)options.onToken(tokenText);
    if(tokenizer.eosTokenId!==null&&next===tokenizer.eosTokenId){stopReason="eos";break;}
    if(options.signal?.aborted){stopReason="aborted";break;}
  }
  if(options.onToken){const tail=tokenizer.flush(decoder);if(tail)options.onToken(tail);}
  const elapsedMs=performance.now()-startedAt;
  lastMetrics={generatedTokens:generated.length,elapsedMs,inferenceMs:totalInferenceMs,firstTokenMs,
    tokensPerSecond:generated.length/(elapsedMs/1000||1),averageInferenceMs:generated.length?totalInferenceMs/generated.length:0,
    contextUsed:ids.length,promptTokenCount,promptTokensUsed,promptTruncated,
    omittedPromptTokens:Math.max(0,promptTokenCount-promptTokensUsed),requestedNewTokens:requested,maxNewTokens:maxNew,
    runtimeFormat:manifest.runtime_format,kvCache:kv,stopReason,eosReached:stopReason==="eos",
    repetitionPenalty,repetitionWindow,
    wasmThreads:self.crossOriginIsolated?"auto":"1"};
  options.onMetrics?.(lastMetrics);
  return tokenizer.decode(generated);
}
function status(){return {engine:"BACHGPT/ONNX",runtime:"ONNX Runtime Web",backend:"WASM CPU",loaded:sessionPromises.size>0,...lastMetrics};}
export const BACHRuntime={load,generate,status,validateManifest,planContextBudget,encodePromptSegments};
