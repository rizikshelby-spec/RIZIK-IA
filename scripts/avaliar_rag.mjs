import fs from "node:fs";
import {gunzipSync} from "node:zlib";
import {BACHKnowledge} from "../rag.js";
const [indexPath,casesPath]=process.argv.slice(2);
if(!indexPath||!casesPath)throw new Error("Uso: node scripts/avaliar_rag.mjs <indice.json> <casos.json>");
const readStarted=performance.now();
const indexBytes=fs.readFileSync(indexPath);
const fileReadMs=performance.now()-readStarted;
const decodeStarted=performance.now();
const decodedIndexBytes=indexPath.endsWith(".gz")?gunzipSync(indexBytes):indexBytes;
const decompressMs=performance.now()-decodeStarted;
const decodedIndexText=decodedIndexBytes.toString("utf8");
const parseStarted=performance.now();
const index=JSON.parse(decodedIndexText);
const parseMs=performance.now()-parseStarted;
const cases=JSON.parse(fs.readFileSync(casesPath,"utf8"));
if(!Array.isArray(cases)||cases.length<3)throw new Error("A avaliação precisa de pelo menos três casos.");
const indexedSources=new Set(index.documents.map(doc=>String(doc.source_id||"")).filter(Boolean));
const stopWords=new Set(["a","o","as","os","um","uma","de","do","da","dos","das","e","ou","em","no","na","nos","nas","por","para","com","que","como","qual","quais","é","ser","ao","à","se","sua","seu","mais","menos","sobre","entre","também","tambem","relação","relacao","brasileiro","português","portugues","local","base","conhecimento","evidência","evidencia","relevante","usando"]);
function queryTerms(value){
 return [...new Set((String(value||"").normalize("NFKC").toLocaleLowerCase("pt-BR").match(/[\p{L}\p{N}_]+/gu)||[])
  .filter(term=>term.length>1&&!stopWords.has(term)).map(BACHKnowledge.normalizeTerm).filter(Boolean))];
}
function sourceDiagnostic(sourceId,query){
 const sourceDocs=index.documents.filter(doc=>String(doc.source_id||"")===String(sourceId));
 const terms=new Set(sourceDocs.flatMap(doc=>{
  const values=Array.isArray(doc.terms)?doc.terms:String(doc.text||"").match(/[\p{L}\p{N}_]+/gu)||[];
  return values.map(BACHKnowledge.normalizeTerm);
 }));
 const expectedTerms=queryTerms(query);
 const matches=expectedTerms.map(queryTerm=>({query_term:queryTerm,indexed_terms:BACHKnowledge.orthographicVariants(queryTerm).filter(term=>terms.has(term))}));
 return {indexed_documents:sourceDocs.length,query_terms:expectedTerms,
  query_terms_in_source:matches.filter(match=>match.indexed_terms.length).map(match=>match.query_term),
  matched_index_terms:matches.flatMap(match=>match.indexed_terms)};
}
const rows=cases.map(test=>{
 const searchStarted=performance.now();
 const results=BACHKnowledge.searchIndex(index,test.query,{limit:10});
 const searchMs=Number((performance.now()-searchStarted).toFixed(3));
 const rank=results.findIndex(hit=>hit.source.id===test.expected_source);
 const target=results.find(hit=>hit.source.id===test.expected_source);
 const expectedInIndex=indexedSources.has(test.expected_source);
 const sourceDiagnosticData=sourceDiagnostic(test.expected_source,test.query);
 return {id:test.id,topic:test.topic,query:test.query,query_type:test.query_type||"unspecified",expected:test.expected_source,
  expected_in_index:expectedInIndex,status:!expectedInIndex?"source-not-indexed":rank<0?"not-retrieved":"retrieved",
  rank:rank<0?null:rank+1,top_source:results[0]?.source.id||null,
  top_sources:[...new Set(results.map(hit=>hit.source.id).filter(Boolean))],
  source_match_coverage:target?.sourceMatchCoverage||0,search_ms:searchMs,source_diagnostic:sourceDiagnosticData,hit_at_1:expectedInIndex&&rank===0,
  hit_at_5:expectedInIndex&&rank>=0&&rank<5,hit_at_10:expectedInIndex&&rank>=0};
});
const evaluated=rows.filter(row=>row.expected_in_index);
const hitAt=k=>evaluated.length?evaluated.filter(row=>row["hit_at_"+k]).length/evaluated.length:0;
const hit1=hitAt(1),hit5=hitAt(5),hit10=hitAt(10);
const mrr=evaluated.length?evaluated.reduce((sum,row)=>sum+(row.rank?1/row.rank:0),0)/evaluated.length:0;
const indexedCaseCoverage=evaluated.length/rows.length;
const qualityGate={passed:indexedCaseCoverage>=0.80&&hit10===1&&mrr>=0.90,minimum_indexed_case_coverage:0.80,minimum_hit_at_10:1,minimum_mrr:0.90};
const queryTypeCounts=Object.fromEntries([...new Set(rows.map(x=>x.query_type))].map(type=>[type,rows.filter(x=>x.query_type===type).length]));
const expectedSources=[...new Set(cases.map(test=>String(test.expected_source||"")).filter(Boolean))].sort();
const unavailable=rows.filter(row=>!row.expected_in_index).map(({id,expected,query,topic})=>({id,expected,query,topic,status:"source-not-indexed"}));
const searchTimes=rows.map(row=>row.search_ms).sort((a,b)=>a-b);
const percentile=(values,p)=>values.length?values[Math.min(values.length-1,Math.ceil(values.length*p)-1)]:0;
const performanceMetrics={
 compressed_index_bytes:indexBytes.length,
 uncompressed_index_bytes:decodedIndexBytes.length,
 document_count:index.documents.length,
 file_read_ms:Number(fileReadMs.toFixed(3)),
 decompress_ms:Number(decompressMs.toFixed(3)),
 json_parse_ms:Number(parseMs.toFixed(3)),
 first_search_ms:searchTimes[0]||0,
 median_search_ms:Number(percentile(searchTimes,0.50).toFixed(3)),
 p95_search_ms:Number(percentile(searchTimes,0.95).toFixed(3)),
 max_search_ms:Number(Math.max(0,...searchTimes).toFixed(3))
};
const report={schema_version:4,kind:"retrieval-source-recall",cases:cases.length,evaluated_cases:evaluated.length,
 performance:performanceMetrics,
 indexed_case_coverage:Number(indexedCaseCoverage.toFixed(4)),quality_gate:qualityGate,
 unavailable_cases:unavailable,query_types:queryTypeCounts,indexed_sources:[...indexedSources].sort(),
 missing_expected_sources:expectedSources.filter(source=>!indexedSources.has(source)),
 hit_at_1:Number(hit1.toFixed(4)),hit_at_5:Number(hit5.toFixed(4)),hit_at_10:Number(hit10.toFixed(4)),
 mrr:Number(mrr.toFixed(4)),failures:evaluated.filter(x=>!x.hit_at_10),results:rows,
 note:"Consultas cuja fonte esperada ainda não está no índice aprovado são reportadas como indisponíveis, fora das métricas de recuperação. As métricas não medem correção factual, qualidade da resposta, validade das citações ou necessidade de abstenção."};
console.log(JSON.stringify(report,null,2));
fs.writeFileSync("rag/avaliacao-retrieval.json",JSON.stringify(report,null,2)+"\n");
if(!qualityGate.passed)process.exitCode=1;
