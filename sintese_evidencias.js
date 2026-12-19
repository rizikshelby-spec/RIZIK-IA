/* BACH AI — síntese de evidências entre documentos.
 * Compara somente trechos de páginas realmente lidas. Não trata snippets como prova,
 * não escolhe automaticamente qual fonte está correta e preserva o trecho extraído.
 */

const STOPWORDS = new Set((
  "a o as os um uma uns umas de do da dos das em no na nos nas por para com sem que e eh se ao aos "
  +"mais menos como mas foi ser ou ja tambem seu sua seus suas isso isto este esta esse essa sao tem ha foram sobre entre "
  +"ate quando muito muitos muita muitas nao sim me te lhe eu tu ele ela nos vos eles elas meu minha meus minhas "
  +"pode podem poder poderia podia deveria devo deve devemos posso pelo pela pelos pelas era eram sera serao cada outro outra "
  +"outros outras qual quais onde quem quanto quantos quantas porque pq mesmo voce vc voces entao seria fazer faz faco vai vou "
  +"vao vamos vem vim vir ter tinha passa passe manda mande mandar mando uns umas alguem alguma algum quero preciso gostaria "
  +"fale fala conte diga diz pesquisa pesquisar pesquise procure procura buscar busque explica explicar explique resume resumir "
  +"aprofunde aprofundar link links site sites url urls fonte fontes pagina paginas documento documentos trecho trechos afirma "
  +"afirma que informa informa que segundo conforme fonte relata mostra apresenta diz aponta indica"
).split(/\s+/));

const METRICS = [
  ["capacidade", /\b(capacidade|armazenamento|memoria interna)\b/],
  ["autonomia", /\b(autonomia|duracao|tempo de uso)\b/],
  ["consumo", /\b(consumo|gasto|eficiencia energetica)\b/],
  ["preco", /\b(preco|valor|custo|custa)\b/],
  ["peso", /\b(peso|massa)\b/],
  ["potencia", /\b(potencia)\b/],
  ["velocidade", /\b(velocidade|rapidez)\b/],
  ["cilindrada", /\b(cilindrada|cilindradas)\b/],
  ["temperatura", /\b(temperatura|calor|frio)\b/],
  ["tensao", /\b(tensao|voltagem)\b/],
  ["frequencia", /\b(frequencia|taxa de atualizacao)\b/],
  ["resolucao", /\b(resolucao|pixels?)\b/],
  ["prazo", /\b(prazo|duracao do contrato|periodo)\b/],
  ["idade", /\b(idade|anos de idade)\b/],
  ["quantidade", /\b(quantidade|numero de|total de)\b/]
];

const UNITS = new Map([
  ["mah","mAh"],["ah","Ah"],["kwh","kWh"],["wh","Wh"],
  ["km/h","km/h"],["kmh","km/h"],["km","km"],["m","m"],
  ["cm","cm"],["mm","mm"],["kg","kg"],["g","g"],["mg","mg"],
  ["cm³","cm3"],["cm3","cm3"],["cc","cm3"],
  ["%","%"],["r$","BRL"],["brl","BRL"],["w","W"],["kw","kW"],
  ["gb","GB"],["tb","TB"],["mb","MB"],["mp","MP"],
  ["°c","C"],["ºc","C"],["c","C"],["horas","h"],["hora","h"],
  ["h","h"],["dias","d"],["dia","d"],["meses","mes"],["mes","mes"],
  ["anos","ano"],["ano","ano"]
]);

const RELATIONS = [
  {key:"posse",positive:/\b(possui|tem|inclui|contem|oferece|conta com)\b/,negative:/\b(nao possui|nao tem|nao inclui|nao contem|nao oferece|nao conta com|sem)\b/},
  {key:"suporte",positive:/\b(suporta|compatível|compativel|disponivel|disponível)\b/,negative:/\b(nao suporta|incompativel|incompatível|indisponivel|indisponível)\b/},
  {key:"autorizacao",positive:/\b(aprovado|autorizado|permitido|liberado)\b/,negative:/\b(reprovado|nao aprovado|nao autorizado|proibido|bloqueado)\b/},
  {key:"existencia",positive:/\b(existe|presente|encontrado|detectado)\b/,negative:/\b(nao existe|ausente|nao encontrado|nao detectado)\b/}
];

