/* BACH AI — módulo local de conteúdo para redes sociais.
 * Gera rascunhos simples; não publica, não acessa contas e não usa serviços externos.
 */
const norm=value=>String(value||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9\s]/g," ").replace(/\s+/g," ").trim();
const cleanTopic=value=>String(value||"").replace(/[\u0000-\u001f<>]/g," ").replace(/\s+/g," ").trim().slice(0,90);
const stop=new Set("para pelo pela com sobre uma um de do da dos das no na e em por".split(" "));
function hashtags(topic){
 const words=norm(topic).split(" ").filter(word=>word.length>2&&!stop.has(word));
 const base=[...new Set(words)].slice(0,5);
 return [...new Set([...base,"dicas","conteudo","brasil"])].slice(0,8).map(word=>"#"+word).join(" ");
}
function bio(topic){
 return "📱 **BIO PARA REDES SOCIAIS — "+topic+"**\n\n"+
  "1. "+topic+" | compartilhando ideias, aprendizados e momentos. ✨\n"+
  "2. Apaixonado por "+topic+". Conteúdo simples, criatividade e evolução. 🚀\n"+
  "3. "+topic+" no meu ritmo. Seja bem-vindo(a)! 💜\n\n"+
  "Escolha uma opção e personalize com informações verdadeiras sobre você.";
}
function legenda(topic){
 return "✍️ **LEGENDAS — "+topic+"**\n\n"+
  "1. Um passo de cada vez, aprendendo e evoluindo. 💫\n"+
  "2. "+topic+": mais uma ideia para colocar em prática. 🚀\n"+
  "3. O processo também merece ser registrado. 📸\n\n"+
  "**Hashtags sugeridas:** "+hashtags(topic);
}
function handle(text){
 const raw=String(text||"").trim();
 if(!raw||raw.length>500)return null;
 let m=raw.match(/^\/bio\s+(.+)$/i)||
  raw.match(/^(?:crie|cria|faz|faca|escreva|escreve|gera|gere|monte|monta)\s+(?:uma\s+)?bio(?:\s+(?:para|pro|pra|do|da|sobre))?\s+(.+)$/i);
 if(m){const topic=cleanTopic(m[1]||m[2]);return topic?{texto:bio(topic),origem:"📱 redes sociais"}:null;}
 m=raw.match(/^\/legenda\s+(.+)$/i)||
  raw.match(/^(?:crie|cria|faz|faca|escreva|escreve|gera|gere|monte|monta)\s+(?:uma\s+)?legenda(?:\s+(?:para|pro|pra|do|da|sobre))?\s+(.+)$/i);
 if(m){const topic=cleanTopic(m[1]||m[2]);return topic?{texto:legenda(topic),origem:"📱 redes sociais"}:null;}
 m=raw.match(/^\/(?:hashtags|tags)\s+(.+)$/i)||
  raw.match(/^(?:gere|gera|crie|cria|manda|me de|me da)\s+(?:as\s+)?hashtags(?:\s+(?:para|de|sobre))?\s+(.+)$/i);
 if(m){const topic=cleanTopic(m[1]||m[2]);return topic?{texto:"🏷️ **Hashtags para "+topic+":**\n\n"+hashtags(topic),origem:"📱 redes sociais"}:null;}
 m=raw.match(/^\/post\s+(.+)$/i)||
  raw.match(/^(?:me de|me da|sugira|sugere|gere|gera|crie|cria)\s+(?:ideias?\s+de\s+)?posts?(?:\s+(?:para|pro|pra|sobre))?\s+(.+)$/i);
 if(m){const topic=cleanTopic(m[1]||m[2]);return topic?{texto:"🗓️ **IDEIAS DE POSTS — "+topic+"**\n\n1. Um tutorial curto com 3 dicas práticas.\n2. Um erro comum e como evitá-lo.\n3. Um antes e depois real do seu processo.\n4. Uma pergunta para ouvir a experiência do público.\n5. Uma lista de ferramentas ou recursos que você realmente usa.\n\nSão ideias de pauta; adapte ao que você conhece e vive.",origem:"📱 redes sociais"}:null;}
 return null;
}
export const RedesSociais={handle,hashtags};
