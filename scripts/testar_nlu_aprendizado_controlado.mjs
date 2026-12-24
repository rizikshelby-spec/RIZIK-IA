import assert from "node:assert/strict";
const data=new Map();
globalThis.localStorage={
 getItem:key=>data.has(key)?data.get(key):null,
 setItem:(key,value)=>data.set(key,String(value)),
 removeItem:key=>data.delete(key)
};
const [{NLUNeural},{RedeNeural}]=await Promise.all([
 import("../nlu_neural.js"),
 import("../rede_neural.js?v=85")
]);
const before=RedeNeural.getStats().learnedCount;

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
assert.equal(RedeNeural.comando("/neural aprovar "+pendingCorrection[0].id).startsWith("✅"),true);
assert.equal(RedeNeural.getStats().learnedCount,before+1,
 "pesos só mudam depois da aprovação explícita");
assert.equal(RedeNeural.revisarAprendizado().length,0);

const beforeTeaching=RedeNeural.getStats().learnedCount;
const teaching=RedeNeural.comando(
 "/neural ensinar A conversa continua depois de uma pergunta curta. => conversa_geral"
);
assert.match(teaching,/fila local para revisão/i);
assert.equal(RedeNeural.getStats().learnedCount,beforeTeaching,
 "o comando ensinar não pode treinar pesos imediatamente");
const pendingTeaching=RedeNeural.revisarAprendizado();
assert.equal(pendingTeaching.length,1);
assert.equal(pendingTeaching[0].intent,"conversa_geral");
assert.match(teaching,new RegExp(pendingTeaching[0].id));
assert.equal(RedeNeural.comando("/neural rejeitar "+pendingTeaching[0].id).startsWith("Sugestão rejeitada"),true);
assert.equal(RedeNeural.getStats().learnedCount,beforeTeaching,
 "rejeitar uma proposta deve preservar os pesos");

NLUNeural.marcarFalha("Pesquise o assunto de forma confiável e atualizada.");
const correction2=NLUNeural.comando("/nlu corrigir pesquisa",true);
assert.match(correction2,/foi adicionada à fila local/i);
assert.equal(RedeNeural.getStats().learnedCount,beforeTeaching,
 "a correção supervisionada não deve alterar pesos antes da aprovação");

const originalFetch=globalThis.fetch;
const cloudEvents=[];
globalThis.fetch=async (url,options={})=>{
 if(String(url).endsWith("/evento"))cloudEvents.push({url:String(url),options});
 return {ok:true,json:async()=>({ok:true})};
};
assert.match(NLUNeural.comando("/nuvem https://bach.test",true),/URL de registro configurada/i);
NLUNeural.marcarFalha("Uma pergunta local que não foi compreendida pela BACH.");
assert.equal(cloudEvents.length,0,
 "configurar a URL não autoriza enviar mensagens; o padrão precisa ser local");
assert.match(NLUNeural.comando("/nuvem upload on",false),/administrador/i);
NLUNeural.marcarFalha("Outra pergunta que também não foi compreendida pela BACH.");
assert.equal(cloudEvents.length,0,"apenas o administrador pode habilitar o envio");
assert.match(NLUNeural.comando("/nuvem upload on",true),/ATIVADO/);
NLUNeural.marcarFalha("Terceira pergunta de teste que falhou no roteamento da BACH.");
assert.equal(cloudEvents.length,1,"o envio só ocorre após opt-in explícito");
const uploaded=JSON.parse(cloudEvents[0].options.body);
assert.match(uploaded.entrada,/Terceira pergunta/);
NLUNeural.marcarFalha("Tenho um diagnóstico médico que preciso discutir em privado.");
NLUNeural.marcarFalha("Meu email pessoal teste@example.com apareceu na mensagem.");
NLUNeural.marcarFalha("CNPJ 12.345.678/0001-90 apareceu na mensagem.");
assert.equal(cloudEvents.length,1,"termos sensíveis e dados de contato nunca podem sair do aparelho");
assert.match(NLUNeural.comando("/nuvem upload off",true),/DESATIVADO/);
NLUNeural.marcarFalha("Quarta pergunta que falhou e deve permanecer no aparelho.");
assert.equal(cloudEvents.length,1,"desativar o opt-in interrompe imediatamente novos envios");
NLUNeural.comando("/nuvem off",true);
assert.match(NLUNeural.comando("/nuvem status",true),/DESATIVADO/);
globalThis.fetch=originalFetch;

console.log("Aprendizado NLU: nenhum rótulo por turno posterior; propostas explícitas e aprovação antes de alterar pesos.");
