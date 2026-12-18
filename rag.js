/* BACH AI — recuperação híbrida local: BM25 + vetores esparsos lexicais.
 * Hashing FNV-1a de palavras e n-gramas de caracteres; sem API/modelo externo.
 * Vetores lexicais não são embeddings neurais e não compreendem sinônimos arbitrários.
 */
const STOP = new Set(["a","o","as","os","um","uma","de","do","da","dos","das","e","ou","em","no","na","nos","nas","por","para","com","que","como","qual","quais","é","ser","ao","à","se","sua","seu","mais","menos","sobre"]);
function tokens(value){return String(value||"").normalize("NFKC").toLocaleLowerCase("pt-BR").match(/[\p{L}\p{N}_]+/gu)?.filter(t=>t.length>1&&!STOP.has(t))||[];}
const APPROVED_RAG_LICENSES = new Set([
 "CC0-1.0","CC-BY-4.0","CC-BY-SA-4.0",
 "Public-Domain-Verified","Original-Author","Custom-Authorized"
]);
function isApprovedSource(doc){
 if(!doc||!APPROVED_RAG_LICENSES.has(String(doc.source_license||"")))return false;
 if(doc.source_training_permission!==true||doc.source_commercial_use_allowed!==true||doc.source_legal_reviewed!==true)return false;
 if(String(doc.source_review_note||"").trim().length<20)return false;
 if(doc.source_license==="Public-Domain-Verified"&&String(doc.source_verification_note||"").trim().length<20)return false;
 if(["Original-Author","Custom-Authorized"].includes(doc.source_license)&&!String(doc.source_permission_reference||"").trim())return false;
 return true;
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
 const url=new URL(options.indexUrl||"./rag/index.json.gz?v=2",document.baseURI);
 if(!indexPromise||options.reload)indexPromise=fetch(url,{cache:options.reload||url.pathname.endsWith(".gz")?"no-store":"default"}).then(r=>{if(!r.ok)throw new Error("Índice de conhecimento BACH não encontrado.");if(url.pathname.endsWith(".gz")){if(r.body?.pipeThrough&&typeof DecompressionStream==="function")return new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).json();if(!r.body&&typeof r.json==="function")return r.json();throw new Error("Este navegador não oferece descompressão gzip para o índice local.");}return r.json();}).then(data=>{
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
 index=new Map(model.vocabulary.map((word,i)=>[word,i]));
 vocabularyCache.set(model,index);return index;
}
function neuralQueryVector(query,model){
 if(!model||!Array.isArray(model.vocabulary))return null;
 const stoi=vocabularyIndex(model);
 const ids=tokens(query).map(t=>stoi.get(t)).filter(i=>i!==undefined&&i>=2);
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
  const freq=new Map();for(const term of doc.terms||[])freq.set(term,(freq.get(term)||0)+1);
  for(const [term,tf] of freq){let list=postings.get(term);if(!list){list=[];postings.set(term,list);}list.push({index,tf});}
  return {doc,vector:doc.vector||{},neural:doc.neural_vector||[]};
 });
 cached={docs,postings};retrievalCache.set(data,cached);return cached;
}
function searchIndex(data,query,options={}){
 const terms=tokens(query);if(!terms.length)return [];
 const unique=[...new Set(terms)],{docs,postings}=getSearchCache(data);
 const approvedOnly=options.approvedOnly===true;
 const df=data.document_frequency||{},N=docs.length,k1=Number(data.k1)||1.5,b=Number(data.b)||0.75,avg=Number(data.average_length)||1;
 const bm25Scores=new Map();
 for(const term of unique){
  const list=postings.get(term);if(!list)continue;
  const n=Number(df[term])||0,idf=Math.log(1+(N-n+0.5)/(n+0.5));
  for(const item of list){
   const length=Number(docs[item.index].doc.length)||1;
   const score=idf*(item.tf*(k1+1))/(item.tf+k1*(1-b+b*length/avg));
   bm25Scores.set(item.index,(bm25Scores.get(item.index)||0)+score);
  }
 }
 const qVector=data.schema_version>=2?queryVector(query,data):null;
 const nVector=(data.schema_version===3||data.schema_version===4)?neuralQueryVector(query,data.embedding_model):null;
 const results=[];let maxBM25=0;
 for(const [index,value] of bm25Scores){if((!approvedOnly||isApprovedSource(docs[index].doc))&&value>maxBM25)maxBM25=value;}
 for(let index=0;index<docs.length;index++){
  const entry=docs[index];if(approvedOnly&&!isApprovedSource(entry.doc))continue;let cosine=0;
  if(qVector)for(const [key,value] of qVector)cosine+=value*(Number(entry.vector[key])||0);
  let neural=0;
  if(nVector&&Array.isArray(entry.neural)){
   const scale=data.schema_version===4?127:1;
   for(let i=0;i<Math.min(nVector.length,entry.neural.length);i++)neural+=nVector[i]*((Number(entry.neural[i])||0)/scale);
  }
  const bm25=bm25Scores.get(index)||0;
  if(bm25>0||cosine>0||neural>0)results.push({bm25,cosine,neural,doc:entry.doc});
 }
 const score=x=>(data.schema_version===3||data.schema_version===4)?0.50*x.neural+0.25*x.cosine+0.25*(maxBM25?x.bm25/maxBM25:0):data.schema_version===2?0.58*x.cosine+0.42*(maxBM25?x.bm25/maxBM25:0):x.bm25;
 results.sort((a,b)=>score(b)-score(a));
 return results.slice(0,Math.max(1,Math.min(10,Number(options.limit)||5))).map(x=>({
  score:Number(score(x).toFixed(5)),lexicalScore:Number(x.bm25.toFixed(5)),vectorScore:Number(x.cosine.toFixed(5)),neuralScore:Number(x.neural.toFixed(5)),
  text:x.doc.text,source:{id:x.doc.source_id,title:x.doc.source_title,author:x.doc.source_author,license:x.doc.source_license,url:x.doc.source_url||"",licenseUrl:x.doc.source_license_url||"",path:x.doc.path,chunk:x.doc.chunk,approved:isApprovedSource(x.doc),trainingPermission:x.doc.source_training_permission===true,commercialUseAllowed:x.doc.source_commercial_use_allowed===true,legalReviewed:x.doc.source_legal_reviewed===true,reviewNote:x.doc.source_review_note||""}
 }));
}
async function search(query,options={}){const data=await load(options);return searchIndex(data,query,options);}
function clearCache(){indexPromise=null;}
export const BACHKnowledge={load,search,searchIndex,clearCache,vectorFeatures,queryVector,neuralQueryVector,isApprovedSource};
