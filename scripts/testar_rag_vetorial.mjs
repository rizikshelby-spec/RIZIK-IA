import { strict as assert } from "node:assert";
import { BACHKnowledge } from "../rag.js";
const data={schema_version:2,algorithm:"bm25-hash-vector-v1",vectorizer:"word-char-ngram-fnv1a-tfidf-v1",document_count:2,average_length:3,k1:1.5,b:.75,
 document_frequency:{fotossíntese:1,plantas:1,clorofila:1,motor:1,proprio:1},vector_document_frequency:{},documents:[
 {text:"A fotossíntese acontece nas plantas e envolve clorofila.",terms:["fotossíntese","acontece","plantas","envolve","clorofila"],length:5,source_id:"BIO",source_title:"Biologia",source_author:"Teste",source_license:"CC0",path:"bio.txt",chunk:0},
 {text:"O motor próprio usa camadas neurais.",terms:["motor","proprio","usa","camadas","neurais"],length:5,source_id:"AI",source_title:"IA",source_author:"Teste",source_license:"CC0",path:"ai.txt",chunk:0}
 ]};
data.documents.push({
 text:"Plantas aparecem em paisagens naturais e em narrativas literárias.",
 terms:["plantas","aparecem","paisagens","naturais","narrativas","literárias"],
 length:6,source_id:"GENERIC-PLANTS",source_title:"Texto geral sobre paisagens",source_author:"Teste",
 source_license:"CC0",path:"generic-plants.txt",chunk:0
});
data.document_count=3;
data.document_frequency.plantas=2;
assert.equal(BACHKnowledge.normalizeTerm("fotossíntese"),"fotossintese","correspondência lexical precisa ignorar acentuação");
const vectors=data.documents.map(d=>BACHKnowledge.queryVector(d.text,{...data,vector_document_frequency:{}}));
data.documents.forEach((d,i)=>d.vector=Object.fromEntries(vectors[i]));
const result=BACHKnowledge.searchIndex(data,"fotossintese plantas",{limit:2});
assert.equal(result[0].source.id,"BIO");assert.ok(result[0].vectorScore>0);assert.ok(result[0].lexicalScore>=0);
assert.equal(result[0].semanticCorpusScan,false,
 "consulta com cobertura lexical suficiente não deve varrer todos os embeddings");
assert.ok(result[0].retrievalCandidatesScored<result[0].indexDocuments,
 "a busca lexical deve pontuar somente documentos candidatos");
assert.deepEqual(result.map(hit=>hit.source.id),["BIO"],
 "um documento que só compartilha a palavra genérica 'plantas' não pode ser anexado a uma consulta sobre fotossíntese");
assert.equal(result[0].exactMatchCount,2);
assert.equal(result[0].exactMatchRatio,1);
const repeated=BACHKnowledge.searchIndex(data,"fotossintese plantas",{limit:2});
assert.deepEqual(repeated.map(x=>x.source.id),result.map(x=>x.source.id),"índice pré-computado deve preservar a ordem dos resultados");
assert.equal(BACHKnowledge.searchIndex(data,"motor proprio",{limit:1})[0].source.id,"AI","postings BM25 devem recuperar o documento correto");

const multiTermIndex={
 schema_version:1,algorithm:"bm25-local-v1",document_count:2,average_length:3,k1:1.5,b:.75,
 document_frequency:{cores:2,pigmentos:1,luz:2,energia:1,calor:1},
 documents:[
  {text:"Cores pigmentos e luz explicam a energia visual.",terms:["cores","pigmentos","luz","energia"],length:4,source_id:"CORES-OK",source_title:"Cores e luz",path:"cores.txt",chunk:0},
  {text:"Cores e luz em um exemplo genérico.",terms:["cores","luz"],length:2,source_id:"CORES-PARCIAL",source_title:"Texto genérico",path:"generico.txt",chunk:0}
 ]
};
const multiTerm=BACHKnowledge.searchIndex(multiTermIndex,"cores pigmentos luz energia calor",{limit:5});
assert.deepEqual(multiTerm.map(hit=>hit.source.id),["CORES-OK"],
 "consultas com cinco termos devem exigir ao menos metade dos termos distintivos no próprio trecho");

