/* BACH AI — Byte-Level BPE v2 com EOS reservado e leitura compatível com v1. */
export function createByteBPETokenizer(obj){
  const legacy=obj?.type==="byte-bpe-v1";
  const current=obj?.type==="byte-bpe-v2";
  if((!legacy&&!current)||!Array.isArray(obj.tokens)||obj.tokens.length<256||!Array.isArray(obj.merges))
    throw new Error("Vocabulário BPE inválido.");
  const expected=256+obj.merges.length;
  if(obj.tokens.length!==expected)throw new Error("Lista de tokens e merges incompatível.");
  const eosTokenId=current?expected:null;
  if(current&&(obj.eos_token_id!==eosTokenId||obj.vocab_size!==expected+1))
    throw new Error("Token EOS ou tamanho do vocabulário inconsistente.");
  if(legacy&&obj.vocab_size!==expected)
    throw new Error("Tamanho do vocabulário legado inconsistente.");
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
    let size=0;
    for(const id of ids)if(id!==eosTokenId&&obj.tokens[id])size+=obj.tokens[id].length;
    const bytes=new Uint8Array(size);let offset=0;
    for(const id of ids){
      if(id===eosTokenId)continue;
      const token=obj.tokens[id];if(!token)continue;
      bytes.set(token,offset);offset+=token.length;
    }
    return bytes;
  };
  return {type:obj.type,vocabSize:expected+(current?1:0),eosTokenId,encode,
    decode:ids=>new TextDecoder().decode(decodeBytes(ids)),
    decodeToken:(id,decoder)=>id===eosTokenId?"":decoder.decode(new Uint8Array(obj.tokens[id]||[]),{stream:true}),
    flush:decoder=>decoder.decode()};
}
