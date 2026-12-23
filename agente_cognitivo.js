/* BACH AI — AGENTE COGNITIVO 2.0
 * Planejamento de pesquisa, resolução de referências e avaliação de evidências.
 * Este módulo organiza o trabalho dos motores existentes; não finge ser um LLM.
 */

const STOP=new Set((
 "a o as os um uma uns umas de do da dos das em no na nos nas por para com sem que e eh se ao aos mais menos como mas foi ser ou ja tambem seu sua seus suas isso isto este esta esse essa sao tem ha foram sobre entre ate muito muita muitos muitas nao sim me te lhe eu tu ele ela nos voces eles elas meu minha meus minhas qual quais onde quem quanto porque voce voces entao fazer faz pode podem poderia deveria devo posso pelo pela cada outro outra quero preciso gostaria aqui agora ai la informe claramente apresente mostre inclua cite liste indique traga responda encontrar acessar conseguir consegue dados dado estou estamos comparando"
).split(" "));
const SHORT_FOLLOWUP=/^(?:e\s+(?:o|a|os|as)\s+.+|e\s+(?:quanto|qual|como|onde)\b.*|mas\s+e\s+(?:o|a|os|as)\s+.+|mas\s+e\s+(?:quanto|qual|como|onde)\b.*|quanto\s+(?:custa|custam|vale|fica|tempo|mede|foi|era)\b|qual\s+(?:deles|delas|dos|das|desses|dessas|o\s+preco|a\s+data|o\s+valor)\b|quais\s+(?:deles|delas|dos|das)\b|como\s+assim(?:\s+(?:isso|esse|essa|ele|ela))?|por\s+que)\s*[?!.]*$/i;
const REFERENCE_START=/^(?:(?:e|mas|entao)\s+)?(?:isso|isto|disso|nisso|nesse|nessa|dessa|desse|dele|dela|daquilo|aquele|aquela|aquilo|ele|ela|la|ai|o mesmo|a mesma|no caso|nesse caso|sobre isso|quanto a isso)\b/;
const QUESTION_REFERENCE_START=/^(?:o que|qual|como|por que|porque)\s+(?:e\s+)?(?:isso|isto|esse|essa|aquele|aquela|ele|ela|disso|nisso)\b/;
const NOISE=/^(?:oi|ola|olá|bom dia|boa tarde|boa noite|ok|certo|beleza|blz|sim|nao|não|valeu|obrigado|obrigada|entendi|saquei|tchau|kkk+|rsrs+)$/i;
const norm=v=>String(v||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9\s]/g," ").replace(/\s+/g," ").trim();
const terms=v=>norm(v).split(" ").filter(w=>w.length>2&&!STOP.has(w));
const overlap=(a,b)=>{
 const A=new Set(terms(a)),B=new Set(terms(b));
 if(!A.size||!B.size)return 0;
 let count=0;for(const w of A)if(B.has(w))count++;
 return count/Math.max(1,Math.min(A.size,B.size));
};
function hasNewNamedEntity(raw){
 const text=String(raw||"");
 if(/\b(?:iphone|ipad|samsung|galaxy|motorola|xiaomi|honda|yamaha|toyota|volkswagen|chevrolet|barretos|sao paulo|nova esperanca)\b|\b(?:20\d{2}|\d{2,})\b/i.test(text))return true;
 return /\b(?:de|do|da|em|no|na|sobre|para)\s+[A-ZÁÀÂÃÉÊÍÓÔÕÚÇ][\p{L}\d'-]+/u.test(text);
}
function extractMediaOpinionSubject(value){
 return String(value||"").trim()
  .replace(/^(?:o\s+)?(?:filme|filmes|serie|seriado|anime|animes)\s+/i,"")
  .replace(/\s+(?:(?:e|eh|é)\s+)?(?:bom|boa|legal|ruim|interessante|recomendado|recomendada|vale\s+a\s+pena|vale\s+assistir|presta|recomenda)\s*[?!.]*$/i,"")
  .replace(/[?!.]+$/g,"").trim();
}
function cleanTopic(value){
 return String(value||"")
  .replace(/\s*\(contexto recente:[^)]+\)\s*$/i,"")
  .replace(/^(?:me\s+)?(?:pesquis\w*|procura\w*|busca\w*|analisa\w*|explica\w*|fala\w*|conta\w*|diz\w*|mostra\w*|verifica\w*|consulta\w*)\s+(?:a\s+fundo\s+)?(?:sobre\s+|de\s+|do\s+|da\s+|em\s+)?/i,"")
  .replace(/[?!.]+$/,"").trim();
}
function resolveReference(question,history=[]){
 const q=String(question||"").trim(),qn=norm(q);
 const pronounReference=/^(?:isso|isto|disso|nisso)\b/.test(qn)
  || /^(?:(?:e|mas|entao)\s+)?(?:nesse|nessa|dessa|desse|dele|dela|daquilo|aquele|aquela|aquilo|ele|ela|sobre isso)\b/.test(qn)
  || /^(?:o que|qual|como|por que|porque)\s+(?:e\s+)?(?:isso|isto|esse|essa|aquele|aquela|ele|ela|disso|nisso)\b/.test(qn);
 const shortFollow=/^(?:e\s+(?:(?:o|a|os|as)\s+[a-z][a-z\s-]{1,32}|quanto|qual|como|onde)\b|mas\s+(?:e\s+(?:(?:o|a|os|as)\s+[a-z][a-z\s-]{1,32}|quanto|qual|como|onde)\b)|quanto\s+(?:custa|custam|vale|fica|tempo|mede|foi|era)\b|qual\s+(?:deles|delas|dos|das|desses|dessas|o\s+preco|a\s+data|o\s+valor)\b|quais\s+(?:deles|delas|dos|das)\b|como\s+(?:assim|funciona|fica)\b|por\s+que)\s*[?!.]*$/.test(qn);
 if(!pronounReference&&!shortFollow)return{query:q,resolved:false,source:null,score:0};
 const hasNewEntity=hasNewNamedEntity(q)
  || /\b(?:o|a|os|as)\s+[A-ZÁÀÂÃÉÊÍÓÚÂÊÔÃÕÇ][\p{L}\d'-]+/u.test(q);
 if(hasNewEntity&&!pronounReference)return{query:q,resolved:false,source:null,score:0};
 const messages=Array.isArray(history)?history.slice(-30):[];
 for(let i=messages.length-1;i>=0;i--){
  const row=messages[i];
  if(!row||row.type!=="user")continue;
  const previous=String(row.text||row.content||"").trim();
  if(previous.length<8||previous.length>500||previous===q||NOISE.test(norm(previous))||previous.startsWith("/"))continue;
  const topic=cleanTopic(previous);
  const topicTerms=terms(topic).slice(0,10);
  if(topicTerms.length<2)continue;
  return{
   query:q+" (contexto recente: "+topicTerms.join(" ")+")",
   resolved:true,
   source:previous.slice(0,180),
   topic:topicTerms.join(" "),
   score:1
  };
 }
 return{query:q,resolved:false,source:null,score:0};
}
function splitQuestion(question){
 const source=String(question||"").trim();
 if(source.length<65)return[];
 const separators=/\s+(?:e\s+tamb[eé]m|al[eé]m\s+disso|bem\s+como|e\s+ainda|tamb[eé]m\s+quero|tamb[eé]m\s+preciso|juntamente\s+com)\s+|\s*;\s*|\n+/i;
 let parts=source.split(separators).map(x=>x.trim()).filter(x=>x.length>=18);
 if(parts.length<2){
  const explicitTasks=/\s+e\s+(?=(?:tamb[eé]m\s+)?(?:pesquis\w*|procura\w*|busca\w*|investiga\w*|consulte|verifique)\b)/i;
  parts=source.split(explicitTasks).map(x=>x.trim()).filter(x=>x.length>=18);
 }
 if(parts.length<2||parts.length>4)return[];
 return parts.map(x=>x.replace(/^(?:e\s+)?(?:tamb[eé]m\s+)?/i,"").trim());
}
function removeResponseInstructions(value){
 let cleaned=String(value||"").trim();
 const sentences=cleaned.split(/(?<=[.!?])\s+/);
 cleaned=sentences.filter(sentence=>{
  const n=norm(sentence);
  if(/^(?:apresente|inclua|cite|liste|indique|traga)\s+(?:(?:os|as|a|o)\s+)?(?:links?|fontes?|referencias?|citacoes?|trechos|evidencias)\b/.test(n))return false;
  if(/^mostre\s+(?:(?:os|as|a|o)\s+)?(?:links?|fontes?|referencias?|citacoes?|trechos|evidencias)\b/.test(n))return false;
  if(/^se\s+nao\s+(?:conseguir|consegue|for|encontrar|acessar|houver|existir)\b/.test(n))return false;
  if(/^(?:nao invente|nao trate snippets|nao use snippets|nao crie evidencias)\b/.test(n))return false;
  return true;
 }).join(" ");
 // Também remove instruções quando aparecem no fim da mesma frase do assunto.
 cleaned=cleaned
  .replace(/\s*(?:,|;|e)?\s*(?:apresente|inclua|cite|liste|indique|traga|mostre)\s+(?:(?:os|as|a|o)\s+)?(?:links?|fontes?|referencias?|citacoes?|trechos|evidencias|resultados?)\b[\s\S]*$/i,"")
  .replace(/\s*(?:,|;|e)?\s*se\s+nao\s+(?:conseguir|consegue|for\s+possivel|encontrar|acessar|houver|existir)\b[\s\S]*$/i,"")
  .replace(/\s*(?:,|;|e)?\s*(?:nao invente|nao trate snippets|nao use snippets|nao crie evidencias)\b[\s\S]*$/i,"")
  .trim();
 return cleaned;
}
function extractResearchTopic(question,referenceTopic=""){
 const raw=String(question||"").trim();
 const intentInfo=classifyIntent(raw);
 let cleaned=removeResponseInstructions(raw);
 const sourceNorm=norm(cleaned);
 const hasIBGE=/\bibge\b/i.test(cleaned);
 const officialRequested=/\b(oficial|governo|ministerio|prefeitura|fonte primaria|site oficial)\b/i.test(cleaned);
 const municipality=cleaned.match(/\b(?:munic[ií]pio|cidade)\s+(?:de|do|da)\s+(.+?)(?=\s+(?:quero|preciso|gostaria|populacao|habitantes|censo|area territorial|localizacao|regiao|dados)\b|[.!?;]|$)/i);
 let entity=municipality?.[1]?.replace(/[,.!?;:\s]+$/,"").trim()||"";
 if(!entity){
  const cap=cleaned.match(/\b(?:de|do|da|em|no|na|sobre|para|foi|fica|é|eh)\s+([A-ZÁÀÂÃÉÊÍÓÔÕÚÇ][\p{L}\d'-]+(?:[,\s]+[A-ZÁÀÂÃÉÊÍÓÔÕÚÇ][\p{L}\d'-]+){0,3})/u);
  if(cap)entity=cap[1].replace(/[,.!?;:\s]+$/,"").trim();
 }
 if(!entity){
  const metricEntity=cleaned.match(/\b(?:populacao|habitantes|area territorial|dados|historia|origem|localizacao)\s+(?:de|do|da|em|no|na)\s+([a-záàâãéêíóôõúç][\p{L}'-]+(?:,\s*[a-záàâãéêíóôõúç][\p{L}'-]+){0,2})/iu);
  if(metricEntity)entity=metricEntity[1].replace(/[,.!?;:\s]+$/,"").trim();
 }
 const n=norm(cleaned);
 const fields=[];
 const censusYear=(cleaned.match(/\bcenso\s+(19\d{2}|20\d{2})\b/i)||[])[1]||"";
 if(/\b(populacao|habitantes|censo|demografia|demografico|demografica)\b/.test(n)){
  fields.push("população"+(censusYear?" Censo "+censusYear:/\bcenso\b/.test(n)?" Censo":""));
 }
 if(/\b(area territorial|superficie territorial|extensao territorial|km2|quilometros quadrados)\b/.test(n)){
  fields.push("área territorial km²");
 }
 if(/\b(localizacao regional|regiao geografica|mesorregiao|microrregiao|regiao imediata|regiao intermediaria)\b/.test(n)){
  fields.push("região geográfica imediata e intermediária");
 }
 const uniqueFields=[...new Set(fields)];
 const agency=hasIBGE?"IBGE":officialRequested?"fonte oficial":"";
 let topic=cleanTopic(cleaned);
 topic=topic
  .replace(/^(?:no|na)\s+(?:site\s+)?(?:oficial\s+)?do\s+ibge\s*/i,"IBGE ")
  .replace(/^(?:os?\s+)?dados\s+(?:do|da|sobre)\s+/i,"")
  .replace(/^(?:no|na)\s+(?:site\s+)?(?:oficial\s+)?(?:do|da)\s+/i,"")
  .replace(/^(?:os?\s+)?dados\s+(?:do|da)\s+/i,"")
  .replace(/^(?:do|da)\s+munic[ií]pio\s+(?:de|do|da)\s+/i,"")
  .trim();
 if(referenceTopic)topic=(referenceTopic+" "+topic).trim();
 let query=entity&&uniqueFields.length
  ? [entity,...uniqueFields,agency].filter(Boolean).join(" ").replace(/\s+/g," ").trim()
  : (referenceTopic?terms(topic).join(" "):topic);
 if(!query)query=raw;
 const searchQueries=[];
 if(entity&&uniqueFields.length){
  for(const field of uniqueFields){
   const base=[entity,field,agency].filter(Boolean).join(" ");
   searchQueries.push(base+(hasIBGE?" site:ibge.gov.br":""));
  }
  if(searchQueries.length<4)searchQueries.push([entity,uniqueFields.join(" "),agency].filter(Boolean).join(" "));
 }else{
  searchQueries.push(topic||query);
 }
  const deduped=[...new Set((referenceTopic?[query]:searchQueries).map(x=>x.replace(/\s+/g," ").trim()).filter(Boolean))].slice(0,4);
 return{
  raw,cleaned,entity,fields:uniqueFields,topic,query,
  searchQueries:deduped.length?deduped:[query],
  searchTerms:terms(query),
  hasIBGE,officialRequested
 };
}
function responseShape(query){
 const q=norm(query);
 if(/\b(compar\w*|diferenca|versus|vs|qual e melhor)\b/.test(q))return"comparison";
 if(/\b(passo a passo|como instalar|como configurar|como fazer|tutorial)\b/.test(q))return"steps";
 if(/\b(top\s*\d+|liste|lista|quais sao|melhores|exemplos)\b/.test(q))return"list";
 if(/\b(linha do tempo|cronologia|quando aconteceu|historia)\b/.test(q))return"timeline";
 if(/\b(resuma|resumo|resumir|em poucas palavras)\b/.test(q))return"summary";
 return"direct_answer";
}