assert.deepEqual(BACHKnowledge.searchIndex(data,"de e a"),[],"stopwords sozinhas não devem recuperar documentos");
assert.equal(BACHKnowledge.vectorFeatures("").size,0);
const legacy={schema_version:1,algorithm:"bm25-local-v1",document_count:1,average_length:2,document_frequency:{teste:1},documents:[{text:"teste legado",terms:["teste","legado"],length:2,source_id:"OLD",source_title:"Legado",source_author:"Teste",source_license:"CC0",path:"old.txt",chunk:0}]};
assert.equal(BACHKnowledge.searchIndex(legacy,"teste")[0].source.id,"OLD");
console.log("BACHKnowledge: busca híbrida vetorial, variações ortográficas e compatibilidade v1 aprovadas.");

const neuralModel={algorithm:"bach-skipgram-negative-sampling-v1",dimension:2,vocabulary:["<pad>","<unk>","fotossíntese","plantas","motor"],vectors:[[0,0],[0,0],[1,0],[.9,.1],[0,1]]};
const neuralIndex={schema_version:3,algorithm:"bm25-neural-hash-hybrid-v1",vectorizer:"word-char-ngram-fnv1a-tfidf-v1",document_count:2,average_length:2,k1:1.5,b:.75,
 embedding_model:neuralModel,document_frequency:{plantas:1,motor:1},vector_document_frequency:{},
 documents:[
  {text:"A fotossíntese nas plantas.",terms:["fotossíntese","plantas"],length:2,vector:{},neural_vector:[.99,.1],source_id:"BIO",source_title:"Biologia",source_author:"Teste",source_license:"CC0",path:"bio.txt",chunk:0},
  {text:"O motor elétrico.",terms:["motor","elétrico"],length:2,vector:{},neural_vector:[0,1],source_id:"MOT",source_title:"Motor",source_author:"Teste",source_license:"CC0",path:"motor.txt",chunk:0}
 ]};
const neuralResult=BACHKnowledge.searchIndex(neuralIndex,"plantas",{limit:2});
assert.equal(neuralResult[0].source.id,"BIO");
assert.ok(neuralResult[0].neuralScore>0);

const semanticOnlyIndex=structuredClone(neuralIndex);
semanticOnlyIndex.documents=[{
 text:"Plantas verdes absorvem luz e crescem com energia solar.",
 terms:["plantas","verdes","absorvem","luz","crescem","energia","solar"],
 length:7,vector:{},neural_vector:[.99,.1],source_id:"BIO-SEMANTIC",
 source_title:"Biologia",source_author:"Teste",source_license:"CC0",path:"plantas.txt",chunk:0
}];
semanticOnlyIndex.document_count=1;
semanticOnlyIndex.average_length=7;
semanticOnlyIndex.document_frequency={plantas:1,verdes:1,absorvem:1,luz:1,crescem:1,energia:1,solar:1};
const semanticOnlyResult=BACHKnowledge.searchIndex(semanticOnlyIndex,"fotossíntese",{limit:2});
assert.equal(semanticOnlyResult[0]?.source.id,"BIO-SEMANTIC","a busca neural deve recuperar paráfrase sem coincidência literal");
assert.equal(semanticOnlyResult[0]?.semanticOnly,true);
assert.equal(semanticOnlyResult[0]?.exactMatchCount,0);
assert.ok(semanticOnlyResult[0]?.neuralScore>.9);
const unrelatedSemanticIndex=structuredClone(semanticOnlyIndex);
unrelatedSemanticIndex.documents[0].neural_vector=[0,1];
assert.deepEqual(BACHKnowledge.searchIndex(unrelatedSemanticIndex,"fotossíntese",{limit:2}),[],
 "um candidato sem termo literal e sem similaridade neural forte deve continuar excluído");
