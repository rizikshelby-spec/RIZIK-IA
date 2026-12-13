/* BACH AI — Gerenciador do motor generativo próprio.
 * O runtime executa somente pesos treinados pela BACH; não chama outro modelo.
 */
import { BACHRuntime } from "./bach_runtime.js";
const K_ENGINE="bach_engine_prefs_v1";
const DEFAULT_CFG={provider:"bach-nativa",key:"",url:"",model:"BACHGPT-ONNX",reasoningDepth:"normal"};
let modelReady=false;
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
function command(raw){
 const t=String(raw||"").trim();
 if(!/^\/(ia|chave|modelo)(?:\s+|$)/i.test(t))return null;
 const arg=t.replace(/^\/(ia|chave|modelo)\s*/i,"").trim().toLowerCase();
 if(/^\/chave\b/i.test(t))return{handled:true,secret:true,text:"🧠 A BACH usa o motor próprio; não precisa de chave de outra IA."};
 if(/^(rapido|rápido|normal|profundo)$/.test(arg)){const depth=arg.replace("á","a");savePrefs({reasoningDepth:depth});return{handled:true,secret:false,text:"⚙️ Profundidade ajustada para **"+depth+"**."};}
 const c=loadPrefs();
 return{handled:true,secret:false,text:"🧠 **Motor generativo BACH**\n• Arquitetura: Transformer decoder-only treinado do zero.\n• Runtime: ONNX Runtime Web com execução WASM local.\n• Modelo treinado: "+(modelReady?"carregado":"ainda não detectado")+".\n• Profundidade: "+c.reasoningDepth+".\n\nSem checkpoint válido, não invento que a geração está ativa."};
}
async function generate(prompt,options={}){
 const cfg=loadPrefs();
 const result=await BACHRuntime.generate(String(prompt||""),{
  maxNewTokens:options.maxNewTokens||options.max_tokens||180,
  temperature:options.temperature??(cfg.reasoningDepth==="rapido"?0.65:0.8),
  topK:options.topK||40,onToken:options.onToken,signal:options.signal,baseUrl:options.baseUrl
 });
 modelReady=true;return result;
}
async function loadModel(options={}){const result=await BACHRuntime.load(options);modelReady=true;return result.manifest;}
export const LLM={getConfig,hasModel,label,command,generate,loadModel,savePrefs};