function classifyIntent(question){
 const q=norm(question);
 if(!q)return{intent:"empty",responseMode:"clarify",implicit:false};
 if(/^(oi|ola|bom dia|boa tarde|boa noite|tudo bem|e ai|opa)\b/.test(q))
  return{intent:"social",responseMode:"converse",implicit:false};
 if(/\b(me incomoda|nao gostei|ficou ruim|esta errado|ta errado|bugou|deu problema|isso e frustrante|isso me irrita|nao era isso)\b/.test(q))
  return{intent:"feedback",responseMode:"acknowledge_and_adjust",implicit:true};
 if(/\b(nao consigo|nao esta funcionando|nao funciona|nao entende|nao esta entendendo|nao reconhece|travou|parou de funcionar|estou com dificuldade|to com dificuldade|tenho dificuldade|esta falhando|ta falhando|nao estou conseguindo)\b/.test(q))
  return{intent:"implicit_help",responseMode:"diagnose_and_help",implicit:true};
 if(/^(por favor\s+)?(corrige|corrija|arruma|arrume|conserta|conserte|remove|remova|tira|retira|adiciona|adicione|cria|crie|implementa|implemente|melhora|melhore|ajusta|ajuste|faz|faca)\b/.test(q)||
  /\b(quero que (?:voce )?|preciso que (?:voce )?|pode (?:me )?(?:ajudar|corrigir|arrumar|remover|adicionar|criar|implementar|ajustar|organizar)|me ajude a |me ajuda a |ajude-me a |preciso de ajuda para )\b/.test(q)||
  /\b(?:pode|poderia|consegue|conseguiria)\s+(?:por favor\s+)?(?:me\s+)?(?:ajudar|corrigir|arrumar|consertar|melhorar|criar|implementar|ajustar|organizar|revisar|explicar|mostrar|dizer|listar|escrever|calcular|comparar|pesquisar|consultar|investigar)\b/.test(q)||
  /\b(?:tem como|seria possivel)\s+(?:voce\s+)?(?:me\s+)?(?:ajudar|corrigir|arrumar|melhorar|criar|implementar|organizar|revisar)\b/.test(q)||
  /\bme\s+(?:diga|mostre|explique|conte|liste|responda|ensine)\b/.test(q))
  return{intent:"explicit_action",responseMode:"execute",implicit:false};
 if(/[?]$/.test(String(question||"").trim())||/^(quem|qual|quais|quando|onde|como|porque|por que|quanto|quantos|quantas|o que|me explica|explique|pode me dizer)\b/.test(q))
  return{intent:"information_request",responseMode:"answer",implicit:false};
 if(/\b(queria|gostaria|seria bom|podia|poderia)\b/.test(q))
  return{intent:"soft_request",responseMode:"infer_and_offer",implicit:true};
 return{intent:"statement",responseMode:"respond_naturally",implicit:false};
}