assert.equal(BACHKnowledge.neuralQueryVector("palavra-desconhecida",neuralModel),null);
// Regressão da rota semântica: "clorofila" não aparece no trecho recuperado,
// mas seu embedding é próximo do conceito descrito. O texto genérico ortogonal
// não pode entrar apenas por existir no mesmo índice.
const semanticModel={
 algorithm:"bach-skipgram-negative-sampling-v1",dimension:2,
 vocabulary:["<pad>","<unk>","fotossíntese","plantas","motor","clorofila"],
 vectors:[[0,0],[0,0],[1,0],[.9,.1],[0,1],[.98,.05]]
};
const semanticIndex={
 schema_version:3,algorithm:"bm25-neural-hash-hybrid-v1",
 vectorizer:"word-char-ngram-fnv1a-tfidf-v1",document_count:4,average_length:5,k1:1.5,b:.75,
 embedding_model:semanticModel,document_frequency:{processo:1,biologico:1,conversao:1,pigmentos:1,paisagens:1},
 vector_document_frequency:{},
 documents:[
  {text:"Processo biológico de conversão energética por pigmentos vegetais.",terms:["processo","biologico","conversao","energetica","pigmentos","vegetais"],length:6,vector:{},neural_vector:[0.998,0.047],source_id:"BIO-SEM",source_title:"Biologia",path:"bio-sem.txt",chunk:0},
  {text:"Plantas aparecem em jardins, paisagens e ambientes urbanos.",terms:["plantas","jardins","paisagens","ambientes","urbanos"],length:5,vector:{},neural_vector:[0.08,0.20],source_id:"GENERIC",source_title:"Texto genérico",path:"generic.txt",chunk:0},
  {text:"O motor elétrico transforma energia em movimento.",terms:["motor","eletrico","transforma","energia","movimento"],length:5,vector:{},neural_vector:[0,1],source_id:"MOTOR",source_title:"Motor",path:"motor.txt",chunk:0},
  {text:"Texto geral sobre assuntos variados sem relação específica com a pergunta.",terms:["texto","geral","assuntos","variados","relacao","especifica","pergunta"],length:7,vector:{},neural_vector:[.74,.67],source_id:"GENERIC-CLOSE",source_title:"Texto geral genérico",path:"general.txt",chunk:0}
 ]
};
const semanticOnly=BACHKnowledge.searchIndex(semanticIndex,"clorofila",{limit:5});
assert.equal(semanticOnly[0]?.source.id,"BIO-SEM","a recuperação semântica deve encontrar um trecho sem correspondência lexical literal");
assert.equal(semanticOnly[0]?.retrievalMode,"semantic","a origem semântica precisa ser identificável");
assert.equal(semanticOnly[0]?.semanticCorpusScan,true,
 "consulta sem correspondência lexical precisa continuar podendo percorrer a rota semântica");
assert.equal(semanticOnly[0]?.retrievalCandidatesScored,semanticOnly[0]?.indexDocuments);
assert.equal(semanticOnly[0]?.exactMatchCount,0,"o resultado semântico não pode fingir correspondência lexical");
assert.ok(!semanticOnly.some(hit=>["GENERIC","GENERIC-CLOSE"].includes(hit.source.id)),
 "documentos genéricos ou distratores quase alinhados abaixo do limiar não podem contaminar a resposta");
assert.ok(semanticOnly[0].neuralScore>=0.80,"recuperação semântica isolada exige similaridade neural forte");
const semanticMulti=BACHKnowledge.searchIndex(semanticIndex,"clorofila fotossintese",{limit:5});
assert.equal(semanticMulti[0]?.source.id,"BIO-SEM","a rota semântica deve suportar mais de um conceito conhecido");
assert.equal(semanticMulti[0]?.retrievalMode,"semantic");
assert.equal(semanticMulti[0]?.exactMatchCount,0,
 "uma paráfrase de dois conceitos deve continuar identificada como semântica, não como correspondência lexical");
const allUnknownSemantic=BACHKnowledge.searchIndex(semanticIndex,"biofisica fotonica eletromagnetismo",{limit:5});
assert.deepEqual(allUnknownSemantic,[],
 "consulta sem termos presentes no vocabulário neural deve abster-se de inferir relação");
