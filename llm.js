/* BACH AI — Gerenciador do motor generativo próprio.
 * Geração em Web Worker para preservar a interface; sem chamadas a outros modelos.
 */
import { BACHRuntime } from "./bach_runtime.js?v=14";
const K_ENGINE="bach_engine_prefs_v1";
const DEFAULT_CFG={provider:"bach-nativa",key:"",url:"",model:"BACHGPT-ONNX",reasoningDepth:"normal"};
let modelReady=false,modelMode="none",worker=null,sequence=0;
const pending=new Map();
function loadPrefs(){
 try{const raw=JSON.parse(localStorage.getItem(K_ENGINE)||"null");if(raw&&typeof raw==="object"&&!Array.isArray(raw)){const d=["rapido","normal","profundo"].includes(raw.reasoningDepth)?raw.reasoningDepth:"normal";return{...DEFAULT_CFG,reasoningDepth:d};}}catch{}
 return {...DEFAULT_CFG};
}
function savePrefs(patch={}){
 const old=loadPrefs(),depth=["rapido","normal","profundo"].includes(patch.reasoningDepth)?patch.reasoningDepth:old.reasoningDepth;
 const next={...DEFAULT_CFG,reasoningDepth:depth};try{localStorage.setItem(K_ENGINE,JSON.stringify(next));}catch{}return next;
}
function getConfig(){return loadPrefs();}
function hasModel(){return modelReady;}
function label(){const c=loadPrefs();const mode=modelMode==="experimental-base"?"experimental • base pré-treinada":modelMode==="approved-chat"?"conversacional aprovado":(modelReady?"carregado":"aguardando modelo");return "BACHGPT próprio ("+mode+" • "+c.reasoningDepth+")";}
function getWorker(){
 if(typeof Worker==="undefined")return null;
 if(worker)return worker;
 worker=new Worker(new URL("./bach_worker.js?v=10",import.meta.url),{type:"module"});
 worker.onmessage=event=>{
  const msg=event.data||{},job=pending.get(msg.id);if(!job)return;
  if(msg.kind==="token"){job.onToken?.(msg.token);return;}
  if(msg.kind==="metrics"){job.onMetrics?.(msg.metrics);return;}
  pending.delete(msg.id);
  if(msg.kind==="error"){job.reject(new Error(msg.error||"Falha no motor BACH."));return;}
  modelReady=true;
  if(job.experimental===true)modelMode="experimental-base";
  else if(msg.kind==="loaded")modelMode="approved-chat";
  job.resolve(msg.kind==="done"?msg.text:msg.manifest);
 };
 worker.onerror=event=>{
  for(const job of pending.values())job.reject(new Error(event.message||"Worker do BACH falhou."));
  pending.clear();worker?.terminate();worker=null;
 };
 return worker;
}
function request(kind,payload={}){
 const w=getWorker();if(!w)return null;
 const id=++sequence;
 return new Promise((resolve,reject)=>{
  pending.set(id,{resolve,reject,onToken:payload.onToken,onMetrics:payload.onMetrics,experimental:payload.options?.experimental===true||payload.experimental===true});
  const options={...(payload.options||{})};delete options.onToken;delete options.onMetrics;delete options.signal;
  w.postMessage({id,kind,prompt:payload.prompt,options});
 });
}
async function generate(prompt,options={}){
 const cfg=loadPrefs();
 const payload={prompt:String(prompt||""),options:{
  maxNewTokens:options.maxNewTokens||options.max_tokens||96,
  temperature:options.temperature??(cfg.reasoningDepth==="rapido"?0.65:0.8),
  topK:options.topK||40,repetitionPenalty:options.repetitionPenalty??1.12,
  repetitionWindow:options.repetitionWindow??64,baseUrl:options.baseUrl,experimental:options.experimental===true,
  ...(Array.isArray(options.promptSegments)?{promptSegments:options.promptSegments.map(part=>typeof part==="string"?part:{...part})}: {})
 },onToken:options.onToken,onMetrics:options.onMetrics};
 const task=request("generate",payload);
 if(task)return task;
 const result=await BACHRuntime.generate(payload.prompt,{...payload.options,onToken:payload.onToken,onMetrics:payload.onMetrics});
 modelReady=true;if(options.experimental===true)modelMode="experimental-base";return result;
}
async function loadModel(options={}){
 const task=request("load",{options,experimental:options.experimental===true});
 if(task)return task;
 const result=await BACHRuntime.load(options);
 modelReady=true;modelMode=options.experimental===true?"experimental-base":"approved-chat";
 return result.manifest;
}
function performanceStatus(){return {...BACHRuntime.status(),modelMode};}
function getModelMode(){return modelMode;}
export const LLM={getConfig,hasModel,label,generate,loadModel,savePrefs,performanceStatus,getModelMode};