function shouldSkipAutomaticRetrieval(planResult){
 const conversational=["social","feedback","implicit_help","explicit_action","soft_request"].includes(planResult?.intent);
 return conversational && planResult?.explicit!==true && planResult?.shouldResearch!==true;
}

function buildExecutionPlan({intentInfo,shouldResearch,asksCode,asksFiles,asksMedia,asksDeterministic}){
 let route="conversation";
 if(shouldResearch)route="research";
 else if(intentInfo.intent==="feedback"||intentInfo.intent==="implicit_help")route="diagnostic";
 else if(asksFiles)route="files";
 else if(asksMedia)route="media";
 else if(asksCode)route="code";
 else if(asksDeterministic)route="deterministic";
 else if(intentInfo.intent==="explicit_action")route="tools";

 const stages={
  research:["interpret_request","resolve_context","retrieve_local_knowledge","search_web_when_needed","read_source_pages","audit_evidence","compose_and_verify"],
  diagnostic:["interpret_request","inspect_context","select_local_diagnostic","validate_result","respond"],
  files:["interpret_request","identify_file_operation","use_local_file_tools","confirm_result","respond"],
  media:["interpret_request","inspect_available_local_media_evidence","respect_capability_limits","respond"],
  code:["interpret_request","inspect_project_context","select_file_and_language","implement_minimal_change","run_relevant_tests","report_verified_result"],
  deterministic:["interpret_request","use_deterministic_solver","check_result","respond"],
  tools:["interpret_request","resolve_context","select_local_tool","execute_and_check_result","respond"],
  conversation:["interpret_request","retrieve_relevant_memory","use_own_model_only_if_approved","validate_response","respond"]
 };
 const capabilities={
  research:["local_memory","local_rag","web_search","source_reader","evidence_audit","own_model_if_approved"],
  diagnostic:["conversation_context","local_diagnostics","fallback"],
  files:["local_file_tools","memory","result_confirmation"],
  media:["local_media_evidence","capability_check"],
  code:["project_context","local_code_tools","tests","result_verification"],
  deterministic:["deterministic_solver","result_check"],
  tools:["local_tool_registry","result_confirmation"],
  conversation:["local_memory","own_model_if_approved","deterministic_fallback"]
 };
 return{
  version:1,route,mode:intentInfo.responseMode,
  stages:stages[route],capabilities:capabilities[route],
  requiresEvidence:shouldResearch===true,
  requiresVerification:["research","diagnostic","files","media","code","deterministic","tools"].includes(route),
  confirmBeforeIrreversibleAction:["files","code","tools"].includes(route),
  externalAIAllowed:false
 };
}

