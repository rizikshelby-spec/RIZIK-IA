/* BACH AI — memória episódica local, seletiva e recuperável.
 * Arquiva apenas eventos de conversa com sinais explícitos de decisão/projeto/plano.
 * Não transmite dados; não registra assuntos sensíveis nem credenciais.
 */
const KEY="bach_episodic_memory_v1",MAX=120;
const SECRET=/\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9_]{12,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9_-]{16,}|AIza[0-9A-Za-z\-_]{20,}\b/i;
const SENSITIVE=/\b(saude|doenca|medicamento|remedio|diagnostico|sintoma|gravidez|sexual|senha|password|cartao|cpf|rg|endereco|religiao|partido|eleicao|orientacao sexual|authorization|api[_ -]?key|secret|token)\b/i;
const EMAIL=/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const CPF=/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/;
const PHONE=/\b(?:\+?55\s*)?(?:\(?\d{2}\)?\s*)?9?\d{4}[- ]?\d{4}\b/;
const IMPORTANT=/\b(projeto|decidimos|decisao|decisoes|plano|planejamento|objetivo|meta|proxima etapa|proximo passo|continuar|construir|implementar|corrigir|bug|erro|configuracao|preferencia|nao quero|quero manter|vamos usar|ficou definido|prioridade|roadmap|versao)\b/i;
const clean=(v,n=220)=>String(v??"").replace(/[\u0000-\u001F\u007F]/g," ").replace(/\s+/g," ").trim().slice(0,n);
const norm=s=>clean(s,500).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
const safe=(v,n=220)=>{const s=clean(v,n),normalized=norm(s);return s&&!SECRET.test(s)&&!SENSITIVE.test(normalized)&&!EMAIL.test(s)&&!CPF.test(s)&&!PHONE.test(s)?s:"";};
function read(storage){try{const v=JSON.parse(storage?.getItem(KEY)||"[]");return Array.isArray(v)?v.filter(x=>x&&typeof x.id==="string"&&typeof x.summary==="string").slice(-MAX):[];}catch{return [];}}
function write(storage,items){
 if(!storage||typeof storage.setItem!=="function")return false;
 try{storage.setItem(KEY,JSON.stringify(items.slice(-MAX)));return true;}catch{return false;}
}
function getStorage(options){if(options.storage)return options.storage;try{return globalThis.localStorage;}catch{return null;}}
function classifyEpisode(summary, outcome = "") {
 const text=norm(String(summary||"")+" "+String(outcome||""));
 if(/\b(decidimos|decisao|decisoes|ficou definido|vamos usar|quero manter)\b/.test(text))return "decision";
 if(/\b(corrigido|corrigir|correcao|bug|erro|falha)\b/.test(text))return "correction";
 if(/\b(preferencia|prefiro|nao quero)\b/.test(text))return "preference";
 if(/\b(plano|planejamento|roadmap|proximo passo)\b/.test(text))return "plan";
 if(/\b(meta|objetivo)\b/.test(text))return "goal";
 if(/\b(implementar|implementacao|construir|adicionar|desenvolver|versao)\b/.test(text))return "implementation";
 return "project_update";
}
function episodeMetadata(topic,summary,outcome=""){
 const kind=classifyEpisode(summary,outcome);
 const text=norm(summary+" "+outcome);
 const tags=[kind,...terms(summary).filter(x=>x.length>=5).slice(0,6)];
 const uniqueTags=[...new Set(tags)].slice(0,8);
 const completed=/\b(corrigido|resolvido|concluid[oa]|feito|combinado|ficou definido|decidido|implementado)\b/.test(text);
 const status=outcome?(completed?"resolved":"recorded"):"open";
 const project=safe(topic,90)||(/\b(bach|harunexa|rizik)\b/.test(text)?"BACH AI":"");
 return {kind,status,tags:uniqueTags,project:project,layer:"episodic",source:"conversation"};
}
function episodeQuestionKey(summary){
 const parts=String(summary||"").split(" — ");
 return norm(parts.length>1?parts.slice(1).join(" — "):parts[0]).slice(0,220);
}
function captureEpisodes(brain,options={}){
 const storage=getStorage(options);if(!storage)return 0;
 let thread=[];
 try{if(typeof brain?.getSessionState==="function")thread=brain.getSessionState()?.threadLog||[];}catch{}
 const messages=Array.isArray(options.history)?options.history.slice(-80):[];
 const historical=[];
 for(let i=0;i<messages.length;i++){
  const message=messages[i];
  if(message?.type!=="user")continue;
  let outcome="";
  for(let j=i+1;j<messages.length;j++){
   const next=messages[j];
   if(next?.type==="user")break;
   if(next?.type==="bot"||next?.type==="assistant"){outcome=safe(next.text,180);break;}
  }
  historical.push({q:message.text,topic:"",outcome,at:Number.isFinite(message.at)?message.at:Date.now()});
 }
 const rows=[...historical,...thread.slice(-40)];
 const items=read(storage);
 const byId=new Map(items.map(item=>[item.id,item]));
 const byQuestion=new Map(items.map(item=>[episodeQuestionKey(item.summary),item]));
 let added=0,updated=0,changed=false;
 for(const row of rows){
  const topic=clean(row?.topic,90),question=clean(row?.q,180);
  const summary=[topic,question].filter(Boolean).join(" — "),normalized=norm(summary);
  if(summary.length<18||!IMPORTANT.test(normalized)||!safe(summary,260))continue;
  const id=normalized.slice(0,220),questionId=norm(question).slice(0,220);
  const outcome=safe(row?.outcome||row?.answer||row?.a||"",180);
  const existing=byId.get(id)||byQuestion.get(questionId);
  if(existing){
   if(outcome&&!existing.outcome){
    Object.assign(existing,episodeMetadata(topic,summary,outcome));
    existing.outcome=outcome;
    existing.updatedAt=Date.now();
    changed=true;updated++;
   }
   continue;
  }
  const metadata=episodeMetadata(topic,summary,outcome);
  const item={id:id,topic:safe(topic,90),summary:safe(summary,260),...metadata,
   ...(outcome?{outcome}:{}),at:Number.isFinite(row.at)?row.at:Date.now(),
   updatedAt:Date.now(),kind:metadata.kind};
  items.push(item);
  byId.set(id,item);byQuestion.set(questionId,item);
  added++;changed=true;
 }
 if(!changed)return 0;
 if(!write(storage,items))return 0;
 return added+updated;
}

