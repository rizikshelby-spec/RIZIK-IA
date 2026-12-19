/* BACH AI — síntese de evidências rastreável.
 * Só compara trechos efetivamente lidos. Não trata snippets como prova,
 * não escolhe uma versão quando fontes divergem e preserva a citação literal.
 */
const STOP = new Set((
 "a o as os um uma uns umas de do da dos das em no na nos nas por para com sem e ou que como qual quais"
 +" é ser foi são tem têm tinha tinham possui possuem apresenta apresentado entre sobre segundo conforme"
 +" seu sua seus suas este esta esse essa isso aquele aquela pelo pela pelos pelas"
).split(" "));
const UNITS = new Map([
 ["cm3","cm³"],["cm³","cm³"],["mm","mm"],["km","km"],["m","m"],
 ["kg","kg"],["g","g"],["mg","mg"],["ml","ml"],["l","l"],
 ["mah","mAh"],["gb","GB"],["tb","TB"],["mb","MB"],
 ["hz","Hz"],["khz","kHz"],["mhz","MHz"],["ghz","GHz"],
 ["kw","kW"],["w","W"],["cv","cv"],["hp","hp"],["bar","bar"],["psi","psi"],
 ["°c","°C"],["c","°C"],["%","%"]
]);
const normalize = value => String(value ?? "")
 .normalize("NFD").replace(/[\u0300-\u036f]/g,"")
 .toLowerCase().replace(/[^a-z0-9%°³$]+/g," ").replace(/\s+/g," ").trim();
