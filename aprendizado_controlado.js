/* BACH AI — fila local de aprendizado supervisionado por aprovação humana.
 * Sugestões nunca alteram pesos automaticamente. Nenhum dado é enviado à nuvem.
 */
const KEY="bach_neural_learning_review_v1";
const MAX=80;
const SECRET=/\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9_]{12,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9_-]{16,}|AIza[0-9A-Za-z_-]{20,}\b/i;
const PRIVATE=/\b(?:saude|doenca|medicamento|remedio|diagnostico|sintoma|gravidez|sexual|senha|password|cartao|cpf|rg|endereco|religiao|partido|eleicao|orientacao sexual|authorization|api[_ -]?key|secret|token)\b/i;
const EMAIL=/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const CPF=/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/;
const PHONE=/\b(?:\+?55\s*)?(?:\(?\d{2}\)?\s*)?9?\d{4}[- ]?\d{4}\b/;
const clean=value=>String(value??"").replace(/[\u0000-\u001F\u007F]/g," ").replace(/\s+/g," ").trim();
const norm=value=>clean(value).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
function safeExample(value){
 const text=clean(value);
 if(text.length<8||text.length>180||text.startsWith("/")||/<[a-z][\s\S]*>/i.test(text))return "";
 if(SECRET.test(text)||PRIVATE.test(norm(text))||EMAIL.test(text)||CPF.test(text)||PHONE.test(text))return "";
 if(/\b(?:meu nome e|me chamo|meu telefone|meu email|meu endereco)\b/i.test(norm(text)))return "";
 return text;
}
function hash(value){
 let h=2166136261;
 for(const char of norm(value)){h^=char.charCodeAt(0);h=Math.imul(h,16777619)>>>0;}
 return h.toString(16).padStart(8,"0");
}
function getStorage(options={}){
 if(Object.hasOwn(options,"storage"))return options.storage;
 try{return globalThis.localStorage;}catch{return null;}
}
function createReviewQueue(options={}){
 const storage=getStorage(options);
 function read(){
  try{
   const value=JSON.parse(storage?.getItem(KEY)||"[]");
   return Array.isArray(value)?value.filter(item=>item&&/^[a-f0-9]{8}$/.test(item.id)&&typeof item.text==="string"&&typeof item.intent==="string").slice(-MAX):[];
  }catch{return [];}
 }
 function write(items){
  if(!storage||typeof storage.setItem!=="function")return false;
  try{storage.setItem(KEY,JSON.stringify(items.slice(-MAX)));return true;}catch{return false;}
 }
 function propose(text,intent,allowedIntents){
  const example=safeExample(text),label=String(intent||"").trim();
  if(!example||!label||!Array.isArray(allowedIntents)||!allowedIntents.includes(label))return {ok:false,reason:"invalid_or_sensitive"};
  const id=hash(norm(example)+"|"+label),items=read(),existing=items.find(item=>item.id===id);
  const now=typeof options.now==="function"?Number(options.now())||Date.now():Date.now();
  if(existing){
   existing.signals=Math.min(99,(Number(existing.signals)||1)+1);
   existing.lastSeenAt=now;
   if(!write(items))return {ok:false,reason:"storage_unavailable"};
   return {ok:true,id,signals:existing.signals,duplicate:true};
  }
  items.push({id,text:example,intent:label,signals:1,createdAt:now,lastSeenAt:now});
  if(!write(items))return {ok:false,reason:"storage_unavailable"};
  return {ok:true,id,signals:1,duplicate:false};
 }
 function list(){return read().map(item=>({...item}));}
 function remove(id){
  const items=read(),next=items.filter(item=>item.id!==String(id||""));
  const removed=items.length-next.length;
  return {removed,ok:removed>0&&write(next)};
 }
 function approve(id,apply){
  if(typeof apply!=="function")return {ok:false,reason:"apply_callback_required"};
  const items=read(),item=items.find(entry=>entry.id===String(id||""));
  if(!item)return {ok:false,reason:"not_found"};
  const next=items.filter(entry=>entry.id!==item.id);
  if(!write(next))return {ok:false,reason:"storage_unavailable"};
  let applied=false;
  try{applied=apply(item.text,item.intent)===true;}catch{
   write(items);return {ok:false,reason:"apply_failed"};
  }
  if(!applied){write(items);return {ok:false,reason:"apply_rejected"};}
  return {ok:true,item:{...item}};
 }
 function reject(id){return remove(id);}
 function clear(){if(!storage||typeof storage.removeItem!=="function")return false;try{storage.removeItem(KEY);return true;}catch{return false;}}
 return {propose,list,approve,reject,clear};
}
export {createReviewQueue,safeExample};
export const AprendizadoControlado={createReviewQueue,safeExample};
