/* BACH AI — Byte-Level BPE v2 com EOS reservado e leitura compatível com v1. */
export function createByteBPETokenizer(obj){
  const legacy=obj?.type==="byte-bpe-v1";
  const current=obj?.type==="byte-bpe-v2";
  if((!legacy&&!current)||!Array.isArray(obj.tokens)||obj.tokens.length<256||!Array.isArray(obj.merges))
    throw new Error("Vocabulário BPE inválido.");
  const expected=256+obj.merges.length;
  if(obj.tokens.length!==expected)throw new Error("Lista de tokens e merges incompatível.");
  for(let i=0;i<obj.tokens.length;i++){
    const token=obj.tokens[i];
    if(!Array.isArray(token)||token.length<1||token.some(byte=>!Number.isInteger(byte)||byte<0||byte>255))
      throw new Error("Token BPE contém bytes inválidos.");
    if(i<256&&(token.length!==1||token[0]!==i))
      throw new Error("Os 256 bytes-base estão fora de ordem.");
  }
  const seenMerges=new Set();
  for(let rank=0;rank<obj.merges.length;rank++){
    const pair=obj.merges[rank],newId=256+rank;
    if(!Array.isArray(pair)||pair.length!==2||!pair.every(Number.isInteger)||pair.some(id=>id<0||id>=newId))
      throw new Error("Merge BPE referencia token futuro ou inválido.");
    const key=pair[0]+","+pair[1];
    if(seenMerges.has(key))throw new Error("Tokenizer BPE contém merges duplicados.");
    seenMerges.add(key);
    const expectedBytes=[...obj.tokens[pair[0]],...obj.tokens[pair[1]]],actual=obj.tokens[newId];
    if(expectedBytes.length!==actual.length||expectedBytes.some((byte,index)=>byte!==actual[index]))
      throw new Error("Bytes do token BPE não correspondem ao merge declarado.");
  }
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
    if(ids==null||typeof ids[Symbol.iterator]!=="function")
      throw new TypeError("A sequência de tokens precisa ser iterável.");
    const parts=[];
    let size=0;
    for(const id of ids){
      if(!Number.isSafeInteger(id))
        throw new TypeError("ID de token precisa ser um inteiro seguro.");
      if(eosTokenId!==null&&id===eosTokenId)break;
      if(id<0||id>=obj.tokens.length)
        throw new RangeError("ID de token fora do vocabulário: "+id+".");
      const token=obj.tokens[id];
      parts.push(token);
      size+=token.length;
    }
    const bytes=new Uint8Array(size);let offset=0;
    for(const token of parts){bytes.set(token,offset);offset+=token.length;}
    return bytes;
  };
  const decodeToken=(id,decoder)=>{
    if(eosTokenId!==null&&id===eosTokenId)return "";
    if(!Number.isSafeInteger(id)||id<0||id>=obj.tokens.length)
      throw new RangeError("ID de token fora do vocabulário: "+id+".");
    return decoder.decode(new Uint8Array(obj.tokens[id]),{stream:true});
  };
  return {type:obj.type,vocabSize:expected+(current?1:0),eosTokenId,encode,
    decode:ids=>new TextDecoder("utf-8",{fatal:true}).decode(decodeBytes(ids)),
    decodeToken,
    flush:decoder=>decoder.decode()};
}
