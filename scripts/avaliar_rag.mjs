import fs from "node:fs";
import { gunzipSync } from "node:zlib";
import { BACHKnowledge } from "../rag.js";
const [indexPath,casesPath]=process.argv.slice(2);
if(!indexPath||!casesPath)throw new Error("Uso: node scripts/avaliar_rag.mjs <indice.json> <casos.json>");
const indexBytes=fs.readFileSync(indexPath);
const index=JSON.parse(indexPath.endsWith(".gz")?gunzipSync(indexBytes).toString("utf8"):indexBytes.toString("utf8"));
const cases=JSON.parse(fs.readFileSync(casesPath,"utf8"));
if(!Array.isArray(cases)||cases.length<3)throw new Error("A avaliação precisa de pelo menos três casos.");
const rows=cases.map(test=>{
 const results=BACHKnowledge.searchIndex(index,test.query,{limit:10});
 const rank=results.findIndex(hit=>hit.source.id===test.expected_source);
 const target=results.find(hit=>hit.source.id===test.expected_source);
 return {id:test.id,topic:test.topic,query_type:test.query_type||"unspecified",expected:test.expected_source,rank:rank<0?null:rank+1,
  top_source:results[0]?.source.id||null,top_sources:[...new Set(results.map(hit=>hit.source.id).filter(Boolean))],
  source_match_coverage:target?.sourceMatchCoverage||0,hit_at_1:rank===0,hit_at_5:rank>=0&&rank<5,hit_at_10:rank>=0};
});
const hit5=rows.filter(x=>x.hit_at_5).length/cases.length;
const hit10=rows.filter(x=>x.hit_at_10).length/cases.length;
const mrr=rows.reduce((sum,x)=>sum+(x.rank?1/x.rank:0),0)/cases.length;
const hit1=rows.filter(x=>x.hit_at_1).length/cases.length;
const queryTypeCounts=Object.fromEntries([...new Set(rows.map(x=>x.query_type))].map(type=>[type,rows.filter(x=>x.query_type===type).length]));
const report={schema_version:2,kind:"retrieval-source-recall",cases:cases.length,query_types:queryTypeCounts,
 hit_at_1:Number(hit1.toFixed(4)),hit_at_5:Number(hit5.toFixed(4)),hit_at_10:Number(hit10.toFixed(4)),mrr:Number(mrr.toFixed(4)),
 failures:rows.filter(x=>!x.hit_at_10),results:rows,
 note:"Mede somente a recuperação e o ranking das fontes esperadas. Não mede correção factual, qualidade da resposta, validade das citações ou necessidade de abstenção."};
console.log(JSON.stringify(report,null,2));
fs.writeFileSync("rag/avaliacao-retrieval.json",JSON.stringify(report,null,2)+"\n");
if(hit10<1||mrr<0.90)process.exitCode=1;
