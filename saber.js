import { EvidenceSynthesis } from "./sintese_evidencias.js?v=1";
import { BACHResponseComposer } from "./bach_autoria_respostas.js?v=3";

/* BACH AI 7.9 — SABER 8.1 (Correção do modo +18) (Pesquisa Profunda Turbinada + Links Diretos + Multi-Motores)
 * - Busca em paralelo em Yahoo BR, Bing, DuckDuckGo, Wikipédia PT/EN, Wikidata e BBC Brasil.
 * - Preserva listas, passos de tutoriais e parágrafos completos (sem cortar artigos na 8ª frase).
 * - Inclui links clicáveis [Título](URL) diretamente no corpo da resposta e no histórico.
 */

const KB_KEY = "bach_conhecimento_v2";
const K_GH_SEARCH = "bach_last_github_search_v1";

const STOP = new Set((
  "a o as os um uma uns umas de do da dos das em no na nos nas por para oara praa com sem que e eh se ao aos " +
  "mais menos como mas foi ser ou ja tambem seu sua seus suas isso isto este esta esse essa sao tem ha foram sobre entre " +
  "ate quando muito muitos muita muitas nao sim me te lhe eu tu ele ela nos vos eles elas meu minha meus minhas " +
  "teu tua seus suas pode podem poder poderia podia deveria devo deve devemos posso pelo pela pelos pelas era eram sera serao cada outro outra outros outras qual quais onde " +
  "quem qm quanto quantos quantas porque pq pk mesmo voce vc voces entao seria fazer faz faco vai vou vao vamos vem vim vir ter tinha " +
  "passa passe manda mande mandar mando uns umas alguem alguma algum quero preciso gostaria fale fala conte diga diz " +
  "pesquisa pesquisar pesquise procure procura buscar busque explica explicar explique resume resumir aprofunde aprofundar " +
  "net internet web google online pra pro pros pras ai ta to ne la ca oq oqe oque aqui escrito escrita " +
  "nisso nisto disso mes meses ano anos semana semanas dia dias hoje amanha ontem falar perguntei perguntar pergutar " +
  "perguntando pergunto pergunta perguntas responde responda responder respondendo esqueceu esqueci esquecer lembra lembro lembrar " +
  "serve servem servir servisse presta errando errado errada corrigir arrumar falou disse respondeu travou rir chutar " +
  "fica ficam tipo tip coisa coisas tudo querer escrever escrevi saber sabe sabia precisa precisam forma maneira jeito " +
  "entendi entendeu tabom so legal besta completo completa detalhado detalhada resumir comecar mudar trocar continuar " +
  "possivel possivelmente diferenca diferencas utilizar usar proprio propria leva ir chegar atingir conseguir " +
  "link links site sites url urls fonte fontes"
).split(" "));

const INTENCAO_STOP = new Set((
  "recomenda recomende indica indique assistir assisto ver saber proximo proxima proximos proximas vem vim vir chegar"
).split(" "));

const norm = t => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const normPlano = t => norm(t).replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();

function ipv4NaoPublico(host) {
  const m=String(host||"").match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if(!m)return false;
  const [a,b,c,d]=m.slice(1).map(Number);
  if([a,b,c,d].some(n=>n<0||n>255))return true;
  return a===0 || a===10 || a===127 || a>=224 ||
    (a===100&&b>=64&&b<=127) ||
    (a===169&&b===254) ||
    (a===172&&b>=16&&b<=31) ||
    (a===192&&b===168) ||
    (a===192&&b===0&&(c===0||c===2)) ||
    (a===192&&b===88&&c===99) ||
    (a===198&&(b===18||b===19||(b===51&&c===100))) ||
    (a===203&&b===0&&c===113) ||
    (a===255&&b===255&&c===255&&d===255);
}

function ipv6NaoPublico(host) {
  const h=String(host||"").toLowerCase().replace(/^\[|\]$/g,"").split("%")[0];
  if(!h.includes(":"))return false;
  if(h==="::"||h==="::1"||h.startsWith("fc")||h.startsWith("fd")||
     /^fe[89ab]/.test(h)||h.startsWith("ff")||h.startsWith("2001:db8:"))return true;
  const mapped=h.match(/::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/);
  if(mapped)return ipv4NaoPublico(mapped[1]);
  try{
    const halves=h.split("::");
    if(halves.length>2)return true;
    const left=halves[0]?halves[0].split(":"):[];
    const right=halves.length===2&&halves[1]?halves[1].split(":"):[];
    const missing=8-left.length-right.length;
    if(missing<0||(halves.length===1&&missing!==0))return true;
    const groups=[...left,...Array(missing).fill("0"),...right].map(x=>parseInt(x||"0",16));
    if(groups.length!==8||groups.some(x=>!Number.isInteger(x)||x<0||x>65535))return true;
    // IPv4-mapped IPv6 addresses inherit the IPv4 restrictions.
    if(groups.slice(0,5).every(x=>x===0)&&groups[5]===0xffff){
      const a=groups[6]>>8,b=groups[6]&255,c=groups[7]>>8,d=groups[7]&255;
      return ipv4NaoPublico([a,b,c,d].join("."));
    }
    return false;
  }catch{return true;}
}

function hostPrivadoOuLocal(hostname) {
  const h=String(hostname||"").toLowerCase().replace(/^\[|\]$/g,"").replace(/\.$/,"");
  if(!h||h==="localhost"||h.endsWith(".localhost")||h.endsWith(".local")||
     h.endsWith(".internal")||h.endsWith(".intranet")||h.endsWith(".localdomain")||
     h.endsWith(".lan")||h.endsWith(".home")||h.endsWith(".corp")||
     h.endsWith(".test")||h.endsWith(".invalid")||h.endsWith(".example")||
     h.endsWith(".home.arpa"))return true;
  if(ipv4NaoPublico(h)||ipv6NaoPublico(h))return true;
  // Hosts sem domínio público ou com sintaxe inválida não são destinos web confiáveis.
  if(!h.includes(".")&&!h.includes(":"))return true;
  return false;
}

