/* BACH AI — tokenizador Byte-Level BPE compartilhado pelo runtime web. */
export function createByteBPETokenizer(obj){
  if(obj?.type!=="byte-bpe-v1"||!Array.isArray(obj.tokens)||obj.tokens.length<256||!Array.isArray(obj.merges))
    throw new Error("Vocabulário BPE inválido.");
  const ranks=new Map(obj.merges.map((pair,rank)=>[pair[0]+","+pair[1],rank]));
  const encode=s=>{
    let ids=Array.from(new TextEncoder().encode(String(s)));
    while(ids.length>1){
      let bestRank=Infinity,bestPair=null;
      for(let i=0;i<ids.length-1;i++){
        const key=ids[i]+","+ids[i+1],rank=ranks.get(key);
        if(rank!==undefined&&rank<bestRank){bestRank=rank;bestPair=key;}
      }
      if(bestPair===null)break;
      const pair=bestPair.split(",").map(Number),newId=256+bestRank,out=[];
      for(let i=0;i<ids.length;){
        if(i+1<ids.length&&ids[i]===pair[0]&&ids[i+1]===pair[1]){out.push(newId);i+=2;}
        else{out.push(ids[i]);i++;}
      }
      ids=out;
    }
    return ids;
  };
  const decodeBytes=ids=>{
    let size=0;for(const id of ids)if(obj.tokens[id])size+=obj.tokens[id].length;
    const bytes=new Uint8Array(size);let offset=0;
    for(const id of ids){const token=obj.tokens[id];if(!token)continue;bytes.set(token,offset);offset+=token.length;}
    return bytes;
  };
  return {type:obj.type,vocabSize:obj.tokens.length,encode,
    decode:ids=>new TextDecoder().decode(decodeBytes(ids)),
    decodeToken:(id,decoder)=>decoder.decode(new Uint8Array(obj.tokens[id]||[]),{stream:true}),
    flush:decoder=>decoder.decode()};
}
