import assert from "node:assert/strict";
import {RaciocinioIA} from "../raciocinio_ia.js";
import {Intelligence} from "../intelligence.js";
import {Personality} from "../personality.js";
import {RizikBrain} from "../brain.js";
import {BACHMemory} from "../memoria_contextual.js";
import {Saber} from "../saber.js";
import {AgenteCognitivo} from "../agente_cognitivo.js";
import {Science} from "../science.js";
import {Creativity} from "../creativity.js";
import {Prog} from "../programacao.js";
import {ProgramacaoTermux} from "../programacao_termux.js";
import {DevFerramentas} from "../dev_ferramentas.js";
import {Units} from "../units.js";
import {Conversa} from "../conversa.js";
import {Mente} from "../mente.js";
import {Planning} from "../planning.js";
import {Security} from "../security.js";
import {AutoGuard} from "../autoguard.js";
import {EvolucaoADM} from "../evolucao_adm.js";
import {BuscadorMidiaGithub} from "../buscador_midia_github.js";
import {SabedoriaUniversal} from "../sabedoria_universal.js";
import {SaudeBemEstar} from "../saude_bemestar.js";
import {Finance} from "../finance.js";
import {SaberesPro} from "../saberes_pro.js";
import {Education} from "../education.js";
import {Arquivos} from "../arquivos.js";
import {FusaoEstilo} from "../fusao_estilo.js";
import {Automation} from "../automation.js";
import {Utilidades} from "../utilidades.js";
import {ConversorTexto} from "../conversor_texto.js";
import {Estudos} from "../estudos.js";
import {ExecutorSandbox} from "../executor_sandbox.js";
import {Voz} from "../voz.js";
import {ErrosADM} from "../erros_adm.js";
import {RedeNeural} from "../rede_neural.js";
import {NLUNeural} from "../nlu_neural.js";
import {Praticas} from "../praticas.js";
import {RedesSociais} from "../redes_sociais.js";
import {GerenciadorDialogo} from "../gerenciador_dialogo.js";
import {ResolvedorContexto} from "../resolvedor_contexto.js";
import {BACHCognition} from "../bach_cognition.js";
import {SkillRouter} from "../registry.js";

