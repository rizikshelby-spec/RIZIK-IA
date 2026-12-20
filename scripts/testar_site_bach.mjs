import { chromium } from "playwright";
import { readFileSync } from "node:fs";

const SITE = process.env.BACH_TEST_URL || "https://rizikshelby-spec.github.io/RIZIK-IA/";
const failures = [], pageErrors = [], failedLocalRequests = [], externalAIRequests = [];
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
 page.on("request",request=>{
  try{
   const host=new URL(request.url()).hostname.toLowerCase();
   if(blockedHosts.some(domain=>host===domain||host.endsWith("."+domain)))externalAIRequests.push(request.url());
  }catch{}
 });
 page.on("requestfailed",request=>{
  if(request.url().startsWith(SITE))failedLocalRequests.push({url:request.url(),error:request.failure()?.errorText});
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
    const {LLM}=await import(new URL("./llm.js?v=88",location.href).href);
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

 const prompt="Olá, BACH! Este é um teste automático da conversa. Responda com uma frase curta.";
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
 if(answer.split("\n\nFontes consultadas")[0].trim().length<15)failures.push("Resposta curta ou interrompida.");

 const naturalTools=await page.evaluate(async()=>{
  const {SkillRouter}=await import(new URL("./registry.js?v=83",location.href).href);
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
 await page.locator("#seletor").setInputFiles({name:"teste-audio-bach.wav",mimeType:"audio/wav",buffer:wav});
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
  const {BACHCognition}=await import(new URL("./bach_cognition.js?v=20",location.href).href);
  return BACHCognition.isMediaQuestion("O que tem no áudio?","audio");
 });
 if(audioUpload.audioInUser!==1||audioUpload.audioInBot!==0)failures.push("O reprodutor de áudio não ficou dentro da mensagem do usuário.");
 if(audioUpload.errorText)failures.push("O processamento do áudio ainda apresenta a variável leitura inexistente.");
 if(!audioUpload.honestNotice)failures.push("O aviso de transcrição indisponível não apareceu após anexar áudio.");
 if(!audioQuestionRouting)failures.push("Perguntas sobre o conteúdo do áudio não são encaminhadas ao tratamento de transcrição indisponível.");

 const png=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jXioAAAAASUVORK5CYII=","base64");
 let perception={status:"not_run"};
 try{
  perception=await page.evaluate(async()=>{
   const {BACHPercepcao}=await import(new URL("./bach_percepcao.js?v=3",location.href).href);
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
  ownModel,answer,recordingLabel,audioUpload,audioQuestionRouting,sourceUi,perception,history:{before:stateBefore,after:stateAfter},
  pageErrors,failedLocalRequests,externalAIRequests,result:failures.length?"FAIL":"PASS",failures
 },null,2));
 if(failures.length)process.exitCode=1;
}finally{await browser.close();}