const normalizar = value => String(value||"").normalize("NFD")
  .replace(/[\u0300-\u036f]/g,"").toLowerCase();

function tokenizar(text){
  return new Set(normalizar(text).match(/[a-z0-9]+/g)?.filter(word=>
    word.length>=3 && !STOPWORDS.has(word) && !/^\d+$/.test(word)
  )||[]);
}

function jaccard(left,right){
  if(!left.size||!right.size)return 0;
  let shared=0;
  for(const item of left)if(right.has(item))shared++;
  return shared/(left.size+right.size-shared||1);
}

function dominioRegistravel(url){
  try{
    const labels=new URL(url).hostname.toLowerCase().replace(/^www\./,"").split(".");
    if(labels.length<=2)return labels.join(".");
    const suffix=labels.slice(-2).join(".");
    const compound=new Set(["com.br","org.br","gov.br","edu.br","net.br","co.uk","org.uk","ac.uk","com.au","net.au","org.au","co.nz","com.mx","com.ar","com.tr","co.jp","co.in"]);
    return compound.has(suffix)?labels.slice(-3).join("."):suffix;
  }catch{return "";}
}

function parseNumber(raw){
  let value=String(raw||"").trim();
  const comma=value.lastIndexOf(",");
  const dot=value.lastIndexOf(".");
  if(comma>=0&&dot>=0){
    value=comma>dot
      ?value.replace(/\\./g,"").replace(",",".")
      :value.replace(/,/g,"");
  }else if(comma>=0){
    value=/^-?\\d{1,3}(?:,\\d{3})+$/.test(value)?value.replace(/,/g,""):value.replace(",",".");
  }else if(dot>=0&&/^-?\\d{1,3}(?:\\.\\d{3})+$/.test(value)){
    value=value.replace(/\\./g,"");
  }
  const parsed=Number(value);
  return Number.isFinite(parsed)?parsed:null;
}

function extrairMetricas(text){
  const source=String(text||"");
  const re=/(R\$\s*)?(-?(?:\d{1,3}(?:\.\d{3})+|\d+)(?:[,.]\d+)?)\s*(mAh|Ah|kWh|Wh|km\/h|kmh|km|cm³|cm3|cc|mm|cm|kg|mg|g|%|kW|W|TB|GB|MB|MP|°C|ºC|horas?|h|dias?|d|meses?|anos?|BRL)?/gi;
  const facts=[];
  for(const match of source.matchAll(re)){
    const unitRaw=match[3]|| (match[1]?"R$":"");
    if(!unitRaw)continue;
    const unit=UNITS.get(unitRaw.toLowerCase())||UNITS.get(unitRaw)||unitRaw;
    const value=parseNumber(match[2]);
    if(value===null)continue;
    const before=normalizar(source.slice(Math.max(0,match.index-100),match.index));
    const metricMatches=METRICS.map(([key,pattern])=>({key,index:before.search(pattern)}))
      .filter(item=>item.index>=0).sort((a,b)=>b.index-a.index);
    const metric=metricMatches[0]?.key||"unidade:"+unit;
    facts.push({metric,unit,value,raw:match[0].trim()});
  }
  return facts;
}

function polaridade(text){
  const value=normalizar(text);
  const states=[];
  for(const relation of RELATIONS){
    const negative=relation.negative.test(value);
    const positive=relation.positive.test(value)&&!negative;
    if(negative||positive)states.push({key:relation.key,value:negative?-1:1});
  }
  return states;
}

