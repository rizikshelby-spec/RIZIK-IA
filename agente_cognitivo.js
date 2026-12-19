/* BACH AI — AGENTE COGNITIVO 2.0
 * Planejamento de pesquisa, resolução de referências e avaliação de evidências.
 * Este módulo organiza o trabalho dos motores existentes; não finge ser um LLM.
 */
const STOP=new Set((
 "a o as os um uma uns umas de do da dos das em no na nos nas por para com sem que e eh se ao aos mais menos como mas foi ser ou ja tambem seu sua seus suas isso isto este esta esse essa sao tem ha foram sobre entre ate muito muita muitos muitas nao sim me te lhe eu tu ele ela nos voces eles elas meu minha meus minhas qual quais onde quem quanto porque voce voces entao fazer faz pode podem poderia deveria devo deve posso pelo pela cada outro outra quero preciso gostaria aqui agora ai la"
).split(" "));
const REFERENCE_MARKERS=/\b(esse|essa|isso|disso|dele|dela|daquilo|aquele|aquela|aquilo|ele|ela|la|ai|o mesmo|a mesma|no caso|nesse caso|e sobre|e quanto|esse assunto|esse tema|essa parte|aquele assunto)\b/;
const SHORT_FOLLOWUP=/^(?:e\s+(?:o|a|os|as|quanto|qual|como|onde|isso|esse|essa)\b|mas\s+(?:e|o|a|isso|esse|essa)\b|quanto\s+(?:custa|custam|vale|fica|tempo|mede|foi|era)\b|qual\s+(?:deles|delas|dos|das|desses|dessas|o\s+preco|a\s+data|o\s+valor)\b|quais\s+(?:deles|delas|dos|das)\b|como\s+(?:assim|funciona|fica)\b|onde\s+(?:fica|compra|encontro)\b)/;
const NOISE=/^(?:oi|ola|olá|bom dia|boa tarde|boa noite|ok|certo|beleza|blz|sim|nao|não|valeu|obrigado|obrigada|entendi|saquei|tchau|kkk+|rsrs+)$/i;
const norm=v=>String(v||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9\s]/g," ").replace(/\s+/g," ").trim();
const terms=v=>norm(v).split(" ").filter(w=>w.length>2&&!STOP.has(w));
const overlap=(a,b)=>{
 const A=new Set(terms(a)),B=new Set(terms(b));
 if(!A.size||!B.size)return 0;
 let count=0;for(const w of A)if(B.has(w))count++;
 return count/Math.max(1,Math.min(A.size,B.size));
};
function cleanTopic(value){
 return String(value||"")
  .replace(/^(?:me\s+)?(?:pesquis\w*|procura\w*|busca\w*|analisa\w*|explica\w*|fala\w*|conta\w*|diz\w*|mostra\w*)\s+(?:a\s+fundo\s+)?(?:sobre\s+|de\s+|do\s+|da\s+|em\s+)?/i,"")
  .replace(/[?!.]+$/,"").trim();
}
function resolveReference(question,history=[]){
 const q=String(question||"").trim(),qn=norm(q);
 const qTerms=terms(qn);
 const marker=REFERENCE_MARKERS.test(qn);
 const shortFollow=qTerms.length<=5&&SHORT_FOLLOWUP.test(qn);
 if(!marker&&!shortFollow)return{query:q,resolved:false,source:null,score:0};
 const messages=Array.isArray(history)?history.slice(-30):[];
 const candidates=[];
 for(let i=messages.length-1;i>=0;i--){
  const row=messages[i];
  if(!row||row.type!=="user")continue;
  const previous=String(row.text||row.content||"").trim();
  if(previous.length<8||previous.length>500||previous===q||NOISE.test(norm(previous))||/^\//.test(previous))continue;
  const topic=cleanTopic(previous);
  const tokens=terms(topic);
  if(tokens.length<2)continue;
  const similarity=overlap(q,topic);
  // Uma referência explícita pode herdar o tema mais recente; uma continuação
  // curta sem pronome exige pelo menos contexto sequencial muito próximo.
  const distance=messages.length-1-i;
  const score=(similarity*0.72)+(1/(distance+1))*0.28;
  if(marker||similarity>=0.2|| (shortFollow&&distance<=3))candidates.push({topic,source:previous,score,distance});
 }
 candidates.sort((a,b)=>b.score-a.score||a.distance-b.distance);
 const best=candidates[0];
 if(!best)return{query:q,resolved:false,source:null,score:0};
 const topicTerms=terms(best.topic).slice(0,10).join(" ");
 if(!topicTerms)return{query:q,resolved:false,source:null,score:0};
 return{
  query:q+" (contexto recente: "+topicTerms+")",
  resolved:true,
  source:best.source.slice(0,180),
  topic:topicTerms,
  score:Number(best.score.toFixed(3))
 };
}
function splitQuestion(question){
 const source=String(question||"").trim();
 if(source.length<65)return[];
 const separators=/\s+(?:e\s+tamb[eé]m|al[eé]m\s+disso|bem\s+como|e\s+ainda|tamb[eé]m\s+quero|tamb[eé]m\s+preciso|juntamente\s+com)\s+|\s*;\s*|\n+/i;
 let parts=source.split(separators).map(x=>x.trim()).filter(x=>x.length>=18);
 if(parts.length<2){
  const explicitTasks=/\s+e\s+(?=(?:tamb[eé]m\s+)?(?:pesquis\w*|procura\w*|busca\w*|compara\w*|analisa\w*|explica\w*|investiga\w*|descubra|liste|resuma|verifique|consulte)\b)/i;
  parts=source.split(explicitTasks).map(x=>x.trim()).filter(x=>x.length>=18);
 }
 if(parts.length<2||parts.length>4)return[];
 return parts.map(x=>x.replace(/^(?:e\s+)?(?:tamb[eé]m\s+)?/i,"").trim());
}
function responseShape(query){
 const q=norm(query);
 if(/\b(compar\w*|diferenca|versus|vs|qual e melhor)\b/.test(q))return"comparison";
 if(/\b(passo a passo|como instalar|como configurar|como fazer|tutorial)\b/.test(q))return"steps";
 if(/\b(top\s*\d+|liste|lista|quais sao|melhores|exemplos)\b/.test(q))return"list";
 if(/\b(linha do tempo|cronologia|quando aconteceu|historia)\b/.test(q))return"timeline";
 if(/\b(resuma|resumo|resumir|em poucas palavras)\b/.test(q))return"summary";
 return"direct_answer";
}
function plan(question,context={}){
 const raw=String(question||"").trim();
 const reference=resolveReference(raw,context.history);
 const query=reference.query||raw;
 const qn=norm(query);
 const facets=splitQuestion(query);
 const current=/\b(hoje|agora|atual|atuais|atualmente|ultima|ultimas|recente|recentes|202[5-9]|preco|precos|cotacao|noticia|noticias|lancamento|versao atual|disponibilidade|estoque|aberto agora)\b/.test(qn);
  const immediateCurrent=/\b(hoje|agora|aberto agora)\b/.test(qn);
  const recentCurrent=/\b(ultima|ultimas|recente|recentes|lancamento|lancamentos|noticia|noticias)\b/.test(qn);
  const volatileCurrent=/\b(preco|precos|cotacao|taxa|juros|selic|estoque|disponibilidade)\b/.test(qn);
 const explicit=/\b(pesquis\w*|procur\w*|busc\w*|fontes|referencias|links|investig\w*|aprofund\w*|verific\w*|confirme)\b/.test(qn);
 const compare=/\b(compar\w*|diferenca|versus|\bvs\b|melhor que)\b/.test(qn);
 const health=/\b(saude|saude|medicamento|remedio|sintoma|tratamento|diagnostico|efeito colateral|dose)\b/.test(qn);
 const legal=/\b(lei|decreto|portaria|regulamento|direito|juridic|processo|multa|imposto|tributo|contrato|licenciamento|ipva|detran|cnh|codigo de transito)\b/.test(qn);
 const finance=/\b(preco|precos|valor|valores|custo|custos|investimento|juros|taxa|cotacao|salario|beneficio)\b/.test(qn);
 const technical=/\b(especificacao|especificacoes|manual|garantia|compatibilidade|versao|requisito tecnico|documentacao oficial)\b/.test(qn);
 const primarySources=health||legal||finance||technical||/\b(oficial|fabricante|governo|ministerio|fonte primaria|documentacao)\b/.test(qn);
 const freshnessWindowDays=!current?0:(immediateCurrent?1:(recentCurrent?7:(volatileCurrent?30:((legal||technical)?180:365))));
 const complex=facets.length>1||terms(query).length>=18||compare||
  /\b(passo a passo|em detalhes|analise completa|por que.*como|causas.*consequencias|prós e contras|pros e contras)\b/.test(qn);
 const factual=/\b(quem foi|quando|onde|qual|quais|quantos|quantas|quanto|como funciona|o que e|historia de|significa)\b/.test(qn);
 const retrieval=explicit||current||complex||factual?"web+memory":"memory-first";
 const minimumIndependentDomains=current||primarySources||compare?3:(retrieval==="web+memory"?2:1);
 const requiredEvidence=[];
  if(current)requiredEvidence.push("publication_date_within_"+freshnessWindowDays+"_days");
 if(primarySources)requiredEvidence.push("primary_or_official_sources");
 if(compare)requiredEvidence.push("evidence_for_each_side");
 if(complex)requiredEvidence.push("coverage_of_each_subquestion");
 if(retrieval==="web+memory")requiredEvidence.push("read_pages_not_only_search_snippets");
 if(retrieval==="web+memory")requiredEvidence.push("independent_sources");
 return{
  version:2,
  query,
  referenceResolved:reference.resolved,
  referenceSource:reference.source||null,
  referenceTopic:reference.topic||null,
  facets,
  current,
   freshnessWindowDays,
  explicit,
  factual,
  compare,
  complex,
  primarySources,
  responseShape:responseShape(query),
  retrieval,
  mustReadPages:retrieval==="web+memory",
  minimumIndependentDomains,
  requiresCrossCheck:minimumIndependentDomains>=3,
  requiredEvidence,
  maxSubquestions:4,
  createdAt:Date.now()
 };
}
const COMMON_TWO_LEVEL=new Set(["com.br","org.br","gov.br","edu.br","net.br","co.uk","org.uk","ac.uk","com.au","net.au","org.au","co.nz","com.mx","com.ar","co.jp","com.sg"]);
function registeredDomain(url){
 try{
  const host=new URL(url).hostname.toLowerCase().replace(/^www\./,"");
  const parts=host.split(".");
  const suffix=parts.slice(-2).join(".");
  return COMMON_TWO_LEVEL.has(suffix)&&parts.length>=3?parts.slice(-3).join("."):suffix;
 }catch{return"";}
}
function assess(result,planInfo={}){
 const sources=Array.isArray(result?.fontes)?result.fontes:[];
 const synthesis=result?.sintese&&typeof result.sintese==="object"?result.sintese:{};
 const synthesisGroups=Array.isArray(synthesis.groups)?synthesis.groups:[];
 const conflictCount=Number(synthesis.conflictCount)||synthesisGroups.filter(x=>x?.status==="possible_conflict").length;
 const corroboratedCount=Number(synthesis.corroboratedCount)||synthesisGroups.filter(x=>x?.status==="corroborated").length;
 const singleSourceCount=Number(synthesis.singleSourceCount)||synthesisGroups.filter(x=>x?.status==="single_publisher").length;
 const read=sources.filter(x=>x?.readStatus==="read"&&x?.evidenceContributed===true);
 const metadata=sources.filter(x=>x?.readStatus==="metadata"&&x?.evidenceContributed===true);
 const snippets=sources.filter(x=>!["read","metadata"].includes(x?.readStatus));
 const domains=new Set(read.map(x=>registeredDomain(x.url)).filter(Boolean));
 const original=result?.conf||"baixa";
 const minimum=Math.max(1,Number(planInfo.minimumIndependentDomains)||2);
 const minimumForHighConfidence=Math.max(3,minimum);
  const requiresFreshDate=planInfo.current===true;
  const freshnessWindowDays=requiresFreshDate?Math.max(1,Number(planInfo.freshnessWindowDays)||365):0;
  const now=Date.now();
  const dayMs=86400000;
  const editorialDates=read.map(source=>{
   const candidates=[source.updatedAt,source.publishedAt].map(value=>Date.parse(value||"")).filter(Number.isFinite);
   return candidates.length?Math.max(...candidates):null;
  });
  const dated=editorialDates.filter(timestamp=>timestamp!==null);
  const dateEvidenceCount=dated.length;
  const freshDateEvidenceCount=dated.filter(timestamp=>
   timestamp<=now+dayMs&&now-timestamp<=freshnessWindowDays*dayMs
  ).length;
  const staleDateEvidenceCount=requiresFreshDate?Math.max(0,dateEvidenceCount-freshDateEvidenceCount):0;
  const minimumDateEvidence=requiresFreshDate?Math.min(2,minimum):0;
  const freshnessSatisfied=!requiresFreshDate||freshDateEvidenceCount>=minimumDateEvidence;
  let confidence="baixa";
  if(read.length>0&&domains.size>=minimumForHighConfidence&&original==="alta"&&freshnessSatisfied)confidence="alta";
  else if(read.length>0&&domains.size>=2&&original!=="baixa")confidence="média";
  if(conflictCount>0&&confidence==="alta")confidence="média";
  const warnings=[];
  if(!read.length)warnings.push("Nenhuma página foi lida e usada como evidência.");
  if(read.length&&domains.size<minimum)warnings.push("A resposta ainda não alcançou o mínimo de "+minimum+" domínio(s) independente(s) exigido para esta consulta.");
  if(snippets.length)warnings.push("Há resultados de busca listados que não foram confirmados por leitura da página.");
  if(metadata.length)warnings.push("Parte das referências contém apenas dados estruturados de API, não leitura integral.");
  if(conflictCount>0)warnings.push("Foram detectados "+conflictCount+" grupo(s) de afirmações divergentes. As versões originais foram preservadas e nenhuma foi escolhida automaticamente.");
  if(corroboratedCount>0)warnings.push(corroboratedCount+" grupo(s) apresentam semelhança textual forte entre domínios independentes; isso é corroboração textual, não prova definitiva de verdade.");
  if(requiresFreshDate&&dateEvidenceCount<minimumDateEvidence)warnings.push("A pesquisa exige datas de publicação/atualização, mas apenas "+dateEvidenceCount+" página(s) lida(s) informaram essa data nos metadados. A data de acesso não foi usada como substituta.");
  else if(requiresFreshDate&&!freshnessSatisfied)warnings.push("As datas editoriais encontradas estão fora da janela de "+freshnessWindowDays+" dias exigida para esta consulta atual. A data de acesso não substitui a publicação.");
 return{
  confidence,
  sourceCount:sources.length,
  readSourceCount:read.length,
  metadataSourceCount:metadata.length,
  snippetOnlyCount:snippets.length,
  domainCount:domains.size,
  minimumIndependentDomains:minimum,
   freshDateEvidenceCount,
   staleDateEvidenceCount,
   freshnessWindowDays,
  dateEvidenceCount,
  minimumDateEvidence,
  corroboratedCount,
  conflictCount,
  singleSourceCount,
  synthesisGroupCount:synthesisGroups.length,
   needsCaution:confidence==="baixa"||domains.size<minimum||(requiresFreshDate&&!freshnessSatisfied)||conflictCount>0,
  warnings
 };
}
function trace(planResult,audit){
 try{
  const key="bach_cognitive_traces_v1";
  const old=JSON.parse(sessionStorage.getItem(key)||"[]");
  old.push({
   at:Date.now(),query:String(planResult?.query||"").slice(0,180),
   retrieval:planResult?.retrieval||"memory-first",
   complex:planResult?.complex===true,subquestions:planResult?.facets?.length||0,
   confidence:audit?.confidence||null,readSources:audit?.readSourceCount||0,
   snippetOnly:audit?.snippetOnlyCount||0,domains:audit?.domainCount||0,
   corroborated:audit?.corroboratedCount||0,conflicts:audit?.conflictCount||0
  });
  sessionStorage.setItem(key,JSON.stringify(old.slice(-40)));
 }catch{}
}
function stats(){
 try{
  const rows=JSON.parse(sessionStorage.getItem("bach_cognitive_traces_v1")||"[]");
  return{runs:rows.length,last:rows.at(-1)||null};
 }catch{return{runs:0,last:null};}
}
export const AgenteCognitivo={plan,resolveReference,splitQuestion,assess,trace,stats};
