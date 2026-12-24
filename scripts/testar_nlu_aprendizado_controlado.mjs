import assert from "node:assert/strict";
const data=new Map();
globalThis.localStorage={
 getItem:key=>data.has(key)?data.get(key):null,
 setItem:(key,value)=>data.set(key,String(value)),
 removeItem:key=>data.delete(key)
};
const [{NLUNeural},{RedeNeural}]=await Promise.all([
 import("../nlu_neural.js"),
 import("../rede_neural.js?v=86")
]);
const before=RedeNeural.getStats().learnedCount;
assert.match(RedeNeural.comando("/neural revisar",false),/modo ADM/i);
assert.match(RedeNeural.comando("/neural treinar",false),/modo ADM/i);
assert.match(RedeNeural.comando("/neural status",false),/REDE NEURAL PRÓPRIA/i);
assert.match(RedeNeural.comando("/neural testar uma pergunta comum",false),/Previsão Neural/i);


NLUNeural.marcarFalha("Conserte o roteamento cognitivo desta pergunta importante.");
assert.equal(
 NLUNeural.registrarSucessoAposFalha("Oi, vamos conversar?", "conversa_geral"),
 false,
 "um turno não relacionado nunca pode rotular a pergunta anterior"
);
assert.equal(RedeNeural.revisarAprendizado().length,0,
 "turnos comuns não podem criar sugestões de aprendizagem");

const denied=NLUNeural.comando("/nlu corrigir conversa_geral",false);
assert.match(denied,/modo ADM/i);
assert.equal(RedeNeural.revisarAprendizado().length,0,
 "correções de intenção exigem uma ação explícita no modo ADM");

const correction=NLUNeural.comando("/nlu corrigir conversa_geral",true);
const pendingCorrection=RedeNeural.revisarAprendizado();
assert.equal(pendingCorrection.length,1);
assert.equal(pendingCorrection[0].intent,"conversa_geral");
assert.match(correction,new RegExp(pendingCorrection[0].id));
assert.equal(RedeNeural.getStats().learnedCount,before,
 "registrar uma correção só adiciona proposta; não altera pesos");
assert.match(RedeNeural.comando("/neural aprovar "+pendingCorrection[0].id,false),/modo ADM/i);
assert.equal(RedeNeural.comando("/neural aprovar "+pendingCorrection[0].id,true).startsWith("✅"),true);
assert.equal(RedeNeural.getStats().learnedCount,before+1,
 "pesos só mudam depois da aprovação explícita");
assert.equal(RedeNeural.revisarAprendizado().length,0);

const beforeTeaching=RedeNeural.getStats().learnedCount;
const deniedTeaching=RedeNeural.comando(
 "/neural ensinar A conversa continua depois de uma pergunta curta. => conversa_geral",false
);
assert.match(deniedTeaching,/modo ADM/i);
assert.equal(RedeNeural.revisarAprendizado().length,0,
 "usuários comuns não podem inserir rótulos diretamente na fila supervisionada");
const teaching=RedeNeural.comando(
 "/neural ensinar A conversa continua depois de uma pergunta curta. => conversa_geral",true
);
assert.match(teaching,/fila local para revisão/i);
assert.equal(RedeNeural.getStats().learnedCount,beforeTeaching,
 "o comando ensinar não pode treinar pesos imediatamente");
const pendingTeaching=RedeNeural.revisarAprendizado();
assert.equal(pendingTeaching.length,1);
assert.equal(pendingTeaching[0].intent,"conversa_geral");
assert.match(teaching,new RegExp(pendingTeaching[0].id));
assert.match(RedeNeural.comando("/neural rejeitar "+pendingTeaching[0].id,false),/modo ADM/i);
assert.equal(RedeNeural.comando("/neural rejeitar "+pendingTeaching[0].id,true).startsWith("Sugestão rejeitada"),true);
assert.equal(RedeNeural.getStats().learnedCount,beforeTeaching,
 "rejeitar uma proposta deve preservar os pesos");

NLUNeural.marcarFalha("Pesquise o assunto de forma confiável e atualizada.");
const correction2=NLUNeural.comando("/nlu corrigir pesquisa",true);
assert.match(correction2,/foi adicionada à fila local/i);
assert.equal(RedeNeural.getStats().learnedCount,beforeTeaching,
 "a correção supervisionada não deve alterar pesos antes da aprovação");

console.log("Aprendizado NLU: nenhum rótulo por turno posterior; propostas explícitas e aprovação antes de alterar pesos.");