const lowCoverageSemantic=BACHKnowledge.searchIndex(semanticIndex,"clorofila fotonica",{limit:5});
assert.deepEqual(lowCoverageSemantic,[],
 "um termo conhecido e um termo desconhecido não atingem a cobertura mínima de vocabulário");
const coverageOverride=BACHKnowledge.searchIndex(semanticIndex,"clorofila fotossintese",{limit:5,minNeuralQueryCoverage:0.9});
assert.equal(coverageOverride[0]?.source.id,"BIO-SEM",
 "o limite de cobertura pode ser elevado sem bloquear uma consulta totalmente conhecida");
const noSemanticIndex={...semanticIndex,schema_version:1,embedding_model:undefined};
assert.deepEqual(BACHKnowledge.searchIndex(noSemanticIndex,"clorofila",{limit:5}),[],
 "índice lexical legado sem embeddings não pode fingir recuperação semântica");
assert.equal(neuralResult[0]?.retrievalMode,"hybrid",
 "índice com embedding deve identificar busca lexical acompanhada de evidência neural como híbrida");
assert.ok(neuralResult[0]?.exactMatchCount>0&&neuralResult[0]?.neuralScore>0,
 "resultado híbrido deve expor correspondência lexical e similaridade neural");
assert.deepEqual(BACHKnowledge.searchIndex(semanticIndex,"clorofila termo-desconhecido palavra-ausente",{limit:5}),[],
 "cobertura insuficiente do vocabulário neural deve impedir recuperação semântica especulativa");
assert.deepEqual(BACHKnowledge.searchIndex(semanticIndex,"clorofila fotossintese termo-desconhecido palavra-ausente",{limit:5}),[],
 "dois termos conhecidos em uma consulta longa não bastam quando a cobertura fica abaixo de 75%");
const strictSemantic=BACHKnowledge.searchIndex(semanticIndex,"clorofila",{limit:5,minNeuralScore:1.0});
assert.deepEqual(strictSemantic,[],"o limiar semântico configurável precisa ser respeitado");
assert.deepEqual(BACHKnowledge.neuralQueryVector("fotossintese",semanticModel),BACHKnowledge.neuralQueryVector("fotossíntese",semanticModel),
 "a normalização ortográfica deve ser idêntica na indexação e na consulta");
console.log("BACHKnowledge: rota semântica sem sobreposição lexical, cobertura do vocabulário e rejeição de ruído aprovadas."); 
console.log("BACHKnowledge: embeddings neurais treinados integrados ao índice v3 aprovados.");

// Distratores semanticamente próximos, mas abaixo do limiar, não podem competir com a evidência correta.
const semanticDistractors=structuredClone(semanticIndex);
semanticDistractors.documents=[
 {text:"Descrição botânica geral de jardins e paisagens.",terms:["descricao","botanica","geral","jardins","paisagens"],length:5,vector:{},neural_vector:[0.60,0.60],source_id:"DIST-GENERIC",source_title:"Texto genérico botânico",path:"generic-botany.txt",chunk:0},
 {text:"Processo biológico de conversão energética por pigmentos vegetais.",terms:["processo","biologico","conversao","energetica","pigmentos","vegetais"],length:6,vector:{},neural_vector:[0.998,0.047],source_id:"BIO-SEM",source_title:"Biologia",path:"bio-sem.txt",chunk:0},
 {text:"O motor elétrico transforma energia em movimento.",terms:["motor","eletrico","transforma","energia","movimento"],length:5,vector:{},neural_vector:[0,1],source_id:"MOTOR",source_title:"Motor",path:"motor.txt",chunk:0}
];
semanticDistractors.document_count=3;
const distractorResults=BACHKnowledge.searchIndex(semanticDistractors,"clorofila",{limit:5});
assert.equal(distractorResults[0]?.source.id,"BIO-SEM","a fonte correta deve superar um distractor botânico genérico");
assert.ok(!distractorResults.some(hit=>hit.source.id==="DIST-GENERIC"),"distractor abaixo do limiar deve ser excluído");
const weakOnly=structuredClone(semanticDistractors);
weakOnly.documents=weakOnly.documents.filter(doc=>doc.source_id==="DIST-GENERIC");
weakOnly.document_count=1;
assert.deepEqual(BACHKnowledge.searchIndex(weakOnly,"clorofila",{limit:5}),[],
 "quando só existe um distractor abaixo do limiar, o RAG deve se abster");
