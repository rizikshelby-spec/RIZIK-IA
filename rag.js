/* BACH AI — recuperação local de conhecimento (BM25).
 * Não chama provedores externos; cita a origem de cada trecho recuperado.
 */
const STOP = new Set(["a","o","as","os","um","uma","de","do","da","dos","das","e","ou","em","no","na","nos","nas","por","para","com","que","como","qual","quais","é","ser","ao","à","se","sua","seu","mais","menos","sobre"]);
function tokens(value){
 return String(value||"").normalize("NFKC").toLocaleLowerCase("pt-BR")
  .match(/[\p{L}\p{N}_]+/gu)?.filter(t=>t.length>1&&!STOP.has(t))||[];
}
let indexPromise=null;
async function load(options={}){
 const url=new URL(options.indexUrl||"./rag/index.json",document.baseURI);
 if(!indexPromise||options.reload) indexPromise=fetch(url,{cache:options.reload?"no-store":"default"}).then(r=>{
  if(!r.ok)throw new Error("Índice de conhecimento BACH não encontrado.");
  return r.json();
 }).then(data=>{
  if(data.schema_version!==1||data.algorithm!=="bm25-local-v1"||!Array.isArray(data.documents))
   throw new Error("Formato do índice RAG incompatível.");
  return data;
 }).catch(err=>{indexPromise=null;throw err;});
 return indexPromise;
}
function searchIndex(data,query,options={}){
 const terms=tokens(query); if(!terms.length)return [];
 const docs=data.documents,df=data.document_frequency||{},N=docs.length;
 const k1=Number(data.k1)||1.5,b=Number(data.b)||0.75,avg=Number(data.average_length)||1;
 const unique=[...new Set(terms)];
 const results=[];
 for(const doc of docs){
  const freq=new Map();for(const t of doc.terms||[])freq.set(t,(freq.get(t)||0)+1);
  let score=0;
  for(const term of unique){
   const f=freq.get(term)||0;if(!f)continue;
   const n=Number(df[term])||0;
   const idf=Math.log(1+(N-n+0.5)/(n+0.5));
   score+=idf*(f*(k1+1))/(f+k1*(1-b+b*(Number(doc.length)||1)/avg));
  }
  if(score>0)results.push({score,doc});
 }
 results.sort((a,b)=>b.score-a.score);
 return results.slice(0,Math.max(1,Math.min(10,Number(options.limit)||5))).map(({score,doc})=>({
  score:Number(score.toFixed(5)),text:doc.text,source:{
   id:doc.source_id,title:doc.source_title,author:doc.source_author,
   license:doc.source_license,path:doc.path,chunk:doc.chunk
  }
 }));
}
async function search(query,options={}){const data=await load(options);return searchIndex(data,query,options);}
function clearCache(){indexPromise=null;}
export const BACHKnowledge={load,search,searchIndex,clearCache};