const MEMORY_STOP=new Set([
 "para","com","que","uma","por","dos","das","the","and","projeto","projetos",
 "decisao","decisoes","assunto","coisa","coisas","sobre","entre","como","quando",
 "onde","porque","qual","quais","isso","esse","essa","este","esta","mais","menos",
 "muito","pouco","ficou","ficaram","vamos","quero","queria","preciso","agora",
 "depois","etapa","passo","uma","uns","umas","e","o","a","os","as","de","do","da"
]);
function stemMemoryToken(word){
 if(word.length<6)return word;
 return word.replace(/(amentos|imentos|acoes|icoes|oes|aes)$/,"ao")
  .replace(/(amento|imento|ando|endo|indo|mente)$/,"")
  .replace(/(ados|adas|idos|idas|ado|ada|ido|ida|es|s)$/,"");
}
function memoryTokens(value){
 return norm(value).split(/[^a-z0-9]+/)
  .filter(word=>word.length>2&&!MEMORY_STOP.has(word))
  .map(stemMemoryToken);
}
function terms(value){return [...new Set(memoryTokens(value))];}
function indexEpisode(episode){
 const frequencies=new Map();let length=0;
 const add=(value,weight)=>{for(const token of memoryTokens(value)){frequencies.set(token,(frequencies.get(token)||0)+weight);length+=weight;}};
 add(episode.project||episode.topic||"",2.4);
 add(Array.isArray(episode.tags)?episode.tags.join(" "):"",1.7);
 add(String(episode.kind||"")+" "+String(episode.status||""),1.3);
 add(episode.summary,1.5);
 add(episode.outcome||"",1);
 return {episode,frequencies,length:Math.max(length,1)};
}
function retrieveEpisodes(question,options={}){
 const storage=getStorage(options),query=terms(question);
 if(!storage||!query.length)return [];
 const episodes=read(storage).filter(ep=>safe(ep.summary,220));
 if(!episodes.length)return [];
 const indexes=episodes.map(indexEpisode);
 const documentFrequency=new Map();
 for(const term of query){
  documentFrequency.set(term,indexes.reduce((count,item)=>count+(item.frequencies.has(term)?1:0),0));
 }
 const averageLength=indexes.reduce((sum,item)=>sum+item.length,0)/Math.max(indexes.length,1);
 const now=Number.isFinite(options.now)?options.now:Date.now();
 const ranked=[];
 for(let index=0;index<indexes.length;index++){
  const item=indexes[index],episode=item.episode;
  let bm25=0,matched=0,weightedHits=0,totalWeight=0;
  for(const term of query){
   const df=documentFrequency.get(term)||0;
   const idf=Math.log(1+(indexes.length-df+0.5)/(df+0.5));
   totalWeight+=idf;
   const frequency=item.frequencies.get(term)||0;
   if(!frequency)continue;
   matched++;weightedHits+=idf;
   const k1=1.25,b=0.72;
   const denominator=frequency+k1*(1-b+b*item.length/Math.max(averageLength,1));
   bm25+=idf*(frequency*(k1+1))/denominator;
  }
  const minimumMatches=query.length>1?Math.max(2,Math.ceil(query.length*0.75)):1;
  const matchRatio=matched/Math.max(1,query.length);
  if(matched<minimumMatches||matchRatio<0.25)continue;
  const coverage=weightedHits/Math.max(totalWeight,0.0001);
  const normalizedBm25=bm25/(bm25+1.6);
  const metadataTerms=new Set(memoryTokens([episode.project||episode.topic||"",...(episode.tags||[]),episode.kind||""].join(" ")));
  const metadataCoverage=query.filter(term=>metadataTerms.has(term)).length/Math.max(query.length,1);
  const phrase=norm(episode.summary).includes(norm(question))&&norm(question).length>=8?0.08:0;
  const ageDays=Math.max(0,(now-(Number(episode.at)||now))/86400000);
  const recency=0.90+0.10*Math.exp(-ageDays/365);
  const score=Math.min(1,(coverage*0.52+normalizedBm25*0.28+matchRatio*0.12+metadataCoverage*0.08+phrase)*recency);
  if(score<(Number(options.minScore)||0.16))continue;
  ranked.push({score,index,episode});
 }
 return ranked.sort((a,b)=>b.score-a.score||
  (Number(b.episode.updatedAt)||Number(b.episode.at)||0)-(Number(a.episode.updatedAt)||Number(a.episode.at)||0)||
  b.index-a.index).slice(0,3).map(x=>x.episode);
}

