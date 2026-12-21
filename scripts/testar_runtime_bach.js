import { BACHRuntime, applyRepetitionPenalty, resolveBaseUrl, encodePromptWithSpecialEos } from "../bach_runtime.js";

const results=[];
const testEosSentinel=String.fromCharCode(0)+"BACH_INTERNAL_EOS"+String.fromCharCode(0);
async function check(name,fn){try{await fn();results.push({name,ok:true});}catch(e){results.push({name,ok:false,error:String(e)});}}
await check("resolve ONNX assets from the worker directory, not the worker file",async()=>{
  const workerUrl="https://example.github.io/RIZIK-IA/bach_worker.js?v=10";
  const workerDirectory=new URL("./",workerUrl).href;
  const resolved=resolveBaseUrl("./artifacts/bach-core/",workerDirectory);
  if(resolved.href!=="https://example.github.io/RIZIK-IA/artifacts/bach-core/")
    throw new Error("URL resolvida incorretamente: "+resolved.href);
});
await check("insere EOS especial entre turnos assistant sem tokenizar o marcador textual",async()=>{
  const fakeTokenizer={
    eosTokenId:999,
    encode:text=>Array.from(String(text),char=>char.charCodeAt(0))
  };
  const actual=encodePromptWithSpecialEos("pergunta"+testEosSentinel+"resposta"+testEosSentinel+"BACH:",fakeTokenizer);
  const expected=[...fakeTokenizer.encode("pergunta"),999,...fakeTokenizer.encode("resposta"),999,...fakeTokenizer.encode("BACH:")];
  if(actual.length!==expected.length||actual.some((value,index)=>value!==expected[index]))
    throw new Error("EOS não foi inserido na fronteira exata do turno assistant");
});
await check("prompt sem EOS especial mantém tokenização original",async()=>{
  const fakeTokenizer={eosTokenId:999,encode:text=>Array.from(String(text),char=>char.charCodeAt(0))};
  const actual=encodePromptWithSpecialEos("Usuário:\nOlá\nBACH:\n",fakeTokenizer);
  const expected=fakeTokenizer.encode("Usuário:\nOlá\nBACH:\n");
  if(actual.length!==expected.length||actual.some((value,index)=>value!==expected[index]))
    throw new Error("tokenização normal foi alterada");
});
await check("bloqueia sentinel quando tokenizer não possui EOS",async()=>{
  const fakeTokenizer={eosTokenId:null,encode:text=>Array.from(String(text),char=>char.charCodeAt(0))};
  let blocked=false;
  try{encodePromptWithSpecialEos("histórico"+testEosSentinel+"agora",fakeTokenizer);}
  catch(error){blocked=/não possui EOS válido/.test(String(error));}
  if(!blocked)throw new Error("marcador assistant foi aceito sem EOS válido");
});
await check("API exposta",async()=>{
  if(typeof BACHRuntime.load!=="function"||typeof BACHRuntime.generate!=="function")throw new Error("API incompleta");
});
await check("amostragem segura",async()=>{
  // O teste verifica somente a API pública; inferência requer artefato ONNX treinado.
  const s=BACHRuntime.status();
  if(s.engine!=="BACHGPT/ONNX")throw new Error("identidade do motor incorreta");
  if(typeof s.loaded!=="boolean")throw new Error("estado de carregamento não é booleano");
});

await check("penaliza tokens já gerados sem alterar os logits originais",async()=>{
  const logits=new Float32Array([0,2,-2,1]);
  const adjusted=applyRepetitionPenalty(logits,[1,2,1,99],2);
  const expected=[0,1,-4,1];
  if(adjusted.some((value,index)=>value!==expected[index]))throw new Error("penalidade aplicada incorretamente");
  if(logits[1]!==2||logits[2]!==-2)throw new Error("logits originais foram alterados");
});
await check("penalidade unitária mantém logits idênticos",async()=>{
  const logits=new Float32Array([0.5,-1,2]);
  const adjusted=applyRepetitionPenalty(logits,[0,1,2],1);
  if(adjusted.some((value,index)=>value!==logits[index]))throw new Error("penalidade 1 deveria ser neutra");
});
await check("ignora histórico inválido e token fora do vocabulário",async()=>{
  const logits=new Float32Array([1,2]);
  const adjusted=applyRepetitionPenalty(logits,[NaN,-1,99,"x"],1.5);
  if(adjusted.some((value,index)=>value!==logits[index]))throw new Error("histórico inválido alterou logits");
});
await check("bloqueia ONNX sem verificação numérica",async()=>{
  const base={runtime_format:"onnx-kv-cache-v1",onnx_file:"bach_core.onnx",context:256,vocab_size:1024,kv_cache_layers:4,kv_cache_heads:4,kv_cache_head_dim:32};
  let blocked=false;
  try{BACHRuntime.validateManifest({...base,export_verified:false});}catch(error){blocked=/verificação numérica/.test(String(error));}
  if(!blocked)throw new Error("modelo sem verificação foi aceito");
});
await check("aceita somente manifesto com verificação aprovada",async()=>{
  const valid={runtime_format:"onnx-kv-cache-v1",onnx_file:"bach_core.onnx",context:256,vocab_size:1024,kv_cache_layers:4,kv_cache_heads:4,kv_cache_head_dim:32,export_verified:true,export_verification:{status:"passed",method:"onnxruntime-vs-pytorch"}};
  BACHRuntime.validateManifest(valid);
});
await check("aceita o checkpoint-base BPE v1 verificado para inferência experimental",async()=>{
  const base={runtime_format:"onnx-kv-cache-v1",onnx_file:"bach_core.onnx",context:256,vocab_size:1024,
   tokenizer_type:"byte-bpe-v1",trained_from_scratch:true,parameters:957184,
   kv_cache_layers:4,kv_cache_heads:4,kv_cache_head_dim:32,
   export_verified:true,export_verification:{status:"passed",method:"onnxruntime-vs-pytorch"}};
  BACHRuntime.validateManifest(base);
});
await check("valida manifesto BPE v2 com EOS e rejeita EOS fora do vocabulário",async()=>{
  const valid={runtime_format:"onnx-kv-cache-v1",onnx_file:"bach_core.onnx",context:220,vocab_size:2048,
   tokenizer_type:"byte-bpe-v2",eos_token_id:2047,parameters:2215296,kv_cache:true,
   kv_cache_layers:4,kv_cache_heads:6,kv_cache_head_dim:32,
   export_verified:true,export_verification:{status:"passed",method:"onnxruntime-vs-pytorch"}};
  BACHRuntime.validateManifest(valid);
  let blocked=false;
  try{BACHRuntime.validateManifest({...valid,eos_token_id:2048});}catch(error){blocked=/token EOS fora do vocabulário/.test(String(error));}
  if(!blocked)throw new Error("manifesto com EOS fora do vocabulário foi aceito");
});
const failed=results.filter(x=>!x.ok);
console.log("BACH runtime tests",results);
if(failed.length)throw new Error(failed.map(x=>x.name+": "+x.error).join("\n"));
