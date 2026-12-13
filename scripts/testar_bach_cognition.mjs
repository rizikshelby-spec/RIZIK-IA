import { strict as assert } from "node:assert";
import { BACHCognition } from "../bach_cognition.js";

const prompt=BACHCognition.buildPrompt("O que é fotossíntese?",[
 {text:"Plantas usam luz para produzir energia química.",source:{title:"Biologia",author:"Autoria",license:"CC-BY-4.0",path:"bio.txt",id:"S1",chunk:0}}
],[{type:"user",text:"Olá"}]);
assert.match(prompt,/Pergunta atual: O que é fotossíntese/);
assert.match(prompt,/Plantas usam luz/);
assert.match(prompt,/não invente fatos/i);
assert.match(prompt,/Histórico recente/);
const noModel=await BACHCognition.respond("teste",{llm:{hasModel:()=>false}});
assert.equal(noModel,null);
console.log("BACHCognition: testes básicos aprovados.");
