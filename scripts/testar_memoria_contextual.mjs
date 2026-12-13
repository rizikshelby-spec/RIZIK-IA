import { strict as assert } from "node:assert";
import { BACHMemory } from "../memoria_contextual.js";
const brain={
 getProfile:()=>({userName:"Rizik",likes:["Roblox","programação"],dislikes:["respostas inventadas"],projects:["BACH AI"]}),
 searchMemory:()=>[{score:.9,texto:"O projeto BACH não deve usar provedores externos."},{score:.2,texto:"irrelevante"},{score:.99,texto:"sk-12345678901234567890"}],
 getSessionState:()=>({threadLog:[{topic:"Motor generativo",q:"Integração do Transformer"}]})
};
const ctx=BACHMemory.buildContext("Como está o projeto?",brain);
assert.match(ctx,/Rizik/);
assert.match(ctx,/Roblox/);
assert.match(ctx,/BACH AI/);
assert.match(ctx,/não deve usar provedores externos/);
assert.match(ctx,/Motor generativo/);
assert.doesNotMatch(ctx,/sk-123456/);
assert.equal(BACHMemory.buildContext("teste",null),"");
console.log("BACHMemory: testes de recuperação contextual aprovados.");