const coverageDiagnostic=BACHKnowledge.semanticQueryStats(
 "clorofila fotossintese desconhecida termoaleatorio",semanticModel
);
assert.deepEqual(coverageDiagnostic.queryTerms,["clorofila","fotossintese","desconhecida","termoaleatorio"]);
assert.equal(coverageDiagnostic.knownTerms,2,"somente os dois termos presentes no vocabulário podem contribuir para a cobertura");
assert.equal(coverageDiagnostic.coverage,0.5,"a cobertura real desta consulta deve ser 2/4");
assert.deepEqual(BACHKnowledge.searchIndex(semanticDistractors,"clorofila fotossintese desconhecida termoaleatorio",{limit:5}),[],
 "cobertura de 2/4 termos conhecidos não pode gerar recuperação especulativa");
const relaxedIndex={...semanticDistractors,retrieval_config:{min_neural_query_coverage:0.50,min_neural_score:0.10}};
assert.deepEqual(BACHKnowledge.searchIndex(relaxedIndex,"clorofila fotossintese desconhecida termoaleatorio",{limit:5}),[],
 "configuração antiga permissiva não pode reduzir os pisos de cobertura e similaridade");
assert.deepEqual(BACHKnowledge.searchIndex(semanticDistractors,"clorofila fotossintese desconhecida termoaleatorio",{limit:5,minNeuralQueryCoverage:0.50,minNeuralScore:0.10}),[],
 "opções por chamada também não podem afrouxar os pisos de segurança");
const lowScoreOverride=BACHKnowledge.searchIndex(semanticDistractors,"clorofila",{limit:5,minNeuralScore:0.10});
assert.ok(!lowScoreOverride.some(hit=>hit.source.id==="DIST-GENERIC"),
 "similaridade moderada não deve entrar mesmo quando a opção solicita um limiar baixo");
assert.deepEqual(BACHKnowledge.searchIndex(semanticDistractors,"termo-inventado-sem-vetor",{limit:5}),[],
 "termo fora do vocabulário neural deve resultar em abstenção");

const savedDocument=globalThis.document;
const savedFetch=globalThis.fetch;
globalThis.document={baseURI:"https://bach.test/"};
const validFixture=structuredClone(neuralIndex);
globalThis.fetch=async()=>({ok:true,json:async()=>validFixture});
BACHKnowledge.clearCache();
const loaded=await BACHKnowledge.load({reload:true});
assert.equal(loaded.schema_version,3,"índice neural válido deve carregar");
for(const mutate of [
 data=>{data.embedding_model.dimension=3;},
 data=>{data.embedding_model.vectors[2][0]=Number.NaN;},
 data=>{data.documents[0].neural_vector=[1,2,3];},
 data=>{data.embedding_model.vocabulary[2]=data.embedding_model.vocabulary[3];}
]){
 const invalid=structuredClone(neuralIndex);mutate(invalid);
 globalThis.fetch=async()=>({ok:true,json:async()=>invalid});
 BACHKnowledge.clearCache();
 await assert.rejects(BACHKnowledge.load({reload:true}),/Formato do índice RAG incompatível ou embeddings com dimensões inválidas/);
}
globalThis.document=savedDocument;
globalThis.fetch=savedFetch;
BACHKnowledge.clearCache();
console.log("BACHKnowledge: integridade do schema v3, dimensões, vetores finitos e vocabulário único aprovados.");

