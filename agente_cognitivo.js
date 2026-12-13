/* BACH AI — AGENTE COGNITIVO 1.0
 * Orquestração: resolução de referências, planejamento, avaliação de evidências e trilhas.
 * Coordena motores próprios; não finge ser um modelo generativo.
 */
const STOP=new Set(("a o as os um uma uns umas de do da dos das em no na nos por para com sem que e eh se ao aos mais menos como mas foi ser ou ja tambem seu sua isso isto este esta esse essa sao tem ha foram sobre entre ate muito muita muitos muitas nao sim me te lhe eu tu ele ela nos voces eles elas meu minha meus minhas qual quais onde quem quanto porque voce voces entao fazer faz pode podem poderia deveria devo deve posso pelo pela cada outro outra outros outras quero preciso gostaria").split(" "));
const norm=v=>String(v||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9\s]/g," ").replace(/\s+/g," ").trim();
const terms=v=>norm(v).split(" ").filter(w=>w.length>2&&!STOP.has(w));
const overlap=(a,b)=>{const A=new Set(terms(a)),B=new Set(terms(b));if(!A.size||!B.size)return 0;let n=0;for(const w of A)if(B.has(w))n++;return n/Math.max(1,Math.min(A.size,B.size));};
function resolveReference(question,history=[]){
 const q=String(question||"").trim();
 if(!/\b(esse|essa|isso|disso|dele|dela|aquilo|ele|ela|la|ai|o mesmo|a mesma|e sobre|e quanto|no caso)\b/i.test(norm(q)))return{query:q,resolved:false};
 const h=Array.isArray(history)?history.slice(-18):[];
 for(let i=h.length-1;i>=0;i--){if(h[i]?.type!=="user")continue;const p=String(h[i].text||"").trim();if(p.length<8||p.length>260||p===q||/^\//.test(p))continue;
  if(overlap(q,p)>=0.18||/\b(esse|essa|isso|disso|dele|dela|aquilo|ele|ela)\b/i.test(norm(q))){const topic=terms(p).slice(0,9).join(" ");if(topic.length>=5)return{query:q+" (contexto: "+topic+")",resolved:true,source:p.slice(0,120)};}
 }
 return{query:q,resolved:false};
}
function splitQuestion(q){const s=String(q||"").trim();if(s.length<90)return[];const p=s.split(/\s+(?:e tambem|alem disso|bem como|e ainda|tambem quero|tambem preciso)\s+|[;\n]+/i).map(x=>x.trim()).filter(x=>x.length>=18);return p.length>=2&&p.length<=4?p:[];}
function plan(question,context={}){
 const raw=String(question||"").trim(),ref=resolveReference(raw,context.history),query=ref.query,qn=norm(query),facets=splitQuestion(query);
 const current=/\b(hoje|agora|atual|atualmente|ultima|ultimas|recente|recentes|202[5-9]|preco|precos|cotacao|noticia|noticias|lancamento|versao atual)\b/.test(qn);
 const explicit=/\b(pesquis|procura|busca|fontes|referencias|links|investiga|aprofunda)\w*/.test(qn);
 const compare=/\b(compar|diferenca|versus|vs|melhor que)\w*/.test(qn);
 const complex=facets.length>1||terms(query).length>=18||compare||/\b(passo a passo|em detalhes|analise completa|por que.*como|causas.*consequencias)\b/.test(qn);
 return{version:1,query,referenceResolved:ref.resolved,referenceSource:ref.source||null,facets,current,explicit,compare,complex,retrieval:explicit||current||complex?"web+memory":"memory-first",createdAt:Date.now()};
}
function assess(result){
 const sources=Array.isArray(result?.fontes)?result.fontes:[],domains=new Set();
 for(const f of sources){try{const u=new URL(f.url);domains.add(u.hostname.replace(/^www\./,"").split(".").slice(-2).join("."));}catch{}}
 let confidence=result?.conf||"baixa";if(!domains.size)confidence="baixa";else if(domains.size===1&&confidence==="alta")confidence="média";
 return{confidence,sourceCount:sources.length,domainCount:domains.size,needsCaution:confidence==="baixa"||sources.length===0};
}
function trace(p,a){try{const k="bach_cognitive_traces_v1",old=JSON.parse(sessionStorage.getItem(k)||"[]");old.push({at:Date.now(),query:p.query.slice(0,180),retrieval:p.retrieval,complex:p.complex,confidence:a?.confidence||null,domains:a?.domainCount||0});sessionStorage.setItem(k,JSON.stringify(old.slice(-40)));}catch{}}
function stats(){try{const a=JSON.parse(sessionStorage.getItem("bach_cognitive_traces_v1")||"[]");return{runs:a.length,last:a.at(-1)||null};}catch{return{runs:0,last:null};}}
export const AgenteCognitivo={plan,resolveReference,splitQuestion,assess,trace,stats};
