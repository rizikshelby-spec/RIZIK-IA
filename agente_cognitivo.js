/* BACH AI — AGENTE COGNITIVO 2.0
 * Planeja pesquisa, resolve referências com histórico real e mede qualidade
 * somente com evidência que foi lida ou veio de uma API estruturada.
 * Não gera fatos e não finge ser um modelo de linguagem treinado.
 */
const STOP=new Set((
 "a o as os um uma uns umas de do da dos das em no na nos nas por para com sem que e eh se ao aos mais menos como mas foi ser ou ja tambem seu sua seus suas isso isto este esta esse essa sao tem ha foram sobre entre ate muito muita muitos muitas nao sim me te lhe eu tu ele ela nos voces eles elas meu minha meus minhas qual quais onde quem quanto porque voce entao fazer faz pode podem poderia deveria devo posso pelo pela cada outro outra outros outras quero preciso gostaria bom boa ruim legal beleza certo claro obrigado obrigada valeu ok okay blz"
).split(" "));
const SHORT_TECH=new Set(["pc","ia","ai","ios","gpu","cpu","ram","ssd","apk","pdf","url","api","sql","js","py","gta","gtx","rtx","4g","5g"]);
const norm=v=>String(v||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9\s]/g," ").replace(/\s+/g," ").trim();
const terms=v=>norm(v).split(" ").filter(w=>(w.length>2||SHORT_TECH.has(w))&&!STOP.has(w));
const overlap=(a,b)=>{
 const A=new Set(terms(a)),B=new Set(terms(b));
 if(!A.size||!B.size)return 0;
 let n=0;for(const w of A)if(B.has(w))n++;
 return n/Math.max(1,Math.min(A.size,B.size));
};
const REF_RE=/\b(esse|essa|isso|disso|dele|dela|aquilo|ele|ela|eles|elas|nele|nela|neles|nelas|la|ai|aqui|o mesmo|a mesma|e sobre|e quanto|e nele|no caso|desse|dessa|disto|daquilo)\b/i;
const GENERIC_RE=/^(oi|ola|bom dia|boa tarde|boa noite|sim|nao|ok|okay|certo|beleza|blz|claro|pode|manda|vai|continua|obrigado|obrigada|valeu|entendi|saquei|kkk+|rsrs+|isso|esse|essa|e agora|fala mais|continua)$/i;
function meaningfulUserText(message,current){
 const value=String(message?.text||"").trim();
 if(!value||value.length<7||value.length>900||value===current||/^\//.test(value)||GENERIC_RE.test(norm(value)))return false;
 return terms(value).length>=1;
}
function resolveReference(question,history=[]){
 const q=String(question||"").trim();
 if(!REF_RE.test(norm(q)))return{query:q,resolved:false,source:null,topic:null};
 const h=Array.isArray(history)?history.slice(-28):[];
 // Remove a própria pergunta atual quando o chamador já a colocou no histórico.
 const prior=h.filter((m,i)=>!(m?.type==="user"&&norm(m.text)===norm(q)&&i===h.length-1));
 let subject=null;
 for(let i=prior.length-1;i>=0;i--){
  const m=prior[i];
  if(m?.type!=="user"||!meaningfulUserText(m,q))continue;
  subject=String(m.text).trim();
  break;
 }
 if(!subject){
  for(let i=prior.length-1;i>=0;i--){
   const m=prior[i];
   if(!m||m.type==="user"||!m.text)continue;
   const candidate=String(m.text).replace(/https?:\/\/\S+/g," ").slice(0,700).trim();
   if(terms(candidate).length>=3){subject=candidate;break;}
  }
 }
 const topic=terms(subject||"").slice(0,10).join(" ");
 if(!topic)return{query:q,resolved:false,source:null,topic:null};
 const alreadyConnected=overlap(q,topic)>=0.45;
 const resolvedQuery=alreadyConnected?q:q+" (contexto do diálogo: "+topic+")";
 return{query:resolvedQuery,resolved:true,source:String(subject||"").slice(0,180),topic};
}
function splitQuestion(question){
 const raw=String(question||"").trim();
 if(!raw)return[];
 const pieces=raw.split(/\s+(?:e tambem|alem disso|bem como|e ainda|tambem quero|tambem preciso|por outro lado)\s+|\s*[;\n]+/i)
  .map(x=>x.trim()).filter(x=>x.length>=16);
 if(pieces.length<2||pieces.length>4)return[];
 return pieces;
}
const has=(text,re)=>re.test(text);
function classifyIntent(q){
 if(has(q,/\b(compar|diferenca entre|versus|\bvs\b|qual e melhor)\b/))return"comparison";
 if(has(q,/\b(como fazer|passo a passo|tutorial|como instalar|como configurar|como consertar)\b/))return"how_to";
 if(has(q,/\b(top|ranking|liste|lista|quais sao|melhores|recomende|indique)\b/))return"list";
 if(has(q,/\b(quem foi|quem e|biografia|historia de)\b/))return"person_or_entity";
 if(has(q,/\b(o que e|oq e|significa|defina|conceito de)\b/))return"definition";
 if(has(q,/\b(devo|vale a pena|compensa|qual escolher|o que fazer)\b/))return"decision";
 if(has(q,/\b(analisa|analise|investigue|pesquise|pesquisa|fontes|referencias|evidencias)\b/))return"research";
 return"general";
}
function plan(question,context={}){
 const raw=String(question||"").trim();
 const ref=resolveReference(raw,context.history);
 const query=ref.query,qn=norm(query),facets=splitQuestion(query);
 const current=/\b(hoje|agora|atual|atualmente|ultima|ultimas|recente|recentes|202[5-9]|203\d|preco|precos|cotacao|noticia|noticias|lancamento|versao atual|este ano)\b/.test(qn);
 const explicit=/\b(pesquis|procura|busca|fontes|referencias|links|investiga|aprofunda|evidencias)\w*/.test(qn);
 const compare=classifyIntent(qn)==="comparison";
 const complex=facets.length>1||terms(query).length>=16||compare||/\b(passo a passo|em detalhes|analise completa|por que.*como|causas.*consequencias)\b/.test(qn);
 const sensitive=/\b(saude|medico|medicamento|sintoma|diagnostico|lei|legal|juridic|contrato|imposto|eleicao|presidente|investimento|financeiro|dinheiro|risco|seguranca)\b/.test(qn);
 const intent=classifyIntent(qn);
 const minimumIndependentDomains=current||sensitive||compare?3:(explicit||complex?2:1);
 return{
  version:2,query,referenceResolved:ref.resolved,referenceSource:ref.source,
  referenceTopic:ref.topic,facets,current,explicit,compare,complex,sensitive,intent,
  minimumIndependentDomains,
  requiresCrossCheck:minimumIndependentDomains>=3,
  mustReadPages:explicit||current||complex||sensitive,
  retrieval:explicit||current||complex||sensitive?"web+memory":"memory-first",
  answerShape:intent==="comparison"?"comparison_table":intent==="how_to"?"ordered_steps":intent==="list"?"grounded_list":intent==="definition"?"explanation":"evidence_summary",
  createdAt:Date.now()
 };
}
const SUFFIXES=new Set(["com.br","org.br","gov.br","edu.br","net.br","co.uk","org.uk","ac.uk","com.au","net.au","org.au","co.nz","com.mx","com.ar","com.tr","co.jp","co.in"]);
function registrableDomain(url){
 try{
  const parts=new URL(url).hostname.toLowerCase().replace(/^www\./,"").split(".").filter(Boolean);
  if(parts.length<=2)return parts.join(".");
  const tail=parts.slice(-2).join(".");
  return SUFFIXES.has(tail)?parts.slice(-3).join("."):tail;
 }catch{return"";}
}
function assess(result,planInfo={}){
 const sources=Array.isArray(result?.fontes)?result.fontes:[];
 const read=sources.filter(f=>f?.readStatus==="read"&&f?.evidenceContributed===true);
 const metadata=sources.filter(f=>f?.readStatus==="metadata"&&f?.evidenceContributed===true);
 const domains=new Set(read.map(f=>registrableDomain(f.url)).filter(Boolean));
 const minimum=Math.max(1,Number(planInfo.minimumIndependentDomains)||1);
 const confidence=result?.conf||"baixa";
 const enough=domains.size>=minimum;
 const confidenceDowngraded=confidence==="alta"&&!enough;
 return{
  confidence:confidenceDowngraded?(domains.size>=2?"media":"baixa"):confidence,
  sourceCount:read.length,metadataCount:metadata.length,candidateCount:sources.length,
  domainCount:domains.size,minimumIndependentDomains:minimum,
  needsCaution:!enough||confidence==="baixa"||read.length===0,
  unreadCount:sources.filter(f=>!["read","metadata"].includes(f?.readStatus)).length
 };
}
function trace(p,a){
 try{
  const key="bach_cognitive_traces_v2";
  const old=JSON.parse(sessionStorage.getItem(key)||"[]");
  old.push({
   at:Date.now(),query:String(p?.query||"").slice(0,180),intent:p?.intent||"general",
   retrieval:p?.retrieval||"memory-first",complex:!!p?.complex,
   referenceResolved:!!p?.referenceResolved,confidence:a?.confidence||null,
   readSources:a?.sourceCount||0,independentDomains:a?.domainCount||0,
   requiredDomains:a?.minimumIndependentDomains||1,needsCaution:!!a?.needsCaution
  });
  sessionStorage.setItem(key,JSON.stringify(old.slice(-60)));
 }catch{}
}
function stats(){
 try{const entries=JSON.parse(sessionStorage.getItem("bach_cognitive_traces_v2")||"[]");return{runs:entries.length,last:entries.at(-1)||null};}
 catch{return{runs:0,last:null};}
}
export const AgenteCognitivo={plan,resolveReference,splitQuestion,assess,trace,stats,classifyIntent,registrableDomain};
