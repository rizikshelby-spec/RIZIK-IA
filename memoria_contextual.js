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
 // Prefer the full conversation pair; the session log remains a fallback.
 const rows=[...historical,...thread.slice(-40)];
 const items=read(storage),known=new Set(items.map(x=>x.id));let added=0;
 for(const row of rows){
  const topic=clean(row?.topic,90),question=clean(row?.q,180),summary=[topic,question].filter(Boolean).join(" — "),n=norm(summary);
  if(summary.length<18||!IMPORTANT.test(n)||!safe(summary,260))continue;
  const id=n.slice(0,220),questionId=norm(question).slice(0,220);
  if(known.has(id)||[...known].some(value=>value===questionId||value.endsWith(" — "+questionId)))continue;
  const outcome=safe(row?.outcome||row?.answer||row?.a||"",180);
  items.push({id,topic:safe(topic,90),summary:safe(summary,260),...(outcome?{outcome}:{}),at:Number.isFinite(row.at)?row.at:Date.now(),kind:"episodic"});
  known.add(id);added++;
 }
 if(added&&!write(storage,items))return 0;return added;
}
const MEMORY_STOP=new Set(["para","com","que","uma","por","dos","das","the","and","projeto","projetos","decisao","decisoes","assunto","coisa","coisas","sobre","entre","como","quando","onde","porque","qual","quais","isso","esse","essa","este","esta","mais","menos","muito","pouco","ficou","ficaram","vamos","quero","queria","preciso","agora","depois","etapa","passo"]);
function terms(s){return [...new Set(norm(s).split(/[^a-z0-9]+/).filter(x=>x.length>2&&!MEMORY_STOP.has(x)))];}
function retrieveEpisodes(question,options={}){
 const storage=getStorage(options),query=terms(question);if(!storage||!query.length)return [];
 const episodes=read(storage).filter(ep=>safe(ep.summary,220));
 if(!episodes.length)return [];
 // TF-IDF leve: termos raros discriminam melhor do que palavras comuns.
 const documentFrequency=new Map();
 for(const ep of episodes){
  for(const term of new Set(terms([ep.summary,ep.outcome||""].join(" "))))documentFrequency.set(term,(documentFrequency.get(term)||0)+1);
 }
 const now=Number.isFinite(options.now)?options.now:Date.now();
 const ranked=[];
 for(let index=0;index<episodes.length;index++){
  const episode=episodes[index],searchable=[episode.summary,episode.outcome||""].join(" "),words=new Set(terms(searchable));
  let weightedHits=0,totalWeight=0,matched=0;
  for(const term of query){
   const idf=Math.log(1+(episodes.length-(documentFrequency.get(term)||0)+0.5)/((documentFrequency.get(term)||0)+0.5));
   totalWeight+=idf;
   if(words.has(term)){weightedHits+=idf;matched++;}
  }
  const minimumMatches=query.length>3?2:1;
  const matchRatio=matched/Math.max(1,query.length);
  if(matched<minimumMatches||matchRatio<0.25)continue;
  const coverage=weightedHits/Math.max(totalWeight,0.0001);
  const ageDays=Math.max(0,(now-(Number(episode.at)||now))/86400000);
  const recency=0.90+0.10*Math.exp(-ageDays/365);
  const score=coverage*recency+matchRatio*0.10;
  if(score<(Number(options.minScore)||0.16))continue;
  ranked.push({score,index,episode});
 }
 return ranked.sort((a,b)=>b.score-a.score||b.index-a.index).slice(0,3).map(x=>x.episode);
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
 try{if(typeof brain?.searchMemory==="function"){const matches=brain.searchMemory(String(question||"")).filter(x=>Number(x.score)>=0.6&&safe(x.texto,360)).slice(0,3);if(matches.length)blocks.push("Lembranças relevantes:\n"+matches.map((x,i)=>(i+1)+". "+safe(x.texto,360)).join("\n"));}}catch{}
 try{captureEpisodes(brain,options);const episodes=retrieveEpisodes(question,options);if(episodes.length)blocks.push("Episódios anteriores relevantes (memória local):\n"+episodes.map((x,i)=>(i+1)+". "+[safe(x.summary,220),x.outcome?"Resultado registrado: "+safe(x.outcome,180):""].filter(Boolean).join(" | ")).filter(Boolean).join("\n"));}catch{}
 if(followupIntent(question)){
  try{if(typeof brain?.getSessionState==="function"){const session=brain.getSessionState(),thread=Array.isArray(session?.threadLog)?session.threadLog.slice(-3):[],lines=thread.map(x=>safe([x.topic,x.q].filter(Boolean).join(" — "),150)).filter(Boolean);if(lines.length)blocks.push("Continuidade recente da conversa:\n"+lines.join("\n"));}}catch{}
 }
 return blocks.join("\n\n").slice(0,2200);
}
function clearEpisodes(options={}){const storage=getStorage(options);if(!storage||typeof storage.removeItem!=="function")return false;try{storage.removeItem(KEY);return true;}catch{return false;}}
function listEpisodes(options={}){return read(getStorage(options)).map(({id,topic,summary,outcome,at})=>({id,topic,summary,...(outcome?{outcome}:{}),at}));}
export const BACHMemory={buildContext,captureEpisodes,retrieveEpisodes,clearEpisodes,listEpisodes};
