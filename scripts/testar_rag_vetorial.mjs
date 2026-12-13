import { strict as assert } from "node:assert";
import { BACHKnowledge } from "../rag.js";
const data={schema_version:2,algorithm:"bm25-hash-vector-v1",vectorizer:"word-char-ngram-fnv1a-tfidf-v1",document_count:2,average_length:3,k1:1.5,b:.75,
 document_frequency:{fotossíntese:1,plantas:1,clorofila:1,motor:1,proprio:1},vector_document_frequency:{},documents:[
 {text:"A fotossíntese acontece nas plantas e envolve clorofila.",terms:["fotossíntese","acontece","plantas","envolve","clorofila"],length:5,source_id:"BIO",source_title:"Biologia",source_author:"Teste",source_license:"CC0",path:"bio.txt",chunk:0},
 {text:"O motor próprio usa camadas neurais.",terms:["motor","proprio","usa","camadas","neurais"],length:5,source_id:"AI",source_title:"IA",source_author:"Teste",source_license:"CC0",path:"ai.txt",chunk:0}
 ]};
const vectors=data.documents.map(d=>BACHKnowledge.queryVector(d.text,{...data,vector_document_frequency:{}}));
data.documents.forEach((d,i)=>d.vector=Object.fromEntries(vectors[i]));
const result=BACHKnowledge.searchIndex(data,"fotossintese plantas",{limit:2});
assert.equal(result[0].source.id,"BIO");assert.ok(result[0].vectorScore>0);assert.ok(result[0].lexicalScore>=0);
assert.deepEqual(BACHKnowledge.searchIndex(data,"de e a"),[],"stopwords sozinhas não devem recuperar documentos");
assert.equal(BACHKnowledge.vectorFeatures("").size,0);
const legacy={schema_version:1,algorithm:"bm25-local-v1",document_count:1,average_length:2,document_frequency:{teste:1},documents:[{text:"teste legado",terms:["teste","legado"],length:2,source_id:"OLD",source_title:"Legado",source_author:"Teste",source_license:"CC0",path:"old.txt",chunk:0}]};
assert.equal(BACHKnowledge.searchIndex(legacy,"teste")[0].source.id,"OLD");
console.log("BACHKnowledge: busca híbrida vetorial, variações ortográficas e compatibilidade v1 aprovadas.");
