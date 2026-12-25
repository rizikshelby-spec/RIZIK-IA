import { chromium } from "playwright";
import { readFileSync } from "node:fs";

const SITE = process.env.BACH_TEST_URL || "https://rizikshelby-spec.github.io/RIZIK-IA/";
const failures = [], pageErrors = [], failedLocalRequests = [], navigationAborts = [], externalAIRequests = [];
const blockedHosts = [
  "openai.com","anthropic.com","generativelanguage.googleapis.com","groq.com",
  "mistral.ai","cohere.ai","huggingface.co","hf.co","onrender.com"
];
async function stableText(locator,timeout=20000){
 const start=Date.now();let previous="",stable=0;
 while(Date.now()-start<timeout){
  const current=(await locator.innerText().catch(()=> "")).trim();
  if(current&&current===previous)stable++;else stable=0;
  if(stable>=4)return current;
  previous=current;await new Promise(resolve=>setTimeout(resolve,250));
 }
 throw new Error("A resposta não estabilizou. Último texto: "+previous.slice(0,140));
}
const browser=await chromium.launch({headless:true,args:["--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream"]});
try{
 const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true});
 const page=await context.newPage();
 page.on("pageerror",error=>pageErrors.push(error.message));
 const consoleErrors=[];
 page.on("console",message=>{if(message.type()==="error"||message.type()==="warning")consoleErrors.push(message.type()+": "+message.text());});
 page.on("request",request=>{
  try{
   const host=new URL(request.url()).hostname.toLowerCase();
   if(blockedHosts.some(domain=>host===domain||host.endsWith("."+domain)))externalAIRequests.push(request.url());
  }catch{}
 });
 page.on("requestfailed",request=>{
  if(!request.url().startsWith(SITE))return;
  const failure={url:request.url(),error:request.failure()?.errorText||"unknown"};
  // page.reload() cancela requisições em andamento da página anterior.
  // Isso não é falha de arquivo: HTTP 4xx/5xx e erros de rede continuam bloqueando o teste.
  if(failure.error==="net::ERR_ABORTED")navigationAborts.push(failure);
  else failedLocalRequests.push(failure);
 });
 const response=await page.goto(SITE+"?bach-smoke="+Date.now(),{waitUntil:"domcontentloaded",timeout:60000});
 if(!response||!response.ok())failures.push("Página não respondeu com HTTP 2xx.");
 await page.locator("#entrada").waitFor({state:"visible",timeout:30000});
 await page.locator("#enviar").waitFor({state:"visible"});
 await page.waitForFunction(()=>typeof document.querySelector("#enviar")?.onclick==="function",{timeout:45000});
 for(const selector of ["#chat","#audioRec","#seletor"])
  if(await page.locator(selector).count()!==1)failures.push("Elemento ausente ou duplicado: "+selector);
 await page.waitForTimeout(1500);
 const status=(await page.locator("#statusTexto").innerText().catch(()=> "")).trim();
 if(/^⚠️ Erro em:/u.test(status))failures.push("Módulos não carregaram: "+status);


 const homeUi=await page.evaluate(()=>{
  const probe=document.createElement("div");probe.className="bach-activity";document.body.appendChild(probe);
  const ring=getComputedStyle(probe,"::before").animationName;
  probe.remove();
  return{
   homeActions:document.querySelectorAll("#chat .home-action").length,
   promptBubbles:document.querySelectorAll("#chat .home-prompt-bubble").length,
   promptItems:document.querySelectorAll("#chat .prompt-chip").length,
   homeIntro:document.querySelectorAll("#chat .bach-home, #chat .boas-vindas").length,
   welcomeV2:document.querySelectorAll("#chat .bach-home-v2").length,
   welcomeActions:document.querySelectorAll("#chat .bach-home-v2-action").length,
   welcomeTitle:document.querySelector("#chat .bach-home-v2-title")?.textContent||"",
   activityRing:ring,
   deepResearchReport:document.documentElement.innerHTML.includes("PESQUISA PROFUNDA — RELATÓRIO")
  };
 });
 if(homeUi.homeActions!==0||homeUi.promptBubbles!==0||homeUi.promptItems!==0||homeUi.homeIntro!==0||homeUi.welcomeV2!==1||homeUi.welcomeActions!==3||!homeUi.welcomeTitle.includes("O que vamos descobrir hoje"))
  failures.push("A nova abertura compacta da BACH não foi renderizada como esperado.");
 if(await page.locator("#chat .msg").count()!==0)failures.push("A tela inicial criou mensagens automáticas no histórico.");
 if(homeUi.activityRing!=="bachActivitySpin")failures.push("O anel colorido da bolha de atividade não está animado.");
 if(!homeUi.deepResearchReport)failures.push("O relatório explicativo da pesquisa profunda não está presente.");

 const sourceUi=await page.evaluate(async()=>{
  const {BACHSources}=await import(new URL("./fontes_ui.js?v=2",location.href).href);
  const probe=document.createElement("div");probe.className="msg bot";
  document.body.appendChild(probe);
  const ok=BACHSources.attach(probe,"Fontes: [Mozilla MDN](https://developer.mozilla.org/pt-BR/) e [GitHub](https://github.com/).",[{titulo:"Página ilustrativa",url:"https://example.com/artigo",imageUrl:"https://cdn.example.com/cover.webp"}]);
  const toggle=probe.querySelector(".bach-sources-toggle");
  const cards=[...probe.querySelectorAll("a.bach-source-card")];
  const favicon=probe.querySelector(".bach-source-dot img");
  const fallback=favicon?.previousElementSibling;
  favicon?.dispatchEvent(new Event("load"));
  const faviconRetained=!!favicon?.isConnected&&fallback?.hidden===true;
  toggle?.click();
  const result={ok,cards:cards.length,expanded:probe.querySelector(".bach-sources-list")?.hidden===false,
   faviconRetained,coverCount:probe.querySelectorAll(".bach-source-cover img").length,
   coverSrc:probe.querySelector(".bach-source-cover img")?.getAttribute("src")||"",hosts:cards.map(card=>new URL(card.href).hostname)};
  probe.remove();
  return result;
 });
 if(!sourceUi.ok||sourceUi.cards!==3||!sourceUi.expanded||!sourceUi.faviconRetained||sourceUi.coverCount!==1||sourceUi.coverSrc!=="https://cdn.example.com/cover.webp"||
   !sourceUi.hosts.includes("developer.mozilla.org")||!sourceUi.hosts.includes("github.com"))
  failures.push("As fontes não foram agrupadas em cartões compactos, expansíveis e clicáveis.");

 // Confere a ativação real do Transformer BACH próprio no navegador.
 // O modelo-base permanece experimental e não consulta o RAG histórico em quarentena.
 const localKnowledge = await page.evaluate(async()=>{
  const [{BACHCognition},{LLM}]=await Promise.all([
   import(new URL("./bach_cognition.js?v=35",location.href).href),
   import(new URL("./llm.js?v=93",location.href).href)
  ]);
  const [chatResponse,experimentalResponse,manifestResponse]=await Promise.all([
   fetch("./artifacts/bach-chat/status.json",{cache:"no-store"}),
   fetch("./artifacts/bach-core/experimental-status.json",{cache:"no-store"}),
   fetch("./artifacts/bach-core/manifest.json",{cache:"no-store"})
  ]);
  if(!chatResponse.ok||!experimentalResponse.ok||!manifestResponse.ok)
   throw new Error("Estado experimental, manifesto ou status do chat não foi servido.");
  const modelStatus=await chatResponse.json();
  const experimentalStatus=await experimentalResponse.json();
  const manifest=await manifestResponse.json();
  const prepared=await BACHCognition.prepare({llm:LLM});
  return{
   published:modelStatus.published===true,
   experimentalEnabled:experimentalStatus.enabled===true&&experimentalStatus.mode==="pretrained-base-experimental",
   prepared,
   modelLoaded:LLM.hasModel(),
   modelMode:LLM.getModelMode(),
   architecture:manifest.architecture,
   expectedArchitecture:experimentalStatus.model_architecture,
   tokenizer:manifest.tokenizer_type,
   expectedTokenizer:experimentalStatus.tokenizer_type,
   runtimeFormat:manifest.runtime_format,
   expectedRuntimeFormat:experimentalStatus.runtime_format,
   eosTokenId:manifest.eos_token_id??null,
   expectedEosTokenId:experimentalStatus.eos_token_id??null,
   ownerAuthorization:experimentalStatus.owner_requested_experimental_inference===true,
   exportVerified:manifest.export_verified===true&&manifest.export_verification?.status==="passed",
   statusLabel:LLM.label()
  };
 });
 if(!localKnowledge.published&&
  (!localKnowledge.experimentalEnabled||localKnowledge.prepared!==false||localKnowledge.modelLoaded||
   localKnowledge.architecture!==localKnowledge.expectedArchitecture||
   localKnowledge.tokenizer!==localKnowledge.expectedTokenizer||
   localKnowledge.runtimeFormat!==localKnowledge.expectedRuntimeFormat||
   localKnowledge.eosTokenId!==localKnowledge.expectedEosTokenId||
   !localKnowledge.ownerAuthorization||!localKnowledge.exportVerified))
  failures.push("O checkpoint não aprovado foi carregado no chat normal ou seus metadados experimentais não foram validados: "+JSON.stringify(localKnowledge));
 if(localKnowledge.published===true&&(!localKnowledge.prepared||!localKnowledge.modelLoaded))
  failures.push("O modelo conversacional publicado não foi carregado.");
 // Teste de decisão episódica em armazenamento do browser: grava, recarrega e recupera.
 const memoryBefore=await page.evaluate(async()=>{
  const {BACHMemory}=await import(new URL("./memoria_contextual.js?v=6",location.href).href);
  const question="Decidimos preservar a main e validar a recuperação semântica no PR 63.";
  const saved=BACHMemory.captureEpisodes({
   getSessionState:()=>({threadLog:[{topic:"BACH Smoke",q:question,at:Date.now()}]})
  });
  const hits=BACHMemory.retrieveEpisodes(question);
  return{saved,hits:hits.length,summary:hits[0]?.summary||"",status:hits[0]?.status||""};
 });
 if(memoryBefore.saved<1||memoryBefore.hits<1||!/preservar a main/i.test(memoryBefore.summary))
  failures.push("Memória episódica não recuperou a decisão no primeiro carregamento: "+JSON.stringify(memoryBefore));
 const approval=JSON.parse(readFileSync("avaliacao/aprovacao.json","utf8"));
 const approved=approval.approved===true&&/^[a-f0-9]{64}$/i.test(String(approval.approved_model_sha256||""));
 let ownModel={available:approved,blocked:!approved};
 if(approved){
  try{
   ownModel=await page.evaluate(async()=>{
    const r=await fetch("./artifacts/bach-chat/manifest.json",{cache:"no-store"});
    if(!r.ok)throw new Error("Manifesto aprovado não foi servido.");
    const manifest=await r.json();
    if(manifest.quality_gate?.passed!==true||manifest.human_review?.approved!==true)throw new Error("Modelo sem gate/revisão.");
    const {LLM}=await import(new URL("./llm.js?v=92",location.href).href);
    const loaded=await LLM.loadModel({baseUrl:"./artifacts/bach-chat/"});
    const answer=await LLM.generate("Responda apenas OK.",{maxNewTokens:12,temperature:0.05,topK:1});
    return{available:true,loaded:LLM.hasModel(),architecture:loaded.architecture,answer:String(answer||"").slice(0,80)};
   });
   if(!ownModel.loaded||!ownModel.answer)failures.push("O modelo BACH aprovado não carregou ou não gerou saída.");
  }catch(error){failures.push("Falha ao carregar o modelo próprio aprovado: "+error.message);}
 }


 await page.evaluate(()=>{
  const chat=document.querySelector("#chat");
  window.__bachActivityAudit={added:0,max:0};
  window.__bachActivityObserver=new MutationObserver(records=>{
   let added=0;
   for(const record of records)for(const node of record.addedNodes){
    if(node.nodeType!==1)continue;
    if(node.matches?.(".bach-activity"))added++;
    added+=node.querySelectorAll?.(".bach-activity").length||0;
   }
   window.__bachActivityAudit.added+=added;
   const count=chat.querySelectorAll(".bach-activity").length;
   window.__bachActivityAudit.max=Math.max(window.__bachActivityAudit.max,count,added);
  });
  window.__bachActivityObserver.observe(chat,{childList:true,subtree:true});
 });

 const prompt="Olá, BACH!";
 await page.locator("#entrada").fill(prompt);await page.locator("#enviar").click();
 await page.locator("#chat .msg.user").filter({hasText:prompt}).waitFor({state:"visible",timeout:15000});
 const answerLocator=page.locator("#chat .msg.bot:not(.pensando)").last();
 await answerLocator.waitFor({state:"visible",timeout:45000});
 const answer=await stableText(answerLocator);

 const activityAudit=await page.evaluate(()=>{
  const pending=window.__bachActivityObserver?.takeRecords()||[];
  let added=0;
  for(const record of pending)for(const node of record.addedNodes){
   if(node.nodeType!==1)continue;
   if(node.matches?.(".bach-activity"))added++;
   added+=node.querySelectorAll?.(".bach-activity").length||0;
  }
  window.__bachActivityObserver?.disconnect();
  return{
   added:(window.__bachActivityAudit?.added||0)+added,
   max:Math.max(window.__bachActivityAudit?.max||0,added),
   remaining:document.querySelectorAll("#chat .bach-activity").length,
   messages:document.querySelectorAll("#chat .msg").length
  };
 });
 if(activityAudit.added!==1)failures.push("A BACH não manteve exatamente uma bolha temporária de atividade.");
 if(activityAudit.max>1)failures.push("A BACH criou mais de uma bolha de atividade simultânea.");
 if(activityAudit.remaining!==0)failures.push("A bolha temporária não desapareceu após a resposta final.");

 if(!answer)failures.push("A BACH criou uma resposta vazia.");
 const naturalMode=await page.evaluate(()=>window.BACHChatMode?.naturalEnabled?.()===true);
 if(!naturalMode)failures.push("A conversa natural não está ativa por padrão.");
 if(!localKnowledge.published&&naturalMode&&!/Não consegui gerar uma resposta com o modelo conversacional próprio neste turno/i.test(answer))
  failures.push("Sem modelo aprovado, a BACH não expôs a falha de geração de forma transparente: "+answer);
 if(localKnowledge.published&&/Não consegui gerar uma resposta com o modelo conversacional próprio neste turno/i.test(answer))
  failures.push("O modelo conversacional aprovado não gerou resposta para uma saudação.");

 // A mesma resposta curta de teste precisa funcionar no navegador, não só em teste unitário.
 const greetingWithTask="Olá! Este é um teste automático da conversa. Responda com uma frase curta.";
 // Garante o modo automático e espera uma resposta nova antes de iniciar o próximo turno.
 await page.evaluate(()=>document.querySelector('#modos [data-modo="auto"]')?.click());
 const taskBotCount=await page.locator("#chat .msg.bot:not(.pensando)").count();
 await page.locator("#entrada").fill(greetingWithTask);await page.locator("#enviar").click();
 await page.locator("#chat .msg.user").filter({hasText:greetingWithTask}).waitFor({state:"visible",timeout:15000});
 await page.waitForFunction(previous=>document.querySelectorAll("#chat .msg.bot:not(.pensando)").length>previous,
  taskBotCount,{timeout:45000});
 const taskAnswerLocator=page.locator("#chat .msg.bot:not(.pensando)").last();
 const taskAnswer=await stableText(taskAnswerLocator);
 if(!taskAnswer)failures.push("O cérebro não gerou texto para a saudação curta de teste.");

 // Exercita o solucionador pelo chat real, não apenas por import isolado.
 const solverPrompt="Quanto é cinco sextos de 42?";
 const solverPrevious=await page.locator("#chat .msg.bot:not(.pensando)").count();
 await page.locator("#entrada").fill(solverPrompt);await page.locator("#enviar").click();
 await page.locator("#chat .msg.user").filter({hasText:solverPrompt}).waitFor({state:"visible",timeout:15000});
 await page.waitForFunction(previous=>document.querySelectorAll("#chat .msg.bot:not(.pensando)").length>previous,
  solverPrevious,{timeout:45000});
 const solverAnswer=await stableText(page.locator("#chat .msg.bot:not(.pensando)").last());
 if(!solverAnswer.includes("35"))
  failures.push("O solucionador não respondeu corretamente no chat integrado: "+solverAnswer);

 const grammarPrompt="Corrija a concordância: 'Os animal corre no campo'.";
 const grammarPrevious=await page.locator("#chat .msg.bot:not(.pensando)").count();
 await page.locator("#entrada").fill(grammarPrompt);await page.locator("#enviar").click();
 await page.locator("#chat .msg.user").filter({hasText:grammarPrompt}).waitFor({state:"visible",timeout:15000});
 await page.waitForFunction(previous=>document.querySelectorAll("#chat .msg.bot:not(.pensando)").length>previous,
  grammarPrevious,{timeout:45000});
 const grammarAnswer=await stableText(page.locator("#chat .msg.bot:not(.pensando)").last());
 if(!/animais correm/i.test(grammarAnswer))
  failures.push("A correção gramatical não chegou corretamente ao chat integrado: "+grammarAnswer);

 // Pergunta de conhecimento local: deve produzir uma composição autoral sem iniciar pesquisa web.
 const factualPrompt="Bentinho e Capitu?";
 const factualStart=Date.now();
 const previousBotCount=await page.locator("#chat .msg.bot:not(.pensando)").count();
 await page.locator("#entrada").fill(factualPrompt);await page.locator("#enviar").click();
 await page.locator("#chat .msg.user").filter({hasText:factualPrompt}).waitFor({state:"visible",timeout:15000});
 await page.waitForFunction(previous=>document.querySelectorAll("#chat .msg.bot:not(.pensando)").length>previous,
  previousBotCount,{timeout:45000});
 const factualLocator=page.locator("#chat .msg.bot:not(.pensando)").last();
 const factualAnswer=await stableText(factualLocator);
 const factualResponseMs=Date.now()-factualStart;
 if(!factualAnswer)failures.push("O cérebro não gerou texto para a pergunta de teste.");
 if(!localKnowledge.published&&/\[E\d+\]/.test(factualAnswer))
  failures.push("A resposta local sem evidência web inventou uma citação de pesquisa: "+factualAnswer);
 if(factualResponseMs>10000)
  failures.push("A resposta local excedeu 10 s no navegador de CI: "+factualResponseMs+" ms");
 const liveModelLoaded=await page.evaluate(async()=>{
  const {LLM}=await import(new URL("./llm.js?v=93",location.href).href);
  return LLM.hasModel();
 });
 if(!localKnowledge.published&&liveModelLoaded)
  failures.push("O chat normal carregou o checkpoint-base experimental sem aprovação conversacional.");

 // Perguntas sobre filmes usam o pesquisador dedicado, não a síntese genérica de críticas avulsas.
 const movieRouting=await page.evaluate(async()=>{
  const {BuscadorMidiaGithub}=await import(new URL("./buscador_midia_github.js?v=82",location.href).href);
  const {BACHCatalogos}=await import(new URL("./pesquisador_catalogos.js?v=3",location.href).href);
  return{
   recognized:BuscadorMidiaGithub.ehPedidoPesquisaFilme("Filme Prometheus é bom?"),
   title:BuscadorMidiaGithub.extrairTituloConsultaMidia("Filme Prometheus é bom?"),
   recognizedWithoutAccent:BuscadorMidiaGithub.ehPedidoPesquisaFilme("Filme prometheus e bom?"),
   animeType:BACHCatalogos.classificarTipoPesquisaMidia("Anime Frieren é bom?"),
   animeTitle:BACHCatalogos.extrairTituloMidia("Anime Frieren é bom?"),
   animeRecognized:BACHCatalogos.ehPedidoPesquisaMidia("Anime Frieren é bom?"),
   mangaType:BACHCatalogos.classificarTipoPesquisaMidia("Mangá One Piece é bom?"),
   seriesType:BACHCatalogos.classificarTipoPesquisaMidia("Série Dark é boa?"),
   bookType:BACHCatalogos.classificarTipoPesquisaMidia("Livro Dom Casmurro é bom?"),
   gameType:BACHCatalogos.classificarTipoPesquisaMidia("Jogo Minecraft vale a pena?"),
   musicType:BACHCatalogos.classificarTipoPesquisaMidia("Música Bohemian Rhapsody é boa?")
  };
 });
 if(!movieRouting.recognized||!movieRouting.recognizedWithoutAccent||movieRouting.title!=="Prometheus")
  failures.push("A pergunta de opinião sobre filme não foi reconhecida ou o título não foi limpo: "+JSON.stringify(movieRouting));
  if(!movieRouting.animeRecognized||movieRouting.animeType!=="anime"||movieRouting.animeTitle!=="Frieren"||
   movieRouting.mangaType!=="manga"||movieRouting.seriesType!=="serie"||movieRouting.bookType!=="livro"||
   movieRouting.gameType!=="jogo"||movieRouting.musicType!=="musica")
   failures.push("A classificação de anime, mangá, série, livro, jogo ou música falhou: "+JSON.stringify(movieRouting));
 const posterUrl="https://upload.wikimedia.org/wikipedia/en/8/8f/Prometheus_%282012_film%29_poster.jpg";
 await page.route(/^https:\/\/pt\.wikipedia\.org\/w\/api\.php/,async route=>{
  const url=new URL(route.request().url());
  const body=url.searchParams.get("list")==="search"
   ?{query:{search:[{title:"Prometheus (filme)",snippet:"Prometheus é um filme de ficção científica de 2012 dirigido por Ridley Scott."}]}}
   :{query:{pages:{"192686":{title:"Prometheus (filme)",extract:"Prometheus é um filme de ficção científica lançado em 2012 e dirigido por Ridley Scott. Uma equipe de exploradores viaja ao espaço em busca das origens da humanidade e encontra uma ameaça perigosa.",thumbnail:{source:posterUrl}}}}};
  await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(body)});
 });
 await page.route(/^https:\/\/api\.tvmaze\.com\//,route=>route.fulfill({status:200,contentType:"application/json",body:"[]"}));
 await page.route(/^https:\/\/upload\.wikimedia\.org\//,route=>route.fulfill({
  status:200,contentType:"image/png",body:Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jXioAAAAASUVORK5CYII=","base64")
 }));
 const moviePrompt="Filme Prometheus é bom?";
 const priorMovieBots=await page.locator("#chat .msg.bot:not(.pensando)").count();
 await page.locator("#entrada").fill(moviePrompt);await page.locator("#enviar").click();
 await page.locator("#chat .msg.user").filter({hasText:moviePrompt}).waitFor({state:"visible",timeout:15000});
 await page.waitForFunction(previous=>document.querySelectorAll("#chat .msg.bot:not(.pensando)").length>previous,
  priorMovieBots,{timeout:45000});
 const movieAnswerLocator=page.locator("#chat .msg.bot:not(.pensando)").last();
 const movieAnswer=await stableText(movieAnswerLocator);
 await movieAnswerLocator.locator("img.bach-inline-cover").waitFor({state:"visible",timeout:15000}).catch(()=>{});
 const movieImage=await movieAnswerLocator.locator("img.bach-inline-cover").evaluate(img=>({
  alt:img.alt,src:img.getAttribute("src"),loaded:img.complete&&img.naturalWidth>0
 })).catch(()=>null);
 const movieSources=await movieAnswerLocator.locator(".bach-sources .bach-source-card").count();
 if(!/Prometheus/i.test(movieAnswer)||!/investigadores|exploradores/i.test(movieAnswer)||!/vale a pena|sobre se é bom/i.test(movieAnswer)||!/Pesquisei|minha recomendação responsável/i.test(movieAnswer))
  failures.push("A resposta de filme não trouxe ficha, sinopse e resposta cuidadosa à pergunta de opinião: "+movieAnswer);
 if(/A fonte registra:|Um começo,meio e fim horríveis|\[E\d+\]/i.test(movieAnswer))
  failures.push("A pergunta sobre filme caiu na síntese genérica de avaliações isoladas: "+movieAnswer);
 if(!movieImage?.loaded||!movieImage.src.includes("upload.wikimedia.org"))
  failures.push("O pôster não foi renderizado como imagem na mensagem do filme: "+JSON.stringify(movieImage));
 if(movieSources<1)failures.push("A resposta de filme não anexou o cartão da fonte efetivamente consultada.");
  // Testa o catálogo AniList simulado; os dados vêm do catálogo e não de outra IA.
  const animePosterUrl="https://cdn.example.com/frieren-poster.jpg";
  await page.route("https://graphql.anilist.co",async route=>{
   const request=route.request().postDataJSON();
   const mediaType=request?.variables?.type;
   await route.fulfill({
    status:200,contentType:"application/json",
    body:JSON.stringify({data:{Page:{media:mediaType==="ANIME"?[{
     id:154587,title:{english:"Frieren: Beyond Journey's End",romaji:"Sousou no Frieren",native:"葬送のフリーレン"},
     coverImage:{extraLarge:animePosterUrl,large:animePosterUrl},
     description:"Após a derrota do Rei Demônio, Frieren inicia uma jornada para compreender melhor os humanos e as memórias de seus antigos companheiros.",
     format:"TV",episodes:28,seasonYear:2023,genres:["Adventure","Drama","Fantasy"],
     averageScore:91,popularity:250000,status:"FINISHED",siteUrl:"https://anilist.co/anime/154587",
     studios:{nodes:[{name:"Madhouse"}]}
    }]:[]}}})
   });
  });
  await page.route(animePosterUrl,route=>route.fulfill({
   status:200,contentType:"image/png",
   body:Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jXioAAAAASUVORK5CYII=","base64")
  }));
  const animePrompt="Anime Frieren é bom?";
  const priorAnimeBots=await page.locator("#chat .msg.bot:not(.pensando)").count();
  await page.locator("#entrada").fill(animePrompt);await page.locator("#enviar").click();
  await page.locator("#chat .msg.user").filter({hasText:animePrompt}).waitFor({state:"visible",timeout:15000});
  await page.waitForFunction(previous=>document.querySelectorAll("#chat .msg.bot:not(.pensando)").length>previous,
   priorAnimeBots,{timeout:45000});
  const animeAnswerLocator=page.locator("#chat .msg.bot:not(.pensando)").last();
  const animeAnswer=await stableText(animeAnswerLocator);
  await animeAnswerLocator.locator("img.bach-inline-cover").waitFor({state:"visible",timeout:15000}).catch(()=>{});
  const animeImage=await animeAnswerLocator.locator("img.bach-inline-cover").evaluate(img=>({
   alt:img.alt,src:img.getAttribute("src"),loaded:img.complete&&img.naturalWidth>0
  })).catch(()=>null);
  const animeSources=await animeAnswerLocator.locator(".bach-sources .bach-source-card").count();
  if(!/Frieren/i.test(animeAnswer))failures.push("A BACH não preservou o título recuperado no catálogo de anime: "+animeAnswer);
  if(!animeImage?.loaded||!animeImage.src.includes("frieren-poster"))
   failures.push("A capa do anime não foi renderizada no chat: "+JSON.stringify(animeImage));
  if(animeSources<1)failures.push("A resposta de anime não anexou a fonte do catálogo consultado.");




 // Matriz ampliada de catálogos: manga, série, livro, música e jogo.
 // As respostas são fixtures de catálogo; nenhuma IA externa participa.
 await page.route("https://graphql.anilist.co",async route=>{
  const type=route.request().postDataJSON()?.variables?.type;
  const item=type==="MANGA"?{
   id:13,title:{english:"One Piece",romaji:"One Piece"},
   coverImage:{extraLarge:"https://covers.example.com/one-piece.jpg"},
   description:"A história acompanha Monkey D. Luffy e sua tripulação em busca do tesouro lendário.",
   format:"MANGA",chapters:1100,volumes:108,seasonYear:1997,genres:["Action","Adventure"],
   averageScore:90,status:"RELEASING",siteUrl:"https://anilist.co/manga/13"
  }:null;
  await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({data:{Page:{media:item?[item]:[]}}})});
 });
 await page.route("https://api.tvmaze.com/search/shows?q=Dark",route=>route.fulfill({
  status:200,contentType:"application/json",body:JSON.stringify([{show:{
   id:42,name:"Dark",url:"https://www.tvmaze.com/shows/42/dark",
   image:{original:"https://covers.example.com/dark.jpg"},
   summary:"<p>Quatro famílias iniciam uma busca desesperada por respostas quando uma criança desaparece.</p>",
   premiered:"2017-12-01",status:"Ended",genres:["Drama","Mystery","Science-Fiction"],rating:{average:8.7}
  }}])
 }));
 await page.route("https://api.tvmaze.com/shows/42/seasons",route=>route.fulfill({
  status:200,contentType:"application/json",body:JSON.stringify([{id:1},{id:2},{id:3}])
 }));
 await page.route(/https:\/\/openlibrary\.org\/search\.json\?/,route=>route.fulfill({
  status:200,contentType:"application/json",body:JSON.stringify({docs:[{
   key:"/works/OL82563W",title:"The Hobbit",author_name:["J. R. R. Tolkien"],
   first_publish_year:1937,cover_i:12345,edition_count:400,subject:["Fantasy","Dragons"]
  }]})
 }));
 await page.route(/https:\/\/itunes\.apple\.com\/search\?/,route=>route.fulfill({
  status:200,contentType:"application/json",body:JSON.stringify({resultCount:1,results:[{
   trackName:"Bohemian Rhapsody",artistName:"Queen",collectionName:"A Night at the Opera",
   artworkUrl100:"https://covers.example.com/queen/100x100bb.jpg",
   trackViewUrl:"https://music.apple.com/br/song/bohemian-rhapsody",primaryGenreName:"Rock",
   releaseDate:"1975-10-31T00:00:00Z"
  }]})
 }));
 await page.route(/^https:\/\/pt\.wikipedia\.org\/w\/api\.php/,async route=>{
  const u=new URL(route.request().url());
  const body=u.searchParams.get("list")==="search"
   ?{query:{search:[{title:"Minecraft",snippet:"Minecraft é um jogo eletrônico sandbox."}]}}
   :{query:{pages:{"999":{title:"Minecraft",extract:"Minecraft é um jogo eletrônico sandbox desenvolvido pela Mojang Studios, no qual os jogadores exploram mundos e constroem estruturas.",thumbnail:{source:"https://covers.example.com/minecraft.jpg"}}}}};
  await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(body)});
 });
 const catalogMatrix=await page.evaluate(async()=>{
  const {BACHCatalogos}=await import(new URL("./pesquisador_catalogos.js?v=2",location.href).href);
  const prompts={
   manga:"Mangá One Piece é bom?",
   series:"Série Dark é boa?",
   book:"Livro O Hobbit é bom?",
   music:"Música Bohemian Rhapsody é boa?",
   game:"Jogo Minecraft vale a pena?"
  };
  const results={};
  for(const [key,prompt] of Object.entries(prompts)){
   const item=await BACHCatalogos.pesquisarMidia(prompt);
   results[key]={
    text:item?.texto||"",origin:item?.origem||"",
    source:item?.fontes?.[0]?.url||"",image:item?.fontes?.[0]?.imageUrl||"",
    lastTopic:item?.ultimoTema||""
   };
  }
  return results;
 });
 const checks=[
  ["manga",/One Piece/.test(catalogMatrix.manga?.text)&&/Capítulos:\*\* 1100/.test(catalogMatrix.manga?.text)&&catalogMatrix.manga?.image.includes("one-piece.jpg")],
  ["series",/Dark/.test(catalogMatrix.series?.text)&&/Temporadas catalogadas:\*\* 3/.test(catalogMatrix.series?.text)&&catalogMatrix.series?.image.includes("dark.jpg")],
  ["book",/The Hobbit/.test(catalogMatrix.book?.text)&&/J\. R\. R\. Tolkien/.test(catalogMatrix.book?.text)&&catalogMatrix.book?.image.includes("12345-L.jpg")],
  ["music",/Bohemian Rhapsody/.test(catalogMatrix.music?.text)&&/Queen/.test(catalogMatrix.music?.text)&&catalogMatrix.music?.image.includes("600x600bb.jpg")],
  ["game",/Minecraft/.test(catalogMatrix.game?.text)&&/Sobre o jogo/.test(catalogMatrix.game?.text)&&catalogMatrix.game?.image.includes("minecraft.jpg")]
 ];
 for(const [kind,ok] of checks)if(!ok)failures.push("Catálogo "+kind+" não retornou ficha, dados e capa/fonte esperados: "+JSON.stringify(catalogMatrix[kind]));
 if(checks.every(([,ok])=>ok))console.log("Matriz de cinco catálogos aprovada:",checks.map(([kind])=>kind).join(", "));


 // Conversas completas no chat para cada categoria, não apenas chamadas diretas ao catálogo.
 const chatMediaCases=[
  {kind:"mangá",prompt:"Mangá One Piece é bom?",title:/One Piece/i,cover:"one-piece.jpg"},
  {kind:"série",prompt:"Série Dark é boa?",title:/Dark/i,cover:"dark.jpg"},
  {kind:"livro",prompt:"Livro O Hobbit é bom?",title:/The Hobbit|O Hobbit/i,cover:"12345-L.jpg"},
  {kind:"música",prompt:"Música Bohemian Rhapsody é boa?",title:/Bohemian Rhapsody/i,cover:"600x600bb.jpg"},
  {kind:"jogo",prompt:"Jogo Minecraft vale a pena?",title:/Minecraft/i,cover:"minecraft.jpg"}
 ];
 await page.route(/^https:\/\/covers\.openlibrary\.org\//,route=>route.fulfill({
  status:200,contentType:"image/png",
  body:Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jXioAAAAASUVORK5CYII=","base64")
 }));
 await page.route(/^https:\/\/covers\.example\.com\//,route=>route.fulfill({
  status:200,contentType:"image/png",
  body:Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jXioAAAAASUVORK5CYII=","base64")
 }));
 const chatMediaResults=[];
 for(const testCase of chatMediaCases){
  const previous=await page.locator("#chat .msg.bot:not(.pensando)").count();
  await page.locator("#entrada").fill(testCase.prompt);await page.locator("#enviar").click();
  await page.locator("#chat .msg.user").filter({hasText:testCase.prompt}).waitFor({state:"visible",timeout:15000});
  await page.waitForFunction(count=>document.querySelectorAll("#chat .msg.bot:not(.pensando)").length>count,
   previous,{timeout:60000});
  const reply=page.locator("#chat .msg.bot:not(.pensando)").last();
  const text=await stableText(reply,30000);
  await reply.locator("img.bach-inline-cover").waitFor({state:"visible",timeout:15000}).catch(()=>{});
  const image=await reply.locator("img.bach-inline-cover").evaluate(img=>({
   src:img.getAttribute("src"),loaded:img.complete&&img.naturalWidth>0
  })).catch(()=>null);
  const sourceCount=await reply.locator(".bach-sources .bach-source-card").count();
  const authoredResponse=/Pesquisei|minha recomendação|vale a pena|sobre se é bom|sobre se vale a pena/i.test(text);
   const ok=testCase.title.test(text)&&authoredResponse&&!!image?.src?.includes(testCase.cover)&&image.loaded&&sourceCount>0;
  chatMediaResults.push({kind:testCase.kind,prompt:testCase.prompt,titlePresent:testCase.title.test(text),
   coverLoaded:!!image?.loaded,cover:image?.src||"",sourceCount,authoredResponse,ok,answer:text.slice(0,420)});
  if(!ok)failures.push("A conversa da BACH sobre "+testCase.kind+" não preservou título, capa e fonte: "+JSON.stringify(chatMediaResults.at(-1)));
 }
 if(chatMediaResults.every(item=>item.ok))
  console.log("Cinco conversas completas da BACH aprovadas:",chatMediaResults.map(item=>item.kind).join(", "));

