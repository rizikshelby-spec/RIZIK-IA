import assert from "node:assert/strict";
import { EvidenceSynthesis } from "../sintese_evidencias.js";

const parsedUnits=EvidenceSynthesis.measurements("5.000 mAh; 2 mg; 8 km; 162,7 cm³.");
assert.deepEqual(parsedUnits.map(x=>x.unit),["mAh","mg","km","cm³"],"a unidade mais longa precisa ser capturada por inteiro");
assert.deepEqual(parsedUnits.map(x=>x.value),[5000,2,8,162.7]);

const one={
 text:"A bateria do iPhone 13 tem capacidade nominal de 3.227 mAh.",
 title:"Ficha técnica A",
 url:"https://fabricante-a.example.com/iphone-13",
 readStatus:"read",
 evidenceContributed:true
};
const two={
 text:"A bateria do iPhone 13 tem capacidade nominal de 3.240 mAh.",
 title:"Ficha técnica B",
 url:"https://laboratorio-b.example.org/iphone-13",
 readStatus:"read",
 evidenceContributed:true
};
const conflict=EvidenceSynthesis.synthesize([one,two]);
assert.equal(conflict.passages.length,2);
assert.equal(conflict.contradictions.length,1,"valores divergentes na mesma unidade e propriedade devem ser expostos");
assert.equal(conflict.contradictions[0].kind,"numeric_value_mismatch");
assert.equal(conflict.contradictions[0].valueA,"3.227 mAh");
assert.equal(conflict.contradictions[0].valueB,"3.240 mAh");
assert.deepEqual(conflict.contradictions[0].evidence,["E1","E2"]);
assert.match(EvidenceSynthesis.formatEvidenceReport(conflict),/Contradições que precisam ser preservadas/);
assert.match(EvidenceSynthesis.formatEvidenceReport(conflict),/3\.227 mAh/);
assert.match(EvidenceSynthesis.formatEvidenceReport(conflict),/3\.240 mAh/);

const positive={
 text:"O aparelho suporta carregamento sem fio.",
 title:"Manual positivo",
 url:"https://manual-a.example.com/device",
 readStatus:"read",evidenceContributed:true
};
const negative={
 text:"O aparelho não suporta carregamento sem fio.",
 title:"Manual negativo",
 url:"https://manual-b.example.org/device",
 readStatus:"read",evidenceContributed:true
};
assert.deepEqual(EvidenceSynthesis.booleanClaim(positive.text),{key:"suporte:carregamento sem fio",polarity:"positive"});
assert.deepEqual(EvidenceSynthesis.booleanClaim(negative.text),{key:"suporte:carregamento sem fio",polarity:"negative"});
const opposite=EvidenceSynthesis.synthesize([positive,negative]);
assert.equal(opposite.contradictions.length,1);
assert.equal(opposite.contradictions[0].kind,"opposite_assertions");

const sameA={
 text:"A Honda CG 160 usa motor de 162,7 cm³.",
 title:"Ficha Honda A",url:"https://fabricante-a.example.com/cg160",
 readStatus:"read",evidenceContributed:true
};
const sameB={
 text:"A Honda CG 160 usa motor de 162,7 cm³.",
 title:"Ficha Honda B",url:"https://fabricante-b.example.org/cg160",
 readStatus:"read",evidenceContributed:true
};
const agreement=EvidenceSynthesis.synthesize([sameA,sameB]);
assert.equal(agreement.agreements.length,1,"trechos semelhantes de domínios distintos devem ser marcados como concordância lexical");
assert.equal(agreement.contradictions.length,0);

const ignored=EvidenceSynthesis.synthesize([
 {...one,readStatus:"search_result",url:"https://snippet.example.net/a"},
 {...two,evidenceContributed:false,url:"https://not-read.example.net/b"},
 {...one,url:"javascript:alert(1)"},
 {...one,url:"https://usuario:senha@example.net/privado"}
]);
assert.equal(ignored.passages.length,0,"snippets, fontes sem evidência e URLs inválidas não podem entrar na síntese");
const missingReadProof=EvidenceSynthesis.synthesize([
 {text:one.text,title:"Sem estado de leitura",url:"https://unverified.example.net/a"},
 {text:one.text,title:"Sem marca de evidência",url:"https://unverified.example.org/b",readStatus:"read"}
]);
assert.equal(missingReadProof.passages.length,0,"ausência de status/evidência explícita deve falhar fechada");

const deduplicated=EvidenceSynthesis.synthesize([one,{...one}]);
assert.equal(deduplicated.passages.length,1,"mesmo trecho do mesmo domínio não deve duplicar evidência");

const dated=EvidenceSynthesis.synthesize([{
 ...one,publishedAt:"2026-12-18T00:00:00.000Z",updatedAt:"2026-12-19T00:00:00.000Z"
}]);
assert.equal(dated.passages[0].publishedAt,"2026-12-18T00:00:00.000Z");
assert.equal(dated.passages[0].updatedAt,"2026-12-19T00:00:00.000Z");

const mapped=EvidenceSynthesis.attachCitation("A bateria tem capacidade.",dated.passages[0].id);
assert.equal(mapped,"A bateria tem capacidade. [E1]");
assert.match(EvidenceSynthesis.formatEvidenceReport(dated),/A bateria do iPhone 13 tem capacidade nominal/);
assert.match(EvidenceSynthesis.formatEvidenceReport(dated),/https:\/\/fabricante-a\.example\.com/);

console.log("EvidenceSynthesis: citações literais, concordâncias, contradições e filtros de evidência aprovados.");
