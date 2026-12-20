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
 for(const selector of ["#chat","#audioRec","#mic","#seletor"])
  if(await page.locator(selector).count()!==1)failures.push("Elemento ausente ou duplicado: "+selector);
 await page.waitForTimeout(1500);
 const status=(await page.locator("#statusTexto").innerText().catch(()=> "")).trim();
 if(/^⚠️ Erro em:/u.test(status))failures.push("Módulos não carregaram: "+status);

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

 const prompt="Olá, BACH! Este é um teste automático da conversa. Responda com uma frase curta.";
 await page.locator("#entrada").fill(prompt);await page.locator("#enviar").click();
 await page.locator("#chat .msg.user").filter({hasText:prompt}).waitFor({state:"visible",timeout:15000});
 const answerLocator=page.locator("#chat .msg.bot:not(.pensando)").last();
 await answerLocator.waitFor({state:"visible",timeout:45000});
 const answer=await stableText(answerLocator);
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


 await page.locator("#mic").click();
 const micStatus=(await page.locator("#statusTexto").innerText()).trim();
 if(!micStatus.includes("transcrição própria aprovada"))failures.push("O botão de áudio não explicou que a transcrição autoral ainda não está disponível.");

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
  ownModel,answer,micStatus,perception,history:{before:stateBefore,after:stateAfter},
  pageErrors,failedLocalRequests,externalAIRequests,result:failures.length?"FAIL":"PASS",failures
 },null,2));
 if(failures.length)process.exitCode=1;
}finally{await browser.close();}
