import assert from "node:assert/strict";
const store=new Map();
globalThis.localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v))};
const {Aprendizado}=await import("../aprendizado.js");
const cleaned=Aprendizado.curar([["Oi BACH","saudacao"],["oi bach","saudacao"],["","saudacao"],["teste","nao_existe"]]);
assert.equal(cleaned.items.length,1); assert.equal(cleaned.rejected,3);
const sensitive=Aprendizado.curar([
 ["contato teste@example.com","conversa_geral"],
 ["meu telefone 11987654321","conversa_geral"],
 ["meu cpf 123.456.789-09","conversa_geral"],
 ["token=abc123456789012345","conversa_geral"],
 ["meu nome e fulano","memoria_eu"]
]);
assert.equal(sensitive.items.length,0);
assert.equal(sensitive.rejected,5);
assert.match(Aprendizado.handle("/ensinar como voce esta => saudacao"),/guardado/);
assert.match(Aprendizado.handle("/ensinar COMO VOCE ESTA => saudacao"),/já existe/);
assert.equal(Aprendizado.status().total,1);
assert.match(Aprendizado.handle("/exportar-aprendizado"),/como voce esta/);
assert.match(Aprendizado.handle("/ensinar tentativa => admin"),/Intenção não permitida/);
assert.match(Aprendizado.handle("/ensinar meu email teste@example.com => conversa_geral"),/Não vou guardar/);
assert.match(Aprendizado.handle("/aprendizado"),/não alteram os pesos/);
console.log("OK: curadoria, deduplicação, rótulos, persistência e exportação.");
