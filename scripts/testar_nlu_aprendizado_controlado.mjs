import assert from "node:assert/strict";
const data=new Map();
globalThis.localStorage={
 getItem:key=>data.has(key)?data.get(key):null,
 setItem:(key,value)=>data.set(key,String(value)),
 removeItem:key=>data.delete(key)
};
const [{NLUNeural},{RedeNeural}]=await Promise.all([
 import("../nlu_neural.js"),
 import("../rede_neural.js?v=83")
]);
const before=RedeNeural.getStats().learnedCount;
NLUNeural.marcarFalha("Conserte o roteamento cognitivo desta pergunta importante.");
const queued=NLUNeural.registrarSucessoAposFalha("A intenção correta é conversa geral, agora.", "conversa_geral");
assert.equal(queued,true,"a reformulação deve gerar uma sugestão");
assert.equal(RedeNeural.getStats().learnedCount,before,"uma reformulação não pode alterar pesos automaticamente");
const pending=RedeNeural.revisarAprendizado();
assert.equal(pending.length,1);
assert.equal(pending[0].intent,"conversa_geral");
const rejected=RedeNeural.rejeitarAprendizado(pending[0].id);
assert.equal(rejected.removed,1);
assert.equal(RedeNeural.getStats().learnedCount,before);
NLUNeural.marcarFalha("Conserte o roteamento cognitivo desta pergunta importante.");
assert.equal(NLUNeural.registrarSucessoAposFalha("A intenção correta é conversa geral, agora.", "conversa_geral"),true);
const next=RedeNeural.revisarAprendizado()[0];
assert.ok(next?.id);
assert.equal(RedeNeural.aprovarAprendizado(next.id).ok,true);
assert.equal(RedeNeural.getStats().learnedCount,before+1,"os pesos só mudam depois da aprovação explícita");
assert.equal(RedeNeural.revisarAprendizado().length,0);
console.log("NLU: correções são revisadas localmente; pesos só mudam após aprovação explícita.");