function prepareChildResearchPlan(planResult={},topic=""){
 const query=String(topic||planResult?.query||"").trim();
 return{
  ...planResult,
  query,
  facets:[],
  searchQueries:query?[query]:[],
  searchTerms:[],
  fields:[],
  complex:false
 };
}
function plan(question,context={}){
 const raw=String(question||"").trim();
 const intentInfo=classifyIntent(raw);
 const reference=resolveReference(raw,context.history);
 const rawNorm=norm(raw);
 const opinionNorm=rawNorm.replace(/\be bim$/,"e bom");
 const researchStarter=rawNorm==="quero pesquisar uma ideia ajude me a encontrar informacoes confiaveis e explicar o que encontrar";
 const contextualText=reference.resolved?(reference.topic+" "+raw):raw;
 const parsed=extractResearchTopic(raw,reference.resolved?reference.topic:"");
  const query=!reference.resolved&&parsed.cleaned===raw&&!parsed.fields.length?raw:(parsed.query||contextualText);
 const qn=norm(contextualText);
 const weatherLookup=/\b(previsao do tempo|previsao meteorologica|clima|temperatura|temperaturas|chuva|chuvas|alerta meteorologico|alerta de chuva|umidade do ar|velocidade do vento)\b/.test(rawNorm);
  const liveSportsLookup=/\b(ao vivo|placar|jogo de hoje|partida de hoje|proximo jogo|proxima partida|rodada de hoje|resultado do jogo|classificacao atual)\b/.test(rawNorm);
  const current=/\b(hoje|agora|atual|atuais|atualmente|ultima|ultimas|recente|recentes|20\d{2}|preco|precos|cotacao|noticia|noticias|lancamento|versao atual|disponibilidade|estoque|aberto agora|horario atual)\b/.test(rawNorm)||weatherLookup||liveSportsLookup;
 const immediateCurrent=/\b(hoje|agora|aberto agora)\b/.test(rawNorm)||weatherLookup||liveSportsLookup;
 const recentCurrent=/\b(ultima|ultimas|recente|recentes|noticia|noticias|lancamento|lancamentos)\b/.test(rawNorm);
 const volatileCurrent=/\b(preco|precos|cotacao|taxa|juros|selic|estoque|disponibilidade|salario|beneficio)\b/.test(rawNorm);
 const suppliedInterestInputs=/\bjuros (?:simples|compostos)\b/.test(rawNorm)
  && /\bcapital\b/.test(rawNorm)
  && /\d+(?:[.,]\d+)?\s*%/.test(raw)
  && /\b\d+(?:[.,]\d+)?\s*(?:meses?|anos?|per[ií]odos?)\b/i.test(raw);
 const researchForbidden=/\b(?:nao\s+(?:(?:quero|preciso|gostaria|desejo)\s+que\s+(?:voce\s+)?(?:pesquis\w*|procur\w*|busc\w*|consult\w*|investig\w*)|(?:(?:e|eh)\s+)?(?:(?:precisa|necessario|necessaria|quero|queremos|va|vou|vamos|faca|fazer|use|usar|acesse|acessar|consulte|consultar)\s+){0,3}(?:pesquis\w*|procur\w*|busc\w*|consult\w*|investig\w*|a\s+internet|a\s+web))|sem\s+(?:pesquis\w*|procur\w*|busc\w*|consult\w*|investig\w*|internet|web)(?:\s+externa)?|evite\s+(?:pesquisar|buscar|consultar)|(?:so|somente|apenas)\s+com\s+conhecimento\s+geral)\b/.test(rawNorm);
 const explicit=!researchStarter&&!researchForbidden&&/\b(pesquis\w*|procur\w*|busc\w*|fontes|referencias|links|investig\w*|aprofund\w*|verific\w*|confirme|consulte|encontre)\b/.test(rawNorm);
 const researchRequested=/^(?:(?:por favor|bach)\s*[,.:;-]?\s*)?(?:pesquise|busque|procure|investigue|consulte)\b/i.test(rawNorm)||
  /\b(?:quero|preciso|gostaria)\s+que\s+(?:voce\s+)?(?:pesquise|busque|procure|investigue|consulte)\b/.test(rawNorm)||
  /\b(?:quero|preciso|gostaria)\s+(?:de\s+)?(?:pesquisar|investigar|consultar)\b/.test(rawNorm)||
  /\b(?:traga|mostre|liste|encontre|forneca)\s+(?:fontes|referencias|links|documentacao oficial)\b/.test(rawNorm)||
  /\b(?:consulte|verifique|confirme)\s+(?:as?\s+)?(?:fontes|documentos|dados atuais|site oficial)\b/.test(rawNorm);
 const compare=/\b(compar\w*|diferenca|versus|\bvs\b|melhor que)\b/.test(rawNorm);
 const health=/\b(saude|medicamento|remedio|sintoma|tratamento|diagnostico|efeito colateral|dose)\b/.test(qn);
 const legal=/\b(lei|decreto|portaria|regulamento|direito|juridic|processo|multa|imposto|tributo|contrato|licenciamento|ipva|detran|cnh|codigo de transito)\b/.test(qn);
 const finance=/\b(preco|precos|valor|valores|custo|custos|investimento|juros|taxa|cotacao|salario|beneficio)\b/.test(qn);
 const technical=/\b(especificacao|especificacoes|manual|garantia|compatibilidade|versao|requisito tecnico|documentacao oficial)\b/.test(qn);
 const primarySources=health||legal||finance||technical||parsed.hasIBGE||parsed.officialRequested||/\b(oficial|fabricante|governo|ministerio|fonte primaria|documentacao)\b/.test(qn);
 const specificData=parsed.fields.length>0||/\b(ibge|censo|populacao|habitantes|area territorial|densidade demografica|pib municipal|estatisticas municipais|dados demograficos)\b/.test(qn);
 const hasNamedEntity=Boolean(parsed.entity)||/\b(?:sobre|de|do|da|em|no|na|para|foi|fica)\s+[A-ZÁÀÂÃÉÊÍÓÚÂÊÔÃÕÇ][\p{L}'-]+/u.test(raw);
 const entityLookup=hasNamedEntity&&/\b(quem|onde|quando|historia|origem|fundador|fundada|localizacao|localizado|municipio|cidade|empresa|marca|modelo|biografia|capital|idioma|moeda|area|populacao|habitantes|presidente|governador|prefeito|distancia|altura|criador|inventor|sobre|fale|conta|conte|resumo|resuma|carreira|obra|obras)\b/.test(qn);
 const comparisonLookup=compare&&(hasNamedEntity||/\b(iphone|samsung|honda|yamaha|modelo|veiculo|preco|especificacao|lei|plano|servico)\b/.test(qn));
 const mediaOpinion=/\b(filme|filmes|serie|series|seriado|anime|animes)\b/.test(opinionNorm)
  &&/\b(e bom|e boa|vale a pena|vale assistir|recomenda|recomendacao|critica|nota)\b/.test(opinionNorm);
 const mediaOpinionSubject=mediaOpinion?extractMediaOpinionSubject(raw):"";
 const mediaOpinionQuery=mediaOpinionSubject?mediaOpinionSubject+" filme críticas avaliações":raw;
 const locationLookup=hasNamedEntity&&/\b(onde fica|localizacao|endereco|bairro|municipio|cidade|regiao|distancia)\b/.test(qn);
 const followupFact=reference.resolved&&/\b(normal|verdade|verdadeiro|seguro|perigoso|serve|funciona|pode|custa|preco|vale|quanto|qual|quais|onde|quando|porque|por que|resultado|causa|efeito)\b/.test(qn);
 const namedEntityRequest=entityLookup&&["explicit_action","soft_request"].includes(intentInfo.intent);
 const facets=researchStarter?[]:splitQuestion(raw);
 const immediateNeed=immediateCurrent||recentCurrent||volatileCurrent;
 const sensitiveAdvice=health||legal;
 const conversationalIntent=["social","feedback","implicit_help","explicit_action"].includes(intentInfo.intent)&&!(intentInfo.intent==="implicit_help"&&sensitiveAdvice);
 const shouldResearch=!researchStarter&&!researchForbidden&&!suppliedInterestInputs&&(researchRequested||mediaOpinion||namedEntityRequest||(!conversationalIntent&&(current||primarySources||specificData||entityLookup||comparisonLookup||locationLookup||followupFact)));
 const researchReason=researchStarter||researchForbidden||suppliedInterestInputs?null:researchRequested?"pedido_explicito":mediaOpinion?"opiniao_midia":weatherLookup?"previsao_meteorologica":liveSportsLookup?"evento_esportivo_atual":namedEntityRequest?"consulta_entidade":current?"informacao_temporal":primarySources?"fonte_primaria":specificData?"dado_especifico":entityLookup?"consulta_entidade":comparisonLookup?"comparacao_especifica":locationLookup?"consulta_local":followupFact?"continuação_factual":null;
 const freshnessWindowDays=!current?0:(immediateCurrent?1:(recentCurrent?7:(volatileCurrent?30:((legal||technical)?180:365))));
 const complex=facets.length>1||parsed.fields.length>1||terms(query).length>=18||compare;
 const factual=/\b(quem foi|quando|onde|qual|quais|quantos|quantas|quanto|como funciona|o que e|historia de|significa)\b/.test(qn);
 const retrieval=shouldResearch?"web+memory":"memory-first";
 const requestedCrossCheck=/\b(3\s+fontes|tres\s+fontes|fontes?\s+independentes|cruze|cruzamento|confirma[cç][aã]o\s+independente)\b/.test(rawNorm);
 const minimumIndependentDomains=requestedCrossCheck?3:
  (current||primarySources||specificData||comparisonLookup?3:(explicit?2:(shouldResearch?2:1)));
 const requiredEvidence=[];
 const asksCode=/\b(codigo|programacao|programar|script|depurar|debug|compilar|javascript|typescript|python|html|css|sql|terminal|node\.js)\b/.test(rawNorm);
 const asksFiles=/\b(arquivo|arquivos|documento|documentos|pdf|planilha|anexo|pasta|salvar|abrir arquivo|ler arquivo)\b/.test(rawNorm);
 const asksMedia=/\b(audio|video|imagem|foto|midia|transcrever|transcricao|gravacao)\b/.test(rawNorm);
 const fractionComparison=/\b(compare|comparar|maior|menor|ordene|ordem|diferenca|fracao|fracoes)\b/.test(rawNorm)
  &&(raw.match(/-?\d+\s*\/\s*-?\d+/g)||[]).length===2;
 const bareArithmetic=/^[\d\s()+*/^×÷x%,.?-]+$/.test(raw)&&/\d/.test(raw)&&/[+*/^×÷-]/.test(raw);
 const explicitArithmetic=/^\s*(?:resolv\w*|simplifiqu\w*|calcul\w*)\b/.test(rawNorm)
  &&/\d/.test(raw)&&/[+*/^×÷%-]/.test(raw);
 const percentageQuestion=/\b\d+(?:[.,]\d+)?\s*%\s*(?:de|do|da)\s*\d+(?:[.,]\d+)?\b/.test(rawNorm);
 const asksDeterministic=/\b(calcul\w*|resolv\w*|simplifiqu\w*|porcentagem|juros compostos|raiz quadrada|equacao|dias uteis|convert\w*|convers(?:ao|oes)\s+de\s+unidades?)\b/.test(rawNorm)
  ||fractionComparison||bareArithmetic||percentageQuestion||explicitArithmetic;
 const execution=buildExecutionPlan({intentInfo,shouldResearch,asksCode,asksFiles,asksMedia,asksDeterministic});
 if(current)requiredEvidence.push("publication_date_within_"+freshnessWindowDays+"_days");
 if(primarySources)requiredEvidence.push("primary_or_official_sources");
 if(compare)requiredEvidence.push("evidence_for_each_side");
 if(complex)requiredEvidence.push("coverage_of_each_subquestion");
 if(retrieval==="web+memory")requiredEvidence.push("read_pages_not_only_search_snippets");
 if(retrieval==="web+memory")requiredEvidence.push("independent_sources");
 return{
  version:4,
  intent:intentInfo.intent,
  responseMode:intentInfo.responseMode,
  implicitIntent:intentInfo.implicit,
  needsResearchTopic:researchStarter,
  mediaOpinion,
  query:mediaOpinion?mediaOpinionQuery:query,
  topic:mediaOpinion?mediaOpinionSubject:parsed.topic,
  entity:mediaOpinion?mediaOpinionSubject:parsed.entity,
  fields:parsed.fields,
  searchQueries:mediaOpinion?[mediaOpinionQuery]:parsed.searchQueries,
  searchTerms:mediaOpinion?terms(mediaOpinionSubject):parsed.searchTerms,
  referenceResolved:reference.resolved,
  referenceSource:reference.source||null,
  referenceTopic:reference.topic||null,
  facets,
  current,
  freshnessWindowDays,
  immediateNeed,
  explicit,
  researchRequested,
  researchForbidden,
  factual,
  compare,
  complex,
  primarySources,
  specificData,
  hasNamedEntity,
  followupFact,
  shouldResearch,
  researchReason,
  responseShape:responseShape(query),
  retrieval,
  route:execution.route,
  execution,
  mustReadPages:retrieval==="web+memory",
  minimumIndependentDomains,
  requiresCrossCheck:minimumIndependentDomains>=3,
  requiredEvidence,
  maxSubquestions:4,
  createdAt:Date.now()
 };
}

const COMMON_TWO_LEVEL=new Set(["com.br","org.br","gov.br","edu.br","net.br","co.uk","org.uk","ac.uk","com.au","net.au","org.au","co.nz","com.mx","com.ar","co.jp","com.sg"]);
function registeredDomain(url){
 try{
  const host=new URL(url).hostname.toLowerCase().replace(/^www\./,"");
  const parts=host.split(".");
  const suffix=parts.slice(-2).join(".");
  return COMMON_TWO_LEVEL.has(suffix)&&parts.length>=3?parts.slice(-3).join("."):suffix;
 }catch{return"";}
}
function assess(result,planInfo={}){
 const sources=Array.isArray(result?.fontes)?result.fontes:[];
 const read=sources.filter(x=>x?.readStatus==="read"&&x?.evidenceContributed===true);
 const metadata=sources.filter(x=>x?.readStatus==="metadata"&&x?.evidenceContributed===true);
 const snippets=sources.filter(x=>!["read","metadata"].includes(x?.readStatus));
 const domains=new Set(read.map(x=>registeredDomain(x.url)).filter(Boolean));
 const original=result?.conf||"baixa";
 const minimum=Math.max(1,Number(planInfo.minimumIndependentDomains)||2);
 const minimumForHighConfidence=Math.max(3,minimum);
  const requiresFreshDate=planInfo.current===true;
  const freshnessWindowDays=requiresFreshDate?Math.max(1,Number(planInfo.freshnessWindowDays)||365):0;
  const now=Date.now();
  const dayMs=86400000;
  const editorialDates=read.map(source=>{
   const candidates=[source.updatedAt,source.publishedAt].map(value=>Date.parse(value||"")).filter(Number.isFinite);
   return candidates.length?Math.max(...candidates):null;
  });
  const dated=editorialDates.filter(timestamp=>timestamp!==null);
  const dateEvidenceCount=dated.length;
  const freshDateEvidenceCount=dated.filter(timestamp=>
   timestamp<=now+dayMs&&now-timestamp<=freshnessWindowDays*dayMs
  ).length;
  const staleDateEvidenceCount=requiresFreshDate?Math.max(0,dateEvidenceCount-freshDateEvidenceCount):0;
  const minimumDateEvidence=requiresFreshDate?Math.min(2,minimum):0;
  const freshnessSatisfied=!requiresFreshDate||freshDateEvidenceCount>=minimumDateEvidence;
  let confidence="baixa";
  if(read.length>0&&domains.size>=minimumForHighConfidence&&original==="alta"&&freshnessSatisfied)confidence="alta";
  else if(read.length>0&&domains.size>=2&&original!=="baixa")confidence="média";
  const warnings=[];
  if(!read.length)warnings.push("Nenhuma página foi lida e usada como evidência.");
  if(read.length&&domains.size<minimum)warnings.push("A resposta ainda não alcançou o mínimo de "+minimum+" domínio(s) independente(s) exigido para esta consulta.");
  if(snippets.length)warnings.push("Há resultados de busca listados que não foram confirmados por leitura da página.");
  if(metadata.length)warnings.push("Parte das referências contém apenas dados estruturados de API, não leitura integral.");
  if(requiresFreshDate&&dateEvidenceCount<minimumDateEvidence)warnings.push("A pesquisa exige datas de publicação/atualização, mas apenas "+dateEvidenceCount+" página(s) lida(s) informaram essa data nos metadados. A data de acesso não foi usada como substituta.");
  else if(requiresFreshDate&&!freshnessSatisfied)warnings.push("As datas editoriais encontradas estão fora da janela de "+freshnessWindowDays+" dias exigida para esta consulta atual. A data de acesso não substitui a publicação.");
 return{
  confidence,
  sourceCount:sources.length,
  readSourceCount:read.length,
  metadataSourceCount:metadata.length,
  snippetOnlyCount:snippets.length,
  domainCount:domains.size,
  minimumIndependentDomains:minimum,
   freshDateEvidenceCount,
   staleDateEvidenceCount,
   freshnessWindowDays,
  dateEvidenceCount,
  minimumDateEvidence,
   needsCaution:confidence==="baixa"||domains.size<minimum||(requiresFreshDate&&!freshnessSatisfied),
  warnings
 };
}
function shouldPreferVerifiedToolResult(planResult, toolResult) {
 const route=String(planResult?.execution?.route||planResult?.route||"");
 if(route!=="deterministic"||!toolResult||typeof toolResult!=="object")return false;
 const response=String(toolResult.texto||toolResult.text||"").trim();
 const origin=String(toolResult.origem||toolResult.origin||"").trim();
 const trustedOrigins=new Set([
  "🔢 cálculo local",
  "💰 finanças",
  "🔬 fórmulas de física",
  "📏 conversão de unidades"
 ]);
 return Boolean(response)&&trustedOrigins.has(origin);
}

function trace(planResult,audit){
 try{
  const key="bach_cognitive_traces_v1";
  const old=JSON.parse(sessionStorage.getItem(key)||"[]");
  old.push({
   at:Date.now(),query:String(planResult?.query||"").slice(0,180),
   retrieval:planResult?.retrieval||"memory-first",
   complex:planResult?.complex===true,subquestions:planResult?.facets?.length||0,
   confidence:audit?.confidence||null,readSources:audit?.readSourceCount||0,
   snippetOnly:audit?.snippetOnlyCount||0,domains:audit?.domainCount||0
  });
  sessionStorage.setItem(key,JSON.stringify(old.slice(-40)));
 }catch{}
}
function stats(){
 try{
  const rows=JSON.parse(sessionStorage.getItem("bach_cognitive_traces_v1")||"[]");
  return{runs:rows.length,last:rows.at(-1)||null};
 }catch{return{runs:0,last:null};}
}
export const AgenteCognitivo={plan,prepareChildResearchPlan,classifyIntent,shouldSkipAutomaticRetrieval,shouldPreferVerifiedToolResult,resolveReference,splitQuestion,extractResearchTopic,assess,trace,stats};
