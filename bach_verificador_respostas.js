/* BACH AI — verificador determinístico e conservador de respostas.
 * Valida integridade das citações e consistência factual estruturável.
 * NÃO declara entailment semântico: similaridade lexical não é prova.
 */
const normalize = value => String(value ?? "")
 .normalize("NFD").replace(/[\u0300-\u036f]/g,"")
 .toLowerCase().replace(/[^a-z0-9%°³$]+/g," ").replace(/\s+/g," ").trim();

const STOP = new Set(("a o as os um uma uns umas de do da dos das em no na nos nas por para com sem e ou que como qual quais é ser foi são tem têm tinha seu sua seus suas este esta esse essa isso aquele aquela pelo pela pelos").split(" "));

function splitSegments(text) {
 return String(text||"")
  .split(/(?<=[.!?])\s+(?!\[E\d+\])|\n+/)
  .map(value=>value.trim())
  .filter(Boolean);
}
function citationIds(text) {
 return [...String(text||"").matchAll(/\[(E\d+)\]/g)].map(match=>match[1]);
}
function tokens(text) {
 return normalize(text).split(" ").filter(token=>token.length>1&&!STOP.has(token)&&!/^\d+$/.test(token));
}
function numericFacts(text) {
 const expression=/(R\$|US\$|\$)?\s*(-?(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d+)?|-?\d+(?:[.,]\d+)?)\s*(mAh|cm³|cm3|km|mm|kg|mg|ml|gb|tb|mb|hz|khz|mhz|ghz|kw|w|cv|hp|bar|psi|°c|%|g|m|l)?/giu;
 const facts=[];
 for(const match of String(text||"").matchAll(expression)){
  const currency=match[1]||"",raw=match[2],unit=(match[3]||"").toLowerCase();
  if(!currency&&!unit)continue;
  let number=raw;
  if(number.includes(",")&&number.includes("."))number=number.replace(/\./g,"").replace(",",".");
  else if(number.includes(","))number=number.replace(",",".");
  else if(/^\d{1,3}(?:\.\d{3})+$/.test(number))number=number.replace(/\./g,"");
  const value=Number(number);
  if(!Number.isFinite(value))continue;
  facts.push({value,unit:currency?currency.toUpperCase():unit});
 }
 return facts;
}
function sameFact(a,b) { return a.unit===b.unit&&a.value===b.value; }
function overlapRatio(a,b) {
 const A=new Set(tokens(a)),B=new Set(tokens(b));
 if(!A.size)return 0;
 let count=0;for(const token of A)if(B.has(token))count++;
 return count/A.size;
}
function isFactualSegment(segment) {
 // Marcadores de lista fazem parte da afirmação e não podem ser descartados.
 const content=String(segment||"")
  .replace(/^\s*(?:[-*•]\s+|\d+[.)]\s+)/,"")
  .trim();
 const value=normalize(content);
 if(value.length<22)return false;
 if(/^#{1,6}\s/.test(content))return false;
 return !/^(?:fontes usadas|origem local|observacao|nota)\s*:/i.test(value);
}
function audit(answer, options={}) {
 const text=String(answer||"").trim();
 const evidence=options.evidence&&typeof options.evidence==="object"?options.evidence:{};
 const passages=Array.isArray(evidence.passages)?evidence.passages:[];
 const byId=new Map(passages.filter(item=>item&&/^E\d+$/.test(String(item.id||""))).map(item=>[String(item.id),item]));
 const ids=citationIds(text);
 const unknown=[...new Set(ids.filter(id=>!byId.has(id)))];
 const segments=splitSegments(text).filter(isFactualSegment);
 const uncitedSegments=segments.filter(segment=>citationIds(segment).length===0);
 const unsupportedSegments=[];
 const conflicts=Array.isArray(evidence.contradictions)?evidence.contradictions:[];
 const warnings=[];
 const checked=[];
 for(const segment of segments){
  const refs=[...new Set(citationIds(segment))].filter(id=>byId.has(id));
  if(!refs.length)continue;
  const cited=refs.map(id=>byId.get(id));
  const answerFacts=numericFacts(segment);
  const sourceFacts=cited.flatMap(item=>numericFacts(item.text));
  const missingFacts=answerFacts.filter(fact=>!sourceFacts.some(source=>sameFact(fact,source)));
  if(missingFacts.length){
   unsupportedSegments.push({segment,reason:"numeric_fact_not_found_in_cited_passages",facts:missingFacts});
   continue;
  }
  const coverage=Math.max(...cited.map(item=>overlapRatio(segment,item.text)),0);
  checked.push({segment,citations:refs,lexicalCoverage:Number(coverage.toFixed(3)),numericFactsChecked:answerFacts.length});
  if(coverage<0.20){
   warnings.push({kind:"weak_lexical_overlap",segment,citations:refs});
  }
 }
 if(unknown.length)warnings.push({kind:"unknown_citation_ids",ids:unknown});
 if(uncitedSegments.length)warnings.push({kind:"uncited_factual_segments",count:uncitedSegments.length});
 if(conflicts.length)warnings.push({kind:"source_contradictions",count:conflicts.length});
 if(unsupportedSegments.length)warnings.push({kind:"unsupported_structured_facts",count:unsupportedSegments.length});
 if(!passages.length){
  return {version:1,status:"not_verifiable",validCitationIds:[],unknownCitationIds:unknown,uncitedSegments,unsupportedSegments,conflicts,warnings:[...warnings,{kind:"no_evidence"}],checked,abstain:true,semanticEntailment:"not_evaluated"};
 }
 const validCitationIds=[...new Set(ids.filter(id=>byId.has(id)))];
 let status="partially_supported";
 if(unknown.length||unsupportedSegments.length)status="unsupported";
 else if(conflicts.length)status="conflicted";
 else if(!validCitationIds.length||uncitedSegments.length)status="partially_supported";
 else if(checked.length&&checked.every(item=>item.lexicalCoverage>=0.20))status="partially_supported";
 else status="not_verifiable";
 const criticalUnsupported=unknown.length>0||unsupportedSegments.length>0;
 const conflictIds=[...new Set(conflicts.flatMap(item=>Array.isArray(item?.evidence)?item.evidence:[]).map(String))];
 const acknowledgesConflict=/\b(?:diverg\w*|discord\w*|conflit\w*|contrad\w*|fontes? (?:informam|apresentam|indicam) valores? diferentes)\b/i.test(text);
 const conflictFullyCited=conflictIds.length>0&&conflictIds.every(id=>validCitationIds.includes(id));
 const conflictAcknowledged=conflicts.length>0&&acknowledgesConflict&&conflictFullyCited;
 const abstain=criticalUnsupported||(status==="conflicted"&&!conflictAcknowledged)||status==="not_verifiable";
 if(!warnings.some(item=>item.kind==="semantic_entailment_not_proven")){
  warnings.push({kind:"semantic_entailment_not_proven",message:"Citações e consistência estruturada foram verificadas; a relação semântica completa entre afirmação e fonte não foi provada."});
 }
 return {version:1,status,validCitationIds,unknownCitationIds:unknown,uncitedSegments,unsupportedSegments,conflicts,warnings,checked,abstain,conflictAcknowledged,semanticEntailment:"not_evaluated"};
}
export const BACHResponseVerifier={audit,splitSegments,citationIds,numericFacts,overlapRatio,isFactualSegment};