function followupIntent(question){
 const q=norm(question);
 if(!q||q.split(" ").length>8)return false;
 if(/\b(?:iphone|ipad|samsung|galaxy|motorola|xiaomi|honda|yamaha|toyota|barretos|brasil|chile|parana|curitiba)\b|\b20\d{2}\b/i.test(q))return false;
 return /^(?:e\s+(?:o|a|os|as|isso|esse|essa|ele|ela|quanto|qual|como|onde)\b|mas\s+(?:e|o|a|isso|esse|essa)\b|isso\b|esse\b|essa\b|ele\b|ela\b|disso\b|nisso\b|quanto\s+(?:custa|vale|fica|mede)\b|qual\s+(?:deles|delas|o preco|a data|o valor)\b|como\s+(?:assim|funciona|fica)(?:\s+(?:isso|esse|essa|ele|ela))?\s*[?!.]*$|por que\s*(?:isso|esse|essa|ele|ela)\b|porque\s*(?:isso|esse|essa|ele|ela)\b|^(?:por que|porque)[?!\s]*$)/.test(q);
}
function profileIsRelevant(question,profile){
 const q=norm(question);
 if(/\b(eu|meu|minha|meus|minhas|comigo|sobre mim|quem sou|o que voce lembra|minha rotina|me recomenda|me indique)\b/.test(q))return true;
 const projectWords=(Array.isArray(profile?.projects)?profile.projects:[]).map(norm);
 if(projectWords.some(item=>item&&q.includes(item)))return true;
 return /\b(bach|harunexa|meu projeto|nossa implementacao|decisao do projeto)\b/.test(q);
}
function buildContext(question,brain,options={}){
 const blocks=[];
 let profile={};
 try{profile=typeof brain?.getProfile==="function"?brain.getProfile()||{}:{};}catch{}
 if(profileIsRelevant(question,profile)){
  const allowed=[];
  if(/\b(eu|meu|minha|meus|minhas|comigo|sobre mim|quem sou|o que voce lembra|minha rotina)\b/.test(norm(question))&&profile.userName){const v=safe(profile.userName,50);if(v)allowed.push("Nome: "+v);}
  if(Array.isArray(profile.likes)&&profile.likes.length&&/\b(gosto|prefiro|recomenda|indique|hobby|interesse|meu|minha|meus|minhas)\b/.test(norm(question))){const v=profile.likes.slice(0,8).map(x=>safe(x,60)).filter(Boolean);if(v.length)allowed.push("Preferências: "+v.join(", "));}
  if(Array.isArray(profile.dislikes)&&profile.dislikes.length&&/\b(evite|nao gosto|nao quero|prefiro|recomenda|indique)\b/.test(norm(question))){const v=profile.dislikes.slice(0,6).map(x=>safe(x,60)).filter(Boolean);if(v.length)allowed.push("Evitar: "+v.join(", "));}
  if(Array.isArray(profile.projects)&&profile.projects.length){const v=profile.projects.slice(0,8).map(x=>safe(x,80)).filter(Boolean);if(v.length)allowed.push("Projetos: "+v.join("; "));}
  if(allowed.length)blocks.push("Perfil lembrado localmente (consulta relacionada):\n"+allowed.join("\n"));
 }
 try{if(typeof brain?.searchMemory==="function"){const matches=brain.searchMemory(String(question||"")).filter(x=>Number(x.score)>=0.6&&safe(x.texto,360)).slice(0,3);if(matches.length)blocks.push("Conhecimento estável relevante (memória local):\n"+matches.map((x,i)=>{const meta=x.metadata||{};const labels=[meta.kind,meta.status,meta.project].map(v=>safe(v,60)).filter(Boolean);return (i+1)+". "+(labels.length?"["+labels.join(" · ")+"] ":"")+safe(x.texto,360);}).join("\n"));}}catch{}
 try{captureEpisodes(brain,options);const episodes=retrieveEpisodes(question,options);if(episodes.length)blocks.push("Episódios anteriores relevantes (memória local):\n"+episodes.map((x,i)=>{const labels=[x.kind,x.status,x.project||x.topic].map(v=>safe(v,60)).filter(Boolean);return (i+1)+". "+(labels.length?"["+labels.join(" · ")+"] ":"")+[safe(x.summary,220),x.outcome?"Resultado registrado: "+safe(x.outcome,180):""].filter(Boolean).join(" | ");}).filter(Boolean).join("\n"));}catch{}
 if(followupIntent(question)){
  try{if(typeof brain?.getSessionState==="function"){const session=brain.getSessionState(),thread=Array.isArray(session?.threadLog)?session.threadLog.slice(-3):[],lines=thread.map(x=>safe([x.topic,x.q].filter(Boolean).join(" — "),150)).filter(Boolean);if(lines.length)blocks.push("Continuidade recente da conversa:\n"+lines.join("\n"));}}catch{}
 }
 return blocks.join("\n\n").slice(0,2200);
}
function clearEpisodes(options={}){const storage=getStorage(options);if(!storage||typeof storage.removeItem!=="function")return false;try{storage.removeItem(KEY);return true;}catch{return false;}}
function listEpisodes(options={}){return read(getStorage(options)).map(({id,topic,summary,outcome,at,updatedAt,kind,status,tags,project,layer,source})=>({id,topic,summary,...(outcome?{outcome}:{}),at,updatedAt,kind,status,tags,project,layer,source}));}
export const BACHMemory={buildContext,captureEpisodes,retrieveEpisodes,clearEpisodes,listEpisodes};
