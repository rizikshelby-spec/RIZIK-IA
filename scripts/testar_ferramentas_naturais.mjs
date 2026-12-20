import assert from "node:assert/strict";
import {Finance} from "../finance.js";
import {Science} from "../science.js";
import {Education} from "../education.js";

const oldStorage=Object.getOwnPropertyDescriptor(globalThis,"sessionStorage");
const values=new Map();
globalThis.sessionStorage={
 getItem:key=>values.has(key)?values.get(key):null,
 setItem:(key,value)=>values.set(key,String(value)),
 removeItem:key=>values.delete(key)
};
try{
 const interest=Finance.handle("Quanto rendem juros compostos de R$ 1.000 a 2% ao mês durante 12 meses?");
 assert.match(interest,/1\.268,24/);
 assert.match(interest,/Cálculo local/);
 assert.equal(Finance.handle("/juros compostos 1000 2 12"),null,"juros não deve depender de comando de barra");
 assert.match(Science.handle("Calcule a velocidade de 100 km em 2 horas."),/50/);
 assert.equal(Science.handle("/fisica velocidade 100 2"),null,"física não deve depender de comando de barra");
 const question=Education.handle("Me faça um quiz de matemática");
 assert.match(question,/Responda com A, B, C ou D/);
 assert.equal(Education.handle("/quiz"),null,"quiz não deve depender de comando de barra");
 const current=JSON.parse(globalThis.sessionStorage.getItem("bach_quiz_active_v1"));
 const answer=String.fromCharCode(65+current.ok);
 assert.match(Education.handle(answer),/Acertou!/);
 assert.match(Education.handle("quero parar o quiz"),/encerrado/);
 console.log("Ferramentas BACH: juros, física e quiz em linguagem natural; sem comandos de barra.");
}finally{
 if(oldStorage)Object.defineProperty(globalThis,"sessionStorage",oldStorage);
 else delete globalThis.sessionStorage;
}
