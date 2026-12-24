import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createReviewQueue} from "../aprendizado_controlado.js";
const map=new Map();
const storage={getItem:k=>map.has(k)?map.get(k):null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)};
let now=1000;
const queue=createReviewQueue({storage,now:()=>now});
const allowed=["saudacao","conversa_geral","pesquisa"];
const first=queue.propose("Oi, tudo bem BACH?","saudacao",allowed);
assert.equal(first.ok,true);
assert.equal(first.signals,1);
assert.equal(queue.list().length,1);
assert.equal(queue.approve(first.id,()=>false).reason,"apply_rejected","sem callback que aplique pesos, não deve remover a proposta");
assert.equal(queue.list().length,1);
now+=1000;
const duplicate=queue.propose("Oi, tudo bem BACH?","saudacao",allowed);
assert.equal(duplicate.id,first.id);
assert.equal(duplicate.signals,2);
assert.equal(queue.list()[0].signals,2);
assert.equal(queue.approve(first.id,(text,intent)=>text==="Oi, tudo bem BACH?"&&intent==="saudacao").ok,true);
assert.equal(queue.list().length,0);
const second=queue.propose("A pergunta nova, não entendi a intenção.","conversa_geral",allowed);
assert.equal(second.ok,true);
assert.equal(queue.reject(second.id).removed,1);
for(const text of [
 "meu email teste@example.com",
 "meu CPF 123.456.789-09",
 "meu telefone 11987654321",
 "minha senha: segredo123",
 "use o token sk-12345678901234567890",
 "meu diagnóstico médico"
]){
 assert.equal(queue.propose(text,"conversa_geral",allowed).ok,false,"conteúdo privado deve ser barrado: "+text);
}
assert.equal(queue.propose("Frase qualquer","rótulo_inexistente",allowed).ok,false);
const noStorage=createReviewQueue({storage:null});
assert.equal(noStorage.propose("Uma frase de teste sem storage","conversa_geral",allowed).ok,false,"fila sem armazenamento não pode afirmar que salvou a sugestão");
assert.equal(queue.clear(),true);
assert.equal(queue.list().length,0);

const nluSource=readFileSync(new URL("../nlu_neural.js",import.meta.url),"utf8");
assert.match(nluSource,/sugerirAprendizado/,"correções devem entrar na fila de revisão");
assert.doesNotMatch(nluSource,/reinforce\(falhaTxt/,"a reformulação nunca deve atualizar pesos automaticamente");
assert.match(nluSource,/function registrarSucessoAposFalha\(\)[\s\S]*?return false/);
assert.match(nluSource,/function registrarCorrecaoExplicita/);


const neuralSource=readFileSync(new URL("../rede_neural.js",import.meta.url),"utf8");
assert.match(neuralSource,/const suggestion = sugerirAprendizado\(m\[1\], m\[2\]\.toLowerCase\(\)\)/,
 "o comando ensinar deve criar uma proposta, não treinar diretamente");
assert.ok(neuralSource.includes("if(!salvarLocal())"),"aprovação precisa verificar persistência dos pesos");
assert.ok(neuralSource.includes("net.W1=previous.W1")&&neuralSource.includes("net.extraSamples=previous.extraSamples"),
 "se o salvamento falhar, pesos e exemplos devem voltar ao estado anterior");

console.log("AprendizadoControlado: fila local, deduplicação, privacidade e aprovação explícita aprovadas.");