const localData=new Map(),sessionData=new Map();
const oldLocal=Object.getOwnPropertyDescriptor(globalThis,"localStorage");
const oldSession=Object.getOwnPropertyDescriptor(globalThis,"sessionStorage");
globalThis.localStorage={
 getItem:key=>localData.has(key)?localData.get(key):null,
 setItem:(key,value)=>localData.set(key,String(value)),
 removeItem:key=>localData.delete(key)
};
globalThis.sessionStorage={
 getItem:key=>sessionData.has(key)?sessionData.get(key):null,
 setItem:(key,value)=>sessionData.set(key,String(value)),
 removeItem:key=>sessionData.delete(key)
};
// AutoReparo inicia um boot/varredura no import; instale os storages isolados antes.
const {AutoReparo}=await import("../auto_reparo.js");
const results=[];
function record(id,name,fn){
 return Promise.resolve().then(fn).then(()=>{
  results.push({id,name,status:"passed"});
 }).catch(error=>{
  error.message="["+id+" — "+name+"] "+error.message;
  throw error;
 });
}
async function main(){
 const cases=[
  ["inteligencia","Cálculo local",()=>assert.equal(Intelligence.calculate("2+2"),4)],
  ["personalidade","Piada interativa",()=>assert.ok(String(Personality.nextJoke()||"").trim().length>8)],
  ["memoria","Memória episódica",()=>{
   const store=new Map(),storage={getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
   const question="Decidimos manter a BACH local e validar cada módulo.";
   assert.equal(BACHMemory.captureEpisodes({getSessionState:()=>({threadLog:[{topic:"BACH",q:question,at:1000}]})},{storage}),1);
   assert.ok(BACHMemory.retrieveEpisodes("decisão BACH validar módulos",{storage}).length>0);
   const learned=RizikBrain.learn("Como revisar o projeto BACH?","Executar os testes antes do merge.");
   assert.equal(learned,true);
  }],
  ["pesquisa","Planejamento de pesquisa e URLs",()=>{
   const plan=AgenteCognitivo.plan("Qual é a capital do Chile?");
   assert.equal(plan.shouldResearch,true);
   assert.ok(plan.query.includes("Chile"));
   assert.ok(Saber.urlsEm("Consulte https://example.org/documento").length>=1);
  }],
  ["ciencias","Física determinística",()=>assert.match(Science.handle("Calcule a velocidade de 100 km em 2 horas."),/50/)],
  ["criatividade","Geração de ideias",()=>assert.match(Creativity.handle("/ideia aplicativo de estudos"),/IDEIAS PARA/)],
  ["tecnologia","Programação e ferramentas Dev",()=>{
   assert.match(Prog.responder("Como fazer um loop em JavaScript?"),/JavaScript:/);
   assert.match(DevFerramentas.handle("/cor #8266ff"),/#[0-9A-F]{6}/i);
  }],
  ["mundo","Conversão de unidades",()=>assert.match(Units.handle("converter 10 km para m"),/10.*=.*10\.000/)],
  ["comunicacao","Saudação e conversa natural",()=>{
   const answer=Conversa.responder("Olá, BACH!",{hora:11});
   assert.match(answer,/Oi! Estou aqui/i);
  }],
  ["estrategia","Plano com etapas",()=>{
   const plan=Planning.createPlan("Criar um aplicativo de estudos");
   assert.ok(Array.isArray(plan.steps)&&plan.steps.length>=3);
   assert.ok(Planning.nextStep(plan));
  }],
  ["seguranca","Triagem de link suspeito e guard",()=>{
   const response=Security.handle("/golpe Sua conta foi bloqueada. Entre em http://bit.ly/conta e informe sua senha.");
   assert.match(response,/risco|HTTPS|encurtado/i);
   assert.equal(AutoGuard.guard("matrix-test",()=> "ok"),"ok");
  }],
  ["evolucao","Autorização e leitura segura de status ADM",async()=>{
   const denied=await EvolucaoADM.comando("/evoluir aprovar",false);
   assert.match(denied.texto,/exclusivo do modo administrador/i,
    "não administrador não pode aprovar uma proposta");
   assert.equal(EvolucaoADM.ativo(false),false,
    "o módulo não deve indicar evolução ativa fora do modo ADM");
   const status=await EvolucaoADM.comando("/evoluir status",true,{hasGHFn:()=>false});
   assert.match(status.texto,/STATUS DA AUTO-EVOLUÇÃO ADM/i);
   assert.match(status.texto,/Não conectado/i,
    "status deve declarar ausência de conexão GitHub sem simular publicação");
   assert.equal(await EvolucaoADM.comando("mensagem comum",false),null,
    "o módulo não deve capturar conversa comum");
  }],
  ["games","Jogo no chat",()=>{
   const game=Mente.responder("vamos jogar velha",{});
   assert.ok(game?.texto&&/velha|posição|posicao|\d/.test(game.texto));
  }],
  ["entretenimento","Consulta de séries, sanitização e limite de resultados",async()=>{
   const oldFetch=globalThis.fetch;
   const entries=Array.from({length:7},(_,i)=>({show:{
    name:"BACH Test Series "+i,premiered:"2020-01-01",
    summary:i===0?"<p>Resumo <strong>seguro</strong> de teste.</p>":"<p>Resumo de teste "+i+".</p>",
    url:i===0?"javascript:alert(1)":"https://www.tvmaze.com/shows/"+i+"/test"
   }}));
   try{
    globalThis.fetch=async()=>({ok:true,json:async()=>entries});
    const shows=await BuscadorMidiaGithub.buscarSerieTVmaze("BACH Test");
    assert.equal(shows.length,5,"TVmaze deve limitar a cinco resultados");
    assert.equal(shows[0]?.titulo,"BACH Test Series 0");
    assert.match(shows[0]?.resumo||"",/Resumo seguro de teste/);
    assert.doesNotMatch(shows[0]?.resumo||"",/<[^>]*>/,"HTML da sinopse deve ser removido");
    assert.equal(shows[0]?.url,null,"URL não HTTP(S) deve ser rejeitada");
    assert.equal(shows[1]?.url,"https://www.tvmaze.com/shows/1/test");
    globalThis.fetch=async()=>({ok:false,status:503,json:async()=>[]});
    assert.deepEqual(await BuscadorMidiaGithub.buscarSerieTVmaze("indisponível"),[],
     "falha de fonte deve resultar em lista vazia sem inventar resultados");
   }finally{globalThis.fetch=oldFetch;}
  }],
  ["musica","Openverse: sucesso, filtro de URL e fallback legal",async()=>{
   const oldFetch=globalThis.fetch;
   try{
    globalThis.fetch=async url=>{
     const target=String(url);
     if(target.includes("api.openverse.org/v1/audio/")){
      return {ok:true,json:async()=>({results:[
       {title:"Faixa Creative Commons",creator:"Artista de teste",url:"https://cdn.openverse.org/audio/faixa.ogg",foreign_landing_url:"https://openverse.org/audio/faixa"},
       {title:"URL insegura",url:"javascript:alert(1)"}
      ]})};
     }
     if(target.includes("archive.org/advancedsearch.php"))
      return {ok:true,json:async()=>({response:{docs:[]}})};
     if(target.includes("commons.wikimedia.org"))
      return {ok:true,json:async()=>({query:{pages:{}}})};
     throw new Error("URL externa inesperada no fixture de música: "+target);
    };
    const found=await BuscadorMidiaGithub.tratarPedidoMidiaBaixar("baixar música lo-fi","baixar música lo-fi",{});
    assert.match(found?.texto||"",/Encontrei.*áudio.*música.*livres/i);
    assert.equal(found?.origem,"🎵 músicas & áudios livres");
    assert.doesNotMatch(found.texto,/javascript:/i,"URLs não HTTP(S) devem ser descartadas");

    globalThis.fetch=async()=>({ok:false,status:503,json:async()=>[],text:async()=>""});
    const fallback=await BuscadorMidiaGithub.tratarPedidoMidiaBaixar("baixar musica lo-fi","baixar musica lo-fi",{});
    assert.ok(fallback?.texto&&/livres|YouTube|Spotify|Deezer/i.test(fallback.texto),
     "indisponibilidade das fontes deve terminar em fallback legal, nunca em URL inventada");
   }finally{globalThis.fetch=oldFetch;}
  }],
  ["redes","Bio, legenda e hashtags",()=>{
   const bio=RedesSociais.handle("crie uma bio para Instagram sobre jogos Roblox");
   assert.match(bio.texto,/BIO PARA REDES SOCIAIS/);
   assert.match(RedesSociais.handle("crie uma legenda sobre programação").texto,/LEGENDAS/);
   assert.match(RedesSociais.handle("gere hashtags para fotografia").texto,/#fotografia/);
   const routed=SkillRouter.handle("crie uma bio para Instagram sobre jogos Roblox",{mode:"auto",modoCriador:false});
   assert.match(routed.texto,/BIO PARA REDES SOCIAIS/);
  }],
  ["saude","Educação em saúde",()=>assert.match(SaudeBemEstar.handle("/imc 70 1.75"),/IMC/)],
  ["financas","Juros compostos",()=>assert.match(Finance.handle("Quanto rendem juros compostos de R$ 1.000 a 2% ao mês durante 12 meses?"),/1\.268,24/)],
  ["direito","Conhecimento geral de LGPD",()=>{
   const result=SaberesPro.handle("Explique LGPD");
   assert.ok(result&&/dados|privacidade|protec/i.test(result));
  }],
  ["educacao","Quiz de aprendizagem",()=>{
   const quiz=Education.handle("Me faça um quiz de matemática");
   assert.match(quiz,/Responda com A, B, C ou D/);
  }],
  ["documentos","Salvar e recuperar texto",()=>{
   const name="matrix-bach-42-doc";
   const item=Arquivos.salvar({nome:name,pasta:"Testes",texto:"Documento de teste BACH: recuperação documental local."});
   assert.equal(item.nome,name);
   assert.match(Arquivos.obterTextoCompleto(name),/recuperação documental local/);
   assert.match(Arquivos.comando("/buscar recuperação documental"),/matrix-bach-42-doc/);
  }],
  ["jogos-mentais","Charada interativa por conversa",()=>{
   const result=Conversa.responder("Me manda uma charada.",{session:{emotion:"neutro"}});
   assert.match(String(result),/o que é|o que e|charada/i);
   assert.match(String(Conversa.responder("resposta",{session:{emotion:"neutro"}})),/A resposta é|A resposta e/i);
  }],
  ["debate","Análise comparativa com evidência de resposta",()=>{
   const result=FusaoEstilo.analisarComparacaoOuProsContras("Programação pelo celular: prós e contras");
   assert.ok(result?.texto&&result.texto.length>250,
    "o módulo deve retornar uma análise concreta para uma intenção que ele reconhece");
   assert.match(result.texto,/Prós|Contras/i);
  }],
  ["automacao","Roteiro seguro de automação",()=>{
   const result=Automation.handle("/automacao organizar meus backups");
   assert.match(result,/autorização explícita|simulação/i);
  }],
  ["utilidades","Gerador utilitário",()=>{
   const result=Utilidades.handle("gere uma senha forte de 16 caracteres");
   assert.ok(result&&result.length>20);
  }],
  ["conversor-texto","Normalização e slug",()=>{
   assert.equal(ConversorTexto.semAcento("Coração e Ação"),"Coracao e Acao");
   assert.equal(ConversorTexto.paraSlug("Meu Novo Artigo 2026"),"meu-novo-artigo-2026");
  }],
  ["saude-bemestar","Estimativa educativa de hidratação",()=>{
   const result=SaudeBemEstar.handle("/agua 70");
   assert.match(result,/2,45 litros/);
   assert.match(result,/não substitui avaliação/i);
  }],
  ["estudos","Flashcard com estado de sessão",()=>{
   const question=Estudos.handle("/flashcard js");
   assert.match(question,/FLASHCARD/);
   assert.match(Estudos.handle("/virar"),/Verso do Flashcard/);
  }],
  ["dev-ferramentas","Ferramentas de cor e CSS",()=>{
   assert.match(DevFerramentas.handle("/vidro #8266ff"),/backdrop-filter|rgba/i);
   assert.match(DevFerramentas.handle("/paleta oceano"),/Paleta/);
  }],
  ["programacao-termux","Guia local Termux e apps",()=>{
   const answer=ProgramacaoTermux.handle("Como posso criar um app?");
   assert.ok(answer&&/HTML|JavaScript|aplicativo/i.test(answer));
  }],
  ["saberes-pro","Enciclopédia curada",()=>{
   const answer=SaberesPro.handle("Explique LGPD");
   assert.ok(answer&&answer.length>50);
  }],
  ["executor-sandbox","Detecção de intenção e delegação segura ao teste de navegador",()=>{
   assert.equal(ExecutorSandbox.detectarPedido("/executar console.log('BACH')"),true);
   assert.equal(ExecutorSandbox.detectarPedido("Quanto é 2 + 2?"),false,
    "um cálculo simples não deve ser desviado para o sandbox");
  }],
  ["voz-tts","Configuração de fala",()=>{
   assert.match(Voz.comando("/voz normal"),/natural/i);
   assert.equal(Voz.getRate(),1.03);
  }],
  ["erros-adm","Registro e busca de falha",()=>{
   const before=ErrosADM.contar();
   const saved=ErrosADM.registrar({tipo:"matrix-test",entrada:"Falha controlada módulo 34",resposta:"Teste",motivo:"Validação"});
   assert.ok(saved?.id);
   assert.equal(ErrosADM.contar(),before+1);
   assert.ok(ErrosADM.listar("módulo 34").length>0);
   ErrosADM.excluir(saved.id);
  }],
  ["rede-neural","Predição neural local",()=>{
   const pred=RedeNeural.predict("Olá, tudo bem?");
   assert.ok(RedeNeural.INTENCOES.includes(pred.intent));
   assert.ok(Number.isFinite(pred.confidence));
  }],
  ["nlu-nuvem","Abstenção segura para comandos",()=>{
   assert.equal(NLUNeural.decidir("/senha 16"),null);
  }],
  ["praticas","Guia prático culinário",()=>{
   const answer=Praticas.handle("Como fazer miojo?");
   assert.ok(answer?.texto&&/miojo|macarrão|macarrao/i.test(answer.texto));
  }],
  ["fusao-estilo","Modelagem de estilo",()=>{
   const result=FusaoEstilo.modelarTexto("A BACH organizou os resultados. O próximo passo está claro.",{estilo:"direto",mood:"neutro"});
   assert.match(result,/BACH organizou/);
  }],
  ["buscador-midia-github","Intenção de vídeo e busca GitHub simulada",async()=>{
   assert.equal(typeof BuscadorMidiaGithub.buscarSerieTVmaze,"function");
   assert.equal(typeof BuscadorMidiaGithub.tratarPedidoMidiaBaixar,"function");
   const clarification=await BuscadorMidiaGithub.tratarPedidoYouTube("vídeos no YouTube","videos no youtube");
   assert.match(clarification?.texto||"",/tema dos vídeos/i,
    "pedido de vídeo sem assunto deve pedir esclarecimento, sem iniciar busca vazia");
   const oldFetch=globalThis.fetch,requested=[];
   globalThis.fetch=async(url)=>{
    const target=String(url);requested.push(target);
    if(target.includes("/search/repositories?"))return{ok:true,json:async()=>({items:[{
     full_name:"bach-fixtures/skill-demo",html_url:"https://github.com/bach-fixtures/skill-demo",
     default_branch:"main",stargazers_count:42,language:"JavaScript",description:"Repositório simulado para teste funcional."
    }]})};
    if(target.includes("/repos/bach-fixtures/skill-demo/contents"))return{ok:true,json:async()=>[
     {type:"file",name:"README.md",path:"README.md",size:2048},
     {type:"dir",name:"src",path:"src"}
    ]};
    return{ok:false,status:404,json:async()=>null};
   };
   try{
    const result=await BuscadorMidiaGithub.tratarPedidoGitHub(
     "buscar projeto BACH no GitHub","buscar projeto bach no github"
    );
    assert.match(result?.texto||"",/bach-fixtures\/skill-demo/,
     "busca GitHub deve interpretar e apresentar o repositório retornado");
    assert.match(result?.texto||"",/README\.md/,
     "busca GitHub deve listar arquivos do repositório superior");
    assert.equal(requested.length,2,"fluxo deve consultar a busca e os arquivos do primeiro repositório");
   }finally{globalThis.fetch=oldFetch;}
  }],
  ["gerenciador-dialogo","Estado de diálogo e veículo",()=>{
   GerenciadorDialogo.resetar();
   const state=GerenciadorDialogo.atualizarComEntradaUsuario("Minha moto é uma CG 160");
   assert.equal(state.veiculo,"moto");
   GerenciadorDialogo.resetar();
  }],
  ["auto-reparo","Pré-processamento, memória, pesquisa explicitamente autorizada e blindagem",async()=>{
   const result=AutoReparo.validarESaneamentoSaida("","entrada de teste",[]);
   assert.ok(String(result).trim().length>10,"resposta vazia deve ser saneada com texto seguro");
   assert.equal(AutoReparo.validarESaneamentoSaida("Resposta local validada.","entrada",[]),"Resposta local validada.",
    "saída válida deve ser preservada");
   assert.equal(AutoReparo.preProcessar("  olaaaa   mundo  "),"olaa mundo",
    "pré-processamento deve compactar repetições e normalizar espaços");
   assert.equal(AutoReparo.preProcessar("  /ajuda   "),"/ajuda",
    "comandos explícitos devem ser preservados sem reescrita semântica");
   const alternatives=AutoReparo.gerarConsultasAlternativas("  fotossintese   plantas  ");
   assert.ok(Array.isArray(alternatives)&&alternatives.length>0,
    "auto-reparo deve produzir consultas alternativas úteis para uma busca com falha");
   const learned=AutoReparo.aprenderSemRemover(
    "smoke reparo",
    "Resposta local de reparo preservada para verificar recuperação de memória.",
    "teste de integração"
   );
   assert.equal(learned,true,"aprendizado local válido deve ser armazenado");
   assert.match(AutoReparo.buscarAprendizado("smoke reparo")||"",/reparo preservada/,
    "aprendizado local precisa ser recuperável");
   assert.equal(AutoReparo.aprenderSemRemover(
    "senha privada","ghp_123456789012345678901234567890","teste"
   ),false,"conteúdo sensível deve ser recusado no aprendizado");
   const fenced=AutoReparo.blindarResposta("```js\nconsole.log(1)",[]);
   assert.match(fenced,/```$/,"bloco Markdown aberto precisa ser fechado");
   const previous="Esta resposta detalhada já foi enviada e não deve ser repetida sem alteração.";
   const repeated=AutoReparo.blindarResposta(previous,[
    {type:"user",text:"Primeira pergunta"},
    {type:"bot",text:previous},
    {type:"user",text:"Segunda pergunta"}
   ]);
   assert.notEqual(repeated,previous,"resposta repetida deve ser substituída por contingência segura");
   let implicitResearchCalls=0;
   const noImplicitResearch=await AutoReparo.corrigirPosMensagem("O que é clorofila e como ela funciona?",{
    pesquisaFn:async()=>{implicitResearchCalls++;return{texto:"Resposta remota que não deveria ser chamada."};}
   });
   assert.equal(noImplicitResearch,null,"pergunta comum sem intenção de pesquisa não deve disparar web pelo Auto-Reparo");
   assert.equal(implicitResearchCalls,0,"o Auto-Reparo não deve iniciar pesquisa implícita no fallback local");
   let explicitResearchCalls=0;
   const explicitResearch=await AutoReparo.corrigirPosMensagem("O que é clorofila e como ela funciona?",{
    allowResearch:true,
    pesquisaFn:async()=>{explicitResearchCalls++;return{texto:"Pesquisa autorizada para teste com evidência local."};}
   });
   assert.equal(explicitResearchCalls,1,"pesquisa só pode ocorrer quando o chamador autoriza explicitamente");
   assert.match(explicitResearch?.texto||"",/Pesquisa autorizada/);
   const simulated=AutoReparo.comando("/autoreparo testar fotossintese plantas",false);
   assert.match(String(simulated),/Simulação de Auto-Reparo/i,
    "o comando de simulação deve expor a alternativa sem executar ações externas");
   assert.ok(AutoReparo.getStats().aprendidos>=1,"métrica de aprendizado deve refletir o registro criado");
  }],
  ["raciocinio-ia","Cálculo determinístico e seguro",()=>{
   const result=RaciocinioIA.resolverCalculoDireto("Quanto é 17 vezes 24 mais 18?");
   assert.equal(result.value,426);
   assert.equal(RaciocinioIA.resolverCalculoDireto("2 + process.exit()"),null);
  }]
 ];
 const expectedIds=SkillRouter.departments.map(item=>item.id).sort();
 const actualIds=cases.map(([id])=>id).sort();
 assert.equal(actualIds.length,42,"a matriz deve conter exatamente 42 casos");
 assert.equal(new Set(actualIds).size,actualIds.length,"a matriz não pode repetir um departamento");
 assert.deepEqual(actualIds,expectedIds,
  "cada ID do catálogo registry.js deve aparecer exatamente uma vez na matriz funcional");
 for(const [id,name,fn] of cases)await record(id,name,fn);

 // Orquestração cognitiva e memória são verificadas sem abrir o gate do modelo.
 assert.equal(await BACHCognition.respond("teste",{llm:{hasModel:()=>false,loadModel:async()=>null}}),null);
 assert.equal(await BACHCognition.retrieve("Pergunta sem assunto local",{searchKnowledge:async()=>[]}),null);

 const total=results.length;
 assert.equal(total,42);
 console.log(JSON.stringify({status:"passed",departments:total,results},null,2));
}
try{
 await main();
}finally{
 GerenciadorDialogo.resetar();
 ErrosADM.limparTudo();
 const archive=Arquivos.comando("/apagar matrix-bach-42-doc");
 if(oldLocal)Object.defineProperty(globalThis,"localStorage",oldLocal);else delete globalThis.localStorage;
 if(oldSession)Object.defineProperty(globalThis,"sessionStorage",oldSession);else delete globalThis.sessionStorage;
}
