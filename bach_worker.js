import { BACHRuntime } from "./bach_runtime.js?v=13";

self.onmessage=async event=>{
  const msg=event.data||{},id=msg.id;
  try{
    if(msg.kind==="load"){
      const loaded=await BACHRuntime.load({baseUrl:msg.options?.baseUrl});
      self.postMessage({id,kind:"loaded",manifest:loaded.manifest});
      return;
    }
    if(msg.kind==="generate"){
      const text=await BACHRuntime.generate(String(msg.prompt||""),{
        ...msg.options,
        onToken:token=>self.postMessage({id,kind:"token",token}),
        onMetrics:metrics=>self.postMessage({id,kind:"metrics",metrics})
      });
      self.postMessage({id,kind:"done",text});
      return;
    }
    throw new Error("Ação desconhecida no worker do BACH.");
  }catch(error){
    self.postMessage({id,kind:"error",error:String(error?.message||error)});
  }
};