const tokens = value => normalize(value).split(" ").filter(x=>x.length>1&&!STOP.has(x));
function registrableDomain(url="") {
 try {
  const parts=new URL(url).hostname.toLowerCase().replace(/^www\./,"").split(".").filter(Boolean);
  if(parts.length<=2)return parts.join(".");
  const suffix=parts.slice(-2).join(".");
  const multi=new Set(["com.br","org.br","gov.br","edu.br","net.br","co.uk","org.uk","ac.uk","com.au","net.au","org.au","co.nz","com.mx","com.ar","co.jp","co.in"]);
  return multi.has(suffix)?parts.slice(-3).join("."):suffix;
 } catch { return ""; }
}
function parsePtNumber(raw) {
 let value=String(raw||"").trim();
 if(value.includes(",")&&value.includes("."))value=value.replace(/\./g,"").replace(",",".");
 else if(value.includes(","))value=value.replace(",",".");
 else if(/^\d{1,3}(?:\.\d{3})+$/.test(value))value=value.replace(/\./g,"");
 const parsed=Number(value);
 return Number.isFinite(parsed)?parsed:null;
}
const MEASURE_RE=/(?:(R\$|US\$|\$)\s*)?(-?(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d+)?|-?\d+(?:[.,]\d+)?)\s*(mAh|cm³|cm3|kHz|MHz|GHz|kW|kg|mg|ml|mm|km|GB|TB|MB|Hz|W|cv|hp|bar|psi|°C|%|g|m|l|C)?/giu;
function measurements(text) {
 const found=[];
 for(const match of String(text||"").matchAll(MEASURE_RE)){
  const currency=match[1]||"";
  const unitRaw=match[3]||"";
  if(!currency&&!unitRaw)continue;
  const value=parsePtNumber(match[2]);
  if(value===null)continue;
  const unit=currency?currency.toUpperCase():UNITS.get(unitRaw.toLowerCase())||unitRaw;
  found.push({value,unit,raw:match[0],index:match.index});
 }
 return found;
}
function coreTokens(text, found=measurements(text)) {
 let core=String(text||"");
 for(const item of [...found].sort((a,b)=>b.index-a.index)){
  core=core.slice(0,item.index)+" "+core.slice(item.index+item.raw.length);
 }
 return tokens(core).filter(t=>!/^\d+$/.test(t));
}
function overlap(a,b) {
 const A=new Set(a),B=new Set(b);
 if(!A.size||!B.size)return {jaccard:0,shared:0};
 let shared=0;for(const token of A)if(B.has(token))shared++;
 return {jaccard:shared/(A.size+B.size-shared),shared};
}
function booleanClaim(text) {
 const value=normalize(text).replace(/\s+/g," ").trim();
 const patterns=[
  {verb:"compatibilidade",negative:/\bnao\s+(?:e|esta|fica)\s+compativel\s+com\s+(.+)$/i,positive:/\b(?:e|esta|fica)\s+compativel\s+com\s+(.+)$/i},
  {verb:"suporte",negative:/\bnao\s+(?:suporta|oferece|permite)\s+(.+)$/i,positive:/\b(?:suporta|oferece|permite)\s+(.+)$/i},
  {verb:"existencia",negative:/\bnao\s+(?:tem|possui|existe)\s+(.+)$/i,positive:/\b(?:tem|possui|existe)\s+(.+)$/i}
 ];
 for(const rule of patterns){
  const neg=value.match(rule.negative);
  if(neg)return {key:rule.verb+":"+neg[1],polarity:"negative"};
  const pos=value.match(rule.positive);
  if(pos){
   const previous=value.slice(0,pos.index).trim().split(/\s+/).pop();
   if(previous!=="nao")return {key:rule.verb+":"+pos[1],polarity:"positive"};
  }
 }
 return null;
}
function normalizePassages(input=[]) {
 const output=[],seen=new Set();
 for(const item of Array.isArray(input)?input:[]){
  const text=String(item?.text??item?.passage??"").trim();
  const url=String(item?.url??item?.sourceUrl??"").trim();
  const status=item?.readStatus||"unknown";
  if(!text||status!=="read"||item?.evidenceContributed!==true||!url)continue;
  let safeUrl;
  try{const u=new URL(url);if(!["https:","http:"].includes(u.protocol)||u.username||u.password)continue;safeUrl=u.href;}catch{continue;}
  const domain=registrableDomain(safeUrl);
  if(!domain)continue;
  const key=domain+"|"+normalize(text);
  if(seen.has(key))continue;
  seen.add(key);
  const id="E"+(output.length+1);
  output.push({
   id,text,url:safeUrl,domain,
   title:String(item?.title??item?.sourceTitle??domain).trim().slice(0,220)||domain,
   publishedAt:item?.publishedAt||null,updatedAt:item?.updatedAt||null,
   passageIndex:Number.isInteger(item?.passageIndex)?item.passageIndex:null,
   sourceId:String(item?.sourceId??item?.source_id??"").slice(0,120)
  });
 }
 return output;
}
function synthesize(input=[]) {
 const passages=normalizePassages(input);
 const agreements=[],contradictions=[];
 for(let i=0;i<passages.length;i++){
  for(let j=i+1;j<passages.length;j++){
   const a=passages[i],b=passages[j];
   if(a.domain===b.domain)continue;
   const ma=measurements(a.text),mb=measurements(b.text);
   let conflict=null;
   // Só sinaliza números quando cada trecho contém um único valor com unidade
   // comparável e os textos descrevem claramente o mesmo assunto/propriedade.
   if(ma.length===1&&mb.length===1&&ma[0].unit===mb[0].unit&&ma[0].value!==mb[0].value){
    const similarity=overlap(coreTokens(a.text,ma),coreTokens(b.text,mb));
    if(similarity.shared>=2&&similarity.jaccard>=0.55){
     conflict={kind:"numeric_value_mismatch",reason:"As fontes informam valores diferentes para trechos lexicalmente equivalentes.",valueA:ma[0].raw,valueB:mb[0].raw,similarity:Number(similarity.jaccard.toFixed(3))};
    }
   }
   if(!conflict){
    const pa=booleanClaim(a.text),pb=booleanClaim(b.text);
    if(pa&&pb&&pa.key===pb.key&&pa.polarity!==pb.polarity){
     conflict={kind:"opposite_assertions",reason:"As fontes fazem afirmações opostas sobre a mesma propriedade.",valueA:pa.polarity,valueB:pb.polarity};
    }
   }
   if(conflict){
    contradictions.push({evidence:[a.id,b.id],sources:[a,b].map(x=>({id:x.id,title:x.title,url:x.url,domain:x.domain,exactPassage:x.text})),...conflict});
    continue;
   }
   const ta=tokens(a.text),tb=tokens(b.text),similarity=overlap(ta,tb);
   if(similarity.shared>=5&&similarity.jaccard>=0.68){
    agreements.push({evidence:[a.id,b.id],domains:[a.domain,b.domain],similarity:Number(similarity.jaccard.toFixed(3)),reason:"Trechos de domínios independentes apresentam forte sobreposição textual; isso não prova equivalência semântica completa."});

   }
  }
 }
 const conflictIds=new Set(contradictions.flatMap(x=>x.evidence));
 const agreementIds=new Set(agreements.flatMap(x=>x.evidence));
 const singleSource=passages.filter(x=>!conflictIds.has(x.id)&&!agreementIds.has(x.id)).map(x=>x.id);
 return {
  version:1,
  passages,
  agreements,
  contradictions,
  singleSource,
  summary:{
   readPassages:passages.length,
   independentDomains:new Set(passages.map(x=>x.domain)).size,
   agreementPairs:agreements.length,
   contradictionPairs:contradictions.length,
   singleSourcePassages:singleSource.length
  },
  policy:"Somente trechos de páginas realmente lidas entram na síntese. Conflitos são expostos sem escolher um vencedor. Cada evidência mantém o trecho literal e a URL de origem."
 };
}
function formatEvidenceReport(result) {
 const data=result&&Array.isArray(result.passages)?result:synthesize(result);
 const lines=[];
 if(data.agreements.length){
  lines.push("**Concordância entre fontes independentes:**");
  for(const item of data.agreements)lines.push("- "+item.evidence.map(id=>"["+id+"]").join(" e ")+": forte sobreposição entre trechos de domínios distintos; confira as citações literais.");
 }
 if(data.contradictions.length){
  lines.push("**Contradições que precisam ser preservadas:**");
  for(const item of data.contradictions){
   lines.push("- ["+item.evidence[0]+"] informa **"+item.valueA+"**; ["+item.evidence[1]+"] informa **"+item.valueB+"**. "+item.reason+" A BACH não escolheu um dos valores.");
  }
 }
 if(data.singleSource.length){
  lines.push("**Afirmações sem confirmação independente localizada:** "+data.singleSource.map(id=>"["+id+"]").join(", ")+".");
 }
 if(data.passages.length){
  lines.push("**Trechos exatos e origem de cada evidência:**");
  for(const item of data.passages){
   lines.push("["+item.id+"] “"+item.text+"” — "+item.title+" ("+item.domain+") — "+item.url);
  }
 }
 return lines.join("\n");
}
function attachCitation(text,id) {
 return String(text||"")+" ["+id+"]";
}
export const EvidenceSynthesis={synthesize,formatEvidenceReport,attachCitation,registrableDomain,measurements,booleanClaim};
