/* BACH AI — Núcleo compartilhado da rede neural
 * A inferência no navegador e o treinamento no Node usam exatamente o mesmo
 * normalizador, hashing, vetor de características e dimensões.
 */
export const DIM = 384;
export const HIDDEN = 64;
export const FEATURE_SPEC = "bach-hash-ngram-384-v1";
export const SPLIT_VERSION = "stratified-holdout-v1";
export const INTENCOES = Object.freeze([
  "saudacao","habilidades","pesquisa","criar_app","termux_dev","reclamacao",
  "humor_jogo","utilidades","traducao_texto","recomendacao","memoria_eu","conversa_geral"
]);

export function norm(texto) {
  return String(texto || "").slice(0,600).toLowerCase().normalize("NFD")
    .replace(/[\u0300-\u036f]/g,"")
    .replace(/\bqm\b/g,"quem")
    .replace(/\b(vc|vce|vv|oc|oce)\b/g,"voce")
    .replace(/\b(oq|oqe|oque)\b/g,"o que")
    .replace(/\bpq\b/g,"porque")
    .replace(/\b(tb|tbm)\b/g,"tambem")
    .replace(/\bcvs\b/g,"conversar")
    .replace(/\bpse\b/g,"pois e")
    .replace(/\bentt\b/g,"entao")
    .replace(/\b(obgd|obgda|obg)\b/g,"obrigado")
    .replace(/\bmelho\b/g,"melhor")
    .replace(/\bmuinto\b/g,"muito")
    .replace(/[^a-z0-9\s]/g," ")
    .replace(/\s+/g," ")
    .trim();
}

export function hashStr(str) {
  let h=2166136261;
  for(let i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619);}
  return h>>>0;
}

export function vetorizar(texto) {
  const vec=new Float32Array(DIM),t=norm(texto);
  if(!t)return vec;
  const palavras=t.split(" ").filter(Boolean).slice(0,80);
  for(let i=0;i<palavras.length;i++){
    const w=palavras[i];
    vec[hashStr("w:"+w)%DIM]+=1.65;
    if(i+1<palavras.length)vec[hashStr("b:"+w+"_"+palavras[i+1])%DIM]+=1.35;
    const pad="#"+w+"#";
    for(let j=0;j<=pad.length-3;j++)vec[hashStr("c:"+pad.slice(j,j+3))%DIM]+=0.55;
  }
  let norma=0;
  for(let i=0;i<DIM;i++)norma+=vec[i]*vec[i];
  norma=Math.sqrt(norma)||1;
  for(let i=0;i<DIM;i++)vec[i]/=norma;
  return vec;
}

export function mulberry32(seed) {
  return function(){
    let t=(seed+=0x6D2B79F5);
    t=Math.imul(t^(t>>>15),t|1);
    t^=t+Math.imul(t^(t>>>7),t|61);
    return ((t^(t>>>14))>>>0)/4294967296;
  };
}

export function embaralhar(lista,rng=Math.random) {
  const out=lista.slice();
  for(let i=out.length-1;i>0;i--){
    const j=Math.floor(rng()*(i+1));
    [out[i],out[j]]=[out[j],out[i]];
  }
  return out;
}

/* Reserva amostras por classe. Cada classe precisa de pelo menos 3 itens
 * para ter treino, validação e teste sem sobreposição.
 */
export function dividirDatasetEstratificado(dataset,seed=20261213) {
  if(!Array.isArray(dataset))throw new TypeError("Dataset deve ser uma lista.");
  const rng=mulberry32(seed),grupos=new Map(INTENCOES.map(x=>[x,[]]));
  for(const row of dataset){
    if(!Array.isArray(row)||row.length<2||typeof row[0]!=="string"||!INTENCOES.includes(row[1]))continue;
    grupos.get(row[1]).push([row[0],row[1]]);
  }
  const treino=[],validacao=[],teste=[],contagens={};
  for(const label of INTENCOES){
    const grupo=embaralhar(grupos.get(label),rng);
    contagens[label]=grupo.length;
    if(grupo.length<3)throw new Error("Classe "+label+" precisa de pelo menos 3 exemplos; recebeu "+grupo.length+".");
    let nTeste=Math.max(1,Math.floor(grupo.length*0.15));
    let nValidacao=Math.max(1,Math.floor(grupo.length*0.15));
    while(nTeste+nValidacao>=grupo.length){
      if(nValidacao>1)nValidacao--;else if(nTeste>1)nTeste--;else break;
    }
    teste.push(...grupo.slice(0,nTeste));
    validacao.push(...grupo.slice(nTeste,nTeste+nValidacao));
    treino.push(...grupo.slice(nTeste+nValidacao));
  }
  return {
    train:embaralhar(treino,rng),
    validation:embaralhar(validacao,rng),
    test:embaralhar(teste,rng),
    counts:contagens,
    seed,
    version:SPLIT_VERSION
  };
}
