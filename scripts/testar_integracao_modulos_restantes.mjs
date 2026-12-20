import assert from "node:assert/strict";

function memoryStorage(){
 const values=new Map();
 return{
  getItem:key=>values.has(key)?values.get(key):null,
  setItem:(key,value)=>values.set(key,String(value)),
  removeItem:key=>values.delete(key),
  clear:()=>values.clear()
 };
}
globalThis.localStorage=memoryStorage();
globalThis.sessionStorage=memoryStorage();

const [
 {Conversa},
 {Units},
 {Utilidades},
 {Automation},
 {Planning},
 {BuscadorMidiaGithub},
 {GerenciadorDialogo},
 {ResolvedorContexto},
 {AutoReparo},
 {SaberesPro},
 {SabedoriaUniversal}
]=await Promise.all([
 import("../conversa.js"),
 import("../units.js"),
 import("../utilidades.js"),
 import("../automation.js"),
 import("../planning.js"),
 import("../buscador_midia_github.js"),
 import("../gerenciador_dialogo.js"),
 import("../resolvedor_contexto.js"),
 import("../auto_reparo.js"),
 import("../saberes_pro.js"),
 import("../sabedoria_universal.js")
]);

// Comunicação: saudação e pergunta aberta devem permanecer na conversa local.
const greeting=Conversa.responder("Olá, BACH!",{session:{emotion:"neutro"}});
assert.match(String(greeting),/Oi! Estou aqui/i,"saudação isolada precisa de resposta conversacional");
const greetingWithTask=Conversa.responder(
 "Olá! Este é um teste automático da conversa. Responda com uma frase curta.",
 {session:{emotion:"neutro"}}
);
assert.match(String(greetingWithTask),/estou aqui e funcionando/i,
 "saudação seguida de pedido curto de teste deve receber resposta conversacional");
const plainQuestion=Conversa.responder("Como você está?",{session:{emotion:"neutro"}});
assert.ok(plainQuestion&&plainQuestion.length>12,
 "pergunta social curta não deve cair no fallback vazio");
const discussion=Conversa.responder("Qual é a sua opinião sobre redes sociais?",{session:{emotion:"neutro"}});
assert.match(String(discussion),/benefício prático|custo escondido/i,
 "perguntas abertas de debate devem receber estrutura argumentativa");

// Mundo/unidades: conversão determinística em linguagem natural.
assert.match(String(Units.handle("Quanto é 10 km para metros?")),/10 km = 10\.000 metros/i);

// Utilidades: a senha é gerada localmente e respeita o tamanho pedido.
const password=String(Utilidades.handle("Gere uma senha forte de 16 caracteres"));
assert.ok(password.length>=16,"gerador deve devolver uma senha não vazia com o tamanho solicitado");
assert.doesNotMatch(password,/undefined|null/i);

// Automação: cria um roteiro, mas declara que não executou ações externas.
const automation=String(Automation.handle("/automacao organizar backup local"));
assert.match(automation,/ROTEIRO DE AUTOMAÇÃO/i);
assert.match(automation,/autorização explícita/i);
assert.match(automation,/não executa ações em outros aplicativos/i);

// Estratégia: plano tem etapas ordenadas e dependências explícitas.
const plan=Planning.createPlan("Organizar a auditoria funcional dos módulos da BACH");
assert.ok(Array.isArray(plan.steps)&&plan.steps.length>=3);
assert.equal(Planning.nextStep(plan)?.id,"etapa-1");
assert.deepEqual(plan.steps[1].dependsOn,["etapa-1"]);

// Gerenciador DST: registra veículo e permite zerar a sessão.
GerenciadorDialogo.resetar();
const dialogState=GerenciadorDialogo.atualizarComEntradaUsuario("Minha moto é uma CG 160");
assert.equal(dialogState.veiculo,"moto","o estado do diálogo deve preservar entidade de veículo");
assert.equal(GerenciadorDialogo.getEstado().veiculo,"moto");
GerenciadorDialogo.resetar();
assert.notEqual(GerenciadorDialogo.getEstado().veiculo,"moto");

// Resolvedor de contexto: não confunde "tempo para casa" com previsão meteorológica.
const contextReply=ResolvedorContexto.resolver("tempo para casa");
assert.match(contextReply?.respostaDireta||"",/cidade/i);

// Auto-reparo: saneamento precisa retornar texto seguro mesmo quando a saída vem vazia.
const repaired=AutoReparo.validarESaneamentoSaida("", "oi", []);
assert.ok(typeof repaired==="string"&&repaired.trim().length>0);

// Buscador de mídia: pedido sem tema pede esclarecimento sem iniciar acesso externo.
const mediaPrompt=await BuscadorMidiaGithub.tratarPedidoYouTube("vídeos no YouTube","videos no youtube");
assert.match(mediaPrompt?.texto||"",/Me diga o tema dos vídeos/i);
assert.equal(mediaPrompt?.origem,"🎬 vídeos multi-sites");

// Saberes avançados/direitos digitais: conteúdo curado de LGPD deve responder à busca.
const lgpd=SaberesPro.handle("O que é LGPD?");
assert.match(String(lgpd),/LGPD.*Lei 13\.709\/2018/i);

// Sabedoria/múltiplos temas: reconhece uma lista explícita e mantém seu escopo.
const topics=SabedoriaUniversal.detectarListaTemas("carros, motos e aviões");
assert.match(topics?.texto||"",/vários assuntos/i);

console.log(JSON.stringify({
 status:"passed",
 modules:[
  "Conversa","Units","Utilidades","Automation","Planning",
  "BuscadorMidiaGithub","GerenciadorDialogo","ResolvedorContexto",
  "AutoReparo","SaberesPro","SabedoriaUniversal"
 ],
 checks:19,
 storage:"isolado em memória de teste",
 network:"nenhuma chamada externa"
},null,2));