function prepararRegistros(entries){
  return (Array.isArray(entries)?entries:[]).map((entry,index)=>{
    const source=entry?.source&&typeof entry.source==="object"?entry.source:entry||{};
    const url=String(source.url||entry?.url||"");
    const readStatus=source.readStatus||entry?.readStatus||"";
    const evidenceContributed=source.evidenceContributed===true||entry?.evidenceContributed===true;
    return {
      id:"E"+(index+1),
      text:String(entry?.text||entry?.claim||"").trim(),
      excerpt:String(entry?.excerpt||entry?.rawText||entry?.text||entry?.claim||"").trim(),
      sourceTitle:String(source.title||source.titulo||entry?.sourceTitle||"Fonte sem título").trim(),
      url,
      domain:dominioRegistravel(url)||String(source.domain||source.dominio||entry?.domain||"").trim(),
      readStatus,
      evidenceContributed,
      method:String(source.method||entry?.method||""),
      publishedAt:source.publishedAt||entry?.publishedAt||null,
      updatedAt:source.updatedAt||entry?.updatedAt||null,
      truncated:source.truncated===true||entry?.truncated===true,
      terms:tokenizar(entry?.text||entry?.claim||""),
      metrics:extrairMetricas(entry?.text||entry?.claim||""),
      polarity:polaridade(entry?.text||entry?.claim||"")
    };
  }).filter(item=>
    item.text.length>=24 && item.excerpt.length>=24 &&
    /^https?:\/\//i.test(item.url) &&
    item.readStatus==="read" && item.evidenceContributed===true &&
    item.domain
  );
}

function avaliarPar(left,right){
  const overlap=jaccard(left.terms,right.terms);
  if(overlap<0.30)return null;
  const conflicts=[];
  for(const a of left.metrics){
    for(const b of right.metrics){
      if(a.metric===b.metric&&a.unit===b.unit&&Math.abs(a.value-b.value)>Math.max(0.000001,Math.abs(a.value)*0.000001)){
        conflicts.push({kind:"different_numeric_value",metric:a.metric,unit:a.unit,left:a.raw,right:b.raw});
      }
    }
  }
  for(const a of left.polarity){
    const b=right.polarity.find(item=>item.key===a.key);
    if(b&&a.value!==b.value)conflicts.push({kind:"opposite_statement",relation:a.key});
  }
  if(conflicts.length)return {kind:"possible_conflict",overlap,conflicts};
  if(overlap>=0.58)return {kind:"corroborating",overlap,conflicts:[]};
  return {kind:"related_unconfirmed",overlap,conflicts:[]};
}

function componentes(records){
  const visited=new Set(),groups=[];
  for(let i=0;i<records.length;i++){
    if(visited.has(i))continue;
    const queue=[i],indices=[];
    visited.add(i);
    while(queue.length){
      const current=queue.shift();
      indices.push(current);
      for(let j=0;j<records.length;j++){
        if(visited.has(j))continue;
        if(avaliarPar(records[current],records[j])){
          visited.add(j);queue.push(j);
        }
      }
    }
    groups.push(indices.map(index=>records[index]));
  }
  return groups;
}

function sintetizar(grupo){
  const domains=[...new Set(grupo.map(item=>item.domain))];
  const pairs=[];
  for(let i=0;i<grupo.length;i++){
    for(let j=i+1;j<grupo.length;j++){
      const comparison=avaliarPar(grupo[i],grupo[j]);
      if(comparison)pairs.push({left:grupo[i],right:grupo[j],...comparison});
    }
  }
  const conflicts=pairs.filter(pair=>pair.kind==="possible_conflict");
  const corroborating=pairs.filter(pair=>
    pair.kind==="corroborating" && pair.left.domain!==pair.right.domain
  );
  let status="related_unconfirmed";
  if(conflicts.length)status="possible_conflict";
  else if(corroborating.length)status="corroborated";
  else if(domains.length===1)status="single_publisher";
  return {
    id:"S"+(sintetizar.sequence++),
    status,
    statement:grupo[0].text,
    independentDomains:domains.length,
    sourceCount:grupo.length,
    passages:grupo.slice(0,4).map(item=>({
      exactExcerpt:item.excerpt,
      sourceTitle:item.sourceTitle,
      url:item.url,
      domain:item.domain,
      method:item.method,
      publishedAt:item.publishedAt,
      updatedAt:item.updatedAt,
      truncated:item.truncated
    })),
    conflicts:conflicts.flatMap(pair=>pair.conflicts.map(conflict=>({
      ...conflict,
      firstSource:pair.left.sourceTitle,
      firstUrl:pair.left.url,
      firstExcerpt:pair.left.excerpt,
      secondSource:pair.right.sourceTitle,
      secondUrl:pair.right.url,
      secondExcerpt:pair.right.excerpt
    })))
  };
}
sintetizar.sequence=1;

