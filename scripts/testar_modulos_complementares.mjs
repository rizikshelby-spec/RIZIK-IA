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
 {SaberesPro},
 {Automation},
 {Utilidades},
 {GerenciadorDialogo},
 {AutoReparo},
 {Conversa},
 {BuscadorMidiaGithub},
 {RedesSociais},
 {SkillRouter},
 {Mente}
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
 import("../saberes_pro.js"),
 import("../automation.js"),
 import("../utilidades.js"),
 import("../gerenciador_dialogo.js"),
 import("../auto_reparo.js"),
 import("../conversa.js"),
 import("../buscador_midia_github.js"),
 import("../redes_sociais.js"),
 import("../registry.js"),
 import("../mente.js")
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
assert.equal(Arquivos.detectarMimeAudio({name:"mensagem.m4a",type:"application/octet-stream"}),"audio/mp4",
 "áudio M4A compartilhado pelo iOS com MIME genérico deve ser reconhecido pela extensão");
assert.equal(Arquivos.detectarMimeAudio({name:"voz.mp3",type:""}),"audio/mpeg",
 "áudio MP3 sem MIME declarado deve ser reconhecido pela extensão");
assert.equal(Arquivos.detectarMimeAudio({name:"documento.pdf",type:"application/pdf"}),"",
 "arquivo não áudio não deve ser classificado como áudio");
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

// Departamentos compostos e rotas sem teste unitário próprio no inventário inicial.
assert.match(String(Automation.handle("/automacao backup local")),/ROTEIRO DE AUTOMAÇÃO|backup local/i,
 "automação deve produzir plano sem executar ações externas");
assert.match(String(Utilidades.handle("/contar BACH AI")),/caracteres|palavras/i,
 "utilidades deve contar texto localmente");

GerenciadorDialogo.resetar();
const dialogState=GerenciadorDialogo.atualizarComEntradaUsuario("Vamos falar sobre o projeto BACH AI.");
assert.ok(dialogState&&typeof dialogState==="object"&&GerenciadorDialogo.descreverEstado().includes("ESTADO ATUAL"),
 "gerenciador de diálogo deve atualizar e expor o estado do tópico");
GerenciadorDialogo.resetar();

assert.ok(String(AutoReparo.preProcessar("  texto   de teste  ")).length>0,
 "auto-reparo deve processar entrada não sensível");
assert.ok(String(AutoReparo.blindarResposta("")).length>0,
 "auto-reparo deve substituir saída vazia por fallback seguro");

assert.ok(Conversa.total>0,"conversa deve carregar repertório de jogos e diálogo");
const riddle=Conversa.responder("Me manda uma charada.");
assert.match(String(riddle),/charada|o que é|o que e/i,
 "jogos mentais/conversa deve iniciar uma charada");
assert.match(String(Conversa.responder("resposta")),/A resposta é|A resposta e/i,
 "jogos mentais/conversa deve resolver o turno de charada");
assert.match(String(Conversa.responder("Qual a sua opinião sobre redes sociais?")),/redes sociais|Sobre/i,
 "debate deve estruturar opinião em linguagem natural");

// O departamento Redes sociais tem funções locais e um handler no roteador principal.
const socialBio=RedesSociais.handle("crie uma bio para Instagram sobre jogos Roblox");
assert.match(socialBio?.texto||"",/BIO PARA REDES SOCIAIS/);
assert.match(RedesSociais.handle("crie uma legenda sobre programação")?.texto||"",/LEGENDAS/);
assert.match(RedesSociais.handle("gere hashtags para fotografia")?.texto||"",/#fotografia/);
const routedSocial=SkillRouter.handle("crie uma bio para Instagram sobre jogos Roblox",{mode:"auto",modoCriador:false});
assert.match(routedSocial?.texto||"",/BIO PARA REDES SOCIAIS/,
 "roteador principal deve alcançar o handler de Redes sociais");

// Games no chat: começar e encerrar uma partida com estado consistente.
const gameStart=Mente.responder("Vamos jogar forca");
assert.match(gameStart?.texto||"",/FORCA/i,"Games deve iniciar a forca");
assert.equal(Mente.jogando(),true,"o estado da partida deve ficar ativo");
const gameStop=Mente.responder("sair");
assert.match(gameStop?.texto||"",/Jogo encerrado/i,"Games deve encerrar a partida por comando");
assert.equal(Mente.jogando(),false,"o estado da partida deve ser limpo ao sair");
const quizStart=Mente.responder("vamos jogar quiz");
assert.match(quizStart?.texto||"",/QUIZ/i,"Games deve iniciar um quiz");
Mente.responder("sair");

// Gates administrativos, execução real do sandbox e configuração de voz.
const deniedEvolution=await EvolucaoADM.comando("/evoluir status",false);
assert.match(deniedEvolution?.texto||"",/exclusivo do modo administrador/i);
assert.equal(ExecutorSandbox.detectarPedido("/executar console.log(2+2)"),true,
 "sandbox deve identificar pedido de execução no ambiente Node; execução real é coberta no navegador");
const fakeToken="ghp_"+"A".repeat(24);
assert.match(String(EditorADM.validarCodigoAntesDePublicar("config.js",`const token = "${fakeToken}";`)),/chave ou token secreto/i,
 "editor ADM deve bloquear publicação de segredo sintético");
assert.match(String(EditorADM.validarCodigoAntesDePublicar("config.json","{invalido")),/JSON inválido/i,
 "editor ADM deve rejeitar JSON inválido antes de publicar");

assert.match(Voz.comando("/voz normal"),/natural/i);
assert.equal(Voz.getRate(),1.03);

assert.equal(await BuscadorMidiaGithub.handle(""),null,
 "buscador de mídia deve rejeitar entrada vazia sem iniciar busca");
assert.equal(await BuscadorMidiaGithub.tratarPedidoGitHub("texto sem comando","texto sem comando"),null,
 "busca GitHub deve ignorar texto sem intenção explícita");

console.log(JSON.stringify({
 status:"passed",
 modules:[
  "Personality","SaudeBemEstar","Estudos","DevFerramentas","ProgramacaoTermux",
  "ExecutorSandbox","Voz","ErrosADM","EvolucaoADM","Security","EditorADM",
  "ConversorTexto","Arquivos","AutoCorretor","Revisor","FusaoEstilo",
  "Praticas","Historico","SaberesPro","Automation","Utilidades","GerenciadorDialogo","AutoReparo","Conversa","BuscadorMidiaGithub","RedesSociais","SkillRouter"
 ],
 checks:43,
 storage:"isolado em memória de teste",
 network:"nenhuma chamada externa"
},null,2));
