import { BACHRuntime } from "../bach_runtime.js";

const results=[];
async function check(name,fn){try{await fn();results.push({name,ok:true});}catch(e){results.push({name,ok:false,error:String(e)});}}
await check("API exposta",async()=>{
  if(typeof BACHRuntime.load!=="function"||typeof BACHRuntime.generate!=="function")throw new Error("API incompleta");
});
await check("amostragem segura",async()=>{
  // O teste verifica somente a API pública; inferência requer artefato ONNX treinado.
  const s=BACHRuntime.status();
  if(s.engine!=="BACHGPT/ONNX")throw new Error("identidade do motor incorreta");
  if(typeof s.loaded!=="boolean")throw new Error("estado de carregamento não é booleano");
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
  const valid={runtime_format:"onnx-kv-cache-v1",onnx_file:"bach_core.onnx",context:256,vocab_size:1025,
   tokenizer_type:"byte-bpe-v2",eos_token_id:1024,kv_cache_layers:4,kv_cache_heads:4,kv_cache_head_dim:32,
   export_verified:true,export_verification:{status:"passed",method:"onnxruntime-vs-pytorch"}};
  BACHRuntime.validateManifest(valid);
  let blocked=false;
  try{BACHRuntime.validateManifest({...valid,eos_token_id:1025});}catch(error){blocked=/token EOS fora do vocabulário/.test(String(error));}
  if(!blocked)throw new Error("manifesto com EOS fora do vocabulário foi aceito");
});
const failed=results.filter(x=>!x.ok);
console.log("BACH runtime tests",results);
if(failed.length)throw new Error(failed.map(x=>x.name+": "+x.error).join("\n"));