function extractPreviewImage(markdown, pageUrl = "") {
  const raw=String(markdown||"").slice(0,600000);
  const candidates=[];
  const add=value=>{
    const safe=urlPublicaSegura(String(value||"").replace(/&amp;/g,"&").trim());
    if(!safe)return;
    let parsed;try{parsed=new URL(safe);}catch{return;}
    const path=(parsed.pathname||"").toLowerCase();
    if(/(?:logo|favicon|avatar|icon|sprite|pixel|tracking|badge|emoji|1x1)/i.test(path))return;
    if(!/\.(?:jpe?g|png|webp|avif)(?:$|\?)/i.test(safe))return;
    if(!candidates.includes(safe))candidates.push(safe);
  };
  for(const match of raw.matchAll(/<meta\b[^>]*(?:property|name)\s*=\s*["'](?:og:image|twitter:image)["'][^>]*content\s*=\s*["']([^"']+)["'][^>]*>/gi))add(match[1]);
  for(const match of raw.matchAll(/<meta\b[^>]*content\s*=\s*["']([^"']+)["'][^>]*(?:property|name)\s*=\s*["'](?:og:image|twitter:image)["'][^>]*>/gi))add(match[1]);
  for(const match of raw.matchAll(/!\[([^\]]{0,180})\]\(\s*(https?:\/\/[^\s)]+)(?:\s+["'][^"']*["'])?\s*\)/g)){
    const alt=String(match[1]||"");
    if(/(?:logo|avatar|icon|ícone|icone|favicon)/i.test(alt))continue;
    add(match[2]);
  }
  return candidates[0]||"";
}

function urlPublicaSegura(url) {
  try {
    let raw=String(url||"").trim();
    if(raw.startsWith("//"))raw="https:"+raw;
    const u=new URL(raw);
    if(u.protocol!=="https:"&&u.protocol!=="http:")return null;
    if(u.username||u.password||hostPrivadoOuLocal(u.hostname))return null;
    if(!u.hostname||u.hostname.length>253)return null;
    return u.href;
  }catch{return null;}
}

function expandirGirias(t) {
  return norm(t)
    .replace(/\bqm\b/g, "quem")
    .replace(/\bvc\b/g, "voce")
    .replace(/\b(oq|oqe|oque)\b/g, "o que")
    .replace(/\b(pq|pk)\b/g, "porque")
    .replace(/\b(tb|tbm|tmb)\b/g, "tambem")
    .replace(/\b(pra|oara|praa)\b/g, "para")
    .replace(/\b(abaixa[r]?|abaixo)\b/g, "baixar")
    .replace(/\b(celukar|celula|cel)\b/g, "celular")
    .replace(/\bwhatzapp\b/g, "whatsapp")
    .replace(/\bcomorar\b/g, "comprar")
    .replace(/\bassuto\b/g, "assunto")
    .replace(/\bprogamacao\b/g, "programacao")
    .replace(/\bprogamar\b/g, "programar")
    .replace(/\bformula\s+(?:um|1)\b/g, "formula 1 f1")
    .replace(/\bf1\b/g, "formula 1 f1")
    .replace(/\bmelho\b/g, "melhor")
    .replace(/\batualisado\b/g, "atualizado")
    .replace(/\bpeneu\b/g, "pneu")
    .replace(/\bcaburador\b/g, "carburador")
    .replace(/\bcaburad([oa])\b/g, "carburad$1")
    .replace(/\b(fitines|fitnes)\b/g, "fitness")
    .replace(/\bem cada\b/g, "em casa")
    .replace(/\bniva esperanca\b/g, "nova esperanca")
    .replace(/\bfletando\b/g, "flertando")
    .replace(/\b(da )?onda\b/g, "$1honda")
    .replace(/\b(para|como)\s+dormi\b/g, "$1 dormir")
    .replace(/\bpisodios\b/g, "episodios");
}

const tokens = t => expandirGirias(t).split(/[^a-z0-9]+/).filter(Boolean);
const kw = t => tokens(t).filter(w => (/^\d+$/.test(w) || w.length >= 2) && !STOP.has(w));
const kwAssunto = t => kw(t).filter(w => !INTENCAO_STOP.has(w));

function freq(words) {
  const f = {};
  for (const w of words) f[w] = (f[w] || 0) + 1;
  return f;
}

function topWords(text, n = 8) {
  return Object.entries(freq(kwAssunto(text).filter(w => w.length > 2))).sort((a, b) => b[1] - a[1]).slice(0, n).map(x => x[0]);
}

function sentences(text) {
  // Ponto e vírgula entre dígitos são separadores numéricos no pt-BR
  // (5.000; 2,5), não fim de frase. Protege-os durante a segmentação.
  const t=String(text||"").slice(0,120000)
    .replace(/(\d)\.(?=\d)/g,"$1\uE000")
    .replace(/(\d),(?=\d)/g,"$1\uE001")
    .replace(/\s+/g," ");
  return (t.match(/[^.!?]+[.!?]+|[^.!?]+$/g)||[t])
    .map(s=>s.replace(/\uE000/g,".").replace(/\uE001/g,",").trim())
    .filter(s=>s.length>=35&&s.length<=550);
}

function best(list, scoreFn, k) {
  return list
    .map((s, i) => ({ s, i, v: scoreFn(s) }))
    .filter(x => x.v > 0)
    .sort((a, b) => b.v - a.v)
    .slice(0, k)
    .sort((a, b) => a.i - b.i)
    .map(x => x.s);
}

function summarize(text, k = 5) {
  const f = freq(kwAssunto(text));
  return best(sentences(text), s => {
    const w = kwAssunto(s);
    return w.length ? w.reduce((a, x) => a + (f[x] || 0), 0) / Math.sqrt(w.length) : 0;
  }, k);
}

/* ---------- Leitura de código e texto ---------- */

function isCode(text) {
  const sample = String(text || "").slice(0, 40000);
  if (sample.startsWith("🐙 **Repositório GitHub:")) return false;
  const hasKeyword = /(\bconst\b|\bfunction\b|=>|\bimport\b|\bexport\b|\breturn\b|\bdef\s+\w+\(|\bclass\s+\w+|<\/?[a-z][^>]*>)/.test(sample);
  const symbols = (sample.match(/[{};=()<>]/g) || []).length / Math.max(sample.length, 1);
  return hasKeyword && symbols > 0.03;
}

function analyzeCode(text) {
  const sample = String(text || "").slice(0, 400000);
  let lang = "código";
  if (/^\s*<(!doctype|html|head|body|div|section|main)\b/i.test(sample) || /^\s*<script\b/i.test(sample)) lang = "HTML";
  else if (/\bdef\s+\w+\([^)]*\)\s*:/.test(sample)) lang = "Python";
  else if (/\b(const|let|var|function)\b|=>/.test(sample)) lang = "JavaScript";

  const funcs = new Set();
  for (const m of sample.matchAll(/function\s+([A-Za-z_$][\w$]*)/g)) funcs.add(m[1]);
  for (const m of sample.matchAll(/(?:const|let)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?\(?[^=;(]*\)?\s*=>/g)) funcs.add(m[1]);
  for (const m of sample.matchAll(/\bdef\s+([A-Za-z_]\w*)/g)) funcs.add(m[1]);

  const urls = [...new Set(sample.match(/https?:\/\/[^\s"'`)<>]+/g) || [])].slice(0, 5);
  const comment = (sample.match(/\/\*([\s\S]*?)\*\//) || [])[1];

  const feats = [];
  if (/localStorage/.test(sample)) feats.push("guarda dados no navegador (localStorage)");
  if (/indexedDB/i.test(sample)) feats.push("armazena dados em IndexedDB");
  if (/fetch\(/.test(sample)) feats.push("faz requisições na internet (fetch)");
  if (/\bexport\b/.test(sample)) feats.push("exporta um módulo para outros arquivos");
  if (/addEventListener|onclick/.test(sample)) feats.push("reage a cliques e teclas");
  if (/JSON\.parse|JSON\.stringify/.test(sample)) feats.push("converte dados em JSON");
  if (/\.test\(|\.match\(|RegExp/.test(sample)) feats.push("usa expressões regulares");

  let out = "📖 Li o arquivo. Parece **" + lang + "** (" + sample.split("\n").length + " linhas, " + sample.split(/\s+/).length + " palavras).";
  if (comment) out += "\n\n**Descrição no código:** " + comment.replace(/\s+/g, " ").trim().slice(0, 220);
  if (funcs.size) out += "\n\n**Funções encontradas (" + funcs.size + "):** " + [...funcs].slice(0, 15).join(", ") + (funcs.size > 15 ? "..." : "");
  if (feats.length) out += "\n\n**O que ele faz:**\n• " + feats.join("\n• ");
  if (urls.length) out += "\n\n**Endereços usados:**\n• " + urls.join("\n• ");
  return out + "\n\n💡 Agora você pode pedir: “explica”, “revisa o código”, “cadeia de códigos” ou “copiar código”.";
}

function lerTexto(text,meta={}) {
  const sample=String(text||"").slice(0,400000);
  const info=meta&&typeof meta==="object"?meta:{};
  const sourceLine=info.sourceUrl?"\n**Origem:** "+info.sourceUrl:"";
  const methodLine=info.method?"\n**Método de leitura:** "+info.method:"";
  const displayDate=value=>{
    const date=new Date(value);
    return value&&Number.isFinite(date.getTime())
      ?date.toLocaleString("pt-BR",{dateStyle:"medium",timeStyle:"short",timeZone:"UTC"})+" (UTC)"
      :"";
  };
  const publicationLine=displayDate(info.publishedAt)?"\n**Publicação declarada pela fonte:** "+displayDate(info.publishedAt):"";
  const updateLine=displayDate(info.updatedAt)?"\n**Atualização declarada pela fonte:** "+displayDate(info.updatedAt):"";
  const truncatedLine=info.truncated?"\n⚠️ O conteúdo foi limitado pelo leitor; esta análise cobre apenas o trecho extraído.":"";
  if(isCode(sample))return analyzeCode(sample)+sourceLine+methodLine+publicationLine+updateLine+truncatedLine;
  const clean=sample.trim();
  const words=clean?clean.split(/\s+/).length:0;
  const resumo=summarize(clean,8);
  const headings=[...new Set(clean.split("\n").map(line=>line.trim())
    .filter(line=>/^#{1,6}\s+/.test(line))
    .map(line=>line.replace(/^#{1,6}\s*/,"").trim())
    .filter(line=>line.length>=5&&line.length<=100))].slice(0,12);
  const numerical=paragrafos(clean).filter(paragraph=>
    /\d/.test(paragraph)&&/(?:%|R\$|US\$|€|\b20\d{2}\b|\b(?:mah|wh|kwh|w|kw|km|kg|g|mg|mb|gb|tb|°c|°f|horas?|dias?|meses?|anos?|mil|milh(?:ão|ões))\b)/i.test(paragraph)
  ).slice(0,6);
  const topics=topWords(clean,10);
  let out="📖 **Análise do conteúdo extraído**\n\n"+
    "• **Tamanho:** "+words.toLocaleString("pt-BR")+" palavras / "+clean.length.toLocaleString("pt-BR")+" caracteres."+
    (info.title?"\n• **Título identificado:** "+info.title: "")+
    (info.method?"\n• **Leitor:** "+info.method:"")+
    (info.fetchedAt?"\n• **Leitura realizada em:** "+new Date(info.fetchedAt).toLocaleString("pt-BR"):"")+
    publicationLine+updateLine+sourceLine+truncatedLine;
  if(headings.length)out+="\n\n**Seções identificadas:**\n• "+headings.join("\n• ");
  if(resumo.length)out+="\n\n**Pontos principais extraídos:**\n• "+resumo.join("\n• ");
  if(numerical.length)out+="\n\n**Números, datas e valores encontrados no texto:**\n"+numerical.map((s,i)=>(i+1)+". “"+s+"”").join("\n");
  if(topics.length)out+="\n\n**Assuntos recorrentes:** "+topics.join(", ")+".";
  out+="\n\n_Nota: este resumo organiza o texto encontrado. Datas, números e afirmações foram extraídos da fonte; a leitura por si só não comprova que sejam verdadeiros ou atuais._";
  return out;
}

/* ---------- Guias Seguros de Jogos (com links clicáveis) ---------- */

function guiaJogoCelular(qn) {
  const querBaixarOuJogar = /\b(baixar|instalar|download|jogar|onde|tem|roda|funciona|celular|android|iphone|ios|mobile|apk|link)\b/.test(qn);
  if (!querBaixarOuJogar) return null;

  if (/\bgta\b|grand theft auto/.test(qn)) {
    if (/\bgta\s*(5|v)\b/.test(qn)) {
      return {
        texto: "🎮 **GTA V no celular / PC / iOS — como funciona:**\n\n" +
          "• **PC:** disponível oficialmente na **Steam**, **Epic Games Store** e **Rockstar Launcher**.\n" +
          "• **Celular (Android / iOS):** a Rockstar não lançou versão nativa do GTA V para celular. Você joga de forma oficial usando **nuvem / streaming**: **Xbox Cloud Gaming**, **Remote Play** ou **Steam Link**.\n\n" +
          "🔗 **Links oficiais:**\n" +
          "• [Rockstar Games — GTA V](https://www.rockstargames.com/gta-v)\n" +
          "• [Xbox Cloud Gaming](https://www.xbox.com/play)\n\n" +
          "Você quer jogar GTA no celular (como o San Andreas oficial) ou no PC?",
        conf: "alta",
        fontes: [
          { titulo: "Rockstar Games", url: "https://www.rockstargames.com/gta-v" },
          { titulo: "Xbox Cloud", url: "https://www.xbox.com/play" }
        ]
      };
    }

    return {
      texto: "🎮 **Como baixar GTA no celular (oficial e seguro):**\n\n" +
        "• **GTA: San Andreas**, **GTA: Vice City** e **GTA III** — disponíveis na **Google Play Store** e **App Store**.\n" +
        "• **Pela Netflix:** pesquise **“GTA San Andreas Netflix”** na loja do celular e entre com sua conta.\n\n" +
        "🔗 **Links oficiais:**\n" +
        "• [Rockstar Games](https://www.rockstargames.com/games)\n" +
        "• [Google Play — GTA San Andreas](https://play.google.com/store/search?q=gta%20san%20andreas&c=apps)\n\n" +
        "Seu celular é Android ou iPhone?",
      conf: "alta",
      fontes: [
        { titulo: "Rockstar Games", url: "https://www.rockstargames.com/games" },
        { titulo: "Google Play", url: "https://play.google.com/store/search?q=gta%20san%20andreas&c=apps" }
      ]
    };
  }

  if (/\bminecraft\b/.test(qn)) {
    return {
      texto: "⛏️ **Como baixar Minecraft no celular:**\n\n" +
        "• **Android:** Google Play Store → **Minecraft** (ou **Minecraft Trial**).\n" +
        "• **iPhone / iPad:** App Store → **Minecraft**.\n\n" +
        "🔗 **Link oficial:** [Minecraft Brasil](https://www.minecraft.net/pt-br)\n\nVocê joga mais no celular ou no PC?",
      conf: "alta",
      fontes: [{ titulo: "Minecraft Oficial", url: "https://www.minecraft.net/pt-br" }]
    };
  }

  if (/\bfortnite\b/.test(qn)) {
    return {
      texto: "🪂 **Como baixar Fortnite no celular:**\n\n" +
        "• **Android:** baixe a **Epic Games Store** em [fortnite.com/mobile](https://www.fortnite.com/mobile).\n" +
        "• **iPhone / celulares leves:** jogue grátis pelo navegador via [Xbox Cloud Gaming](https://www.xbox.com/play).",
      conf: "alta",
      fontes: [
        { titulo: "Fortnite Mobile", url: "https://www.fortnite.com/mobile" },
        { titulo: "Xbox Cloud", url: "https://www.xbox.com/play" }
      ]
    };
  }

  if (/\b(roblox|free fire|cod mobile|call of duty|brawl stars|pubg|genshin|stumble guys|among us|clash royale|fifa mobile|ea fc mobile)\b/.test(qn)) {
    const nome = (qn.match(/\b(roblox|free fire|cod mobile|call of duty|brawl stars|pubg|genshin|stumble guys|among us|clash royale|fifa mobile|ea fc mobile)\b/) || ["o jogo"])[1].toUpperCase();
    const gpUrl = "https://play.google.com/store/search?q=" + encodeURIComponent(nome) + "&c=apps";
    return {
      texto: "📱 **Como baixar " + nome + " no celular:**\n\n" +
        "• **Android:** Google Play Store → **" + nome + "**.\n" +
        "• **iPhone:** App Store → **" + nome + "**.\n\n" +
        "🔗 [Buscar " + nome + " na Google Play](" + gpUrl + ")",
      conf: "alta",
      fontes: [{ titulo: "Google Play", url: gpUrl }]
    };
  }

  return null;
}

/* ---------- Pesquisa profunda multi-motores ---------- */

async function get(url, ms = 14000, json = false) {
  const c=new AbortController();
  const t=setTimeout(()=>c.abort(),ms);
  try{
    const r=await fetch(url,{signal:c.signal,credentials:"omit",referrerPolicy:"no-referrer"});
    if(!r.ok)throw new Error("HTTP "+r.status);
    return json?await r.json():await r.text();
  }finally{clearTimeout(t);}
}

// Leitor de páginas com limites de tamanho, MIME e tempo. Evita tratar binários
// ou páginas vazias como se fossem conteúdo analisado.
async function getTextSeguro(url,ms=15000,maxBytes=600000){
  const c=new AbortController(),timer=setTimeout(()=>c.abort(),ms);
  try{
    const response=await fetch(url,{
      signal:c.signal,
      credentials:"omit",
      referrerPolicy:"no-referrer",
      headers:{Accept:"text/plain,text/markdown,text/html,application/json;q=0.9,*/*;q=0.1"}
    });
    if(!response.ok)throw new Error("HTTP "+response.status);
    const type=String(response.headers.get("content-type")||"").toLowerCase();
    if(/^(?:image\/|audio\/|video\/)|application\/(?:pdf|zip|x-zip|octet-stream|x-executable|x-rar|x-7z|msword|vnd\.openxmlformats-officedocument)/.test(type)){
      throw new Error("conteudo-binario");
    }
    const declared=Number(response.headers.get("content-length")||0);
    if(declared>maxBytes)throw new Error("pagina-excede-limite");
    let text="",bytes=0;
    if(response.body?.getReader){
      const reader=response.body.getReader(),chunks=[];
      while(true){
        const part=await reader.read();
        if(part.done)break;
        const chunk=part.value||new Uint8Array(0);
        bytes+=chunk.byteLength;
        if(bytes>maxBytes){
          try{await reader.cancel();}catch{}
          throw new Error("pagina-excede-limite");
        }
        chunks.push(chunk);
      }
      const merged=new Uint8Array(bytes);
      let offset=0;
      for(const chunk of chunks){merged.set(chunk,offset);offset+=chunk.byteLength;}
      try{text=new TextDecoder("utf-8",{fatal:true}).decode(merged);}
      catch{throw new Error("texto-com-codificacao-invalida");}
    }else{
      text=await response.text();
      bytes=new TextEncoder().encode(text).length;
      if(bytes>maxBytes)throw new Error("pagina-excede-limite");
    }
    if(!text.trim())throw new Error("pagina-vazia");
    const replacement=(text.match(/\uFFFD/g)||[]).length;
    if(replacement>Math.max(8,Math.floor(text.length*0.015)))throw new Error("texto-com-codificacao-invalida");
    return {text,contentType:type||"desconhecido",bytes,status:response.status};
  }finally{clearTimeout(timer);}
}

const radical = w => {
  if (!w) return "";
  w = w.replace(/(coes|oes|aes)$/, "ao");
  if (/^(f1|lua|sol|1|tv|pod|bom|boa|funk|rank|js|py|ai|ia)$/.test(w)) return w;
  if (w.length > 4) w = w.replace(/s$/, "");
  if (w.length > 6 && /(?:ando|endo|indo|ar|er|ir)$/.test(w)) w = w.replace(/(?:ando|endo|indo|ar|er|ir)$/, "");
  return w.length > 8 ? w.slice(0, 8) : w;
};
const kr = t => kwAssunto(t).map(radical).filter(Boolean);

const DESAMBIGUA = /(pode (se )?referir-se a|pode significar|pode designar|p[áa]gina de desambigua|desambigua[çc][ãa]o)/i;
const CONTEUDO_ADULTO = /\b(pornogr[áa]fic[oa]|porn[oô]|er[óo]tic[oa]|sexo expl[íi]cito|hentai|xvideos|pornhub|onlyfans|adult film|conte[uú]do adulto|site[s]? adulto[s]?)\b|\+\s*18\b|\b18\s*\+/i;
// Identifica uma solicitação adulta explícita. A permissão só é concedida
// quando o usuário também confirmou o modo +18 no navegador.
const PEDIDO_ADULTO = /\b(pornogr[áa]fic[oa]s?|porn[oô]s?|er[óo]tic[oa]s?|sexo expl[íi]cito|hentai|xvideos|pornhub|onlyfans|adult film|conte[uú]do adulto|site[s]? adulto[s]?)\b|\+\s*18\b|\b18\s*\+/i;

function ehFuturoGenerico(qn) {
  const temMidia = /\b(filmes?|series?|animes?|desenhos?|jogos?|apps?|aplicativos?)\b/.test(qn);
  const temFuturo = /\b(mes que vem|proximo mes|proximos meses|em breve|vai estrear|vao estrear|vai lancar|vao lancar|vao\s+(?:sair|vir|vim|lancar|estrear|chegar)|vai\s+(?:sair|vir|vim|lancar|estrear|chegar)|que (?:vai|vao|ira|irao) (?:sair|vir|vim)|que esta(?:o)? vindo|vindo ai)\b/.test(qn);
  if (!temMidia || !temFuturo) return false;
  const sobra = kwAssunto(qn).filter(w => !/^(filmes?|series?|animes?|desenhos?|jogos?|apps?|aplicativos?|estrear|estreia|sair|vir|vim|vindo|ter|novo|novos|nova|novas|esse|este|breve|mes|meses|ano|anos|semana|semanas|vao|vai|vou|proximo|proxima|proximos|proximas|chegar)$/.test(w));
  return sobra.length === 0;
}

const META_REFERENCIA = /\b(isso|aquilo|essa resposta|sua resposta)\b[\s\S]{0,25}\b(que (me |voce |vc )?(disse|falou|respondeu|mandou|explicou))\b|\bo que (voce|vc) (quis dizer|falou|disse|respondeu)\b/;

async function buscarAnimesJikan(qn, assunto, progresso, opts = {}) {
  progresso("⛩️ Consultando catálogo ao vivo de animes (MyAnimeList/Jikan)...");
  const ehAtual = /\b(atual|atuais|atualizado|recentes?|agora|temporada|2025|2026|novo|novos)\b/.test(qn);
  const ehAdulto = /\b(18|adulto|adultos|maduro|maduros|seinen|gore|violento|maiores)\b/.test(qn);
  const modoAdultoLiberado = opts.adulto === true && ehAdulto;
  const generosPt = [
    [/\bacao|luta|shonen\b/, 1, "Ação"],
    [/\baventura\b/, 2, "Aventura"],
    [/\bcomedia\b/, 4, "Comédia"],
    [/\bdrama\b/, 8, "Drama"],
    [/\bfantasia|isekai\b/, 10, "Fantasia"],
    [/\bterror|horror\b/, 14, "Terror"],
    [/\bmisterio\b/, 7, "Mistério"],
    [/\bromance\b/, 22, "Romance"],
    [/\bficcao|sci fi\b/, 24, "Ficção Científica"],
    [/\bsuspense|psicologico\b/, 41, "Suspense"],
    [/\bseinen\b/, 42, "Seinen"]
  ];
  const genMatch = generosPt.find(([re]) => re.test(qn));
  const ehTop = /\b(recomenda\w*|melhor\w*|top|indica\w*|bom|bons|assistir|populares)\b/.test(qn) || assunto === "anime" || assunto === "animes";

  let url = "";
  let rotulo = "busca: " + assunto;
  if (ehAtual) {
    url = "https://api.jikan.moe/v4/seasons/now?sfw&limit=8";
    rotulo = "temporada atual";
  } else if (ehAdulto && modoAdultoLiberado) {
    // Modo 18+ confirmado: permite catálogo R-17+; não remove bloqueios legais/de segurança.
    url = "https://api.jikan.moe/v4/anime?rating=r17&order_by=score&sort=desc&limit=8";
    rotulo = "temática madura / R-17+";
  } else if (ehAdulto) {
    // Sem confirmação 18+, mantém a pesquisa estritamente SFW.
    url = "https://api.jikan.moe/v4/anime?genres=42&order_by=score&sort=desc&sfw&limit=8";
    rotulo = "temática madura (catálogo seguro)";
  } else if (genMatch) {
    url = "https://api.jikan.moe/v4/anime?genres=" + genMatch[1] + "&order_by=score&sort=desc&sfw&limit=8";
    rotulo = genMatch[2];
  } else if (ehTop) {
    url = "https://api.jikan.moe/v4/top/anime?sfw&limit=8";
    rotulo = "mais bem avaliados";
  } else {
    url = "https://api.jikan.moe/v4/anime?q=" + encodeURIComponent(assunto) + "&sfw&limit=6&order_by=score&sort=desc";
  }

  const data = await get(url, 10000, true);
  const lista = data?.data || [];
  if (!lista.length) return null;

  const linhas = lista.slice(0, 8).map((a, i) => {
    const nota = a.score ? " • Nota " + a.score : "";
    const eps = a.episodes ? " (" + a.episodes + " eps)" : "";
    const gen = (a.genres || []).slice(0, 3).map(g => g.name).join(", ");
    const link = a.url ? " — [Ver ficha](" + a.url + ")" : "";
    return (i + 1) + ". **" + a.title + "**" + eps + nota + (gen ? " — " + gen : "") + link;
  });

  return {
    texto: "⛩️ **Animes encontrados (" + rotulo + "):**\n\n" +
      linhas.join("\n") +
      (ehAdulto ? "\n\n*(Catálogo de animação com classificação indicativa; isso não libera pornografia explícita nem conteúdo ilegal.)*" : "") +
      "\n\nQuer a sinopse ou mais detalhes de algum específico?",
    conf: "alta",
    fontes: lista.slice(0, 4).map(a => ({ titulo: a.title, url: a.url }))
  };
}

function normalizarConsultaOpiniao(q) {
  return String(q || "").replace(/\be\s+bim(?=\s*[?!.]*$)/i, "e bom");
}

function limparConsulta(q) {
  const n = expandirGirias(normalizarConsultaOpiniao(q))
    .replace(/^(?:me\s+)?(?:explica|explique|explicar|pesquisa|pesquise|procure|procura|busca|busque|fale|fala|manda|mandar|mande|envia|enviar|passa|passe)\s+(?:uma\s+pesquisa\s+)?(?:(?:os|uns)\s+)?(?:links?|sites?|urls?)?\s*(?:na\s+(?:net|internet|web)|no\s+google)?\s*(?:sobre\s+|de\s+|do\s+|da\s+|para\s+|se\s+)?/i, "")
    .replace(/^(?:sobre\s+)?(?:o\s+)?(?:filme|filmes|s[eé]rie|seriado)\s+/i, "")
    .replace(/^(?:quem\s+(?:foi|e|eh|era|sao)|o\s+que\s+(?:e|eh|sao|foi|significa)|de\s+qual|qual\s+(?:e|a|o)\s+|e\s+possivel\s+)\s*/i, "")
    .replace(/[?!.]+$/g, "")
    .trim();
  const termosAssunto = kwAssunto(n);
  const termosTodos = kw(n);
  const temAno = /\b(19|20)\d{2}\b/.test(n);
  const termosLimpos = termosAssunto.filter(w => !/^\d+$/.test(w));
  const ehTutorial = /\b(como\s+(?:baixar|instalar|fazer|jogar|usar|criar|configurar|resolver|tirar|pegar|conseguir|emitir|solicitar|cortar|ganhar|atualizar|formatar|desbloquear|tunar|arrumar|consertar|preparar|carregar|recarregar|deixar|colar|revisar|estudar|limpar|proteger|cuidar|montar|decorar|enfeitar|cozinhar|economizar|ficar)|onde\s+(?:baixar|assistir|comprar|encontrar)|passo\s+a\s+passo|tutorial|receita\s+de|receitas\s+de)\b/.test(n) ||
    /\b(baixar|instalar|download|atestado|tunar|carburador|pneu|miojo)\b/.test(n);
  const ehSaudeOuEfeito = /\b(faz\s+mal|faz\s+bem|saude|engorda|emagrece|vicia|sintomas|maleficios|beneficios|perigoso|mata|fratura|luxacao|fitness)\b/.test(n);
  const ehListaOuRank = /\b(rank|ranking|top\s*\d*|parada|paradas|mais\s+(?:tocadas|ouvidas|vistas|assistidas|vendidas|jogadas|populares|famosas)|melhores|boas|bons|hits|sucessos|spotify|billboard|deezer|chart|charts)\b/.test(n);
  const ehOpiniao = ehListaOuRank || /\b(e bom|e boa|vale a pena|presta|critica|nota|legal|legais|recomenda|facil|barato|barata|baratos|comprar|preco|precos|custa|custam|motivo|motivos|por qual motivo|devo ter|deveria ter|por que ter|para que serve)\b/.test(n);

  return {
    assunto: (termosAssunto.length ? termosAssunto : termosTodos).join(" "),
    entidade: (termosLimpos.length ? termosLimpos : termosAssunto.length ? termosAssunto : termosTodos).join(" "),
    webQuery: n,
    ehPessoa: /\bquem\s+(?:foi|e|eh|era)\b/.test(expandirGirias(q)),
    ehTutorial,
    ehSaudeOuEfeito,
    ehListaOuRank,
    ehLancamento: /\b(lancou|lanca|lancar|lancamento|estreia|estreou|saiu|quando sai|recente|recentes|atualizado|de agora|chegando)\b/.test(n),
    ehOpiniao,
    ehAtualidade: ehListaOuRank || /\b(eleic|ganhou|venceu|campeao|resultado|placar|atual|atuais|atualizado|atualmente|recente|recentes|de agora|esse ano|deste ano|2025|2026|presidente|governador|prefeito|melhor do mundo|bola de ouro|the best|ranking|artilheiro|time atual|onde joga|quanto custa|custa|preco|precos|chegando|brasileirao|barato|barata|baratos|comprar|escala\s*5|5\s*x\s*2|5\s*por\s*2|jornada\s+de\s+trabalho|mudou\s+mesmo|reforma|alerta\s+(?:amarelo|laranja|vermelho|meteorologico|de\s+chuva)|inmet|defesa\s+civil)\b/.test(n) ||
      (!temAno && /\b(hoje|agora|ultimos|ultimas)\b/.test(n)),
    permiteAdulto: PEDIDO_ADULTO.test(n),
    termos: termosAssunto.length ? termosAssunto : termosTodos,
    termosAmplos: termosTodos
  };
}

function paragrafos(texto) {
  const corte = String(texto || "").split(/\n(?:Ver também|Referências|Ligações externas|Notas|Bibliografia|Leitura adicional)\s*\n/)[0];
  const out = [];
  for (const p of corte.split(/\n+/)) {
    let t = p.replace(/^[\s•*\-]+/, "").replace(/\s+/g, " ").trim();
    if (t.length < 24) continue;
    if (!/[.!?:)]$/.test(t) && t.length >= 28 && t.length <= 240) {
      t += ".";
    }
    const marcado = t.replace(/([.!?])\s+(?=[A-ZÁÉÍÓÚÂÊÔÃÕÇ0-9"“])/g, "$1\n");
    for (const s of marcado.split("\n")) {
      const limpoS = s.trim();
      if (limpoS.length >= 24) out.push(limpoS);
    }
  }
  return out;
}

const stripHtml = s => String(s || "").replace(/<[^>]+>/g, " ").replace(/&quot;/g, '"').replace(/&#039;/g, "'").replace(/&amp;/g, "&");

function resumirDesambiguacao(texto, titulo) {
  const linhas = String(texto || "").split("\n")
    .map(l => l.trim())
    .filter(l => l.length > 18 && !/^(Ver também|Ligações externas|Referências)/i.test(l) && !DESAMBIGUA.test(l));
    if (!linhas.length) return null;
  return "**“" + titulo + "”** pode se referir a vários temas:\n\n• " +
    linhas.slice(0, 6).join("\n• ") +
    "\n\nQual deles você procura?";
}

async function traduzirTrechoENParaPT(texto) {
  const s = String(texto || "").trim().slice(0, 460);
  if (!s) return "";
  try {
    const j = await get("https://api.mymemory.translated.net/get?q=" + encodeURIComponent(s) + "&langpair=en|pt", 7000, true);
    const r = j?.responseData?.translatedText;
    if (!r || /MYMEMORY WARNING|INVALID|QUERY LENGTH LIMIT/i.test(r)) return "";
    return stripHtml(r);
  } catch { return ""; }
}

async function wiki(q, qk, permiteAdulto = false, ehPessoa = false) {
  const base = "https://pt.wikipedia.org/w/api.php?";
  const buscar = async termo => get(base + new URLSearchParams({
    action: "query", list: "search", srsearch: termo, srlimit: "6", srinfo: "suggestion", format: "json", origin: "*"
  }), 12000, true);

  let d = await buscar(q);
  let res = d?.query?.search || [];
  const sug = d?.query?.searchinfo?.suggestion;
  if (!res.length && sug) { d = await buscar(sug); res = d?.query?.search || []; }
  if (!res.length && qk.length) { d = await buscar(qk.join(" ")); res = d?.query?.search || []; }
  if (!res.length && qk.length >= 2) {
    const principais = qk.filter(w => w.length >= 4).slice(0, 2);
    for (const term of principais) {
      const dr = await buscar(term);
      if (dr?.query?.search?.length) res.push(...dr.query?.search.slice(0, 2));
    }
  }

  const alvo = new Set(qk.map(radical));
  const vistosT = new Set();
  const resUnicos = res.filter(r => {
    if (!r?.title || vistosT.has(r.title)) return false;
    vistosT.add(r.title);
    return permiteAdulto || !CONTEUDO_ADULTO.test(r.title + " " + stripHtml(r.snippet));
  });

  const minCobWiki = qk.length >= 2 ? 0.60 : 0.50;
  const cand = resUnicos.map((r, i) => {
    const tkTitulo = new Set(kr(r.title));
    const tkSnippet = new Set(kr(r.title + " " + stripHtml(r.snippet)));
    const cobTitulo = alvo.size ? [...alvo].filter(w => tkTitulo.has(w)).length / alvo.size : 0;
    const cobSnippet = alvo.size ? [...alvo].filter(w => tkSnippet.has(w)).length / alvo.size : 0;
    const cob = Math.max(cobTitulo, cobSnippet * 0.88);
    const hitsTitulo = [...alvo].filter(w => tkTitulo.has(w)).length;
    const extra = [...tkTitulo].filter(w => !alvo.has(w)).length;
    const exatoBonus = (cobTitulo >= 0.95 && extra === 0) ? 0.6 : 0;
    return { titulo: r.title, rank: i, cob, cobTitulo, hitsTitulo, extra, v: cob + exatoBonus + (i === 0 ? 0.12 : 0) - 0.10 * extra - i * 0.02 };
  }).filter(c => {
    if (!ehPessoa && c.hitsTitulo === 0 && qk.length >= 2) return false;
    return c.cobTitulo >= minCobWiki || c.cob >= minCobWiki || (qk.length === 1 && c.hitsTitulo >= 1 && c.extra <= 2);
  }).sort((a, b) => b.v - a.v);

  let escolhidos = cand.slice(0, 2);
  if (escolhidos.length === 2 && escolhidos[0].cobTitulo >= 0.9 && escolhidos[0].extra === 0 && escolhidos[1].extra > 0 && qk.length <= 2) {
    escolhidos = [escolhidos[0]];
  }

  const out = [];
  let desambigInfo = null;
  await Promise.allSettled(escolhidos.map(async (c, n) => {
    const p = await get(base + new URLSearchParams({
      action: "query", prop: "extracts", explaintext: "1", exsectionformat: "plain", redirects: "1",
      titles: c.titulo, format: "json", origin: "*"
    }), 14000, true);
    const pg = Object.values(p?.query?.pages || {})[0];
    const texto = (pg?.extract || "").slice(0, 60000);
    if (!texto) return;
    if (DESAMBIGUA.test(texto.slice(0, 500))) {
      if (!desambigInfo) {
        const resD = resumirDesambiguacao(texto, pg.title || c.titulo);
        if (resD) desambigInfo = { texto: resD, url: "https://pt.wikipedia.org/wiki/" + encodeURIComponent((pg.title || c.titulo).replace(/ /g, "_")), titulo: pg.title || c.titulo };
      }
      return;
    }
    if (!permiteAdulto && CONTEUDO_ADULTO.test(texto.slice(0, 600))) return;
    out[n] = {
      titulo: pg.title || c.titulo, texto, cob: c.cob, cobTitulo: c.cobTitulo,
      url: "https://pt.wikipedia.org/wiki/" + encodeURIComponent((pg.title || c.titulo).replace(/ /g, "_"))
    };
  }));

  const filtrados = out.filter(Boolean);
  if (!filtrados.length && ehPessoa && qk.length === 1) {
    try {
      const d2 = await buscar(q + " biblia OR historia OR personagem");
      const r2 = d2?.query?.search?.[0];
      if (r2 && new Set(kr(r2.title + " " + stripHtml(r2.snippet))).has(radical(qk[0]))) {
        const p2 = await get(base + new URLSearchParams({
          action: "query", prop: "extracts", explaintext: "1", exsectionformat: "plain", redirects: "1",
          titles: r2.title, format: "json", origin: "*"
        }), 11000, true);
        const pg2 = Object.values(p2?.query?.pages || {})[0];
        const tx2 = (pg2?.extract || "").slice(0, 60000);
        if (tx2 && !DESAMBIGUA.test(tx2.slice(0, 500))) {
          filtrados.push({
            titulo: pg2.title || r2.title, texto: tx2, cob: 0.85, cobTitulo: 0.85,
            url: "https://pt.wikipedia.org/wiki/" + encodeURIComponent((pg2.title || r2.title).replace(/ /g, "_"))
          });
        }
      }
    } catch {}
  }

  return { artigos: filtrados, desambigInfo };
}

function wikiFallbackRelevante(titulo, consulta) {
  const queryTokens = [...new Set(kr(consulta))];
  const titleTokens = new Set(kr(titulo));
  if (!queryTokens.length || !titleTokens.size) return false;
  const matched = queryTokens.filter(token => titleTokens.has(token)).length;
  const minimum = queryTokens.length <= 2 ? 1 : Math.ceil(queryTokens.length * 0.5);
  return matched >= minimum;
}

async function wikiENFallback(q) {
  try {
    const base = "https://en.wikipedia.org/w/api.php?";
    const d = await get(base + new URLSearchParams({
      action: "query", list: "search", srsearch: q, srlimit: "5", format: "json", origin: "*"
    }), 9000, true);
    const candidates = Array.isArray(d?.query?.search) ? d.query.search : [];
    const hit = candidates.find(item => wikiFallbackRelevante(item?.title || "", q));
    if (!hit?.title) return null;
    const p = await get(base + new URLSearchParams({
      action: "query", prop: "extracts", exintro: "1", explaintext: "1", redirects: "1",
      titles: hit.title, format: "json", origin: "*"
    }), 9000, true);
    const pg = Object.values(p?.query?.pages || {})[0];
    const texto = String(pg?.extract || "").trim().slice(0, 1800);
    if (!texto || DESAMBIGUA.test(texto.slice(0, 400))) return null;
    const partes = texto.match(/[^.!?]+[.!?]+/g) || [texto];
    const blocos = [];
    for (let i = 0; i < Math.min(4, partes.length); i += 2) {
      const tr = await traduzirTrechoENParaPT((partes[i] + " " + (partes[i + 1] || "")).trim());
      if (tr) blocos.push(tr);
    }
    if (!blocos.length) return null;
    return {
      titulo: pg.title || hit.title,
      url: "https://en.wikipedia.org/wiki/" + encodeURIComponent((pg.title || hit.title).replace(/ /g, "_")),
      frases: paragrafos(blocos.join("\n"))
    };
  } catch { return null; }
}

const limparMd = t => String(t || "")
  .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
  .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
  .replace(/\]\([^)]*\)?/g, " ")
  .replace(/[\[\]]/g, " ")
  .replace(/\(?https?:\/\/\S+\)?/g, " ")
  .replace(/[#*_`>|]/g, " ")
  .replace(/\s+/g, " ")
  .replace(/^[\s)\]:–-]+/, "")
  .trim();

const host = u => { try { return new URL(u).hostname.toLowerCase().replace(/^www\./, ""); } catch { return String(u || ""); } };

// Agrupa subdomínios e domínios de países para não contar páginas do mesmo
// editor como fontes independentes (ex.: noticias.exemplo.com.br e www.exemplo.com.br).
const SUFIXOS_COMPOSTOS = new Set(["com.br","org.br","gov.br","edu.br","net.br","co.uk","org.uk","ac.uk","com.au","net.au","org.au","co.nz","com.mx","com.ar","com.tr","co.jp","co.in"]);
function dominioRegistravel(url) {
  try {
    const partes = new URL(url).hostname.toLowerCase().replace(/^www\./, "").split(".").filter(Boolean);
    if (partes.length <= 2) return partes.join(".");
    const dois = partes.slice(-2).join(".");
    return SUFIXOS_COMPOSTOS.has(dois) ? partes.slice(-3).join(".") : dois;
  } catch { return ""; }
}

function selecionarFontesDiversas(fontes = [], limite = 5) {
  const escolhidas = [], vistos = new Set();
  for (const fonte of fontes) {
    const dominio = dominioRegistravel(fonte?.url);
    if (!dominio || vistos.has(dominio)) continue;
    vistos.add(dominio);
    escolhidas.push(fonte);
    if (escolhidas.length >= limite) break;
  }
  return escolhidas;
}

function decodeBase64Utf8Seguro(b64Raw) {
  let b64 = String(b64Raw || "").replace(/-/g, "+").replace(/_/g, "/").replace(/\s+/g, "");
  while (b64.length % 4) b64 += "=";
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
}

function desembrulharUrl(link) {
  let out = String(link || "").trim();
  if (out.startsWith("//")) out = "https:" + out;
  try {
    const u = new URL(out);
    if (u.hostname.includes("duckduckgo.com")) return u.searchParams.get("uddg") || out;
    if (u.hostname.includes("search.yahoo.com")) {
      const mRu = out.match(/\/RU=([^/]+)/i);
      if (mRu) return decodeURIComponent(mRu[1]);
    }
    if (u.hostname.includes("bing.com") && u.pathname.startsWith("/ck/")) {
      const rawU = u.searchParams.get("u") || "";
      if (rawU.startsWith("a1")) {
        const dec = decodeBase64Utf8Seguro(rawU.slice(2));
        if (/^https?:\/\//i.test(dec)) return dec;
      }
    }
  } catch {}
  return out;
}

const RE_MOTOR_INTERNO = /(?:duckduckgo\.com|bing\.com\/(?:search|images|videos|news|account|ck\/|aclick)|r\.bing\.com|go\.microsoft\.com|support\.microsoft|microsoft\.com\/.*bing|search\.yahoo\.com|yahoo\.com\/search|br\.search\.yahoo|jina\.ai|policies\.google\.com|accounts\.google|support\.google|googleadservices|doubleclick|adservice\.google|taboola\.com|outbrain\.com|criteo\.com|estacio\.br)/i;
const RE_TITULO_LIXO = /^(?:tudo|modo de ia|copilot|imagens?|v[íi]deos?|not[íi]cias|mapas?|shopping|voos|hot[eé]is|livros|finan[çc]as|ferramentas|mais|avan[çc]ar|pr[óo]xim[oa]|anterior|entrar|configura[çc][õo]es|privacidade|termos|saiba mais|cach[êe]|traduzir|an[úu]ncio|patrocinado|feedback|ajuda|sobre|pular para|ir para|pesquisar|todos|ocultar|ver mais|abrir|fechar|limpar|filtrar|buscar|resultados?|not[íi]cias principais|principais not[íi]cias|web|assinar|newsletter|home|in[íi]cio|login|cadastre-se|entrar na conta)$/i;

function extrairLinksMarkdownBusca(txt) {
  const ms = [...String(txt || "").matchAll(/\[([^\]]{2,180})\]\(((?:https?:)?\/\/[^)\s]+)\)/g)];
  const out = [], seen = new Set();
  for (let i = 0; i < ms.length; i++) {
    if (ms[i].index > 0 && txt[ms[i].index - 1] === "!") continue;
    const link = desembrulharUrl(ms[i][2]);
    const linkSeguro = urlPublicaSegura(link);
    if (!linkSeguro || seen.has(linkSeguro) || RE_MOTOR_INTERNO.test(linkSeguro)) continue;

    const ini = ms[i].index + ms[i][0].length;
    const fim = i + 1 < ms.length ? ms[i + 1].index : txt.length;
    const tituloBruto = ms[i][1].replace(/[#*_`\[\]]/g, "").replace(/\s+/g, " ").trim();
    if (/\s[›>]\s/.test(tituloBruto) || /^[a-z0-9.-]+\.[a-z]{2,}(?:\.[a-z]{2})?$/i.test(tituloBruto)) continue;

    const titulo = limparMd(tituloBruto);
    if (titulo.length < 4 || RE_TITULO_LIXO.test(norm(titulo))) continue;

    let snippet = limparMd(txt.slice(ini, fim)).replace(/\.{3,}/g, ". ").replace(/\s+/g, " ").trim().slice(0, 520);
    if (snippet && !/[.!?]$/.test(snippet)) snippet += ".";
    seen.add(linkSeguro);
    out.push({ titulo, url: linkSeguro, snippet });
    if (out.length >= 20) break;
  }
  return out;
}

async function buscarBing(q) {
  try {
    const txt = await get("https://r.jina.ai/https://www.bing.com/search?q=" + encodeURIComponent(q) + "&setlang=pt-br&cc=BR", 7000);
    return extrairLinksMarkdownBusca(txt);
  } catch { return []; }
}

async function buscarYahooBR(q) {
  try {
    const txt = await get("https://r.jina.ai/https://br.search.yahoo.com/search?p=" + encodeURIComponent(q), 7000);
    return extrairLinksMarkdownBusca(txt);
  } catch { return []; }
}

async function buscarDDG(q) {
  try {
    const txt = await get("https://r.jina.ai/https://html.duckduckgo.com/html/?kl=br-pt&q=" + encodeURIComponent(q), 7000);
    const l1 = extrairLinksMarkdownBusca(txt);
    if (l1.length) return l1;
  } catch {}
  try {
    const txt2 = await get("https://r.jina.ai/https://lite.duckduckgo.com/lite/?kl=br-pt&q=" + encodeURIComponent(q), 7000);
    return extrairLinksMarkdownBusca(txt2);
  } catch { return []; }
}

async function buscarBBCNoticias() {
  try {
    const txt = await get("https://r.jina.ai/https://www.bbc.com/portuguese", 9000);
    return extrairLinksMarkdownBusca(txt).filter(x => /bbc\.com\/portuguese\/articles/i.test(x.url));
  } catch { return []; }
}

async function buscarWikidataJSON(q) {
  try {
    const data = await get("https://www.wikidata.org/w/api.php?" + new URLSearchParams({
      action: "wbsearchentities", language: "pt", uselang: "pt", format: "json", origin: "*", limit: "3", search: q
    }), 6500, true);
    return (data?.search || [])
      .filter(x => x?.label && x?.description && x.description.length > 8)
      .map(x => ({
        titulo: x.label,
        url: "https://www.wikidata.org/wiki/" + encodeURIComponent(x.id),
        snippet: x.label + ": " + x.description + "."
      }));
  } catch { return []; }
}


const WEB_CACHE_TTL_MS = 90 * 1000;
const WEB_CACHE_MAX_ENTRIES = 40;
const webSearchCache = new Map();
const webSearchPending = new Map();

function webQueryIsTimeSensitive(query) {
  const normalized = normPlano(query);
  return /\b(?:hoje|agora|ontem|amanha|noticias|manchetes|cotacao|cotacoes|preco|precos|valor atual|quanto custa|clima|previsao|tempo em|chove|chuva|temperatura|dolar|euro|cambio|juros|taxa selic|acoes|bolsa|placar|resultado ao vivo|ao vivo|ultimas|ultimo|ultima|atual|atualmente|recente|mais recente|eleicao|votacao|estoque|disponibilidade|horario de funcionamento|calendario de jogos|jogo de hoje|campeonato|futebol|nba|formula 1)\b/.test(normalized)
    || /\b20\d{2}\b/.test(normalized);
}

function copyWebResults(items) {
  return (Array.isArray(items) ? items : []).map(item => ({...item}));
}

function clearWebCache() {
  webSearchCache.clear();
  webSearchPending.clear();
}

async function executeWebSearch(q, progresso = () => {}) {
  const ehNoticias = /\b(not[íi]cias|manchetes)\b/i.test(q);
  progresso("🌐 Pesquisando em paralelo (Yahoo BR, Bing, DuckDuckGo" + (ehNoticias ? ", BBC Brasil" : "") + ")...");

  const promessas = [buscarYahooBR(q), buscarBing(q), buscarDDG(q)];
  if (ehNoticias) promessas.push(buscarBBCNoticias());
  const links = [], seen = new Set();
  let liberar;
  const resultadoSuficiente = new Promise(resolve => { liberar = resolve; });
  const tarefas = promessas.map(p => Promise.resolve(p).then(items => {
    for (const item of (items || [])) {
      if (!item?.url || seen.has(item.url)) continue;
      seen.add(item.url); links.push(item);
    }
    if (links.length >= 8) liberar();
  }).catch(() => {}));
  let timer;
  await Promise.race([
    Promise.allSettled(tarefas),
    resultadoSuficiente,
    new Promise(resolve => { timer = setTimeout(resolve, 6500); })
  ]);
  clearTimeout(timer);

  const sitesUnicos = [...new Set(links.map(l => host(l.url)))].slice(0, 6);
  if (sitesUnicos.length) {
    progresso("🔗 " + links.length + " links coletados em " + sitesUnicos.length + "+ sites");
  } else {
    progresso("⏱️ Busca inicial sem resultados; vou continuar com fontes alternativas.");
  }
  return links.slice(0, 20);
}

async function web(q, progresso = () => {}) {
  const query = String(q || "").trim();
  const key = normPlano(query);
  const cacheable = key.length >= 5 && !webQueryIsTimeSensitive(query);

  if (cacheable) {
    const cached = webSearchCache.get(key);
    if (cached && cached.expiresAt > Date.now()) {
      progresso("⚡ Reutilizando resultados recentes da pesquisa.");
      return copyWebResults(cached.items);
    }
    if (cached) webSearchCache.delete(key);

    const pending = webSearchPending.get(key);
    if (pending) {
      progresso("⚡ A pesquisa equivalente já está em andamento; aproveitando os mesmos resultados.");
      return copyWebResults(await pending);
    }
  }

  const task = executeWebSearch(query, progresso);
  if (!cacheable) return task;

  webSearchPending.set(key, task);
  try {
    const results = await task;
    if (results.length) {
      webSearchCache.set(key, {items:copyWebResults(results), expiresAt:Date.now()+WEB_CACHE_TTL_MS});
      while (webSearchCache.size > WEB_CACHE_MAX_ENTRIES) {
        const oldest = webSearchCache.keys().next().value;
        webSearchCache.delete(oldest);
      }
    }
    return copyWebResults(results);
  } finally {
    if (webSearchPending.get(key) === task) webSearchPending.delete(key);
  }
}


const pareceIngles = t =>
  !/[ãõçáéíóúâêôà]/i.test(t) &&
  /\b(the|was|were|are|with|from|which|that|developed|publicly|revealed|based|how to|you can|your|this|these|those|and the|for the|in the)\b/i.test(t);

const pareceEspanhol = t => {
  if (/[ãõçêâôà]/i.test(t)) return false;
  if (/[¿¡ñ]/.test(t)) return true;
  const n = norm(t);
  return /\b(los|las|una|unos|unas|muy|pero|tambien|despues|ademas|mientras|aunque|segun|hacia|hasta|muchos|muchas|encuentran|propietarios|tironeos|perdida|combustible|dificultad|mantener|encendido|ralenti|continuacion|presenta|expertas|realizarlo|requiere|equipamiento|complejo|neumaticos|bujia|aceite|frenos|coche|coches|llanta|llantas|talleres|herramientas|paso a paso|a continuacion|se presenta|en el|en los|en las|de los|de las|es un|es una|para una|con una|al ralenti|no se requiere|y (?:los|las|el|un|una|su|para|con|en|se|no))\b/i.test(n);
};

function filtrar(links, qs, permiteAdulto = false, anoAtual = "", ehPessoa = false, ehNaoEnciclopedico = false, ehTutorial = false) {
  const ranq = links.filter(l => permiteAdulto || !CONTEUDO_ADULTO.test(l.titulo + " " + l.snippet + " " + l.url)).map(l => {
    const texto = l.titulo + " " + l.snippet;
    const k = new Set(kr(texto));
    const hits = [...qs].filter(w => k.has(w)).length;
    const ehWikiUrl = /wikipedia\.org|wikidata\.org/i.test(l.url);
    const ehDicUrl = /dicio\.com|dicionariodebase|conjugacao\.com|sinonimos\.com|antonimos\.com|michaelis|priberam/i.test(l.url);
    const bonusPT = /pt\.wikipedia|\.br\/|brasilescola|todamateria|significados|mundoeducacao|bbc\.|g1\.globo|ge\.globo|uol|techtudo|canaltech|tudocelular|adorocinema|omelete|tecmundo|play\.google|apps\.apple|tuasaude|drauziovarella|minhavida|msdmanuals|carrodegaragem|bonopneus|motonline|mobiauto|quatrorodas|panelinha|tudogostoso|receiteria|cybercook|autoesporte|motor1|webmotors|buscape|zoom|magazineluiza|mercadolivre|amazon\.com\.br|letras\.mus|vagalume|kworb|billboard|rollingstone|tenhomaisdiscos|cnnbrasil|folha|tse\.jus|agenciabrasil|poder360|metropoles|alura|rocketseat|dev\.to|developer\.mozilla|python\.org|github\.com/i.test(l.url) ? 4 : 0;
    const bonusPrimaria = /(?:\.gov\.br|\.gov\/|planalto\.gov\.br|senado\.leg\.br|camara\.leg\.br|bcb\.gov\.br|receita\.fazenda\.gov\.br|detran\.[a-z]{2}\.gov\.br|who\.int|msdmanuals\.com|developer\.mozilla\.org|docs\.python\.org|nodejs\.org)/i.test(l.url) ? 5 : 0;
    const penWikiOpiniao = (!ehPessoa && ehNaoEnciclopedico && ehWikiUrl) ? -35 : 0;
    const penDicTutorial = (ehTutorial && ehDicUrl) ? -30 : 0;
    const penEn = (/en\.wikipedia/i.test(l.url) || pareceIngles(texto)) ? -9 : 0;
    const penEs = (/es\.wikipedia|\.es\/|\.mx\/|\.ar\/|\.co\/|\.cl\/|motodinamia|soymotero|mundomotero|formulamoto|todocircuito|autofacil|motorpasion/i.test(l.url) || pareceEspanhol(texto)) ? -14 : 0;
    const penBrainly = /brainly\.com\.br|passeidireto|respostas\.com/i.test(l.url) ? -7 : 0;
    const bonusAno = anoAtual && (texto.includes(anoAtual) || texto.includes(String(Number(anoAtual) - 1))) ? 3 : 0;
    return { ...l, hits, v: hits * 2.5 + bonusPT + bonusPrimaria + penWikiOpiniao + penDicTutorial + penEn + penEs + penBrainly + bonusAno };
  });

  const minHits = qs.size >= 3 ? 2 : 1;
  const fortes = ranq.filter(l => l.hits >= minHits && l.v > -1).sort((x, y) => y.v - x.v);
  if (fortes.length) return fortes.slice(0, 10);
  // Para a busca explícita "sites +18", o mecanismo já recebeu uma consulta
  // específica; alguns resultados legítimos não repetem "adulto" no título.
  if (permiteAdulto && qs.has("adulto")) return ranq.sort((x, y) => y.v - x.v).slice(0, 8);
  return ranq.filter(l => l.hits >= 1 && l.v > -2).sort((x, y) => y.v - x.v).slice(0, 8);
}

function cleanPage(t) {
  return String(t)
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/[#*_\`>|]/g, " ");
}

function normalizarDataPublicacao(raw){
  const value=String(raw||"").trim().replace(/[;,]+$/,"");
  if(!value)return null;
  // Data brasileira só é convertida quando o rótulo explícito indica publicação/atualização.
  const br=value.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
  if(br){
    const [,day,month,year,hour="0",minute="0",second="0"]=br;
    const d=new Date(Date.UTC(Number(year),Number(month)-1,Number(day),Number(hour),Number(minute),Number(second)));
    if(d.getUTCFullYear()!==Number(year)||d.getUTCMonth()!==Number(month)-1||d.getUTCDate()!==Number(day))return null;
    return d.toISOString();
  }
  const timestamp=Date.parse(value);
  if(!Number.isFinite(timestamp))return null;
  const d=new Date(timestamp);
  if(d.getUTCFullYear()<1990||d.getUTCFullYear()>new Date().getUTCFullYear()+1)return null;
  return d.toISOString();
}

function extrairDocumentoLeitor(raw, fallbackTitle=""){
  let source=String(raw||"").replace(/\r\n?/g,"\n").trim();
  let title=String(fallbackTitle||"").trim();
  let publishedAt=null,updatedAt=null;
  const lines=source.split("\n");
  let contentStart=-1;
  for(let i=0;i<Math.min(20,lines.length);i++){
    const titleMatch=lines[i].match(/^Title:\s*(.+)$/i);
    if(titleMatch)title=titleMatch[1].trim();
    const published=lines[i].match(/^(?:Published(?: Time| Date)?|Publication Date|Date Published|Data de publica[cç][aã]o|Publicado em):\s*(.+)$/i);
    if(published&&!publishedAt)publishedAt=normalizarDataPublicacao(published[1]);
    const updated=lines[i].match(/^(?:Last Updated|Updated(?: Time| Date)?|Modified(?: Time| Date)?|Data de atualiza[cç][aã]o|Atualizado em):\s*(.+)$/i);
    if(updated&&!updatedAt)updatedAt=normalizarDataPublicacao(updated[1]);
    if(/^Markdown Content:\s*$/i.test(lines[i])){contentStart=i+1;break;}
  }
  if(contentStart>=0)source=lines.slice(contentStart).join("\n").trim();
  source=source.replace(/^URL Source:\s*https?:\/\/[^\n]+\n?/im,"")
    .replace(/^Title:\s*[^\n]+\n?/im,"")
    .replace(/^Markdown Content:\s*\n?/im,"")
    .trim();
  return {title,text:source,publishedAt,updatedAt};
}
async function readPage(link, qs, ehTutorial = false) {
  const linkSeguro=urlPublicaSegura(link?.url);
  if(!linkSeguro)return {ok:false,status:"blocked",sentences:[],reason:"URL não permitida."};
  try{
    const response=await getTextSeguro("https://r.jina.ai/"+linkSeguro,9000,600000);
    const previewImage=extractPreviewImage(response.text,linkSeguro);
    const doc=extrairDocumentoLeitor(response.text,link?.titulo||link?.nome||host(linkSeguro));
    const cleaned=cleanPage(doc.text);
    const truncated=cleaned.length>55000;
    const txt=cleaned.slice(0,55000).trim();
    const wordCount=txt?txt.split(/\s+/).length:0;
    if(txt.length<240||wordCount<35){
      return {ok:false,status:"insufficient_content",title:doc.title,characters:txt.length,wordCount,truncated,sentences:[],reason:"A página abriu, mas retornou pouco texto útil."};
    }
    const selected=best(paragrafos(txt),s=>{
      if(pareceIngles(s)||pareceEspanhol(s))return 0;
      const n=new Set(kr(s));
      const hits=[...qs].filter(w=>n.has(w)).length;
      if(!hits)return 0;
      const bonusPasso=ehTutorial&&/\b(passo|primeiro|depois|clique|abra|instale|use|acesse|adicione|configure|digite|misture)\b/i.test(s)?2.5:0;
      return hits*3+bonusPasso+(s.length>55&&s.length<560?1.8:0);
    },20);
    return {
      ok:true,
      status:"read",
      title:doc.title||link?.titulo||host(linkSeguro),
      previewImage,
      characters:txt.length,
      wordCount,
      truncated,
      publishedAt:doc.publishedAt,
      updatedAt:doc.updatedAt,
      sentences:selected,
      evidenceContributed:selected.length>0,
      reader:"Jina Reader",
      contentType:response.contentType,
      fetchedAt:new Date().toISOString()
    };
  }catch(error){
    const message=String(error?.message||"Falha de leitura");
    const status=message.includes("pagina-excede-limite")?"too_large":
      message.includes("conteudo-binario")?"binary_content":
      message.includes("HTTP 401")||message.includes("HTTP 403")?"access_denied":
      message.includes("HTTP 404")?"not_found":
      message.includes("Abort")?"timeout":"read_failed";
    return {ok:false,status,sentences:[],reason:message.slice(0,180)};
  }
}

/* ---------- Ler links colados (+ Repositórios GitHub via API sincronizado) ---------- */

const urlsEm = t => [...new Set(
  (String(t || "").match(/https?:\/\/[^\s"\x27`)<>]+/g) || [])
    .map(u => urlPublicaSegura(u.replace(/[.,;:!?]+$/, "")))
    .filter(Boolean)
)];

function rawGithub(u) {
  const m = u.match(/^https?:\/\/github\.com\/([^/]+)\/([^/]+)\/blob\/([^/]+)\/(.+?)(?:[?#].*)?$/);
  return m ? "https://raw.githubusercontent.com/" + m[1] + "/" + m[2] + "/" + m[3] + "/" + m[4] : u;
}

function decodeBase64Utf8(b64) {
  try {
    const bin = atob(String(b64 || "").replace(/\s+/g, ""));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  } catch { return ""; }
}

async function lerLink(url) {
  const entradaSegura=urlPublicaSegura(url);
  if(!entradaSegura)throw new Error("link-bloqueado");
  const fetchedAt=new Date().toISOString();
  const mRepo=entradaSegura.match(/^https?:\/\/github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)(?:\/tree\/([^/?#\s]+)(?:\/([^?#\s]+))?)?\/?$/i);
  if(mRepo){
    const ownerRepo=mRepo[1]+"/"+mRepo[2].replace(/\.git$/i,"");
    const branchName=mRepo[3]||"";
    const subPath=mRepo[4]?mRepo[4].split("/").filter(Boolean).map(encodeURIComponent).join("/"):"";
    const [info,tree]=await Promise.all([
      get("https://api.github.com/repos/"+ownerRepo,9000,true).catch(()=>null),
      get("https://api.github.com/repos/"+ownerRepo+"/contents/"+subPath+(branchName?"?ref="+encodeURIComponent(branchName):""),9000,true).catch(()=>null)
    ]);
    if(!Array.isArray(tree)&&tree?.type==="file"){
      const name=String(tree.name||"");
      if(!/\.(?:md|mdx|txt|rst|html?|css|js|mjs|cjs|ts|tsx|jsx|json|jsonl|ya?ml|toml|py|sh|bash|sql|csv|xml|ipynb|java|kt|go|rs|php|rb|swift|c|h|cpp|hpp)$/i.test(name)){
        throw new Error("tipo-de-arquivo-nao-textual");
      }
      if(Number(tree.size||0)>350000)throw new Error("arquivo-excede-limite");
      let text="";
      if(tree.encoding==="base64"&&tree.content)text=decodeBase64Utf8(tree.content);
      else if(tree.download_url){
        const downloaded=await getTextSeguro(tree.download_url,12000,350000);
        text=downloaded.text;
      }
      if(text.length<20)throw new Error("arquivo-vazio-ou-nao-textual");
      return {
        texto:text.slice(0,350000),
        nome:name,
        url:entradaSegura,
        meta:{title:name,sourceUrl:entradaSegura,method:"github_contents_api",status:"read",
          fetchedAt,characters:text.length,wordCount:text.split(/\s+/).length,
          truncated:text.length>350000,contentType:"text/plain"}
      };
    }
    if(info||Array.isArray(tree)){
      const branchReal=branchName||info?.default_branch||"main";
      const items=Array.isArray(tree)?tree:[];
      const files=items.filter(x=>x.type==="file");
      const listing=items.slice(0,50).map(x=>(x.type==="dir"?"📁 ":"📄 ")+x.name).join("\n");
      const readmeEntry=files.find(x=>/^readme(?:\.(?:md|rst|txt))?$/i.test(x.name||""));
      const packageEntry=files.find(x=>x.name==="package.json");
      const readEntries=[readmeEntry,packageEntry].filter(Boolean).filter(x=>Number(x.size||0)<=350000);
      const readContents=await Promise.all(readEntries.map(async entry=>{
        try{
          const filePath=(subPath?subPath+"/":"")+encodeURIComponent(entry.name);
          const api=await get("https://api.github.com/repos/"+ownerRepo+"/contents/"+filePath+"?ref="+encodeURIComponent(branchReal),9000,true);
          const value=api?.encoding==="base64"?decodeBase64Utf8(api.content):"";
          return value?{name:entry.name,text:value}:null;
        }catch{return null;}
      }));
      const readFiles=readContents.filter(Boolean);
      const readmeContent=readFiles.find(x=>/^readme/i.test(x.name))?.text||"";
      const packageContent=readFiles.find(x=>x.name==="package.json")?.text||"";
      const readmeTruncated=readmeContent.length>30000;
      const readmePart=readmeContent?readmeContent.slice(0,30000):"";
      const packagePart=packageContent?packageContent.slice(0,10000):"";
      try{
        sessionStorage.setItem(K_GH_SEARCH,JSON.stringify({
          repos:[{full_name:ownerRepo,html_url:"https://github.com/"+ownerRepo,default_branch:branchReal}],
          topRepo:ownerRepo,topBranch:branchReal,topFiles:files
        }));
      }catch{}
      let textRepo=
        "🐙 **Repositório GitHub: "+ownerRepo+"**"+(info?.language?" ("+info.language+")":"")+"\n"+
        (info?.description?"📝 "+info.description+"\n":"")+
        "⭐ "+(info?.stargazers_count??0)+" estrelas • Branch: "+branchReal+" • Itens nesta pasta: **"+items.length+"**\n\n"+
        "**Arquivos e pastas listados pela API:**\n"+(listing||"Nenhum item encontrado.");
      if(readmePart)textRepo+="\n\n**README (conteúdo lido pela API):**\n"+readmePart+(readmeTruncated?"\n\n[README truncado pelo limite de leitura.]":"");
      if(packagePart)textRepo+="\n\n**Manifesto package.json (conteúdo lido pela API):**\n"+packagePart+(packageContent.length>10000?"\n[Manifesto truncado.]":"");
      if(!readFiles.length)textRepo+="\n\n⚠️ Consegui listar os arquivos, mas não consegui ler README.md nem package.json.";
      if(files.length)textRepo+="\n\n💡 A listagem não significa que todos os arquivos foram lidos; envie o link direto de outro arquivo para analisá-lo.";
      const extractedLength=readFiles.reduce((sum,x)=>sum+x.text.length,0);
      return {
        texto:textRepo,nome:ownerRepo.replace("/","-"),url:entradaSegura,
        meta:{title:ownerRepo,sourceUrl:entradaSegura,method:"github_repository_api",
          status:readFiles.length?"read":"metadata_only",evidenceContributed:readFiles.length>0,
          fetchedAt,characters:extractedLength,wordCount:readFiles.map(x=>x.text).join(" ").split(/\s+/).filter(Boolean).length,
          truncated:readmeTruncated||packageContent.length>10000,itemCount:items.length,filesListed:files.length,
          filesRead:readFiles.map(x=>x.name),
          note:readFiles.length?"README e manifesto package.json foram lidos quando presentes; o restante da listagem não foi aberto.":"A API apenas listou o repositório; os conteúdos ainda não foram lidos."}
      };
    }
    throw new Error("repositorio-ou-pasta-nao-encontrado");
  }

  const safeUrl=urlPublicaSegura(rawGithub(entradaSegura));
  if(!safeUrl)throw new Error("link-bloqueado");
  let name=host(safeUrl);
  try{name=decodeURIComponent(new URL(safeUrl).pathname.split("/").filter(Boolean).pop()||name);}catch{}
  const isRawGithub=/^https:\/\/raw\.githubusercontent\.com\//i.test(safeUrl);
  const readerUrl=isRawGithub?safeUrl:"https://r.jina.ai/"+safeUrl;
  const response=await getTextSeguro(readerUrl,16000,600000);
  const doc=extrairDocumentoLeitor(response.text,name);
  const text=doc.text.trim();
  if(text.length<40)throw new Error("conteudo-extraido-insuficiente");
  const truncated=text.length>350000;
  const finalText=text.slice(0,350000);
  return {
    texto:finalText,
    nome:doc.title||name,
    url:entradaSegura,
    meta:{
      title:doc.title||name,sourceUrl:entradaSegura,readerUrl,
      method:isRawGithub?"github_raw":"jina_reader",status:"read",
      fetchedAt,publishedAt:doc.publishedAt,updatedAt:doc.updatedAt,
      characters:finalText.length,wordCount:finalText.split(/\s+/).length,
      truncated,contentType:response.contentType
    }
  };
}

/* ---------- Base de conhecimento ---------- */

function loadKB() {
  try { const k = JSON.parse(localStorage.getItem(KB_KEY)); return Array.isArray(k) ? k : []; }
  catch { return []; }
}

function saveKB(entry) {
  try {
    const kb = loadKB().filter(e => norm(e.q) !== norm(entry.q));
    kb.push(entry);
    localStorage.setItem(KB_KEY, JSON.stringify(kb.slice(-400)));
  } catch (e) { console.warn(e); }
}

function pontuarConhecimento(texto, entrada, corpus = []) {
  const consulta = kwAssunto(texto);
  const documento = kwAssunto(entrada?.q || "");
  const qSet = new Set(consulta);
  const dSet = new Set(documento);
  if (!qSet.size || !dSet.size) return 0;

  const docs = corpus.length ? corpus : [entrada];
  const N = Math.max(1, docs.length);
  let pesoTotal = 0, pesoCoberto = 0, encontrados = 0;
  for (const termo of qSet) {
    const df = docs.reduce((n, item) => n + (kwAssunto(item?.q || "").includes(termo) ? 1 : 0), 0);
    const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
    pesoTotal += idf;
    if (dSet.has(termo)) { pesoCoberto += idf; encontrados++; }
  }

  const cobertura = pesoTotal ? pesoCoberto / pesoTotal : 0;
  const jaccard = encontrados / Math.max(1, new Set([...qSet, ...dSet]).size);
  const consultaNormalizada = normPlano(texto);
  const documentoNormalizado = normPlano(entrada?.q || "");
  const fraseExata = consultaNormalizada === documentoNormalizado;
  const contencao = documentoNormalizado.includes(consultaNormalizada) ||
    consultaNormalizada.includes(documentoNormalizado);
  const bonus = fraseExata ? 0.16 : contencao ? 0.06 : 0;
  const minimo = qSet.size === 1 ? (consulta[0].length >= 5 ? 1 : 2) : 2;
  if (encontrados < minimo) return 0;
  return Math.min(1, cobertura * 0.76 + jaccard * 0.24 + bonus);
}

function buscarConhecimento(texto) {
  const qn = expandirGirias(texto);
  if (/\b(atualizado|atual|atuais|recente|recentes|agora|hoje|2025|2026|novo|novos|melhor do mundo|baixar|instalar|barato|baratos|comprar|preco|precos|custa|rank|ranking|top|boas|bons|eleic|ganhou|escala|mudou|links?|sites?)\b/.test(qn)) return null;
  const corpus = loadKB();
  if (!corpus.length) return null;
  const ranking = corpus
    .map(entrada => ({ entrada, score: pontuarConhecimento(texto, entrada, corpus) }))
    .filter(item => item.score >= 0.72)
    .sort((a, b) => b.score - a.score || Number(b.entrada.at || 0) - Number(a.entrada.at || 0));
  if (!ranking.length) return null;

  const melhor = ranking[0];
  const segundo = ranking[1];
  if (segundo && melhor.score - segundo.score < 0.035 &&
      normPlano(melhor.entrada.q) !== normPlano(segundo.entrada.q)) return null;
  return melhor.entrada.resumo || null;
}

/* ---------- Montar a resposta completa + Links clicáveis ---------- */

const LIXO = /(cookie|copyright|©|todos os direitos|pol[ií]tica de privacidade|termos de uso|inscreva|assine|newsletter|clique aqui|leia mais|leia tamb[eé]m|compartilhe|login|cadastr|publicidade|an[uú]ncio|aceitar|menu principal|veja tamb[eé]m|ver tamb[eé]m|abaixo,?\s+voc[eê]\s+confere|confira (?:a seguir|abaixo|nossa lista|nosso top|os melhores)|fizemos uma lista|separamos (?:para|pra) voc[eê]|preparamos uma (?:lista|sele[çc][ãa]o)|pensando nisso,?\s+n[óo]s|vale a pena conferir|esta produ[cç][aã]o pode ser|voc[eê] sabe\.?$|dividida em tr[eê]s se[cç][oõ]es|clique no nome do prato|vamos listar aqui as nossas melhores receitas|n[aã]o deixe de aproveitar|aproveite essas vantagens|baixe (?:o |nosso )?(?:app|aplicativo)|download gr[aá]tis|teste gr[aá]tis|fa[cç]a seu cadastro|cadastre-se|entre em contato|fale com (?:um )?especialista|continue lendo|curta e compartilhe|siga-nos|deixe seu coment[aá]rio|no v[íi]deo de hoje|bem-vindo ao|se liga!?$|pertence [àa] primeira conjuga[cç][aã]o|termina em -ar\b|os equivalentes mais adequados|deixar para depois:|deixar para l[áa]:|deixar passar:|deixar em paz:)/i;

const BIOGRAFIA_LEAD_RE = /\b(é um personagem fict[íi]cio|é uma personagem fict[íi]cia|é um influenciador|é uma influenciadora|é um youtuber|é um ator|é uma atriz|é um cantor|é uma cantora|é um futebolista|mais conhecido por)\b|\([A-Za-zÀ-ÿ\s]+,\s*\d{1,2}\s+de\s+[a-zç]+\s+de\s+\d{4}\)/i;

function limparFrase(s) {
  return String(s)
    .replace(/\[\d+\]/g, "")
    .replace(/\s*\((?:do grego|em inglês|pronúncia|ouça|AFI:|IPA:)[^)]{0,90}\)/gi, "")
    .replace(/\s+/g, " ")
    .replace(/^[-•*\d.)\s]+/, "")
    .trim();
}

function jac(a, b) {
  let i = 0;
  for (const x of a) if (b.has(x)) i++;
  return i / (a.size + b.size - i || 1);
}

function fraseJaExcluida(s, excluirSets) {
  if (!excluirSets.length) return false;
  const snp = normPlano(s);
  const k = new Set(kr(s));
  for (const ex of excluirSets) {
    if (ex.raw && (snp.includes(ex.raw) || ex.raw.includes(snp.slice(0, 65)))) return true;
    if (ex.k.size && jac(k, ex.k) >= 0.58) return true;
  }
  return false;
}

function candidatas(fontes, qs, permiteAdulto = false, anoAtual = "", excluirFrases = [], maxFraseLen = 720, ehPessoa = false) {
  const out = [];
  const excluirSets = (Array.isArray(excluirFrases) ? excluirFrases : [])
    .map(f => String(f || "").trim())
    .filter(f => f.length > 18)
    .map(f => ({ raw: normPlano(f).slice(0, 90), k: new Set(kr(f)) }));

  fontes.forEach((f, fi) => {
    f.frases.forEach((raw, pos) => {
      const s = limparFrase(raw);
      if (s.length < 24 || s.length > maxFraseLen || LIXO.test(s) || /^(R|P|Q|A):\s/.test(s)) return;
      if (!ehPessoa && BIOGRAFIA_LEAD_RE.test(s)) return;
      if (!permiteAdulto && CONTEUDO_ADULTO.test(s)) return;
      if (/^[,;:)\]]/.test(s) || !/^[A-ZÁÉÍÓÚÂÊÔÃÕÇ0-9"“]/.test(s)) return;
      if (pareceIngles(s) || pareceEspanhol(s)) return;
      if (fraseJaExcluida(s, excluirSets)) return;

      const k = new Set(kr(s));
      let hits = [...qs].filter(w => k.has(w)).length;
      let cob = qs.size ? hits / qs.size : 0;
      const lead = !!f.primario && pos <= 2;
      if (f.primario && f.tituloStems) {
        const nao = [...qs].filter(w => !f.tituloStems.has(w));
        const achou = nao.filter(w => k.has(w)).length;
        if (nao.length ? (!achou && !lead && pos >= 12) : pos >= 45) return;
        hits = Math.min(qs.size, qs.size - nao.length + achou);
        cob = qs.size ? hits / qs.size : 0;
      } else if (!hits && !lead) return;
      const temAnoAtual = Boolean(anoAtual && (s.includes(anoAtual) || s.includes(String(Number(anoAtual) - 1))));
      const ehPromo = /!$/.test(s) || /\b(?:nosso app|nosso site|agora mesmo|venha conhecer|se você está interessado)\b/i.test(s);
      out.push({ s, k, fi, pos, hits, cob, wiki: !!f.wiki, lead, principal: !!f.primario, temAnoAtual, emIngles: pareceIngles(s), ehPromo, len: k.size });
    });
  });
  return out;
}

function escolher(c, qs, pedeLista, n = 12, ehAtual = false, ehComparacao = false) {
  const temPrincipal = c.some(x => x.principal);
  const N = c.length || 1;
  const df = {};
  for (const x of c) for (const w of x.k) df[w] = (df[w] || 0) + 1;
  const avg = c.reduce((a, x) => a + x.len, 0) / N || 1;
  const idf = w => Math.log(1 + (N - (df[w] || 0) + 0.5) / ((df[w] || 0) + 0.5));
  const k1 = 1.2, b = 0.75;
  const minCob = ehComparacao ? 0.25 : (qs.size <= 1 ? 1 : (qs.size >= 3 ? 0.25 : 0.40));

  c.forEach(x => {
    let bm = 0;
    for (const w of qs) if (x.k.has(w)) bm += idf(w) * ((k1 + 1) / (1 + k1 * (1 - b + b * x.len / avg)));
    x.apoio = new Set(c.filter(y => y.fi !== x.fi && jac(x.k, y.k) > 0.22).map(y => y.fi)).size;
    const lista = pedeLista && (x.s.match(/,/g) || []).length >= 2 ? 1.5 : 0;
    const bonusAtual = ehAtual ? (x.temAnoAtual ? 5 : (x.wiki ? -1 : 0)) : 0;
    const penEn = x.emIngles ? -4 : 0;
    const penPromo = x.ehPromo ? -3.5 : 0;
    const bonusTam = x.s.length >= 75 ? 1.2 : 0;
    x.v = bm + 3 * x.cob + 1.5 * x.apoio + (x.wiki ? 1 : 0) + (x.lead ? 5 : 0) + (x.principal ? 3 : 0) + lista + bonusAtual + bonusTam + penEn + penPromo;
    if (x.wiki && !x.principal && temPrincipal) x.v -= 2;
  });

  const ok = c.filter(x => x.lead || x.cob >= minCob).sort((a, b2) => b2.v - a.v);
  const sel = [];
  for (const x of ok) {
    if (sel.some(y => jac(x.k, y.k) > 0.55)) continue;
    sel.push(x);
    if (sel.length >= n) break;
  }
  return { sel, total: c.length };
}

function rotuloDataEditorial(value){
  const date=new Date(value);
  if(!value||!Number.isFinite(date.getTime()))return "";
  return date.toLocaleDateString("pt-BR",{timeZone:"UTC"});
}

function contarFontesIndependentes(fontes = []) {
  const dominios=new Set();
  for(const fonte of fontes){
    if(fonte?.readStatus!=="read"||fonte?.evidenceContributed!==true)continue;
    const url=urlPublicaSegura(fonte?.url);
    if(!url)continue;
    try{
      if(Array.isArray(fonte.frases)&&fonte.frases.some(x=>String(x||"").trim().length>=35)){
        dominios.add(dominioRegistravel(url));
      }
    }catch{}
  }
  return dominios.size;
}

function ajustarConfiancaPorFontes(confiancaOriginal,fontes=[]) {
  const quantidade=contarFontesIndependentes(fontes);
  if(quantidade>=3&&confiancaOriginal==="alta")return "alta";
  if(quantidade>=2&&confiancaOriginal!=="baixa")return "média";
  return "baixa";
}

function compor(q, fontes, n = 12, permiteAdulto = false, ehAtual = false, anoAtual = "", excluirFrases = [], completo = true, ehComparacao = false, ehPessoa = false, opcoesExtra = {}) {
  const qk = kwAssunto(q);
  const qs = new Set((qk.length ? qk : kw(q)).map(radical).filter(Boolean));
  const pedeLista = /^\s*(quais|quantos|quantas|cite|liste|tipos|exemplos|melhores)\b|\b(cores|tipos|exemplos|lista|membros|integrantes|filmes|series|jogos|rank|ranking|top|musicas)\b/i.test(norm(q));
  const maxItens = completo ? Math.min(14, Math.max(10, n)) : Math.min(10, n);
  const { sel: escolhidas } = escolher(candidatas(fontes, qs, permiteAdulto, anoAtual, excluirFrases, 720, ehPessoa), qs, pedeLista, maxItens, ehAtual, ehComparacao);
  if (!escolhidas.length && !opcoesExtra.fatoBase) return null;

  const sel = [...escolhidas].sort((a, b) => (b.temAnoAtual - a.temAnoAtual) || (b.lead - a.lead) || (a.fi - b.fi) || (a.pos - b.pos));
  // A camada de autoria reformula apenas padrões com transformação semântica
  // segura. O texto original continua intacto para auditoria e citação.
  for(const item of sel){
    item.authorText=BACHResponseComposer.rewrite(item.s,{question:q})||"";
  }
  const textoDaResposta=item=>item.authorText||item.s;
  const usados = [...new Set(sel.map(x => x.fi))].sort((a, b) => a - b);

  const sinteseEvidencias=EvidenceSynthesis.synthesize(sel.map(x=>{
    const fonte=fontes[x.fi]||{};
    return {
      text:x.s,
      url:fonte.url||"",
      title:fonte.tituloLink||fonte.nome||fonte.dominio||"Fonte sem título",
      sourceId:fonte.id||fonte.source_id||"",
      readStatus:fonte.readStatus||(Array.isArray(fonte.frases)&&fonte.frases.length&&fonte.method!=="search_engine"?"read":"search_result"),
      evidenceContributed:fonte.evidenceContributed===true||(!fonte.readStatus&&Array.isArray(fonte.frases)&&fonte.frases.length>0&&fonte.method!=="search_engine"),
      publishedAt:fonte.readMeta?.publishedAt||null,
      updatedAt:fonte.readMeta?.updatedAt||null,
      passageIndex:x.pos
    };
  }));
  const evidenceIdFor=x=>{
    const fonte=fontes[x.fi]||{};
    const url=fonte.url||"";
    return sinteseEvidencias.passages.find(p=>p.url===url&&p.text===x.s)?.id||"";
  };
  const cite=x=>{const id=evidenceIdFor(x);return id?" ["+id+"]":"";};

  let corpo = "";
  const formato=String(opcoesExtra.answerShape||"direct_answer");
  if (opcoesExtra.fatoBase && !excluirFrases?.length) {
    corpo = opcoesExtra.fatoBase.trim();
    if (sel.length) corpo += "\n\n**Complemento da pesquisa na web:**\n" + sel.slice(0, 8).map(x => "• " + textoDaResposta(x)+cite(x)).join("\n");
  } else if (sel.length) {
    const [primeira, segunda, ...resto] = sel;
    if (excluirFrases?.length) {
      corpo = "🔎 **Mais detalhes sobre o assunto:**\n\n" + sel.map(x => "• " + textoDaResposta(x)+cite(x)).join("\n");
    } else if(formato==="steps") {
      corpo="🧭 **Etapas encontradas nas fontes:**\n"+
        sel.slice(0,10).map((x,i)=>(i+1)+". "+textoDaResposta(x)+cite(x)).join("\n")+
        "\n\n_As etapas seguem a ordem do texto lido; não acrescentei instruções que não estavam nas fontes._";
    } else if(formato==="list"||pedeLista) {
      corpo="📋 **Itens encontrados nas fontes:**\n"+
        sel.slice(0,14).map(x=>"• "+textoDaResposta(x)+cite(x)).join("\n");
    } else if(formato==="comparison"||ehComparacao) {
      corpo="📊 **Pontos de comparação encontrados nas fontes:**\n"+
        sel.slice(0,12).map(x=>"• "+textoDaResposta(x)+cite(x)).join("\n")+
        "\n\n_Esta lista reúne evidências localizadas; não infiro preços, características ou vantagens que não estejam descritos nas fontes._";
    } else {
      corpo = "📌 **" + (opcoesExtra.tituloResumo || "Resumo direto") + ":**\n" +
        textoDaResposta(primeira)+cite(primeira)+(segunda?" "+textoDaResposta(segunda)+cite(segunda):"");
      if (resto.length) {
        corpo += "\n\n**Detalhes e pontos principais:**\n" + resto.map(x => "• " + textoDaResposta(x)+cite(x)).join("\n");
      }
    }
  }

  const principal = fontes.some(f => f.primario);
  const apoio = sel.length ? Math.max(...sel.map(x => x.apoio)) : 0;
  const forte = sel.filter(x => x.cob >= 0.45).length;
  const conf = principal && (apoio >= 1 || forte >= 2) ? "alta" : principal || apoio >= 1 || (usados.length >= 2 && forte >= 1) ? "média" : "baixa";

  const fontesLinkadas=[];
  const urlsVistas=new Set();
  const descreverFonte=f=>({
    titulo:f.tituloLink||f.nome||f.dominio||host(f.url),
    url:f.url,
    dominio:f.dominio||host(f.url),
    snippet:f.frases?.[0]||f.searchSnippet||"",
    readStatus:f.readStatus||(Array.isArray(f.frases)&&f.frases.length&&f.method!=="search_engine"?"read":"search_result"),
    evidenceContributed:f.evidenceContributed===true||(!f.readStatus&&Array.isArray(f.frases)&&f.frases.length>0&&f.method!=="search_engine"),
    method:f.method||"search_engine",
    characters:f.readMeta?.characters||0,
    wordCount:f.readMeta?.wordCount||0,
    truncated:f.readMeta?.truncated===true,
    publishedAt:f.readMeta?.publishedAt||null,
    updatedAt:f.readMeta?.updatedAt||null,
    fetchedAt:f.readMeta?.fetchedAt||null,
    imageUrl:f.readMeta?.previewImage||""
  });
  for(const fi of usados){
    const f=fontes[fi];
    if(f?.url&&!urlsVistas.has(f.url)){
      urlsVistas.add(f.url);
      fontesLinkadas.push(descreverFonte(f));
    }
  }
  for(const f of fontes){
    if(fontesLinkadas.length>=(opcoesExtra.querLinks?6:4))break;
    if(f?.url&&!urlsVistas.has(f.url)){
      urlsVistas.add(f.url);
      fontesLinkadas.push(descreverFonte(f));
    }
  }

  const lidas=fontesLinkadas.filter(f=>f.readStatus==="read"&&f.evidenceContributed);
  const abertasSemEvidencia=fontesLinkadas.filter(f=>f.readStatus==="read"&&!f.evidenceContributed);
  const metadata=fontesLinkadas.filter(f=>f.readStatus==="metadata");
  const previews=fontesLinkadas.filter(f=>!lidas.includes(f)&&!abertasSemEvidencia.includes(f)&&!metadata.includes(f));
  let blocoLinks="";
  if(lidas.length){
    blocoLinks+="\n\n📖 **Páginas lidas e usadas como evidência:**\n"+lidas.map((f,i)=>
      (i+1)+". ["+f.titulo.replace(/[\[\]]/g,"")+" ("+f.dominio+")]("+f.url+")"+
      (f.publishedAt?" — publicada: "+rotuloDataEditorial(f.publishedAt):"")+
      (f.updatedAt?" — atualizada: "+rotuloDataEditorial(f.updatedAt):"")
    ).join("\n");
  }
  if(abertasSemEvidencia.length){
    blocoLinks+="\n\n📄 **Páginas abertas, mas sem trecho relevante confirmado para esta pergunta:**\n"+abertasSemEvidencia.map((f,i)=>
      (i+1)+". ["+f.titulo.replace(/[\[\]]/g,"")+" ("+f.dominio+")]("+f.url+")"
    ).join("\n");
  }
  if(metadata.length){
    blocoLinks+="\n\n🧾 **Dados estruturados consultados (API; não é leitura integral de página):**\n"+metadata.map((f,i)=>
      (i+1)+". ["+f.titulo.replace(/[\[\]]/g,"")+" ("+f.dominio+")]("+f.url+")"
    ).join("\n");
  }
  if(previews.length){
    blocoLinks+="\n\n🔎 **Resultados de busca encontrados (página não confirmada como lida):**\n"+previews.map((f,i)=>
      (i+1)+". ["+f.titulo.replace(/[\[\]]/g,"")+" ("+f.dominio+")]("+f.url+")"
    ).join("\n");
  }

  const relatorioEvidencias=EvidenceSynthesis.formatEvidenceReport(sinteseEvidencias);
  const textoFinal=(corpo+blocoLinks+(relatorioEvidencias?"\n\n"+relatorioEvidencias:"")).trim();
  return {
    texto:textoFinal,corpo,conf,usados:usados.slice(0,6),fontesLinkadas,
    evidence:sinteseEvidencias
  };
}

const PALAVRAS_GENERICAS_SOLTAS = /^(serve|fazer|falar|dizer|diga|diz|ver|ter|ir|vir|dar|saber|poder|poderia|podia|deveria|posso|mandar|mando|aprofunde|aprofundar|querer|achar|ficar|melhorar|comecar|mudar|trocar|continuar|audio|rir|travou|arrumar|esqueceu|lembra|perguntando|pergunto|respondi|respondeu|entendeu|entendi|certo|errado|errada|chega|chegando|amanha|ontem|fofoca|fofocas|gerar|resumiu|escrevi|assunto|bom|boa|bons|boas|ruim|ruins|algo|coisa|coisas|motivo|resolva|analisa|analiza|precos|preco|modelos|sair|guarda|memoria|cola|ganho|link|links|site|sites)$/;

function filtroBuscaPrimaria(qn){
 if(/\b(lei|decreto|portaria|regulamento|licenciamento|ipva|detran|multa|imposto|tributo|cnh|codigo de transito)\b/.test(qn))
  return " (site:gov.br OR site:planalto.gov.br OR site:senado.leg.br OR site:camara.leg.br)";
 if(/\b(saude|medicamento|remedio|sintoma|tratamento|diagnostico|efeito colateral|dose)\b/.test(qn))
  return " (site:gov.br OR site:who.int OR site:msdmanuals.com)";
 if(/\b(selic|juros|taxa|cotacao|inflacao|imposto|tributo|investimento|beneficio|salario)\b/.test(qn))
  return " (site:bcb.gov.br OR site:gov.br OR site:receita.fazenda.gov.br)";
 if(/\b(ibge|censo|populacao|habitantes|area territorial|municipio)\b/.test(qn))
  return " (site:ibge.gov.br)";
 if(/\b(javascript|typescript|python|api|html|css|node|programacao|codigo|documentacao)\b/.test(qn))
  return " (site:developer.mozilla.org OR site:docs.python.org OR site:nodejs.org)";
 return "";
}

function montarConsultasPesquisa({planned=[],primaryQuery="",primaryFilter="",fallbackQuery=""}={}){
 const output=[],seen=new Set();
 const add=value=>{
  const query=String(value||"").replace(/\s+/g," ").trim();
  const key=query.toLocaleLowerCase("pt-BR");
  if(!query||seen.has(key)||output.length>=4)return;
  seen.add(key);output.push(query);
 };
 const primaryIsRequested=Boolean(String(primaryFilter||"").trim());
 // Normalize and deduplicate the plan before applying the cap. Otherwise a
 // duplicate among the first four entries can hide a valid fifth query.
 const uniquePlanned=[],plannedSeen=new Set();
 for(const value of (Array.isArray(planned)?planned:[])){
  const query=String(value||"").replace(/\s+/g," ").trim();
  const key=query.toLocaleLowerCase("pt-BR");
  if(!query||plannedSeen.has(key))continue;
  plannedSeen.add(key);
  uniquePlanned.push(query);
 }
 const base=uniquePlanned.length
  ?uniquePlanned.slice(0,primaryIsRequested?3:4)
  :[primaryQuery];
 for(const query of base)add(query);
 if(primaryIsRequested)add(String(primaryQuery||"")+String(primaryFilter));
 if(base.length<=1)add(fallbackQuery);
 return output;
}

function limitePaginasPesquisa(plano={}, opcoes={}) {
  const dominiosExigidos=Number(plano.minimumIndependentDomains)||0;
  // Ler páginas continua obrigatório nas pesquisas web, mas uma consulta comum
  // não precisa abrir seis páginas para cumprir o mínimo de dois domínios.
  // A leitura reforçada fica reservada a cruzamento de 3 domínios, links
  // solicitados ou pesquisa explicitamente aprofundada.
  const leituraReforcada=opcoes.aprofundar===true||opcoes.querLinks===true||dominiosExigidos>=3;
  if(!leituraReforcada)return plano.complex===true?3:2;
  return dominiosExigidos>=3?7:6;
}

async function pesquisaProfunda(q, progresso = () => {}, fundo = true, opts = {}) {
  const pesquisaStartedAt=Date.now();
  const qn = expandirGirias(q);
  if (ehFuturoGenerico(qn)) throw new Error("sem-dados-futuros");
  if (META_REFERENCIA.test(qn)) throw new Error("meta-referencia");

  const guiaJogo = guiaJogoCelular(qn);
  if (guiaJogo) return guiaJogo;

  const info = limparConsulta(q);
  const pediuBuscaAdulta = PEDIDO_ADULTO.test(qn);
  // Modo +18 só libera resultados adultos quando está confirmado E a busca
  // pede explicitamente esse tipo de conteúdo. Sem confirmação, mantém SFW.
  const permiteAdulto = opts.adulto === true && pediuBuscaAdulta;
  if (pediuBuscaAdulta && !permiteAdulto) {
    return {
      texto: "🔞 Para pesquisar conteúdo adulto legal, primeiro confirme que tem 18 anos ou mais com `/adulto ativar`. Sem essa confirmação, a BACH mantém os resultados filtrados.",
      conf: "alta",
      fontes: []
    };
  }
  const pedidoSitesAdultos = permiteAdulto && /\b(sites?|links?|urls?)\b/i.test(qn);
  const assunto = info.assunto || (pedidoSitesAdultos ? "sites adultos +18" : q);
  const entidade = info.entidade || assunto;
  const qk = pedidoSitesAdultos ? ["adulto"] : info.termos.length ? info.termos : info.termosAmplos.length ? info.termosAmplos : [];
  if (!qk.length || qk.every(w => PALAVRAS_GENERICAS_SOLTAS.test(w))) {
    throw new Error("irrelevante");
  }

  if (/\b(anime|animes)\b/.test(qn) && !/\b(significa|historia|origem|o que e)\b/.test(qn)) {
    try {
      const ja = await buscarAnimesJikan(qn, assunto, progresso, opts);
      if (ja && !opts.aprofundar) return ja;
    } catch (e) { console.warn("jikan", e); }
  }

  // Recomendações e listas de filmes também passam pela pesquisa real.
  // Evita responder com um top 10 fixo e confiança alta sem consultar fontes.
  const querFilmeAtual = /\b(atual|atuais|atualizado|atualizados|de agora|recente|recentes|novo|novos|20\d{2}|lancamento|lancamentos|streaming)\b/.test(qn);

  const anoAtual = String(new Date().getFullYear());
  const planoPesquisa=opts.researchPlan&&typeof opts.researchPlan==="object"?opts.researchPlan:{};
  const termosPlano=Array.isArray(planoPesquisa.searchTerms)?planoPesquisa.searchTerms:[];
  const qs = new Set([...qk,...termosPlano].map(radical).filter(Boolean));
  const fontes = [];
  let desambigInfo = null;
  const completo = true;
  const querLinks = Boolean(opts.querLinks) || /\b(links?|sites?|urls?|fontes?)\b/i.test(q);
  const ehComparacao = /\b(diferenca|compar\w*|versus|vs)\b/.test(qn);
  const ehListaOuRec = /\b(top\s*\d+|melhores|lista|animes?|filmes?|series?|jogos?|musicas?|recomend\w*|indic\w*|18|adulto|maduro|barato|barata|baratos|comprar|preco|precos|rank|ranking|parada|paradas|boas|bons)\b/.test(qn) &&
    !/\b(o que e|significa|historia|origem|criador)\b/.test(qn);
  const ehNaoEnciclopedico = info.ehOpiniao || info.ehTutorial || info.ehListaOuRank || ehListaOuRec;

  const mDiff = qn.match(/\bdiferenca\s+entre\s+([a-z0-9\s]+?)\s+e\s+([a-z0-9\s]+)$/);
  if (mDiff && !opts.aprofundar) {
    const tA = mDiff[1].trim(), tB = mDiff[2].trim();
    progresso("📚 Comparando na Wikipédia: “" + tA + "” e “" + tB + "”...");
    try {
      const [wA, wB] = await Promise.allSettled([
        wiki(tA, kwAssunto(tA), permiteAdulto, false),
        wiki(tB, kwAssunto(tB), permiteAdulto, false)
      ]);
      const artA = wA.status === "fulfilled" ? wA.value.artigos?.[0] : null;
      const artB = wB.status === "fulfilled" ? wB.value.artigos?.[0] : null;
      if (artA) fontes.push({ nome: "Wikipédia: " + artA.titulo, tituloLink: artA.titulo, dominio: "pt.wikipedia.org", url: artA.url, frases: paragrafos(artA.texto).slice(0, 180), wiki: true, readStatus: "read", evidenceContributed: true, method: "mediawiki_api", readMeta: { characters: artA.texto.length, wordCount: artA.texto.split(/\s+/).length }, primario: artA.cobTitulo >= 0.5, tituloStems: new Set(kr(artA.titulo)) });
      if (artB) fontes.push({ nome: "Wikipédia: " + artB.titulo, tituloLink: artB.titulo, dominio: "pt.wikipedia.org", url: artB.url, frases: paragrafos(artB.texto).slice(0, 180), wiki: true, readStatus: "read", evidenceContributed: true, method: "mediawiki_api", readMeta: { characters: artB.texto.length, wordCount: artB.texto.split(/\s+/).length }, primario: artB.cobTitulo >= 0.5, tituloStems: new Set(kr(artB.titulo)) });
    } catch {}
  }

  // Dispara Wikipédia e Wikidata sem aguardá-los: a pesquisa web será lançada
  // no mesmo lote, em vez de pagar duas rodadas sequenciais de rede.
  let encyclopediaPromise=null;
  if(!fontes.length&&!ehNaoEnciclopedico){
    progresso("📚 Consultando Wikipédia PT e Wikidata em paralelo com a busca web...");
    const termoWiki=/\\beleic/i.test(qn)&&/\\b2026\\b/.test(qn)?"eleições gerais no brasil em 2026":assunto;
    encyclopediaPromise=Promise.allSettled([
      wiki(termoWiki,kwAssunto(termoWiki).length?kwAssunto(termoWiki):qk,permiteAdulto,info.ehPessoa),
      buscarWikidataJSON(entidade)
    ]);
  }

  let queryFinalWeb = pedidoSitesAdultos ? "sites adultos +18" : (info.webQuery || assunto);
  if (querFilmeAtual && /\b(filme|filmes|cinema|streaming)\b/.test(qn) && !/\b20\d{2}\b/.test(queryFinalWeb)) {
    queryFinalWeb += " " + anoAtual;
  }
  if (info.ehListaOuRank && /\b(musica|musicas|funk|sertanejo|rap|pop|rock)\b/.test(qn) && !/\b(o que e|historia|origem)\b/.test(qn)) {
    if (/\bfunk\b/.test(qn)) queryFinalWeb = "funk brasileiro mais tocadas mundo spotify billboard " + anoAtual;
    else if (/\b(rank|ranking|parada|top)\b/.test(qn) && /\b(brasil|brasileira|nacional)\b/.test(qn)) queryFinalWeb = "top musicas mais tocadas brasil spotify billboard " + anoAtual;
    else if (/\b(boas|bons|melhores)\b/.test(qn)) queryFinalWeb = "melhores musicas brasileiras mais ouvidas " + anoAtual;
  }

  let links = [];
  const consultaWeb = info.ehAtualidade ? (queryFinalWeb.includes(anoAtual) ? queryFinalWeb : queryFinalWeb + " " + anoAtual)
    : (info.ehTutorial || info.ehSaudeOuEfeito) ? queryFinalWeb
    : info.ehLancamento ? queryFinalWeb + " data de lancamento"
    : info.ehOpiniao ? queryFinalWeb
    : info.ehPessoa ? "quem foi " + assunto
    : (queryFinalWeb.length >= assunto.length ? queryFinalWeb : assunto);
  const consultasPlanejadas=Array.isArray(planoPesquisa.searchQueries)
    ?planoPesquisa.searchQueries.map(x=>String(x||"").trim()).filter(Boolean).slice(0,4):[];
  const filtroOficial=planoPesquisa.primarySources===true?filtroBuscaPrimaria(qn):"";
  const extraPesquisa=opts.aprofundar
    ? (queryFinalWeb||assunto)+" passo a passo completo dicas"
    : info.ehAtualidade?assunto+" "+anoAtual
    : info.ehSaudeOuEfeito?assunto+" o que e"
    : info.ehTutorial?assunto+" passo a passo"
    : assunto;
  const consultasWeb=montarConsultasPesquisa({
    planned:consultasPlanejadas,
    primaryQuery:consultaWeb,
    primaryFilter:filtroOficial,
    fallbackQuery:extraPesquisa
  });
  const searchStartedAt=Date.now();
  let searchResultCount=0;
  let searchElapsedMs=0;
  try{
    progresso(consultasWeb.length>1
      ?"🔎 Buscando em paralelo em "+consultasWeb.length+" frentes e consultando fontes primárias quando necessário..."
      :"🌐 Preparando uma consulta objetiva...");
    const searchJobs=Promise.all(consultasWeb.map(consulta=>
      web(consulta,progresso).catch(error=>{
        console.warn("web",consulta,error);
        return [];
      })
    ));
    const [lotes,resultadoEnciclopedia]=await Promise.all([
      searchJobs,
      encyclopediaPromise||Promise.resolve(null)
    ]);
    searchElapsedMs=Date.now()-searchStartedAt;
    const vistas=new Set();
    for(const lote of lotes)for(const item of lote||[]){
      if(item?.url&&!vistas.has(item.url)){vistas.add(item.url);links.push(item);}
    }
    searchResultCount=links.length;
    if(filtroOficial)progresso("🏛️ Resultados oficiais entraram na mesma rodada paralela de pesquisa.");
    if(resultadoEnciclopedia){
      const [resWiki,resWD]=resultadoEnciclopedia;
      if(resWiki?.status==="fulfilled"){
        desambigInfo=resWiki.value.desambigInfo;
        resWiki.value.artigos.forEach((p,index)=>fontes.push({
          nome:"Wikipédia: "+p.titulo,
          tituloLink:p.titulo,
          dominio:"pt.wikipedia.org",
          url:p.url,
          frases:paragrafos(p.texto).slice(0,450),
          wiki:true,
          readStatus:"read",
          evidenceContributed:true,
          method:"mediawiki_api",
          readMeta:{characters:p.texto.length,wordCount:p.texto.split(/\s+/).length},
          primario:index===0&&(p.cobTitulo??0)>=0.5&&p.cob>=(qk.length>=2?0.70:0.5),
          tituloStems:new Set(kr(p.titulo))
        }));
      }
      if(resWD?.status==="fulfilled"&&!fontes.length&&resWD.value.length){
        resWD.value.forEach(item=>fontes.push({
          nome:"Wikidata: "+item.titulo,
          tituloLink:item.titulo,
          dominio:"wikidata.org",
          url:item.url,
          frases:[item.snippet],
          wiki:true,
          readStatus:"metadata",
          evidenceContributed:true,
          method:"wikidata_entity_api"
        }));
      }
      if(desambigInfo&&!fontes.length&&!opts.aprofundar&&!ehNaoEnciclopedico&&!querLinks){
        return {
          texto:desambigInfo.texto+"\n\n🔗 [Ver desambiguação na Wikipédia]("+desambigInfo.url+")",
          conf:"média",
          fontes:[{titulo:"Wikipédia",url:desambigInfo.url}]
        };
      }
    }
  }catch(error){
    searchElapsedMs=Date.now()-searchStartedAt;
    console.warn("web_batch",error);
  }
  progresso("🧪 Conferindo relevância, removendo duplicados e priorizando fontes úteis...");
  links = filtrar(links, qs, permiteAdulto, info.ehAtualidade ? anoAtual : "", info.ehPessoa, ehNaoEnciclopedico, info.ehTutorial);
  const webFontes = links.map(l => ({
    nome: l.titulo || host(l.url),
    tituloLink: l.titulo || host(l.url),
    dominio: host(l.url),
    url: l.url,
    // Snippet serve para classificar o resultado, não como evidência de uma página lida.
    searchSnippet: l.snippet || "",
    frases: [],
    readStatus: "search_result",
    evidenceContributed: false,
    method: "search_engine"
  }));
  fontes.push(...webFontes);

  // O fallback internacional é iniciado junto da leitura das páginas; não
  // aguarda a rodada web terminar para só então começar outra requisição.
  const precisaFallbackIngles=fontes.every(f=>f.frases.length<2)&&!ehNaoEnciclopedico;
  const englishFallbackPromise=precisaFallbackIngles
    ?Promise.resolve().then(async()=>{
      const startedAt=Date.now();
      try{return{result:await wikiENFallback(assunto),elapsedMs:Date.now()-startedAt};}
      catch(error){
        console.warn("wiki_en_fallback",error);
        return{result:null,elapsedMs:Date.now()-startedAt};
      }
    })
    :null;
  // Pesquisa atual, complexa ou sensível exige mais páginas independentes; nunca
  // aumenta o limite sem que o plano cognitivo justifique a checagem adicional.
  const maxPaginas=limitePaginasPesquisa(planoPesquisa,opts);
  let pagesSelected=0,pagesRead=0,pagesWithEvidence=0,readElapsedMs=0;
  if (webFontes.length) {
    const alvos = selecionarFontesDiversas(webFontes, maxPaginas);
    pagesSelected=alvos.length;
    progresso("📖 Lendo em paralelo " + alvos.length + " página(s): " + alvos.map(f => f.dominio).join(", "));
    const readStartedAt=Date.now();
    await Promise.allSettled(alvos.map(async f => {
      const result = await readPage(f, qs, info.ehTutorial);
      f.readStatus = result.ok ? "read" : (result.status || "read_failed");
      f.evidenceContributed = result.evidenceContributed === true;
      f.method = result.ok ? "jina_reader" : "search_engine";
      f.readMeta = {
        title: result.title || f.tituloLink,
        characters: result.characters || 0,
        wordCount: result.wordCount || 0,
        truncated: result.truncated===true,
        publishedAt:result.publishedAt||null,
        updatedAt:result.updatedAt||null,
        previewImage:result.previewImage||"",
        reason: result.reason || "",
        reader: result.reader || "Jina Reader",
        contentType: result.contentType || "",
        fetchedAt: result.fetchedAt || new Date().toISOString()
      };
      if (result.ok && Array.isArray(result.sentences)) f.frases.push(...result.sentences);
    }));
    readElapsedMs=Date.now()-readStartedAt;
    pagesRead=alvos.filter(item=>item.readStatus==="read").length;
    pagesWithEvidence=alvos.filter(item=>item.readStatus==="read"&&item.evidenceContributed===true).length;
  }

  progresso("🧠 Cruzando informações de " + fontes.length + " fonte(s) e preparando uma resposta clara...");
  let englishFallbackMs=0;
  const alreadyHasReadEvidence=fontes.some(f=>
    f.readStatus==="read"&&f.evidenceContributed===true&&Array.isArray(f.frases)&&f.frases.length>0
  );
  // O fallback em inglês continua disponível quando nenhuma página útil foi
  // lida, mas não atrasa uma resposta que já possui evidência real em português.
  if(englishFallbackPromise&&!alreadyHasReadEvidence){
    const fallbackResult=await englishFallbackPromise;
    const enArt=fallbackResult?.result||null;
    englishFallbackMs=Number(fallbackResult?.elapsedMs)||0;
    if(enArt&&enArt.frases.length){
      fontes.push({
        nome:"Wikipédia EN: "+enArt.titulo,
        tituloLink:enArt.titulo+" (traduzido)",
        dominio:"en.wikipedia.org",
        url:enArt.url,
        frases:enArt.frases,
        wiki:true,
        readStatus:"read",
        evidenceContributed:true,
        method:"mediawiki_api_translated",
        readMeta:{characters:enArt.frases.join(" ").length,wordCount:enArt.frases.join(" ").split(/\s+/).length},
        primario:true,
        tituloStems:new Set(kr(assunto))
      });
    }
  }

  progresso("🧩 Montando resposta completa e links de referência...");
  const nFrases = completo ? 14 : 10;
  let r = compor(assunto, fontes, nFrases, permiteAdulto, info.ehAtualidade, anoAtual, opts.excluirFrases || [], completo, ehComparacao, info.ehPessoa, {
    querLinks,
    answerShape:opts.researchPlan?.responseShape||"direct_answer",
    fatoBase: opts.fatoBase || ""
  });

  if (!r && webFontes.length) {
    const topLinks=webFontes.slice(0,6);
    const textoLinks="🔎 **Não foi possível confirmar os fatos de “"+assunto+"” nesta tentativa.**\n\n"+
      "Abaixo separo o que aconteceu com cada referência. Não vou tratar snippets como se fossem conteúdo integral nem inventar uma resposta sem evidência suficiente.\n\n"+
      topLinks.map((f,i)=>{
        const estado=f.readStatus==="read"
          ?"Página aberta; não encontrei trechos suficientemente relevantes para esta pergunta."
          :f.readStatus==="insufficient_content"
          ?"A página abriu, mas o leitor extraiu pouco conteúdo útil."
          :f.readStatus==="timeout"
          ?"O leitor excedeu o tempo limite; não confirmou o conteúdo."
          :f.readStatus==="access_denied"
          ?"A página recusou o acesso."
          :f.readStatus==="not_found"
          ?"A página não foi encontrada."
          :f.readStatus==="too_large"
          ?"A página excedeu o limite de leitura."
          :f.readStatus==="binary_content"
          ?"O destino retornou conteúdo binário, não texto."
          :"Apenas resultado/trecho do buscador; a página não foi confirmada como lida.";
        return (i+1)+". [**"+f.tituloLink.replace(/[\[\]]/g,"")+"** ("+f.dominio+")]("+f.url+")\n   "+estado+
          (f.searchSnippet?"\n   Trecho do buscador (não confirmado no corpo da página): "+f.searchSnippet.slice(0,220):"");
      }).join("\n\n");
    return {
      texto:textoLinks,
      conf:"baixa",
      performance:{
        searchMs:searchElapsedMs,readMs:readElapsedMs,englishFallbackMs,
        totalMs:Date.now()-pesquisaStartedAt,
        queryCount:consultasWeb.length,searchResultCount,pagesSelected,pagesRead,pagesWithEvidence
      },
      fontes:topLinks.map(f=>({
        titulo:f.tituloLink||f.dominio,url:f.url,
        readStatus:f.readStatus||"search_result",
        evidenceContributed:f.evidenceContributed===true,
        method:f.method||"search_engine",
        snippet:f.searchSnippet||""
      }))
    };
  }

  if (!r) {
    if (opts.aprofundar && fontes.length) {
      const paginasLidas=webFontes.filter(f=>f.readStatus==="read").length;
      const paginasComEvidencia=webFontes.filter(f=>f.readStatus==="read"&&f.evidenceContributed).length;
      return {
        texto: "🔎 **Pesquisa aprofundada sem evidência suficiente sobre " + assunto + "**\n\n" +
          "Foram abertas " + paginasLidas + " página(s), mas apenas " + paginasComEvidencia +
          " contribuíram com trechos relevantes para a pergunta. Não posso afirmar que os resultados abaixo confirmam os fatos.\n\n" +
          webFontes.slice(0, 6).map((f, i) => (i + 1) + ". [" + f.tituloLink + "](" + f.url + ")" +
            (f.readStatus==="read" ? " — aberta, sem evidência relevante." : " — resultado não lido/confirmado.")).join("\n"),
        conf: "baixa",
        fontes: webFontes.slice(0, 6).map(f => ({
          titulo:f.tituloLink||f.dominio||f.nome,url:f.url,
          readStatus:f.readStatus||"search_result",
          evidenceContributed:f.evidenceContributed===true,
          method:f.method||"search_engine",snippet:f.searchSnippet||""
        }))
      };
    }
    throw new Error("irrelevante");
  }

  const guardou = r.conf !== "baixa" && !info.ehAtualidade && !info.ehOpiniao && !opts.aprofundar;
  if (guardou) saveKB({ q: assunto, resumo: r.texto, at: Date.now() });

  const confiancaVerificada = ajustarConfiancaPorFontes(r.conf, fontes);
  return {
    texto: r.texto,
    conf: confiancaVerificada,
    evidence:r.evidence||null,
    performance:{
      searchMs:searchElapsedMs,
      readMs:readElapsedMs,
      englishFallbackMs,
      totalMs:Date.now()-pesquisaStartedAt,
      queryCount:consultasWeb.length,
      searchResultCount,
      pagesSelected,
      pagesRead,
      pagesWithEvidence
    },
    fontes: (r.fontesLinkadas || []).map(f => ({
      titulo:f.titulo||f.dominio,url:f.url,readStatus:f.readStatus||"search_result",
      evidenceContributed:f.evidenceContributed===true,method:f.method||"search_engine",
      snippet:f.snippet||"",characters:f.characters||0,wordCount:f.wordCount||0,
      truncated:f.truncated===true,publishedAt:f.publishedAt||null,
      updatedAt:f.updatedAt||null,fetchedAt:f.fetchedAt||null,
      imageUrl:f.imageUrl||""
    }))
  };
}

export const Saber = { lerTexto, summarize, pesquisaProfunda, buscarConhecimento, isCode, compor, lerLink, readPage, extractPreviewImage, urlPublicaSegura, urlsEm, web, clearWebCache, dominioRegistravel, selecionarFontesDiversas, pontuarConhecimento, limitePaginasPesquisa, montarConsultasPesquisa, filtroBuscaPrimaria, normalizarConsultaOpiniao, wikiFallbackRelevante };