function analisar(entries,options={}){
  sintetizar.sequence=1;
  const all=Array.isArray(options.allSources)?options.allSources:[];
  const records=prepararRegistros(entries);
  const groups=componentes(records).map(sintetizar);
  const corroboratedCount=groups.filter(group=>group.status==="corroborated").length;
  const conflictCount=groups.filter(group=>group.status==="possible_conflict").length;
  const singleSourceCount=groups.filter(group=>group.status==="single_publisher").length;
  const relatedCount=groups.filter(group=>group.status==="related_unconfirmed").length;
  const snippetOnlyCount=all.filter(source=>
    source?.readStatus==="search_result"||!source?.readStatus
  ).length;
  const unreadCount=all.filter(source=>
    source?.readStatus&&source.readStatus!=="metadata"&&
    source.readStatus!=="search_result"&&
    (source.readStatus!=="read"||source.evidenceContributed!==true)
  ).length;
  const metadataOnlyCount=all.filter(source=>source?.readStatus==="metadata").length;
  return {
    version:1,
    evidenceCount:records.length,
    groupCount:groups.length,
    corroboratedCount,
    conflictCount,
    singleSourceCount,
    relatedCount,
    excluded:{snippetOnlyCount,unreadCount,metadataOnlyCount},
    groups
  };
}

function format(summary,options={}){
  if(!summary||typeof summary!=="object"||!Array.isArray(summary.groups)||!summary.groups.length)return "";
  const maxGroups=Math.max(1,Math.min(10,Number(options.maxGroups)||7));
  const lines=["\n\n**🧾 Cruzamento de evidências entre documentos**"];
  lines.push(
    "Afirmações rastreadas: "+summary.evidenceCount+
    " · corroboradas em fontes independentes: "+summary.corroboratedCount+
    " · divergências possíveis: "+summary.conflictCount+
    " · sem confirmação independente: "+(summary.singleSourceCount+summary.relatedCount)+"."
  );
  for(const group of summary.groups.slice(0,maxGroups)){
    const label=group.status==="corroborated"
      ?"**Corroborada em "+group.independentDomains+" domínios independentes**"
      :group.status==="possible_conflict"
      ?"**Divergência possível — não resolvida**"
      :group.status==="single_publisher"
      ?"**Fonte única — sem confirmação independente**"
      :"**Assunto relacionado — confirmação insuficiente**";
    lines.push("\n"+group.id+" · "+label);
    lines.push("Afirmação: "+group.statement);
    for(const passage of group.passages){
      lines.push("> "+passage.exactExcerpt);
      lines.push("Fonte: ["+passage.sourceTitle+"]("+passage.url+") · "+passage.domain);
    }
    for(const conflict of group.conflicts||[]){
      const description=conflict.kind==="different_numeric_value"
        ?"Valores diferentes para "+conflict.metric+" ("+conflict.left+" versus "+conflict.right+")."
        :"As fontes usam afirmações de polaridade oposta para "+conflict.relation+".";
      lines.push("_"+description+" As duas versões foram preservadas; nenhuma foi escolhida automaticamente._");
    }
  }
  if(summary.groupCount>maxGroups)lines.push("_Há mais "+(summary.groupCount-maxGroups)+" grupos de afirmações; foram omitidos desta síntese resumida._");
  if(summary.excluded?.snippetOnlyCount||summary.excluded?.unreadCount||summary.excluded?.metadataOnlyCount){
    lines.push(
      "_Fora do cruzamento: "+summary.excluded.snippetOnlyCount+" resultado(s) sem leitura, "+
      summary.excluded.unreadCount+" página(s) sem leitura útil e "+
      summary.excluded.metadataOnlyCount+" fonte(s) apenas com metadados de API._"
    );
  }
  lines.push("_“Corroborada” significa semelhança textual forte em domínios distintos, não prova definitiva de verdade. Trechos divergentes permanecem explícitos para revisão._");
  return lines.join("\n");
}

export const SinteseEvidencias={analisar,format,tokenizar,jaccard,dominioRegistravel};
