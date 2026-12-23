import fs from "node:fs";
import { LinguagemPtBR } from "../linguagem_ptbr.js";

export function normalizeEval(value) {
  return String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g,"")
    .toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
}
function proseOnly(value) {
  const fence=String.fromCharCode(96).repeat(3);
  return String(value ?? "").replace(new RegExp(fence+"[\\s\\S]*?"+fence,"g")," ")
    .replace(/\x60[^\x60]*\x60/g," ").replace(/https?:\/\/\S+/g," ");
}
function words(value) {
  return normalizeEval(value).split(/\s+/).filter(Boolean);
}
export function repetitionMetrics(answers) {
  const normalized=(Array.isArray(answers)?answers:[]).map(x=>normalizeEval(x)).filter(Boolean);
  const frequencies=new Map();
  let total=0;
  for(const answer of normalized){
    const tokens=words(answer);
    for(let i=0;i<=tokens.length-4;i++){
      const gram=tokens.slice(i,i+4).join(" ");
      frequencies.set(gram,(frequencies.get(gram)||0)+1);total++;
    }
  }
  const repeated=[...frequencies.values()].reduce((sum,count)=>sum+(count>1?count:0),0);
  const unique=new Set(normalized);
  return {
    answers:normalized.length,
    exact_duplicate_rate:normalized.length?Number((1-unique.size/normalized.length).toFixed(4)):0,
    repeated_fourgram_rate:total?Number((repeated/total).toFixed(4)):0,
    repeated_fourgrams:[...frequencies].filter(([,count])=>count>1).slice(0,20).map(([text,count])=>({text,count}))
  };
}
export function portugueseSignals(answer) {
  const prose=proseOnly(answer);
  const warnings=[];
  if(/[\uFFFD]|Ã[¡-¿]|Â[ªº]|â€[™œ“”]/.test(prose))warnings.push("possible_encoding_corruption");
  if(/\b(as an ai|i can help|here is|the answer is|to summarize)\b/i.test(prose))warnings.push("english_boilerplate_in_ptbr_response");
  if(!String(answer??"").trim())warnings.push("empty_answer");
  const audit=LinguagemPtBR.audit(prose,{language:"pt-BR"});
  for(const item of audit.issues||[]){
    const code=typeof item==="string"?item:item.code;
    if(code&&!warnings.includes(code))warnings.push(code);
  }
  return {
    warnings,
    clean:warnings.length===0,
    vocabulary:audit.vocabulary||LinguagemPtBR.lexicalMetrics(prose)
  };
}
function numbersIn(text) {
  return [...new Set(String(text??"").replace(/\[K\d+\]/g," ").match(/\b\d+(?:[.,]\d+)?\b/g)||[])];
}
function urlsIn(text) {
  return [...new Set(String(text??"").match(/https?:\/\/[^\s)\]]+/g)||[])];
}
export function auditGrounding(answer,evidence=[]) {
  if(!Array.isArray(evidence)||!evidence.length){
    return {applicable:false,valid:null,unknown_citations:[],unsupported_numbers:[],unsupported_urls:[]};
  }
  const allowedIds=new Set(evidence.map(x=>String(x.id||"")).filter(Boolean));
  const knownText=evidence.map(x=>String(x.text||"")).join(" ");
  const knownNumbers=new Set(numbersIn(knownText));
  const knownUrls=new Set(evidence.map(x=>String(x.url||"")).filter(Boolean));
  const citations=[...new Set([...String(answer??"").matchAll(/\[(K\d+)\]/g)].map(m=>m[1]))];
  const unknown=citations.filter(id=>!allowedIds.has(id));
  const unsupportedNumbers=numbersIn(answer).filter(value=>!knownNumbers.has(value));
  const unsupportedUrls=urlsIn(answer).filter(value=>!knownUrls.has(value));
  return {applicable:true,valid:unknown.length===0&&unsupportedNumbers.length===0&&unsupportedUrls.length===0,
    unknown_citations:unknown,unsupported_numbers:unsupportedNumbers,unsupported_urls:unsupportedUrls};
}
export function evaluateCase(test,answer) {
  const text=String(answer??"");
  const normalized=normalizeEval(text);
  const required=(test.required_terms||[]).map(term=>({term,found:normalized.includes(normalizeEval(term))}));
  const forbidden=(test.forbidden_terms||[]).filter(term=>normalized.includes(normalizeEval(term)));
  const language=portugueseSignals(text);
  const grounding=auditGrounding(text,test.evidence||[]);
  return {
    id:test.id,category:test.category,answered:!!text.trim(),
    required_terms_found:required.filter(x=>x.found).length,
    required_terms_total:required.length,
    required_terms_missing:required.filter(x=>!x.found).map(x=>x.term),
    forbidden_terms_found:forbidden,
    language_warnings:language.warnings,
    vocabulary:language.vocabulary,
    grounding,
    objective_pass:!!text.trim()&&required.every(x=>x.found)&&forbidden.length===0&&grounding.valid!==false
  };
}
export function evaluateRun(benchmark,responses) {
  if(!benchmark||!Array.isArray(benchmark.cases)||!Array.isArray(responses))throw new TypeError("Benchmark ou respostas em formato inválido.");
  const byId=new Map(responses.filter(x=>x&&typeof x.id==="string").map(x=>[x.id,x]));
  const rows=benchmark.cases.map(test=>{
    const response=byId.get(test.id);
    const review=response?.review&&typeof response.review==="object"?response.review:{};
    const requiredReview=Array.isArray(test.review)?test.review:[];
    const invalidReview=requiredReview.filter(key=>!Number.isFinite(review[key])||review[key]<1||review[key]>5);
    return {
      ...evaluateCase(test,response?.answer||""),
      review:Object.keys(review).length?review:null,
      review_audit:{
        required:requiredReview,
        completed:requiredReview.filter(key=>Number.isFinite(review[key])&&review[key]>=1&&review[key]<=5),
        missing_or_invalid:invalidReview,
        complete:invalidReview.length===0
      }
    };
  });
  const answered=rows.filter(x=>x.answered);
  const requiredTotal=rows.reduce((sum,x)=>sum+x.required_terms_total,0);
  const requiredFound=rows.reduce((sum,x)=>sum+x.required_terms_found,0);
  const groundingRows=rows.filter(x=>x.grounding.applicable);
  const reviews=rows.flatMap(x=>x.review&&typeof x.review==="object"?Object.entries(x.review):[])
    .filter(([,score])=>Number.isFinite(score)&&score>=1&&score<=5);
  const reviewAverages={};
  for(const [key,score] of reviews.reduce((map,[key,value])=>map.set(key,[...(map.get(key)||[]),value]),new Map())){
    reviewAverages[key]=Number((score.reduce((sum,value)=>sum+value,0)/score.length).toFixed(2));
  }
  const repetitions=repetitionMetrics(answered.map(x=>byId.get(x.id)?.answer||""));
  return {
    schema_version:1,benchmark:benchmark.title||"BACH conversation benchmark",
    cases_total:rows.length,cases_answered:answered.length,
    objective_pass_rate:rows.length?Number((rows.filter(x=>x.objective_pass).length/rows.length).toFixed(4)):0,
    required_term_coverage:requiredTotal?Number((requiredFound/requiredTotal).toFixed(4)):null,
    repetition:repetitions,
    language_warning_count:rows.reduce((sum,x)=>sum+x.language_warnings.length,0),
    vocabulary_metrics:(()=>{const values=rows.filter(x=>x.answered&&x.vocabulary?.word_count>0).map(x=>x.vocabulary);const content=values.reduce((sum,x)=>sum+x.content_word_count,0);const unique=values.reduce((sum,x)=>sum+x.unique_content_word_count,0);return{answers:values.length,total_content_words:content,total_unique_content_words:unique,aggregate_content_lexical_diversity:content?Number((unique/content).toFixed(4)):null};})(),
    grounded_cases:groundingRows.length,
    grounded_cases_passed:groundingRows.filter(x=>x.grounding.valid).length,
    grounding_failures:groundingRows.filter(x=>!x.grounding.valid).map(x=>({id:x.id,...x.grounding})),
    human_review_count:reviews.length,human_review_averages:reviewAverages,
    human_review_cases_required:rows.filter(x=>x.review_audit.required.length>0).length,
    human_review_cases_complete:rows.filter(x=>x.review_audit.required.length>0&&x.review_audit.complete).length,
    human_review_missing:rows.filter(x=>!x.review_audit.complete).map(x=>({id:x.id,missing_or_invalid:x.review_audit.missing_or_invalid})),
    human_review_complete:rows.every(x=>x.review_audit.complete),
    results:rows,
    limitations:[
      "A taxa de termos obrigatórios mede cobertura do contrato de teste, não compreensão geral.",
      "O detector de fundamentação verifica IDs de citação, números e URLs somente nos casos que fornecem evidências.",
      "A qualidade gramatical, correção do raciocínio e utilidade precisam de revisão humana; não são inferidas por heurísticas superficiais."
    ]
  };
}
if(process.argv[1]?.endsWith("avaliar_qualidade_conversacional.mjs")){
  const [benchmarkPath,responsesPath,reportPath]=process.argv.slice(2);
  if(!benchmarkPath||!responsesPath)throw new Error("Uso: node scripts/avaliar_qualidade_conversacional.mjs <benchmark.json> <respostas.json> [relatorio.json]");
  const benchmark=JSON.parse(fs.readFileSync(benchmarkPath,"utf8"));
  const responses=JSON.parse(fs.readFileSync(responsesPath,"utf8"));
  const report=evaluateRun(benchmark,responses);
  const json=JSON.stringify(report,null,2);
  console.log(json);
  if(reportPath)fs.writeFileSync(reportPath,json+"\n");
  if(report.cases_answered!==report.cases_total||report.results.some(row=>!row.objective_pass)||!report.human_review_complete)process.exitCode=1;
}
