/* BACH AI — memória contextual de longo prazo.
 * Lê somente dados que o usuário já escolheu guardar no RizikBrain local.
 * Não envia dados para servidores nem cria fatos automaticamente.
 */
const SECRET=/\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9_]{12,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9_-]{16,}|AIza[0-9A-Za-z\-_]{20,}\b/i;
const clean=(value,max=320)=>String(value??"").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g," ").replace(/\s+/g," ").trim().slice(0,max);
function buildContext(question,brain){
 if(!brain||typeof brain!=="object")return "";
 const blocks=[];
 try{
  const profile=typeof brain.getProfile==="function"?brain.getProfile():{};
  const allowed=[];
  if(profile.userName)allowed.push("Nome: "+clean(profile.userName,50));
  if(Array.isArray(profile.likes)&&profile.likes.length)allowed.push("Preferências: "+profile.likes.slice(0,8).map(x=>clean(x,60)).filter(Boolean).join(", "));
  if(Array.isArray(profile.dislikes)&&profile.dislikes.length)allowed.push("Evitar: "+profile.dislikes.slice(0,6).map(x=>clean(x,60)).filter(Boolean).join(", "));
  if(Array.isArray(profile.projects)&&profile.projects.length)allowed.push("Projetos: "+profile.projects.slice(0,8).map(x=>clean(x,80)).filter(Boolean).join("; "));
  if(allowed.length)blocks.push("Perfil lembrado localmente:\n"+allowed.join("\n"));
 }catch{}
 try{
  if(typeof brain.searchMemory==="function"){
   const matches=brain.searchMemory(String(question||"")).filter(x=>Number(x.score)>=0.52&&!SECRET.test(String(x.texto||""))).slice(0,3);
   if(matches.length)blocks.push("Lembranças relevantes:\n"+matches.map((x,i)=>(i+1)+". "+clean(x.texto,360)).join("\n"));
  }
 }catch{}
 try{
  if(typeof brain.getSessionState==="function"){
   const session=brain.getSessionState(),thread=Array.isArray(session?.threadLog)?session.threadLog.slice(-3):[];
   const lines=thread.map(x=>clean([x.topic,x.q].filter(Boolean).join(" — "),150)).filter(Boolean);
   if(lines.length)blocks.push("Continuidade recente da conversa:\n"+lines.join("\n"));
  }
 }catch{}
 return blocks.join("\n\n").slice(0,1800);
}
export const BACHMemory={buildContext};