const compactModel={algorithm:"bach-skipgram-negative-sampling-v1",dimension:2,encoding:"int8-base64",scale:127,
 vocabulary:["<pad>","<unk>","fotossíntese","plantas","motor"],
 vectors_base64:Buffer.from([0,0,0,0,127,0,114,13,0,127]).toString("base64")};
const compactIndex={schema_version:4,algorithm:"bm25-neural-compact-v1",vectorizer:"word-char-ngram-fnv1a-tfidf-v1",
 document_count:2,average_length:2,k1:1.5,b:.75,embedding_model:compactModel,
 document_frequency:{plantas:1,motor:1},vector_document_frequency:{},
 documents:[
  {text:"A fotossíntese nas plantas.",terms:["fotossíntese","plantas"],length:2,vector:{},neural_vector:[126,13],source_id:"BIO",source_title:"Biologia",source_author:"Teste",source_license:"CC0",path:"bio.txt",chunk:0},
  {text:"O motor elétrico.",terms:["motor","elétrico"],length:2,vector:{},neural_vector:[0,127],source_id:"MOT",source_title:"Motor",source_author:"Teste",source_license:"CC0",path:"motor.txt",chunk:0}
 ]};
assert.equal(BACHKnowledge.neuralQueryVector("plantas",compactModel).length,2);
const compactResult=BACHKnowledge.searchIndex(compactIndex,"plantas",{limit:2});
assert.equal(compactResult[0].source.id,"BIO");
assert.ok(compactResult[0].neuralScore>0);
const compactLoaded=structuredClone(compactIndex);
globalThis.document={baseURI:"https://bach.test/"};
globalThis.fetch=async()=>({ok:true,json:async()=>compactLoaded});
BACHKnowledge.clearCache();
assert.equal((await BACHKnowledge.load({reload:true})).schema_version,4);
const brokenCompact=structuredClone(compactIndex);brokenCompact.embedding_model.vectors_base64="AA==";
globalThis.fetch=async()=>({ok:true,json:async()=>brokenCompact});
BACHKnowledge.clearCache();
await assert.rejects(BACHKnowledge.load({reload:true}),/Matriz compacta de embeddings inválida/);
const malformedV4Cases=[
 data=>{data.vector_document_frequency=[];},
 data=>{data.document_frequency={bad:-1};},
 data=>{data.documents[0].vector={bad:NaN};},
 data=>{data.documents[0].terms="não-array";},
];
for(const mutate of malformedV4Cases){
 const invalid=structuredClone(compactIndex);mutate(invalid);
 globalThis.fetch=async()=>({ok:true,json:async()=>invalid});
 BACHKnowledge.clearCache();
 await assert.rejects(BACHKnowledge.load({reload:true}),/Formato do índice RAG incompatível/);
}
const splitEntityIndex={schema_version:1,algorithm:"bm25-local-v1",document_count:3,average_length:2,k1:1.5,b:0.75,
 document_frequency:{rubiao:2,personagem:1,sofia:1,outro:1,texto:1},
 documents:[
  {text:"Rubião é personagem do romance.",terms:["rubiao","personagem","romance"],length:3,source_id:"PG-55682",source_title:"Quincas Borba",source_author:"Machado de Assis",path:"quincas-borba.txt",chunk:0},
  {text:"Sophia aparece em outro trecho.",terms:["sophia","aparece","trecho"],length:3,source_id:"PG-55682",source_title:"Quincas Borba",source_author:"Machado de Assis",path:"quincas-borba.txt",chunk:1},
  {text:"Rubião é citado em outro texto.",terms:["rubiao","citado","outro","texto"],length:4,source_id:"OUTRO",source_title:"Outro",path:"outro.txt",chunk:0}
 ]};
const splitEntityResults=BACHKnowledge.searchIndex(splitEntityIndex,"Rubião e Sofia",{limit:5});
assert.equal(splitEntityResults[0].source.id,"PG-55682","a fonte que cobre os termos em vários trechos deve subir no ranking");
assert.equal(splitEntityResults[0].sourceMatchCoverage,1,"a cobertura da fonte deve agregar os trechos");
assert.deepEqual([...new Set(splitEntityResults.flatMap(hit=>hit.matchedTerms))].sort(),["rubiao","sofia"],"a busca deve tratar ph/f como variação ortográfica e contar o termo canônico da consulta");
assert.ok(splitEntityResults.some(hit=>hit.source.chunk===0)&&splitEntityResults.some(hit=>hit.source.chunk===1),"os trechos de evidência devem continuar separados");

