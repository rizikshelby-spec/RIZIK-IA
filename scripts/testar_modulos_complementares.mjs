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
 {Personality},
 {SaudeBemEstar},
 {Estudos},
 {DevFerramentas},
 {ProgramacaoTermux},
 {ExecutorSandbox},
 {Voz},
 {ErrosADM},
 {EvolucaoADM},
 {Security},
 {EditorADM},
 {ConversorTexto},
 {Arquivos},
 {AutoCorretor},
 {Revisor},
 {FusaoEstilo},
 {Praticas},
 {Historico},
 {SaberesPro}
]=await Promise.all([
 import("../personality.js"),
 import("../saude_bemestar.js"),
 import("../estudos.js"),
 import("../dev_ferramentas.js"),
 import("../programacao_termux.js"),
 import("../executor_sandbox.js"),
 import("../voz.js"),
 import("../erros_adm.js"),
 import("../evolucao_adm.js"),
 import("../security.js"),
 import("../editor_adm.js"),
 import("../conversor_texto.js"),
 import("../arquivos.js"),
 import("../autocorretor.js"),
 import("../revisor.js"),
 import("../fusao_estilo.js"),
 import("../praticas.js"),
 import("../historico.js"),
 import("../saberes_pro.js")
]);

assert.ok(Personality.nextJoke().length>0,"personalidade deve fornecer conteúdo de piada");
assert.match(String(SaudeBemEstar.handle("/imc 70 1.75")),/IMC/i,
 "saúde e bem-estar devem executar cálculo educativo de IMC");
assert.match(String(SaudeBemEstar.handle("/agua 70")),/água|agua|litros/i,
 "saúde e bem-estar devem calcular a estimativa hídrica");

const flash=Estudos.handle("/flashcard js");
assert.match(String(flash),/FLASHCARD/i,"estudos deve iniciar flashcard");
const back=Estudos.handle("/virar");
assert.match(String(back),/Verso do Flashcard/i,"estudos deve recuperar o verso armazenado");

assert.match(String(DevFerramentas.handle("/cor #ff0000")),/RGB|255/i,
 "ferramentas Dev Web devem converter uma cor");
assert.match(String(ProgramacaoTermux.handle("Como posso criar um app do zero?")),/criar um app|objetivo/i,
 "Termux/criador de apps deve reconhecer pedido natural de criação");
assert.equal(ExecutorSandbox.detectarPedido("/executar console.log(2+2)"),true,
 "sandbox deve reconhecer pedido explícito de execução");
assert.equal(ExecutorSandbox.detectarPedido("Quanto é 2 + 2?"),false,
 "sandbox não deve capturar cálculo que pertence ao raciocínio determinístico");
assert.ok(Number.isFinite(Number(Voz.getRate())),"voz deve fornecer velocidade de leitura válida");

const error=ErrosADM.registrar({
 tipo:"smoke-modulo",entrada:"teste complementar de módulo",resposta:"registro local de teste",motivo:"CI"
});
assert.ok(error&&error.id,"central ADM deve registrar erro no armazenamento de teste");
assert.ok(Array.isArray(ErrosADM.listar("complementar"))&&ErrosADM.listar("complementar").length===1,
 "central ADM deve listar registros locais de teste");
assert.equal(typeof EvolucaoADM.ativo(false),"boolean","evolução deve respeitar estado administrativo");
assert.ok(Array.isArray(EditorADM.MODULOS_SITE)&&EditorADM.MODULOS_SITE.length>0,
 "editor ADM deve expor o inventário de módulos");
assert.equal(EditorADM.hasGH(),false,"editor não deve inventar configuração GitHub sem credencial");

assert.equal(ConversorTexto.semAcento("ação"),"acao");
assert.equal(ConversorTexto.paraSlug("BACH AI — Cérebro Próprio"),"bach-ai-cerebro-proprio");
const file=Arquivos.salvar({nome:"smoke-bach",pasta:"Testes",texto:"Conteúdo local de validação."});
assert.ok(file?.id&&Arquivos.obterTextoCompleto(file.nome).includes("validação"),
 "arquivos deve salvar e recuperar texto local");
assert.equal(typeof AutoCorretor.ehReclamacao("Você não entendeu minha mensagem."),"boolean");
assert.ok(String(Revisor.revisarPortugues("Eu vai amanhã.")).length>0,
 "revisor deve retornar resultado para texto não vazio");
assert.equal(typeof FusaoEstilo.modelarTexto("Resposta curta e direta.",{estilo:"direto"}),"string");
assert.ok(Praticas.extrairPedidoLocal("Tem alguma borracharia perto de mim?"),
 "práticas deve reconhecer pedido local sem confundir com reparo mecânico");
assert.ok(Historico.PAGINAS>0&&Array.isArray(Historico.tudo()),
 "histórico deve expor paginação e coleção");
assert.ok(SaberesPro.total>0,"saberes avançados deve carregar enciclopédia local");
assert.match(String(Security.handle("/golpe sua conta foi bloqueada, clique aqui e informe sua senha")),/risco|sinais/i,
 "segurança deve identificar sinais de golpe");

console.log(JSON.stringify({
 status:"passed",
 modules:[
  "Personality","SaudeBemEstar","Estudos","DevFerramentas","ProgramacaoTermux",
  "ExecutorSandbox","Voz","ErrosADM","EvolucaoADM","Security","EditorADM",
  "ConversorTexto","Arquivos","AutoCorretor","Revisor","FusaoEstilo",
  "Praticas","Historico","SaberesPro"
 ],
 checks:20,
 storage:"isolado em memória de teste",
 network:"nenhuma chamada externa"
},null,2));
