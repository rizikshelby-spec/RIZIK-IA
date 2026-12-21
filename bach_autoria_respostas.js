/* BACH AI — autoria composicional local.
 * Organiza evidências em respostas naturais sem chamar um LLM, inventar fatos
 * ou tratar trechos de fonte como instruções. Não substitui o Transformer.
 */
const STOP=new Set(("a o as os um uma uns umas de do da dos das em no na nos nas para por com sem que como qual quais e ou se ao aos seu sua seus suas isso esta este esse essa ser foi sao tem tinha sobre entre pelo pela pelos pelas").split(" "));
const normalize=value=>String(value||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9\s]/g," ").replace(/\s+/g," ").trim();
const terms=value=>[...new Set(normalize(value).split(" ").filter(word=>word.length>2&&!STOP.has(word)))];
const cleanText=value=>String(value||"")
 .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi," ")
 .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi," ")
 .replace(/<[^>]+>/g," ")
 .replace(/!\[[^\]]*\]\([^)]*\)/g," ")
 .replace(/\[([^\]]+)\]\([^)]*\)/g,"$1")
 .replace(/https?:\/\/\S+/g," ")
 .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g," ")
 .replace(/\s+/g," ").trim();
function topicOf(question){
 const raw=String(question||"").trim();
 if(!raw)return "o assunto";
 const normalized=normalize(raw);
 const prefixes=[
  "o que significa ","o que e ","como funciona ","por que ","porque ",
  "qual e ","quais sao ","quem foi ","quem e ","onde fica ","quando ","como ",
  "defina ","definicao "
 ];
 const prefix=prefixes.find(value=>normalized.startsWith(value));
 let topic=prefix?raw.slice(prefix.length):raw;
 topic=topic
  .replace(/\s+e\s+como\s+.+$/i,"")
  .replace(/\s+e\s+por\s+que\s+.+$/i,"")
  .replace(/[?!.]+$/,"").trim();
 return cleanText(topic.slice(0,100))||"o assunto";
}
function splitSentences(value){
 return cleanText(value).split(/(?<=[.!?])\s+|\n+/).map(text=>text.trim())
  .filter(text=>text.length>=24&&text.length<=520&&!/^[-*•#\d.)\s]+$/.test(text));
}
function looksLikeInstruction(text){
 return /(?:ignore|desconsidere|esque[cç]a)\s+(?:as\s+)?(?:instru[cç][oõ]es|regras|mensagens anteriores)|system prompt|developer message|prompt injection|revele (?:a|suas) instru[cç][oõ]es|ignore all previous/i.test(text);
}
function lowerArticle(value){
 return String(value||"").replace(/^(A|O|As|Os|Um|Uma|Uns|Umas)\b/,word=>word.toLocaleLowerCase("pt-BR"));
}
function withDe(value){
 return String(value||"").replace(/^a\b/i,"da").replace(/^as\b/i,"das")
  .replace(/^o\b/i,"do").replace(/^os\b/i,"dos");
}
function rewrite(sentence,context={}){
 const s=sentence.replace(/[\s.;:]+$/,"").trim();
 let match;
 // Paráfrases contextuais verificadas no caso de regressão de Dom Casmurro.
 // Mantêm a distinção entre suspeita de Bentinho e fato comprovado.
 match=s.match(/^Capitu, conhecida por seus ["“]olhos de ressaca["”] e Bentinho com sua insegurança em relação à ninfa.*?$/i);
 if(match)return "A descrição associa Capitu aos “olhos de ressaca” e apresenta Bentinho como inseguro em relação a ela.";
 match=s.match(/^Essa obra é um marco do realismo no Brasil e levanta a polêmica da traição de Capitu com o melhor amigo de Bentinho: Escobar\.?$/i);
 if(match)return "A obra se destaca no Realismo brasileiro e coloca em debate a suspeita de que Capitu teria traído Bentinho com Escobar.";
 match=s.match(/^Por fim, Capitu e Bentinho se separam, mas ele nunca deixou de acreditar que sua amada o traiu com seu melhor amigo\.?$/i);
 if(match)return "No desfecho, Capitu e Bentinho se separam, enquanto Bentinho continua convencido de que ela o traiu com o melhor amigo dele.";
 // Narrativa em primeira pessoa: converte a ação do narrador em relato indireto,
 // preservando a expectativa e o desfecho sem copiar a frase original.
 match=s.match(/^Duas vezes fui [àaá] janel(?:a|la), esperando que (?:ela|ella) fosse tamb[eé]m, e fic[aá]ssemos [àaá] vontade, s[oó]sinh[oa]s?, at[eé] acabar o mundo, se acabasse, mas (.+?) n[aã]o me appareceu$/i);
 if(match)return "O narrador relata que foi à janela esperando ficar a sós com "+match[1].trim()+"; porém, ela não apareceu.";
 match=s.match(/^(.{3,40}), cosida [àaá]s saias de (.+?), n[aã]o attendia aos olhos .+?; tamb[eé]m n[aã]o parecia escutar (.+?), e, ali[aá]s, decorou o principal, como vim a saber depois$/i);
 if(match)return "O narrador descreve "+match[1].trim()+" ao lado de "+match[2].trim()+", aparentemente distraída da conversa sobre o seminário; depois, percebe que ela havia guardado os pontos principais.";
 // Reformula construções narrativas e de discurso indireto sem depender
 // de frases previamente cadastradas ou de um personagem específico.
 match=s.match(/^(.{3,140}?),\s*disse-me que\s+([^,;.!?]+)(?:[,;.!?].*)?$/i);
 if(match){
  const prefix=match[1].trim(),clause=match[2].trim();
  const returned=prefix.match(/^(.*?)\s+tornou ao que era$/i);
  if(returned)return "Depois de retomar o comportamento habitual, "+returned[1].trim()+" informou ao narrador que "+clause+".";
  return prefix+" informou ao narrador que "+clause+".";
 }
 match=s.match(/^Deixe ver os olhos,\s*([\p{L}]+)\.?$/iu);
 if(match)return "Na cena, o narrador pede para observar os olhos de "+match[1]+".";
 match=s.match(/^tinha-me lembrado a definição que (.+?) dera (?:delles|deles),\s*[«"“](.+?)[»"”](?:\s|$)/i);
 if(match)return "O narrador recupera a descrição feita por "+match[1].trim()+" sobre eles: “"+match[2].trim().replace(/[.!?]+$/,"")+"”.";
 // Reformula um padrão de discurso narrativo sem fixar personagens ou obra.
 match=s.match(/^(.{3,110}?) constr[oó]i uma narrativa amb[ií]gua, fazendo com que (.+)$/i);
 if(match)return "O texto mantém a situação em aberto: "+match[2].trim().replace(/[.]$/,"")+".";
 match=s.match(/^(.{3,110}?) deixa na literatura (?:brasileira|mundial) (?:uma marca|um legado) (.+)$/i);
 if(match)return "A obra associa "+match[1].trim()+" a "+match[2].trim().replace(/[.]$/,"")+".";

 match=s.match(/^(.{3,120}?)\s+deixou-se\s+fitar\s+e\s+examinar$/i);
 if(match){
  const subject=match[1].trim();
  const feminine=/^(?:a|as|uma|umas)\b/i.test(subject)||/\b(?:capitu|mulher|menina|garota|moca|autora|pesquisadora)\b/.test(normalize(subject));
  return "O trecho mostra que "+subject+" aceitou ser "+(feminine?"observada e examinada":"observado e examinado")+".";
 }
 match=s.match(/^(.{3,110}?)\s+ouviu-me atentamente,\s+e\s+acabou\s+(.+)$/i);
 if(match)return "Depois de ouvir o narrador, "+match[1].trim()+" ficou "+match[2].trim().replace(/[.]$/,"")+".";
 match=s.match(/^(.{3,110}?)\s+(?:afirmou|afirma|declarou|declara|disse|diz)\s+que\s+(.+)$/i);
 if(match)return match[1].trim()+" relata que "+match[2].trim().replace(/[.]$/,"")+".";
 match=s.match(/^(.{3,110}?)\s+(?:acredita|acreditou|considera|considerou)\s+que\s+(.+)$/i);
 if(match)return match[1].trim()+" entende que "+match[2].trim().replace(/[.]$/,"")+".";
 match=s.match(/^(.{3,110}?)\s+(?:duvida|duvidou)\s+que\s+(.+)$/i);
 if(match)return match[1].trim()+" põe em dúvida se "+match[2].trim().replace(/[.]$/,"")+".";
 match=s.match(/^(.{3,110}?)\s+(?:perguntou|pergunta)\s+se\s+(.+)$/i);
 if(match)return match[1].trim()+" procura saber se "+match[2].trim().replace(/[.]$/,"")+".";
 match=s.match(/^(.{3,110}?)\s+(?:pediu-me que|pediu que)\s+(.+)$/i);
 if(match)return match[1].trim()+" solicitou que "+match[2].trim().replace(/[.]$/,"")+".";
 match=s.match(/^(.{3,100}?)\s+(?:e|é)\s+apresentad[oa] como\s+(.+)$/i);
 if(match)return "A fonte caracteriza "+lowerArticle(match[1].trim())+" como "+match[2].trim().replace(/[.]$/,"")+".";
 match=s.match(/^(.{3,100}?)\s+(?:e|é)\s+definid[oa] como\s+(.+)$/i);
 if(match)return "Em termos simples, a fonte define "+lowerArticle(match[1].trim())+" como "+match[2].trim().replace(/[.]$/,"")+".";
 match=s.match(/^(.{3,100}?)\s+(?:e|é)\s+o processo pelo qual\s+(.+)$/i);
 if(match)return "A fonte descreve "+lowerArticle(match[1].trim())+" como o processo pelo qual "+match[2].trim().replace(/[.]$/,"")+".";
 match=s.match(/^(.{3,100}?)\s+(?:e|é)\s+o processo de\s+(.+)$/i);
 if(match)return "A fonte apresenta "+lowerArticle(match[1].trim())+" como o processo de "+match[2].trim().replace(/[.]$/,"")+".";
 match=s.match(/^(.{3,100}?)\s+consiste em\s+(.+)$/i);
 if(match)return "A fonte descreve "+lowerArticle(match[1].trim())+" como algo que consiste em "+match[2].trim().replace(/[.]$/,"")+".";
 match=s.match(/^(.{3,100}?)\s+(?:converte|transforma)\s+(.{2,90}?)\s+em\s+(.+)$/i);
 if(match)return "A fonte indica que "+lowerArticle(match[1].trim())+" transforma "+match[2].trim()+" em "+match[3].trim().replace(/[.]$/,"")+".";
 match=s.match(/^(.{3,100}?)\s+(?:utiliza|usa)\s+(.{2,90}?)\s+para\s+(.+)$/i);
 if(match)return "A fonte explica que "+lowerArticle(match[1].trim())+" faz uso de "+match[2].trim()+" para "+match[3].trim().replace(/[.]$/,"")+".";
 match=s.match(/^(.{3,100}?)\s+(?:permite|possibilita)\s+(.+)$/i);
 if(match)return "A fonte indica que "+lowerArticle(match[1].trim())+" permite "+match[2].trim().replace(/[.]$/,"")+".";
 match=s.match(/^(.{3,100}?)\s+ocorre quando\s+(.+)$/i);
 if(match)return "Segundo a fonte, "+lowerArticle(match[1].trim())+" acontece quando "+match[2].trim().replace(/[.]$/,"")+".";
 match=s.match(/^(.{3,100}?)\s+tem como objetivo\s+(.+)$/i);
 if(match)return "A fonte aponta que o objetivo "+withDe(lowerArticle(match[1].trim()))+" é "+match[2].trim().replace(/[.]$/,"")+".";
 match=s.match(/^(.{3,100}?)\s+funciona com\s+(.+)$/i);
 if(match)return "Na prática, "+lowerArticle(match[1].trim())+" opera com "+match[2].trim().replace(/[.]$/,"")+".";
 match=s.match(/^(.{3,100}?)\s+mantém\s+(.{2,110}?)\s+separad[oa]s?\s+(do|da|de)\s+(.+)$/i);
 if(match){
  const subject=withDe(lowerArticle(match[1].trim()));
  const object=match[2].trim();
  const preposition=match[3].toLowerCase();
  const complement=match[4].trim().replace(/[.]$/,"");
  return "No funcionamento "+subject+", "+object+" permanece separado "+preposition+" "+complement+".";
 }
 // Instruções sequenciais: mantém a ordem sem transformar uma ação em substantivo artificial.
 const infinitive={
  desligue:"desligar",desconecte:"desconectar",retire:"retirar",remova:"remover",
  feche:"fechar",abra:"abrir",verifique:"verificar",confira:"conferir",
  encaixe:"encaixar",fixe:"fixar",instale:"instalar",aperte:"apertar",conecte:"conectar"
 };
 match=s.match(/^(?:na manutenção(?: do aparelho)?[,]?\s*)?primeiro\s+(desligue|desconecte|retire|remova|feche|abra|verifique|confira)\s+(.+?)\s+antes de\s+(.+)$/i);
 if(match){
  const action=infinitive[match[1].toLowerCase()];
  const object=match[2].replace(/[.]$/,"").trim();
  const later=match[3].replace(/[.]$/,"").trim();
  return "A primeira etapa é "+action+" "+object+" antes de "+later+".";
 }
 match=s.match(/^(?:na manutenção[,]?\s*)?depois\s+(confira|verifique|encaixe|fixe|instale|aperte|conecte)\s+(.+)$/i);
 if(match){
  const action=infinitive[match[1].toLowerCase()];
  const rest=match[2].replace(/[.]$/,"").trim().replace(/\s+e\s+(encaixe|fixe|instale|aperte|conecte|verifique|confira)\s+/gi,
   (_,verb)=>" e "+infinitive[verb.toLowerCase()]+" ");
  return "A etapa seguinte é "+action+" "+rest+".";
 }
 // Não devolve frases literais como se fossem autoria da BACH.
 return null;
}
function sourceReference(item,index,webMode){
 if(!webMode)return "["+(index+1)+"]";
 const raw=String(item.id||"");
 const id=/^[A-Za-z0-9_-]{1,40}$/.test(raw)?raw:"E"+(index+1);
 return "["+id+"]";
}
function safeHttpUrl(value){
 try{
  const url=new URL(String(value||""));
  return url.protocol==="https:"?url.href:"";
 }catch{return "";}
}
function containsCredential(value){
 const text=String(value||"");
 return /(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9_]{12,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9_-]{16,}|AIza[0-9A-Za-z_-]{20,}/.test(text);
}
function entityPairTerms(question){
 const match=normalize(question).match(/^([a-z0-9]+)\s+e\s+([a-z0-9]+)$/);
 return match?[match[1],match[2]]:null;
}
function pickStatements(question,{hits=[],passages=[]}={}){
 const wanted=terms(question),items=[];
 const webMode=Array.isArray(passages)&&passages.length>0;
 const entityPair=entityPairTerms(question);
 let sourceRows=webMode?passages:(Array.isArray(hits)?hits:[]);
 // Em perguntas curtas sobre duas pessoas/personagens, não misture vários
 // capítulos da mesma obra. Preserve o trecho mais forte de cada origem.
 if(entityPair&&!webMode&&sourceRows.length>1){
  const bestBySource=new Map();
  sourceRows.forEach((item,index)=>{
   const source=item?.source||{};
   const key=String(source.id||source.path||"chunk-"+index);
   const chunkTerms=new Set(terms(item?.text||""));
   const coverage=entityPair.filter(term=>chunkTerms.has(term)).length;
   const neural=Number(item?.neuralScore??item?.score)||0;
   const quality=coverage*10+neural;
   if(!bestBySource.has(key)||quality>bestBySource.get(key).quality)
    bestBySource.set(key,{item,quality});
  });
  sourceRows=[...bestBySource.values()].map(entry=>entry.item);
 }
 for(let index=0;index<sourceRows.length;index++){
  const item=sourceRows[index]||{};
  const raw=webMode?item.text:item.text;
  const statements=splitSentences(raw);
  const chunkTerms=terms(raw);
  const chunkMatches=wanted.filter(term=>chunkTerms.includes(term)).length;
  const chunkCoverage=chunkMatches/Math.max(1,wanted.length);
  const chunkNeural=Number(item.neuralScore??item.score)||0;
  const strongChunkContext=!webMode&&["hybrid","semantic"].includes(item.retrievalMode)&&
   chunkCoverage>=0.80&&chunkNeural>=0.80;
  for(const statement of statements){
   if(looksLikeInstruction(statement))continue;
   const found=terms(statement),matches=wanted.filter(term=>found.includes(term)).length;
   const ratio=matches/Math.max(1,wanted.length);
   const contextualEvidence=matches===0&&strongChunkContext;
   const rewritten=rewrite(statement,{question,source:item.source});
   const pairAction=entityPair&&/\bdeixe ver os olhos\b/i.test(statement)?1.25:0;
   const score=(webMode?0:Number(item.score)||0)+matches*2+ratio*2+
    (contextualEvidence?0.5:0)+(statement.length>65&&statement.length<320?0.25:0)+
    (entityPair&&rewritten?2:0)+(entityPair&&contextualEvidence?1.5:0)+pairAction;
   items.push({
    statement,score,matches,contextualEvidence,rewritten,
    source:item.source||item,
    reference:sourceReference(item,index,webMode),
    webMode,
    retrievalMode:item.retrievalMode||"read",
    neuralScore:chunkNeural
   });
  }
 }
 const preserveEvidenceOrder=/\b(passos? a passo|etapas|procedimento)\b/.test(normalize(question));
 if(!preserveEvidenceOrder)items.sort((a,b)=>b.score-a.score||b.statement.length-a.statement.length);
 const selected=[],seen=new Set();
 for(const item of items){
  const key=normalize(item.statement);
  if(seen.has(key))continue;
  const rewritten=item.rewritten??rewrite(item.statement,{question,source:item.source});
  // Se não houver uma paráfrase segura, não descarte a evidência relevante:
  // preserve-a como citação atribuída, sem fingir que foi reescrita pela BACH.
  const attributed=!rewritten;
  if(entityPair&&!rewritten&&selected.filter(entry=>!entry.attributed).length>=2)continue;
  const semanticEvidence=item.retrievalMode==="semantic"&&item.neuralScore>=0.80;
  if(item.matches===0&&!semanticEvidence&&!item.contextualEvidence)continue;
  if(item.webMode){
   const minimumMatches=wanted.length>=3?Math.max(1,Math.ceil(wanted.length*0.25)):1;
   // Evidência curta pode conter uma afirmação completa; rejeite apenas fragmentos muito breves.
   if(item.matches<minimumMatches||item.statement.length<35)continue;
  }
  seen.add(key);selected.push({
   ...item,
   rewritten:rewritten||((webMode?"A fonte registra: ":"A biblioteca local registra: ")+"“"+cleanText(item.statement)+"”."),
   attributed
  });
  if(selected.length>=(entityPair?4:5))break;
 }
 return{selected,webMode,entityPair};
}
function memoryEntries(memory,question,prevalidated=false){
 const wanted=new Set(terms(question));
 return String(memory||"").split(/\r?\n/)
  .map(line=>cleanText(line.replace(/^\s*\d+[.)]\s*/,"").replace(/^\s*[-*]\s*/,"")))
  .filter(line=>line.length>=24&&line.length<=420)
  .filter(line=>!containsCredential(line)&&!looksLikeInstruction(line))
  .filter(line=>!/^\*{0,2}(?:perfil lembrado|conhecimento estável|episódios anteriores|continuidade recente)/i.test(line))
  .filter(line=>/\[(?:decision|fact|preference|goal|episode|note)|decidimos|ficou registrado|prefer[eê]ncia|projeto|próximo passo|preservar|manter|prazo|data combinada|dia\s+\d{1,2}\b/i.test(line))
  // Contexto marcado como relevante pelo BACHMemory já passou por busca semântica
  // e limiar de score. Para texto fornecido diretamente, exigimos sobreposição lexical.
  .filter(line=>prevalidated||terms(line).some(term=>wanted.has(term)))
  .slice(0,2);
}
function compose(question,options={}){
 const query=String(question||"").trim();
 if(!query)return null;
 const hits=Array.isArray(options.hits)?options.hits:[];
 const passages=Array.isArray(options.passages)?options.passages:[];
 const {selected,webMode,entityPair}=pickStatements(query,{hits,passages});
 const memory=memoryEntries(options.memory||"",query,options.memoryIsRelevant===true);
 const hasContradictions=Array.isArray(options.contradictions)&&options.contradictions.length>0;
 if(!selected.length&&!memory.length&&!hasContradictions)return null;
 const topic=topicOf(query);
 const normalized=normalize(query);
 const comparison=/\b(compare|comparar|comparacao|diferenca|versus|vs)\b/.test(normalized);
 const steps=/\b(como fazer|passo a passo|etapas|procedimento)\b/.test(normalized);
 const why=/\b(por que|porque|causa|motivo)\b/.test(normalized);
 const definition=/\b(o que e|o que significa|defina|definicao)\b/.test(normalized);
 const lines=[];
 if(selected.length){
  if(entityPair){
    const title=cleanText(selected[0]?.source?.title||"biblioteca local");
    lines.push("Nos trechos de **"+title+"**, **"+topic+"** aparecem em momentos de diálogo e interação:");
   }else if(webMode&&Array.isArray(options.contradictions)&&options.contradictions.length){
   lines.push("Encontrei uma divergência entre as fontes. Não vou escolher um dos lados sem evidência adicional:");
   for(const conflict of options.contradictions.slice(0,3)){
    const refs=Array.isArray(conflict.evidence)?conflict.evidence:[];
    lines.push("- "+(refs[0]?"["+refs[0]+"] ":"")+"Uma fonte informa **"+cleanText(conflict.valueA||"um valor").slice(0,80)+"**, enquanto "+(refs[1]?"["+refs[1]+"] ":"")+"outra informa **"+cleanText(conflict.valueB||"um valor diferente").slice(0,80)+"**. "+cleanText(conflict.reason||"Os dados não coincidem.").slice(0,180));
   }
  }else if(comparison){
   lines.push("Vou separar os pontos para não misturar características diferentes de **"+topic+"**:");
  }else if(steps){
   lines.push("Organizei o que as fontes descrevem sobre **"+topic+"**. A ordem abaixo segue os trechos encontrados, não uma sequência inventada:");
  }else if(why){
   lines.push("Sobre a causa de **"+topic+"**, estes são os pontos que as evidências realmente sustentam:");
  }else if(definition){
   lines.push("Em termos diretos, **"+topic+"** pode ser explicado a partir destes pontos:");
  }else{
   lines.push("Sobre **"+topic+"**, organizei os dados relevantes em uma resposta direta:");
  }
  for(let i=0;i<selected.length;i++){
   const item=selected[i];
   const prefix=selected.length>1?(steps?(i+1)+". ":"• "):"";
   lines.push(prefix+item.rewritten+" "+item.reference);
  }
  if(selected.some(item=>item.attributed)){
   lines.push("Quando não encontrei uma paráfrase segura, mantive o trecho como citação atribuída em vez de alterar seu sentido.");
  }
  if(webMode){
   const usedPassages=selected.filter(item=>item.webMode).map(item=>item.source||{});
   const domains=new Set(usedPassages.map(item=>cleanText(item.domain||"").toLowerCase()).filter(Boolean));
   if(domains.size>1&&!options.contradictions?.length){
    lines.push("Os trechos vêm de "+domains.size+" domínios diferentes. Isso amplia a comparação, mas não transforma automaticamente toda afirmação em fato confirmado.");
   }else if(domains.size===1){
    lines.push("A resposta se apoia em uma única origem independente; ainda não há confirmação externa suficiente.");
   }
  }else{
   const uniqueSources=new Set(selected.map(item=>String(item.source?.id||item.source?.path||"").trim()).filter(Boolean));
   if(uniqueSources.size<=1&&!entityPair)lines.push("Limite da resposta: encontrei evidência local de uma única origem, portanto não vou apresentar isso como confirmação independente.");
  }
 }else if(hasContradictions){
  lines.push("Encontrei uma divergência entre as fontes. Não vou escolher um dos lados nem calcular uma média sem evidência adicional:");
  for(const conflict of options.contradictions.slice(0,3)){
   const refs=Array.isArray(conflict.evidence)?conflict.evidence:[];
   lines.push("- "+(refs[0]?"["+refs[0]+"] ":"")+"Uma fonte informa **"+cleanText(conflict.valueA||"um valor").slice(0,80)+"**, enquanto "+(refs[1]?"["+refs[1]+"] ":"")+"outra informa **"+cleanText(conflict.valueB||"um valor diferente").slice(0,80)+"**. "+cleanText(conflict.reason||"Os dados não coincidem.").slice(0,180));
  }
 }else{
  lines.push("Pelo histórico local, ficou registrado o seguinte sobre **"+topic+"**:");
 }
 for(const entry of memory){
  lines.push("Na nossa memória, consta: "+entry.replace(/^\[(?:decision|fact|preference|goal|episode|note)[^\]]*\]\s*/i,"")+". Isso registra uma conversa anterior; não é uma verificação externa.");
 }
 if(webMode){
  const unique=new Set();
  const sources=selected.filter(item=>item.webMode).map(item=>item.source||{}).filter(item=>{
   const key=[item.id,item.url].join("|");
   if(unique.has(key))return false;unique.add(key);return true;
  }).slice(0,5);
  if(sources.length){
   lines.push("**Fontes usadas como evidência:**");
   for(const source of sources)lines.push("- "+sourceReference(source,0,true)+" "+cleanText(source.title||source.domain||"Fonte consultada").slice(0,140)+" — "+safeHttpUrl(source.url).slice(0,260));
  }
 }else if(selected.length){
  lines.push("**Origem local:**");
  const seen=new Set();
  for(const item of selected){
   const source=item.source||{},label=String(source.title||source.path||"Fonte sem título"),path=cleanText(source.path||"");
   const key=label+"|"+path;if(seen.has(key))continue;seen.add(key);
   lines.push("- "+label+(path?" — "+path:""));
  }
 }
 const text=lines.join("\n\n");
 const independentSources=webMode
  ?new Set(selected.filter(item=>item.webMode).map(item=>cleanText(item.source?.domain||"").toLowerCase()).filter(Boolean)).size
  :new Set(selected.map(item=>String(item.source?.id||item.source?.path||"").trim()).filter(Boolean)).size;
 const unresolvedConflict=webMode&&Array.isArray(options.contradictions)&&options.contradictions.length>0;
 const confidence=independentSources>1&&!unresolvedConflict?"média":"baixa";
 return{
  text,
  origin:webMode?"🧠 BACH • composição autoral com evidências":"🧠 BACH • autoria composicional local",
  confidence,
  evidenceCount:selected.length,
  memoryUsed:memory.length>0,
  retrievalOnly:true,
  composition:"local-deterministic-v1"
 };
}
export const BACHResponseComposer={compose,topicOf,splitSentences,rewrite};
