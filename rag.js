/* BACH AI — recuperação híbrida local: BM25 + vetores esparsos lexicais.
 * Hashing FNV-1a de palavras e n-gramas de caracteres; sem API/modelo externo.
 * A busca lexical também reconhece a variação portuguesa ph/f.
 * Vetores lexicais não são embeddings neurais e não compreendem sinônimos arbitrários.
 */
const STOP = new Set(["a","o","as","os","um","uma","de","do","da","dos","das","e","ou","em","no","na","nos","nas","por","para","com","que","como","qual","quais","é","ser","ao","à","se","sua","seu","mais","menos","sobre","entre","também","tambem","relação","relacao","brasileiro","português","portugues","local","base","conhecimento","evidência","evidencia","relevante","usando"]);
function tokens(value){return String(value||"").normalize("NFKC").toLocaleLowerCase("pt-BR").match(/[\p{L}\p{N}_]+/gu)?.filter(t=>t.length>1&&!STOP.has(t))||[];}
function normalizeTerm(value){
 return String(value||"").normalize("NFD").replace(/\p{M}/gu,"").toLocaleLowerCase("pt-BR");
}
function orthographicVariants(term){
 const variants=new Set([term]);
 if(term.includes("ph"))variants.add(term.replace(/ph/g,"f"));
 if(term.includes("f"))variants.add(term.replace(/f/g,"ph"));
 return [...variants];
}
function hashFeature(value){
 let h=2166136261;
 for(const byte of new TextEncoder().encode(value)){h^=byte;h=Math.imul(h,16777619)>>>0;}
 return String(h>>>0);
}
function vectorFeatures(value){
 const counts=new Map(),words=String(value||"").normalize("NFKC").toLocaleLowerCase("pt-BR").match(/[\p{L}\p{N}_]+/gu)||[];
 const add=k=>counts.set(k,(counts.get(k)||0)+1);
 for(const word of words){if(word.length<2)continue;add("w:"+word);const padded="^"+word+"$";for(const n of [3,4,5])for(let i=0;i<=padded.length-n;i++)add("c:"+padded.slice(i,i+n));}
 return counts;
}
function queryVector(value,data){
 const counts=vectorFeatures(value),df=data.vector_document_frequency||{},N=Number(data.document_count)||data.documents.length,raw=new Map();
 for(const [feature,tf] of counts){const key=hashFeature(feature),idf=Math.log(1+(N+1)/((Number(df[key])||0)+1))+1;raw.set(key,(1+Math.log(tf))*idf);}
 const norm=Math.sqrt([...raw.values()].reduce((s,v)=>s+v*v,0));if(norm)for(const [k,v] of raw)raw.set(k,v/norm);return raw;
}
let indexPromise=null;
const embeddingCache=new WeakMap();
const vocabularyCache=new WeakMap();
async function load(options={}){
 const url=new URL(options.indexUrl||"./rag/index.json.gz?v=3",document.baseURI);
 if(!indexPromise||options.reload)indexPromise=fetch(url,{cache:options.reload?"no-store":"default"}).then(r=>{if(!r.ok)throw new Error("Índice de conhecimento BACH não encontrado.");if(url.pathname.endsWith(".gz")){if(r.body?.pipeThrough&&typeof DecompressionStream==="function")return new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).json();if(!r.body&&typeof r.json==="function")return r.json();throw new Error("Este navegador não oferece descompressão gzip para o índice local.");}return r.json();}).then(data=>{
  const validV1=data.schema_version===1&&data.algorithm==="bm25-local-v1";
  const validV2=data.schema_version===2&&data.algorithm==="bm25-hash-vector-v1"&&data.vectorizer==="word-char-ngram-fnv1a-tfidf-v1";
  const model=data.embedding_model;
  const dim=Number(model?.dimension);
  const validEmbedding=!!model&&model.algorithm==="bach-skipgram-negative-sampling-v1"&&
   Number.isInteger(dim)&&dim>0&&dim<=512&&Array.isArray(model.vocabulary)&&
   Array.isArray(model.vectors)&&model.vocabulary.length===model.vectors.length&&
   model.vocabulary.length>=3&&new Set(model.vocabulary).size===model.vocabulary.length&&
   model.vocabulary.every(word=>typeof word==="string"&&word.length>0)&&
   model.vectors.every(row=>Array.isArray(row)&&row.length===dim&&row.every(value=>Number.isFinite(value)));
  const validV3=data.schema_version===3&&data.algorithm==="bm25-neural-hash-hybrid-v1"&&
   data.vectorizer==="word-char-ngram-fnv1a-tfidf-v1"&&validEmbedding&&Array.isArray(data.documents)&&
   data.documents.every(doc=>Array.isArray(doc.neural_vector)&&
    (doc.neural_vector.length===0||(doc.neural_vector.length===dim&&doc.neural_vector.every(value=>Number.isFinite(value)))));
  const compact=!!model&&model.algorithm==="bach-skipgram-negative-sampling-v1"&&model.encoding==="int8-base64"&&
   Number(model.scale)===127&&Number.isInteger(dim)&&dim>0&&dim<=512&&
   Array.isArray(model.vocabulary)&&model.vocabulary.length>=3&&model.vocabulary[0]==="<pad>"&&model.vocabulary[1]==="<unk>"&&
   new Set(model.vocabulary).size===model.vocabulary.length&&
   model.vocabulary.every(word=>typeof word==="string"&&word.length>0)&&typeof model.vectors_base64==="string";
  const validV4=data.schema_version===4&&data.algorithm==="bm25-neural-compact-v1"&&
   data.vectorizer==="word-char-ngram-fnv1a-tfidf-v1"&&compact&&Array.isArray(data.documents)&&data.documents.length>0&&
   data.documents.every(doc=>typeof doc.text==="string"&&Array.isArray(doc.terms)&&doc.terms.every(term=>typeof term==="string")&&
    Number.isFinite(Number(doc.length))&&doc.length>=0&&doc.vector&&typeof doc.vector==="object"&&!Array.isArray(doc.vector)&&
    Object.entries(doc.vector).every(([key,value])=>typeof key==="string"&&Number.isFinite(value))&&
    Array.isArray(doc.neural_vector)&&
    (doc.neural_vector.length===0||(doc.neural_vector.length===dim&&doc.neural_vector.every(value=>Number.isInteger(value)&&value>=-127&&value<=127))))&&
   data.vector_document_frequency&&typeof data.vector_document_frequency==="object"&&!Array.isArray(data.vector_document_frequency)&&
   Object.values(data.vector_document_frequency).every(value=>Number.isInteger(value)&&value>=0)&&
   data.document_frequency&&typeof data.document_frequency==="object"&&!Array.isArray(data.document_frequency)&&
   Object.values(data.document_frequency).every(value=>Number.isInteger(value)&&value>=0);
  if((!validV1&&!validV2&&!validV3&&!validV4)||!Array.isArray(data.documents))throw new Error("Formato do índice RAG incompatível ou embeddings com dimensões inválidas.");
  if(validV4){try{decodeCompactEmbeddings(model);}catch{throw new Error("Matriz compacta de embeddings inválida.");}}
  return data;
 }).catch(err=>{indexPromise=null;throw err;});
 return indexPromise;
}
function decodeCompactEmbeddings(model){
 let cached=embeddingCache.get(model);if(cached)return cached;
 const binary=atob(model.vectors_base64),bytes=new Uint8Array(binary.length);
 for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
 const values=new Int8Array(bytes.buffer),expected=model.vocabulary.length*Number(model.dimension);
 if(values.length!==expected)throw new Error("Tamanho da matriz compacta incompatível.");
 cached={values,dimension:Number(model.dimension),scale:Number(model.scale)||127};
 embeddingCache.set(model,cached);return cached;
}
function vocabularyIndex(model){
 let index=vocabularyCache.get(model);if(index)return index;
 // A consulta e o vocabulário do índice precisam compartilhar a normalização.
 index=new Map(model.vocabulary.map((word,i)=>[normalizeTerm(word),i]));
 vocabularyCache.set(model,index);return index;
}
function semanticQueryStats(query,model){
 const queryTerms=[...new Set(tokens(query).map(normalizeTerm).filter(Boolean))];
 if(!model||!Array.isArray(model.vocabulary)||!queryTerms.length)
  return {queryTerms,knownTerms:0,coverage:0};
 const vocabulary=vocabularyIndex(model);
 const knownTerms=queryTerms.filter(term=>vocabulary.has(term));
 return {
  queryTerms,
  knownTerms:knownTerms.length,
  coverage:knownTerms.length/Math.max(1,queryTerms.length)
 };
}
function neuralQueryVector(query,model){
 if(!model||!Array.isArray(model.vocabulary))return null;
 const stoi=vocabularyIndex(model);
 const ids=tokens(query).map(t=>stoi.get(normalizeTerm(t))).filter(i=>i!==undefined&&i>=2);
 if(!ids.length)return null;
 const dim=Number(model.dimension),out=new Array(dim).fill(0);
 if(Array.isArray(model.vectors)){
  for(const id of ids){const row=model.vectors[id];if(!Array.isArray(row)||row.length!==dim)continue;for(let j=0;j<dim;j++)out[j]+=Number(row[j])||0;}
 }else if(model.encoding==="int8-base64"){
  const packed=decodeCompactEmbeddings(model);
  for(const id of ids)for(let j=0;j<dim;j++)out[j]+=packed.values[id*dim+j]/packed.scale;
 }else return null;
 for(let j=0;j<dim;j++)out[j]/=ids.length;
 const norm=Math.sqrt(out.reduce((sum,v)=>sum+v*v,0));
 return norm?out.map(v=>v/norm):null;
}
const retrievalCache=new WeakMap();
function getSearchCache(data){
 let cached=retrievalCache.get(data);if(cached)return cached;
 const postings=new Map();
 const docs=data.documents.map((doc,index)=>{
  const rawTerms=Array.isArray(doc.terms)&&doc.terms.length?doc.terms:tokens(doc.text);
  const freq=new Map(),termSet=new Set();
  for(const rawTerm of rawTerms){
   const term=normalizeTerm(rawTerm);if(!term)continue;
   termSet.add(term);freq.set(term,(freq.get(term)||0)+1);
  }
  for(const [term,tf] of freq){let list=postings.get(term);if(!list){list=[];postings.set(term,list);}list.push({index,tf});}
  return {doc,vector:doc.vector||{},neural:doc.neural_vector||[],termSet};
 });
 const df=new Map(Object.entries(data.document_frequency||{}).map(([term,count])=>[normalizeTerm(term),Number(count)||0]));
 cached={docs,postings,df};retrievalCache.set(data,cached);return cached;
}
function searchIndex(data,query,options={}){
 const terms=tokens(query);if(!terms.length)return [];
 const unique=[...new Set(terms.map(normalizeTerm).filter(Boolean))],termVariants=new Map(unique.map(term=>[term,orthographicVariants(term)]));
 const {docs,postings,df}=getSearchCache(data);
 const N=docs.length,k1=Number(data.k1)||1.5,b=Number(data.b)||0.75,avg=Number(data.average_length)||1;
 const bm25Scores=new Map();
 for(const term of unique){
  const scoresForTerm=new Map();
  for(const variant of termVariants.get(term)){
   const list=postings.get(variant);if(!list)continue;
   const n=Number(df.get(variant))||0,idf=Math.log(1+(N-n+0.5)/(n+0.5));
   for(const item of list){
    const length=Number(docs[item.index].doc.length)||1;
    const value=idf*(item.tf*(k1+1))/(item.tf+k1*(1-b+b*length/avg));
    scoresForTerm.set(item.index,Math.max(scoresForTerm.get(item.index)||0,value));
   }
  }
  for(const [index,value] of scoresForTerm)bm25Scores.set(index,(bm25Scores.get(index)||0)+value);
 }
 const qVector=data.schema_version>=2?queryVector(query,data):null;
 const nVector=(data.schema_version===3||data.schema_version===4)?neuralQueryVector(query,data.embedding_model):null;
 const candidates=[];let maxBM25=0;
 for(const value of bm25Scores.values())if(value>maxBM25)maxBM25=value;
 // A rota semântica precisa poder recuperar trechos sem termos literais em comum.
 // Como Skip-Gram é estático e baseado em coocorrência, só aceitamos esse caminho
 // quando há cobertura mínima do vocabulário da consulta e similaridade alta.
 const semanticStats=nVector?semanticQueryStats(query,data.embedding_model):{queryTerms:unique,knownTerms:0,coverage:0};
 const semanticQueryTerms=semanticStats.queryTerms;
 const neuralKnownTerms=semanticStats.knownTerms;
 const semanticQueryCoverage=semanticStats.coverage;
 const requiredNeuralTerms=Math.min(2,semanticQueryTerms.length);
 const coverageThresholdRaw=Number(options.minNeuralQueryCoverage??data.retrieval_config?.min_neural_query_coverage);
 const configuredCoverage=Number.isFinite(coverageThresholdRaw)&&coverageThresholdRaw>0&&coverageThresholdRaw<=1?coverageThresholdRaw:0.80;
 // Configuração pode tornar a rota mais rigorosa, nunca afrouxar o piso de segurança.
 const semanticCoverageThreshold=Math.max(0.80,configuredCoverage);
 const semanticRouteAvailable=!!nVector&&neuralKnownTerms>=requiredNeuralTerms&&semanticQueryCoverage>=semanticCoverageThreshold;
 const semanticThresholdRaw=Number(options.minNeuralScore??data.retrieval_config?.min_neural_score);
 const configuredScore=Number.isFinite(semanticThresholdRaw)&&semanticThresholdRaw>0&&semanticThresholdRaw<=1?semanticThresholdRaw:0.80;
 const semanticThreshold=Math.max(0.80,configuredScore);
 // Usa postings BM25 como primeira etapa. Só percorre o corpus inteiro para
 // comparar embeddings quando a cobertura lexical não explica suficientemente
 // a consulta. A recuperação semântica sem termos literais continua disponível.
 const termsBySource=new Map();
 for(const index of bm25Scores.keys()){
  const entry=docs[index],key=entry.doc.source_id||entry.doc.path||("document-"+index);
  let found=termsBySource.get(key);if(!found){found=new Set();termsBySource.set(key,found);}
  for(const term of unique)if(termVariants.get(term).some(variant=>entry.termSet.has(variant)))found.add(term);
 }
 let bestLexicalCoverage=0;
 for(const found of termsBySource.values())bestLexicalCoverage=Math.max(bestLexicalCoverage,found.size/Math.max(1,unique.length));
 const semanticCorpusScan=(!!qVector||!!nVector)&&(bm25Scores.size===0||bestLexicalCoverage<0.80);
 const indicesToScore=semanticCorpusScan?Array.from({length:docs.length},(_,index)=>index):[...bm25Scores.keys()];
 for(const index of indicesToScore){
  const entry=docs[index];
  const documentTerms=entry.termSet;
  const matchedTerms=unique.filter(term=>termVariants.get(term).some(variant=>documentTerms.has(variant)));
  let cosine=0;
  if(qVector)for(const [key,value] of qVector)cosine+=value*(Number(entry.vector[key])||0);
  let neural=0;
  if(nVector&&Array.isArray(entry.neural)){
   const scale=data.schema_version===4?127:1;
   for(let i=0;i<Math.min(nVector.length,entry.neural.length);i++)neural+=nVector[i]*((Number(entry.neural[i])||0)/scale);
  }
  const bm25=bm25Scores.get(index)||0;
  const semanticOnly=matchedTerms.length===0;
  const semanticEligible=semanticOnly&&semanticRouteAvailable&&neural>=semanticThreshold;
  if(semanticOnly&&!semanticEligible)continue;
  if(bm25>0||cosine>0||neural>0)candidates.push({index,bm25,cosine,neural,doc:entry.doc,matchedTerms,semanticOnly});
 }
 const sourceTerms=new Map();
 for(const candidate of candidates){
  const key=candidate.doc.source_id||candidate.doc.path||("document-"+candidate.index);
  let termsForSource=sourceTerms.get(key);
  if(!termsForSource){termsForSource=new Set();sourceTerms.set(key,termsForSource);}
  for(const term of candidate.matchedTerms)termsForSource.add(term);
 }
 const requiredSourceMatches=unique.length>1?Math.max(2,Math.ceil(unique.length*0.5)):1;
 const eligible=candidates.filter(candidate=>{
  const key=candidate.doc.source_id||candidate.doc.path||("document-"+candidate.index);
  const matched=sourceTerms.get(key)||new Set();
  candidate.sourceMatchCoverage=matched.size/Math.max(1,unique.length);
  // Um resultado puramente semântico precisa passar pelo limiar absoluto acima;
  // não pode ser eliminado pela exigência lexical aplicada às demais evidências.
  return candidate.semanticOnly
   ?semanticRouteAvailable&&candidate.neural>=semanticThreshold
   :matched.size>=requiredSourceMatches;
 });
 const baseScore=x=>(data.schema_version===3||data.schema_version===4)?0.50*x.neural+0.25*x.cosine+0.25*(maxBM25?x.bm25/maxBM25:0):data.schema_version===2?0.58*x.cosine+0.42*(maxBM25?x.bm25/maxBM25:0):x.bm25;
 let maxBase=0;for(const item of eligible){const value=baseScore(item);if(value>maxBase)maxBase=value;}
 const rankScore=x=>{
  const lexicalOrHybrid=maxBase?baseScore(x)/maxBase:0;
  return 0.82*lexicalOrHybrid+0.18*x.sourceMatchCoverage;
 };
 eligible.sort((a,b)=>rankScore(b)-rankScore(a));
 return eligible.slice(0,Math.max(1,Math.min(10,Number(options.limit)||5))).map(x=>({
  score:Number(rankScore(x).toFixed(5)),lexicalScore:Number(x.bm25.toFixed(5)),vectorScore:Number(x.cosine.toFixed(5)),neuralScore:Number(x.neural.toFixed(5)),
  semanticQueryTermCount:semanticQueryTerms.length,semanticKnownTerms:neuralKnownTerms,semanticQueryCoverage:Number(semanticQueryCoverage.toFixed(4)),
  semanticCorpusScan,retrievalCandidatesScored:indicesToScore.length,indexDocuments:docs.length,
  exactMatchCount:x.matchedTerms.length,exactMatchRatio:Number((x.matchedTerms.length/Math.max(1,unique.length)).toFixed(4)),semanticOnly:x.semanticOnly===true,
  sourceMatchCoverage:Number(x.sourceMatchCoverage.toFixed(4)),matchedTerms:x.matchedTerms,
  retrievalMode:x.semanticOnly?"semantic":(x.neural>0?"hybrid":"lexical"),
  text:x.doc.text,source:{
   id:x.doc.source_id,title:x.doc.source_title,author:x.doc.source_author,license:x.doc.source_license,
   url:x.doc.source_url||"",licenseUrl:x.doc.source_license_url||"",path:x.doc.path,chunk:x.doc.chunk,
   section:x.doc.section||"",project:x.doc.project||"",status:x.doc.status||"",
   tags:Array.isArray(x.doc.tags)?x.doc.tags:[],publishedAt:x.doc.published_at||"",
   updatedAt:x.doc.updated_at||"",accessDate:x.doc.access_date||"",
   libraryScope:x.doc.library_scope||"approved-public"
  }
 }));
}
let privateLibraryPromise=null;
async function loadPrivateLibrary(options={}){
 const baseUrl=options.privateIndexUrl||"./rag/biblioteca-propria.json?v=1";
 const url=new URL(baseUrl,document.baseURI);
 if(!privateLibraryPromise||options.reload)privateLibraryPromise=fetch(url,{cache:options.reload?"no-store":"default"}).then(async response=>{
  if(!response.ok){
   if(response.status===404&&!options.privateIndexUrl)return null;
   throw new Error("Biblioteca local BACH não encontrada: "+response.status);
  }
  const data=await response.json();
  const valid=data?.schema_version===1&&data.algorithm==="bm25-local-v1"&&Array.isArray(data.documents)&&
   data.documents.every(doc=>doc&&typeof doc.text==="string"&&Array.isArray(doc.terms)&&Number.isFinite(Number(doc.length)));
  if(!valid)throw new Error("Formato da biblioteca local BACH incompatível.");
  return data;
 }).catch(error=>{privateLibraryPromise=null;if(!options.privateIndexUrl)return null;throw error;});
 return privateLibraryPromise;
}
function mergeSearchResults(primary=[],personal=[],options={}){
 const limit=Math.max(1,Math.min(10,Number(options.limit)||5));
 const all=[...(Array.isArray(primary)?primary:[]),...(Array.isArray(personal)?personal:[])],ranked=new Map();
 for(const hit of all){
  const scope=hit?.source?.libraryScope||"approved-public";
  const score=Math.max(0,Number(hit.score)||0),exact=Number(hit.exactMatchRatio)||0,coverage=Number(hit.sourceMatchCoverage)||exact;
  const rankScore=score*0.94+exact*0.03+coverage*0.03+(scope==="private-local"?0.01:0);
  const key=[hit?.source?.id||"",hit?.source?.path||"",hit?.source?.chunk??""].join(":");
  const previous=ranked.get(key);
  if(!previous||rankScore>previous.rankScore)ranked.set(key,{hit,rankScore});
 }
 return [...ranked.values()].sort((a,b)=>b.rankScore-a.rankScore).slice(0,limit).map(({hit,rankScore})=>({
  ...hit,score:Number(rankScore.toFixed(5)),combinedRankScore:Number(rankScore.toFixed(5))
 }));
}
async function search(query,options={}){
 // A biblioteca privada é opt-in. O índice não existe em instalações que
 // usam apenas a biblioteca aprovada; não faça uma requisição 404 em cada
 // primeira busca do usuário.
 const hasPrivateIndex=typeof options.privateIndexUrl==="string"&&options.privateIndexUrl.trim().length>0;
 const [mainResult,privateResult]=await Promise.allSettled([
  load(options),
  hasPrivateIndex?loadPrivateLibrary(options):Promise.resolve(null)
 ]);
 if(mainResult.status==="rejected"&&privateResult.status==="rejected")throw mainResult.reason;
 const main=mainResult.status==="fulfilled"&&mainResult.value?searchIndex(mainResult.value,query,{...options,limit:10}):[];
 const personal=privateResult.status==="fulfilled"&&privateResult.value?searchIndex(privateResult.value,query,{...options,limit:10}):[];
 return mergeSearchResults(main,personal,options);
}
function clearCache(){indexPromise=null;privateLibraryPromise=null;}
export const BACHKnowledge={load,loadPrivateLibrary,search,searchIndex,mergeSearchResults,clearCache,vectorFeatures,queryVector,neuralQueryVector,semanticQueryStats,normalizeTerm,orthographicVariants};
