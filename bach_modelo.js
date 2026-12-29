// BACH modelo 60M no navegador (ONNX int8). Ela gera as respostas; sem texto pronto.
export const BACHModelo = (() => {
  let sessao = null, tok = null, carregando = null, rankCache = null;
  const norm = s => String(s||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
  function rota(t0){
    const t = norm(t0);
    const tem = ks => ks.some(k=>t.includes(k));
    if (tem(["tchau","ate logo","vou dormir","vou sair","vou embora","preciso ir"])) return "ENCERRAR";
    if (tem(["meu nome e","moro em"])) return "MEMORIA";
    if (tem(["quem e voce","seu nome","quem te fez","quem fez voce","voce e humana","criada por quem"])) return "IDENTIDADE";
    if (tem(["triste","alegre","feliz","ansioso","cansado","contente","bom humor","chorando","sozinho","saudade","medo"])) return "SENTIMENTO";
    if (tem(["como ","quero ","preciso ","me ajuda","ajuda"])) return "AJUDA";
    if (tem(["capital","quantos","quantas"])) return "FACTUAL_CURTO";
    if (tem(["oi","ola","bom dia","boa tarde","boa noite","e ai"])) return "SOCIAL";
    return "ABSTENCAO";
  }
  // ByteLevel BPE simples a partir do tokenizer_8192.json
  const byteParaChar = (()=>{ const bs=[]; for(let i=33;i<=126;i++)bs.push(i); for(let i=161;i<=172;i++)bs.push(i); for(let i=174;i<=255;i++)bs.push(i); const cs=[...bs]; let n=0; for(let b=0;b<256;b++){ if(!bs.includes(b)){bs.push(b);cs.push(256+n);n++;} } const m={}; bs.forEach((b,i)=>m[b]=String.fromCharCode(cs[i])); return m; })();
  const charParaByte = {}; for (const [b,c] of Object.entries(byteParaChar)) charParaByte[c]=Number(b);
  function codificar(texto){
    const vocab = tok.model.vocab, merges = tok.model.merges;
    if(!rankCache){ rankCache={}; merges.forEach((m,i)=>{ const p=Array.isArray(m)?m:m.split(" "); rankCache[p[0]+"\u0001"+p[1]]=i; }); } const rank=rankCache;
    const bytes = new TextEncoder().encode(texto);
    let palavra = [...bytes].map(b=>byteParaChar[b]);
    // pré-tokenização simples por espaços mantidos no bytelevel (Ġ)
    while (palavra.length>1){
      let melhor=null, melhorRank=Infinity;
      for(let i=0;i<palavra.length-1;i++){ const r=rank[palavra[i]+"\u0001"+palavra[i+1]]; if(r!==undefined && r<melhorRank){melhorRank=r;melhor=i;} }
      if(melhor===null) break;
      palavra.splice(melhor,2,palavra[melhor]+palavra[melhor+1]);
    }
    return palavra.map(p=> vocab[p]!==undefined ? vocab[p] : 2);
  }
  function decodificar(ids){
    const inv={}; for(const [k,v] of Object.entries(tok.model.vocab)) inv[v]=k;
    const bytes=[]; for(const id of ids){ const s=inv[id]||""; for(const c of s){ if(charParaByte[c]!==undefined) bytes.push(charParaByte[c]); } }
    return new TextDecoder().decode(new Uint8Array(bytes));
  }
  async function carregar(){
    if (sessao) return sessao;
    if (carregando) return carregando;
    carregando = (async()=>{
      tok = await (await fetch("./modelo/tokenizer_8192.json")).json();
      const ort = await import("https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/ort.wasm.min.mjs");
      ort.env.wasm.numThreads = 1; ort.env.wasm.wasmPaths = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/";
      const partes=[];
      for(let i=0;i<32;i++){ const t=await (await fetch(`./modelo/bach60m_int8.b64.${i}`)).text(); const bin=atob(t.trim()); const u=new Uint8Array(bin.length); for(let j=0;j<bin.length;j++)u[j]=bin.charCodeAt(j); partes.push(u); }
      const total=partes.reduce((a,p)=>a+p.length,0); const modelo=new Uint8Array(total); let off=0; for(const p of partes){modelo.set(p,off);off+=p.length;}
      sessao = { ort, s: await ort.InferenceSession.create(modelo,{executionProviders:["wasm"]}) };
      return sessao;
    })();
    return carregando;
  }
  async function responder(texto){
    const {ort,s} = await carregar();
    const prompt = `Usuário: [${rota(texto)}] ${texto}\nBACH: `;
    let ids = codificar(prompt);
    const gerados=[];
    for(let passo=0;passo<40;passo++){
      const entrada = new ort.Tensor("int64", BigInt64Array.from(ids.map(BigInt)), [1,ids.length]);
      const saida = await s.run({input_ids: entrada});
      const logits = saida.logits.data; const vocab=8192; const base=(ids.length-1)*vocab;
      let melhor=0, bv=-Infinity;
      for(let i=0;i<vocab;i++){ const v=logits[base+i]; if(v>bv){bv=v;melhor=i;} }
      if (melhor===1) break;
      gerados.push(melhor); ids.push(melhor);
      if (decodificar(gerados).includes("\n")) break;
    }
    const textoGerado = decodificar(gerados).split("\n")[0].trim();
    window.__bachModeloDebug = rota(texto)+" ids="+ids.length+" gerados="+gerados.join(",")+" texto="+textoGerado; try{document.getElementById("statusTexto").textContent="Modelo: "+window.__bachModeloDebug.slice(0,140);}catch{} return textoGerado ? { texto: textoGerado, rota: rota(texto) } : null;
  }
  return { responder, carregar };
})();
