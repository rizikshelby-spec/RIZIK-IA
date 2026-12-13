import assert from "node:assert/strict";
import {
  DIM,HIDDEN,FEATURE_SPEC,INTENCOES,norm,vetorizar,dividirDatasetEstratificado
} from "../neural_core.mjs";
import { BASE_TREINO, CONTAGEM_POR_INTENCAO } from "../dataset_intencoes.mjs";

assert.equal(DIM,384);
assert.equal(HIDDEN,64);
assert.equal(INTENCOES.length,12);
assert.equal(FEATURE_SPEC,"bach-hash-ngram-384-v1");
assert.equal(norm("Obgd, vc!"),"obrigado voce");
assert.equal(vetorizar("oi BACH").length,DIM);
assert.ok(BASE_TREINO.length >= 200);
assert.equal(Object.keys(CONTAGEM_POR_INTENCAO).length,INTENCOES.length);
for(const label of INTENCOES)assert.ok(CONTAGEM_POR_INTENCAO[label] >= 10, "poucos exemplos para "+label);
const baseKeys=new Set();
for(const [texto,label] of BASE_TREINO){const key=label+"|"+norm(texto);assert.equal(baseKeys.has(key),false,"base contém duplicata");baseKeys.add(key);}
assert.equal(BASE_TREINO.some(([texto])=>/meu nome e rizik/i.test(texto)),false,"não incluir identificador pessoal na base");

const dataset=[];
for(const label of INTENCOES){
  for(let i=0;i<6;i++)dataset.push(["exemplo "+label+" número "+i,label]);
}
const a=dividirDatasetEstratificado(dataset,12345);
const b=dividirDatasetEstratificado(dataset,12345);
assert.equal(a.train.length,48);
assert.equal(a.validation.length,12);
assert.equal(a.test.length,12);
assert.deepEqual(a,b);
const key=row=>row[1]+"|"+norm(row[0]);
const sets=[a.train,a.validation,a.test].map(rows=>new Set(rows.map(key)));
for(let i=0;i<sets.length;i++)for(let j=i+1;j<sets.length;j++){
  for(const item of sets[i])assert.equal(sets[j].has(item),false,"amostras vazaram entre divisões");
}
for(const label of INTENCOES){
  assert.ok(a.train.some(x=>x[1]===label));
  assert.ok(a.validation.some(x=>x[1]===label));
  assert.ok(a.test.some(x=>x[1]===label));
}
assert.throws(()=>dividirDatasetEstratificado([["um","saudacao"],["dois","saudacao"]]),/pelo menos 3 exemplos/);
console.log("OK: dimensões compartilhadas, normalização, vetor, split estratificado, determinismo e isolamento do teste.");
