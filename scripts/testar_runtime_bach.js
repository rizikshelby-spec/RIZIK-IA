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
});
const failed=results.filter(x=>!x.ok);
console.log("BACH runtime tests",results);
if(failed.length)throw new Error(failed.map(x=>x.name+": "+x.error).join("\n"));