const privateLibrary={schema_version:1,algorithm:"bm25-local-v1",document_count:1,average_length:4,k1:1.5,b:0.75,
 document_frequency:{bach:1,projeto:1,biblioteca:1},
 documents:[{text:"Biblioteca privada do projeto BACH.",terms:["biblioteca","privada","projeto","bach"],length:4,
  source_id:"BACH-LOCAL-001",source_title:"Nota própria da BACH",source_author:"Rizik",source_license:"",
  path:"biblioteca/conteudo/nota.md",chunk:0,project:"BACH AI",status:"active",tags:["projeto"],library_scope:"private-local"}]};
globalThis.document={baseURI:"https://bach.test/"};
const defaultFetches=[];
globalThis.fetch=async(url,options={})=>{
 defaultFetches.push({url:String(url),cache:options.cache});
 return{ok:true,body:null,json:async()=>compactIndex};
};
BACHKnowledge.clearCache();
const defaultResults=await BACHKnowledge.search("plantas",{
 limit:2,indexUrl:"https://bach.test/rag/index.json.gz?v=cache-policy"
});
assert.ok(defaultResults.length>0,"busca pública deve recuperar resultados sem biblioteca privada");
assert.equal(defaultFetches.length,1,"busca padrão deve realizar só uma requisição ao índice público");
assert.match(defaultFetches[0].url,/index\.json\.gz/);
assert.equal(defaultFetches[0].cache,"default",
 "índice gzip versionado deve poder usar o cache HTTP do navegador");
globalThis.fetch=async url=>({ok:true,json:async()=>String(url).includes("biblioteca-propria")?privateLibrary:compactIndex});
BACHKnowledge.clearCache();
const mergedResults=await BACHKnowledge.search("BACH projeto",{limit:5,indexUrl:"https://bach.test/rag/public.json",privateIndexUrl:"https://bach.test/rag/biblioteca-propria.json"});
assert.equal(mergedResults[0].source.libraryScope,"private-local","a busca deve incluir a biblioteca própria local");
assert.equal(mergedResults[0].source.id,"BACH-LOCAL-001");
console.log("BACHKnowledge: cobertura agregada por fonte e mesclagem da biblioteca privada aprovadas.");
globalThis.document=savedDocument;
globalThis.fetch=savedFetch;
BACHKnowledge.clearCache();
console.log("BACHKnowledge: RAG v4 int8 compacto, decodificação e integridade aprovados.");

if(typeof CompressionStream==="function"&&typeof DecompressionStream==="function"){
 globalThis.document={baseURI:"https://bach.test/"};
 const compressed= new Blob([JSON.stringify(compactIndex)]).stream().pipeThrough(new CompressionStream("gzip"));
 globalThis.fetch=async()=>new Response(compressed,{status:200});
 BACHKnowledge.clearCache();
 const gzLoaded=await BACHKnowledge.load({reload:true,indexUrl:"https://bach.test/rag/index.json.gz?v=1"});
 assert.equal(gzLoaded.schema_version,4,"índice gzip deve ser descompactado no navegador");
 console.log("BACHKnowledge: carregamento gzip validado.");
}

const compressedBytes=new Blob([JSON.stringify(compactIndex)]).stream().pipeThrough(new CompressionStream("gzip"));
globalThis.fetch=async()=>new Response(compressedBytes);
BACHKnowledge.clearCache();
const gzipLoaded=await BACHKnowledge.load({reload:true});
assert.equal(gzipLoaded.schema_version,4,"índice gzip deve ser descompactado e validado");
assert.equal(new URL("./rag/index.json.gz?v=1",document.baseURI).pathname,"/rag/index.json.gz");

