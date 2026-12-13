/* BACH AI — Gerenciador do motor generativo próprio.
 * Geração em Web Worker para preservar a interface; sem chamadas a outros modelos.
 */
import { BACHRuntime } from "./bach_runtime.js?v=2";
const K_ENGINE="bach_engine_prefs_v1";
const DEFAULT_CFG={provider:"bach-nativa",key:"",url:"",model:"BACHGPT-ONNX",reasoningDepth:"normal"};
let modelReady=false,worker=null,sequence=0;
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
function label(){const c=loadPrefs();return "BACHGPT próprio ("+(modelReady?"carregado":"aguardando modelo")+" • "+c.reasoningDepth+")";}
function getWorker(){
 if(typeof Worker==="undefined")return null;
 if(worker)return worker;
 worker=new Worker(new URL("./bach_worker.js",import.meta.url),{type:"module"});
 worker.onmessage=event=>{
  const msg=event.data||{},job=pending.get(msg.id);if(!job)return;
  if(msg.kind==="token"){job.onToken?.(msg.token);return;}
  pending.delete(msg.id);
  if(msg.kind==="error"){job.reject(new Error(msg.error||"Falha no motor BACH."));return;}
  modelReady=true;job.resolve(msg.kind==="done"?msg.text:msg.manifest);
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
  pending.set(id,{resolve,reject,onToken:payload.onToken});
  const options={...(payload.options||{})};delete options.onToken;delete options.signal;
  w.postMessage({id,kind,prompt:payload.prompt,options});
 });
}
function command(raw){
 const t=String(raw||"").trim();
 if(!/^\/(ia|chave|modelo)(?:\s+|$)/i.test(t))return null;
 const arg=t.replace(/^\/(ia|chave|modelo)\s*/i,"").trim().toLowerCase();
 if(/^\/chave\b/i.test(t))return{handled:true,secret:true,text:"🧠 A BACH usa o motor próprio; não precisa de chave de outra IA."};
 if(/^(rapido|rápido|normal|profundo)$/.test(arg)){const depth=arg.replace("á","a");savePrefs({reasoningDepth:depth});return{handled:true,secret:false,text:"⚙️ Profundidade ajustada para **"+depth+"**."};}
 const c=loadPrefs();
 return{handled:true,secret:false,text:"🧠 **Motor generativo BACH**\n• Arquitetura: Transformer decoder-only treinado do zero.\n• Execução: ONNX Runtime Web em Web Worker (WASM/CPU no Safari).\n• Modelo: "+(modelReady?"carregado":"aguardando checkpoint treinado/exportado")+".\n• Profundidade: "+c.reasoningDepth+".\n\nSem pesos válidos, não invento que a geração está ativa."};
}
async function generate(prompt,options={}){
 const cfg=loadPrefs();
 const payload={prompt:String(prompt||""),options:{
  maxNewTokens:options.maxNewTokens||options.max_tokens||96,
  temperature:options.temperature??(cfg.reasoningDepth==="rapido"?0.65:0.8),
  topK:options.topK||40,baseUrl:options.baseUrl
 },onToken:options.onToken};
 const task=request("generate",payload);
 if(task)return task;
 const result=await BACHRuntime.generate(payload.prompt,{...payload.options,onToken:payload.onToken});
 modelReady=true;return result;
}
async function loadModel(options={}){
 const task=request("load",{options});
 if(task)return task;
 const result=await BACHRuntime.load(options);modelReady=true;return result.manifest;
}
export const LLM={getConfig,hasModel,label,command,generate,loadModel,savePrefs};