// Execução JavaScript real ocorre no iframe isolado do navegador, nunca no Node do CI.
 const sandboxResult=await page.evaluate(async()=>{
  const {ExecutorSandbox}=await import(new URL("./executor_sandbox.js?v=79",location.href).href);
  return await ExecutorSandbox.executarJS("console.log('bach-sandbox-test'); console.log(2+2);");
 });
 if(!sandboxResult?.ok||
  !sandboxResult.logs?.some(line=>String(line).includes("bach-sandbox-test"))||
  !sandboxResult.logs?.some(line=>String(line).trim()==="4"))
  failures.push("Sandbox não executou/isolou corretamente a saída do JavaScript de teste: "+JSON.stringify(sandboxResult));

 // Auto-Reparo é validado no mesmo contexto de navegador em que o armazenamento existe.
 const autoRepair=await page.evaluate(async()=>{
  const {AutoReparo}=await import(new URL("./auto_reparo.js?v=79",location.href).href);
  const repaired=AutoReparo.validarESaneamentoSaida("","smoke de saída vazia",[]);
  return{repaired,stats:AutoReparo.getStats()};
 });
 if(typeof autoRepair.repaired!=="string"||!autoRepair.repaired.trim())
  failures.push("Auto-Reparo não protegeu uma saída vazia no navegador.");

 // TTS: valida a emissão local de uma fala pt-BR sem reproduzir áudio no CI.
 const voiceSmoke=await page.evaluate(async()=>{
  const oldSpeech=Object.getOwnPropertyDescriptor(window,"speechSynthesis");
  const oldUtterance=Object.getOwnPropertyDescriptor(window,"SpeechSynthesisUtterance");
  const spoken=[];
  const fakeSpeech={
   getVoices:()=>[{name:"BACH pt-BR",lang:"pt-BR"}],
   addEventListener(){},resume(){},cancel(){},
   speak(utterance){spoken.push({text:utterance.text,lang:utterance.lang,rate:utterance.rate,voice:utterance.voice?.name||""});}
  };
  try{
   Object.defineProperty(window,"speechSynthesis",{configurable:true,value:fakeSpeech});
   Object.defineProperty(window,"SpeechSynthesisUtterance",{configurable:true,writable:true,value:class{
    constructor(text){this.text=text;}
   }});
   const {Voz}=await import(new URL("./voz.js?v=bach-tts-smoke-1",location.href).href);
   const started=Voz.ler("Olá! A BACH está falando em português brasileiro.");
   Voz.parar();
   return{started,spoken};
  }finally{
   if(oldSpeech)Object.defineProperty(window,"speechSynthesis",oldSpeech);else delete window.speechSynthesis;
   if(oldUtterance)Object.defineProperty(window,"SpeechSynthesisUtterance",oldUtterance);else delete window.SpeechSynthesisUtterance;
  }
 });
 if(!voiceSmoke.started||!voiceSmoke.spoken.length||
  !voiceSmoke.spoken.some(item=>/portugu[eê]s brasileiro/i.test(item.text))||
  !voiceSmoke.spoken.every(item=>/^pt-BR$/i.test(item.lang)))
  failures.push("TTS local não emitiu texto com voz pt-BR: "+JSON.stringify(voiceSmoke));

 const naturalTools=await page.evaluate(async()=>{
  const {SkillRouter}=await import(new URL("./registry.js?v=84",location.href).href);
  const run=text=>{
   const result=SkillRouter.handle(text,{mode:"auto",modoCriador:false});
   if(result&&typeof result.then==="function")throw new Error("O roteador retornou uma operação assíncrona inesperada.");
   return result?.texto||"";
  };
  return{
   finance:run("Quanto rendem juros compostos de R$ 1.000 a 2% ao mês durante 12 meses?"),
   physics:run("Calcule a velocidade de 100 km em 2 horas."),
   quiz:run("Me faça um quiz de matemática"),
   stop:run("Quero parar o quiz.")
  };
 });
 if(!naturalTools.finance.includes("1.268,24"))failures.push("Roteador de linguagem natural não calculou juros: "+naturalTools.finance);
 if(!naturalTools.physics.includes("50"))failures.push("Roteador de linguagem natural não calculou velocidade: "+naturalTools.physics);
 if(!/Responda com A, B, C ou D/.test(naturalTools.quiz))failures.push("Roteador não iniciou o quiz por linguagem natural.");
 if(!naturalTools.stop.includes("encerrado"))failures.push("Roteador não encerrou o quiz por linguagem natural.");


 const removedControls=await page.evaluate(()=>({
  clipboard:!!document.querySelector("#colarCodigo"),
  extraMic:!!document.querySelector("#mic")
 }));
 if(removedControls.clipboard||removedControls.extraMic)failures.push("Os controles redundantes de área de transferência/microfone continuam no rodapé.");

 await page.locator("#audioRec").click();
 await page.waitForFunction(()=>/00:01|00:02/.test(document.querySelector("#audioRec")?.textContent||""),{timeout:10000});
 const recordingLabel=(await page.locator("#audioRec").innerText()).trim();
 if(!/00:0[1-9]/.test(recordingLabel))failures.push("O cronômetro da gravação não avançou em segundos.");
 await page.locator("#audioRec").click();
 await page.locator("#anexos .chip").waitFor({state:"visible",timeout:10000});

 await page.locator("#anexos .chip button").first().click();
 const sampleRate=8000,duration=.3,samples=Math.floor(sampleRate*duration);
 const wav=Buffer.alloc(44+samples*2);
 wav.write("RIFF",0);wav.writeUInt32LE(36+samples*2,4);wav.write("WAVE",8);wav.write("fmt ",12);
 wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);
 wav.writeUInt32LE(sampleRate,24);wav.writeUInt32LE(sampleRate*2,28);
 wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write("data",36);wav.writeUInt32LE(samples*2,40);
 await page.locator("#seletor").setInputFiles({name:"teste-audio-bach.wav",mimeType:"application/octet-stream",buffer:wav});
 await page.locator("#anexos .chip").waitFor({state:"visible",timeout:10000});
 await page.locator("#enviar").click();
 await page.locator("#chat .msg.user audio").waitFor({state:"visible",timeout:15000});
 await page.getByText(/Ainda não consigo transcrever a fala/i).waitFor({state:"visible",timeout:15000});
 const audioUpload=await page.evaluate(()=>({
  audioInUser:document.querySelectorAll("#chat .msg.user audio").length,
  audioInBot:document.querySelectorAll("#chat .msg.bot audio").length,
  errorText:document.querySelector("#chat")?.innerText.includes("Can't find variable: leitura")||false,
  honestNotice:document.querySelector("#chat")?.innerText.includes("Ainda não consigo transcrever a fala")||false
 }));
 const audioQuestionRouting=await page.evaluate(async()=>{
  const {BACHCognition}=await import(new URL("./bach_cognition.js?v=35",location.href).href);
  return {
    direct:BACHCognition.isMediaQuestion("O que tem no áudio?","audio"),
    natural:BACHCognition.isMediaQuestion("O que eu falei?","audio"),
    transcript:BACHCognition.isMediaQuestion("Transcreve esse áudio","audio")
   };
 });
 if(audioUpload.audioInUser!==1||audioUpload.audioInBot!==0)failures.push("O reprodutor de áudio não ficou dentro da mensagem do usuário.");
 if(audioUpload.errorText)failures.push("O processamento do áudio ainda apresenta a variável leitura inexistente.");
 if(!audioUpload.honestNotice)failures.push("O aviso de transcrição indisponível não apareceu após anexar áudio.");
 if(!audioQuestionRouting.direct||!audioQuestionRouting.natural||!audioQuestionRouting.transcript)
  failures.push("Perguntas naturais sobre a fala não são encaminhadas ao contexto do áudio: "+JSON.stringify(audioQuestionRouting));

 const png=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jXioAAAAASUVORK5CYII=","base64");
 let perception={status:"not_run"};
 try{
  perception=await page.evaluate(async()=>{
   const {BACHPercepcao}=await import(new URL("./bach_percepcao.js?v=4",location.href).href);
   const canvas=document.createElement("canvas");canvas.width=4;canvas.height=2;
   const ctx=canvas.getContext("2d");ctx.fillStyle="#2457a6";ctx.fillRect(0,0,4,2);
   const image=await new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error("PNG de teste falhou.")),"image/png"));
   const result=await BACHPercepcao.analisarImagem(image);
   if(!result.engine.includes("BACH")||!result.scope.includes("não identifica"))throw new Error("Escopo local de pixels não foi informado.");
   return{status:"completed",engine:result.engine,summary:result.summary,scope:result.scope};
  });
 }catch(error){perception={status:"FAIL",error:error.message};failures.push("Medição local de imagem falhou: "+error.message);}
 await page.locator("#seletor").setInputFiles({name:"bach-smoke.png",mimeType:"image/png",buffer:png});
 await page.locator("#anexos .chip").waitFor({state:"visible",timeout:10000});

 const stateBefore=await page.evaluate(async()=>{
  const {Historico}=await import(new URL("./historico.js?v=79",location.href).href);
  const session=Historico.tudo().find(item=>item.id===Historico.idAtual());
  return{found:!!session,messages:session?.msgs?.length||0};
 });
 await page.reload({waitUntil:"domcontentloaded",timeout:60000});
 await page.locator("#entrada").waitFor({state:"visible",timeout:30000});
 const memoryAfter=await page.evaluate(async()=>{
  const {BACHMemory}=await import(new URL("./memoria_contextual.js?v=6",location.href).href);
  const question="Decidimos preservar a main e validar a recuperação semântica no PR 63.";
  const hits=BACHMemory.retrieveEpisodes(question);
  return{hits:hits.length,summary:hits[0]?.summary||"",status:hits[0]?.status||""};
 });
 if(memoryAfter.hits<1||!memoryAfter.summary.includes("recuperação semântica"))
  failures.push("Memória episódica perdeu a decisão depois de recarregar o site: "+JSON.stringify(memoryAfter));
 const stateAfter=await page.evaluate(async()=>{
  const {Historico}=await import(new URL("./historico.js?v=79",location.href).href);
  const session=Historico.tudo().find(item=>item.id===Historico.idAtual());
  return{found:!!session,messages:session?.msgs?.length||0};
 });
 if(!stateBefore.found||!stateAfter.found||stateAfter.messages<stateBefore.messages)failures.push("Histórico local não persistiu após recarregar.");

 if(pageErrors.length)failures.push("Erros fatais de JavaScript: "+pageErrors.join(" | "));
 if(failedLocalRequests.length)failures.push("Arquivos locais falharam: "+JSON.stringify(failedLocalRequests));
 if(externalAIRequests.length)failures.push("Foi detectada chamada a um provedor/modelo de IA externo: "+externalAIRequests.join(", "));
 console.log(JSON.stringify({
  site:SITE,httpStatus:response?.status(),viewport:"iPhone simulado 390x844",
  ownModel,localKnowledge, conversation:{prompt:factualPrompt, answer:factualAnswer, responseMs:factualResponseMs}, memory:{before:memoryBefore, after:memoryAfter}, answer, perception, history:{before:stateBefore, after:stateAfter}, recordingLabel, audioUpload, audioQuestionRouting, sourceUi,
  pageErrors,consoleErrors,failedLocalRequests,navigationAborts,externalAIRequests,result:failures.length?"FAIL":"PASS",failures
 },null,2));
 if(failures.length)process.exitCode=1;
}finally{await browser.close();}
