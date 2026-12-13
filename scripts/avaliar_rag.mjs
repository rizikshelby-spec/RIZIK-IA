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
 return {id:test.id,topic:test.topic,expected:test.expected_source,rank:rank<0?null:rank+1,
  top_source:results[0]?.source.id||null,hit_at_5:rank>=0&&rank<5,hit_at_10:rank>=0};
});
const hit5=rows.filter(x=>x.hit_at_5).length/cases.length;
const hit10=rows.filter(x=>x.hit_at_10).length/cases.length;
const mrr=rows.reduce((sum,x)=>sum+(x.rank?1/x.rank:0),0)/cases.length;
const report={schema_version:1,kind:"retrieval-source-recall",cases:cases.length,hit_at_5:Number(hit5.toFixed(4)),
 hit_at_10:Number(hit10.toFixed(4)),mrr:Number(mrr.toFixed(4)),results:rows,
 note:"Mede recuperação da fonte esperada, não a qualidade factual da resposta gerada nem a compreensão geral do modelo."};
console.log(JSON.stringify(report,null,2));
fs.writeFileSync("rag/avaliacao-retrieval.json",JSON.stringify(report,null,2)+"\n");
if(hit10<0.70||mrr<0.35)process.exitCode=1;
