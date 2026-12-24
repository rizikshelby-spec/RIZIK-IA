import { strict as assert } from "node:assert";
import { BACHCognition } from "../bach_cognition.js";

assert.equal(
 BACHCognition.buildExperimentalPrompt("  O que é cache?  "),
 "Usuário:\nO que é cache?\nBACH:\n",
 "a inferência experimental precisa usar exatamente o formato visto no pré-treino, SFT e benchmark"
);
assert.deepEqual(
 BACHCognition.buildExperimentalPromptSegments("  O que é cache?  "),
 ["Usuário:\n","O que é cache?\n","BACH:\n"]
);
assert.equal(BACHCognition.buildExperimentalPrompt(""),null);
assert.equal(BACHCognition.buildExperimentalPrompt("x".repeat(421)),null);


const evidence={
 passages:[
  {id:"E1",text:"O aparelho tem bateria de 5.000 mAh.",title:"Ficha A",domain:"fabricante-a.com",url:"https://fabricante-a.com/ficha"},
  {id:"E2",text:"O aparelho tem bateria de 5.200 mAh.",title:"Ficha B",domain:"fabricante-b.org",url:"https://fabricante-b.org/ficha"}
 ],
 agreements:[],
 contradictions:[{evidence:["E1","E2"],kind:"numeric_value_mismatch",valueA:"5.000 mAh",valueB:"5.200 mAh",reason:"valores divergentes"}],
 singleSource:[]
};
const researchPrompt=BACHCognition.buildPrompt("Qual é a capacidade da bateria?",[],[], "", "", evidence);
assert.match(researchPrompt,/\[E1\] TRECHO LITERAL/);
assert.match(researchPrompt,/\[E2\] TRECHO LITERAL/);
assert.match(researchPrompt,/Conflitos detectados entre fontes/);
assert.match(researchPrompt,/não escolha um lado/i);
assert.match(researchPrompt,/5.000 mAh/);
assert.match(researchPrompt,/5.200 mAh/);

const validDraft=BACHCognition.validateEvidenceCitations(
 "As fontes divergem sobre a capacidade. [E1] A primeira informa 5.000 mAh. [E1] A segunda informa 5.200 mAh. [E2]",
 evidence
);
assert.equal(validDraft.valid,true);
assert.equal(validDraft.citationCount,2);
assert.equal(BACHCognition.validateEvidenceCitations("A capacidade é de 5.000 mAh.",evidence).reason,"missing_citations");
assert.equal(BACHCognition.validateEvidenceCitations("A capacidade é de 5.000 mAh. [E9]",evidence).reason,"unknown_citations");
assert.equal(BACHCognition.validateEvidenceCitations(
 "A capacidade é de 5.000 mAh. [E1] A segunda informa 5.200 mAh. [E2]",evidence
).reason,"unacknowledged_contradictions");
assert.equal(BACHCognition.validateEvidenceCitations(
 "A capacidade é de 5.000 mAh. [E1] Outra informação importante sem citação que passa de cinquenta e cinco caracteres e deve ser rejeitada.",evidence
).reason,"uncited_factual_segments");

const auditedBullet=BACHCognition.auditResponse("• A bateria possui 4.500 mAh. [E1]",evidence);
assert.equal(auditedBullet.status,"unsupported");
assert.equal(auditedBullet.abstain,true,"a integração deve bloquear números que não aparecem no trecho citado");
const auditedUncited=BACHCognition.auditResponse(
 "A bateria possui 5.000 mAh. [E1]\nA tela possui taxa de atualização de 144 Hz.",evidence
);
assert.equal(auditedUncited.uncitedSegments.length,1,"afirmações sem citação precisam ser sinalizadas");

const historyPrompt=BACHCognition.buildPrompt("Pergunta atual?",[],[
 {type:"user",text:"Oi"},
 {type:"assistant",text:"Olá, em que posso ajudar?"}
 ]);
const historySegments=BACHCognition.buildPromptSegments(historyPrompt);
assert.equal(historySegments.map(part=>typeof part==="string"?part:part.text).join(""),historyPrompt,
 "segmentos de prompt devem reconstruir exatamente o texto original");
assert.ok(historySegments.includes("Usuário:\n")&&historySegments.includes("BACH:\n"),
 "marcadores de turno devem ser segmentos independentes");
assert.ok(historySegments.some(part=>typeof part==="object"&&part.appendEos===true&&part.text==="Olá, em que posso ajudar?\n"),
 "respostas anteriores da BACH devem receber EOS após o newline");

const experimentalHistorySegments=BACHCognition.buildExperimentalPromptSegments(
 "Qual era o nome dele?","",[
  {type:"user",text:"Meu projeto se chama BACH AI."},
  {type:"bot",text:"Entendi, vamos falar da BACH AI."},
  {type:"user",text:"Qual era o nome dele?"}
 ]
);
const experimentalHistoryText=experimentalHistorySegments
 .map(part=>typeof part==="string"?part:part.text).join("");
assert.match(experimentalHistoryText,/Meu projeto se chama BACH AI/);
assert.match(experimentalHistoryText,/Entendi, vamos falar da BACH AI/);
assert.equal(experimentalHistoryText.endsWith("Usuário:\nQual era o nome dele?\nBACH:\n"),true);
assert.ok(experimentalHistorySegments.some(part=>typeof part==="object"&&part.appendEos===true),
 "respostas anteriores da BACH precisam preservar o EOS do formato de treino");

const memory="Episódio: decidimos manter o motor próprio da BACH.";
const prompt=BACHCognition.buildPrompt("O que é fotossíntese?",[
 {text:"Plantas usam luz para produzir energia química.",source:{title:"Biologia",author:"Autoria",license:"CC-BY-4.0",path:"bio.txt",id:"S1",chunk:0}}
],[{type:"user",text:"Olá"}],memory,"Legenda local: um cachorro no parque; objeto detectado: cachorro.");
assert.ok(prompt.endsWith("Usuário:\nO que é fotossíntese?\nBACH:\n"),"o prompt precisa terminar com os marcadores usados no fine-tuning");
assert.match(prompt,/Plantas usam luz/);
assert.match(prompt,/não invente fatos/i);
assert.match(prompt,/Histórico recente/);
assert.match(prompt,/Episódio: decidimos manter o motor próprio/);
assert.match(prompt,/Legenda local: um cachorro no parque/);
assert.match(prompt,/pode conter erros/);

const operationalPlan={
 shouldResearch:true,
 responseMode:"answer",
 execution:{
  route:"research",mode:"answer",
  stages:["interpret_request","read_source_pages","audit_evidence","compose_and_verify"],
  capabilities:["local_rag","web_search","source_reader","evidence_audit"],
  requiresVerification:true,
  confirmBeforeIrreversibleAction:false,
  externalAIAllowed:false
 }
};
const plannedPrompt=BACHCognition.buildPrompt("Pesquise a informação atual.",[],[],"","",null,null,operationalPlan);
assert.match(plannedPrompt,/Plano operacional resumido da BACH/);
assert.match(plannedPrompt,/Rota selecionada: research/);
assert.match(plannedPrompt,/Etapas: interpret_request -> read_source_pages -> audit_evidence -> compose_and_verify/);
assert.match(plannedPrompt,/IA externa permitida: não/);
assert.match(plannedPrompt,/Não declare que uma ferramenta foi executada/);
assert.match(plannedPrompt,/Formato de resposta: direct_answer/);
assert.match(plannedPrompt,/Verificação do resultado: obrigatória/);
assert.match(plannedPrompt,/Confirmar antes de ação irreversível: não/);

const codePlanPrompt=BACHCognition.buildPrompt("Crie uma interface de cadastro.",[],[],"","",null,null,{
 responseShape:"steps",
 execution:{route:"code",mode:"execute",stages:["inspect_project_context","implement_minimal_change","run_relevant_tests"],capabilities:["project_context","local_code_tools","tests"],requiresVerification:true,confirmBeforeIrreversibleAction:false}
});
assert.match(codePlanPrompt,/HTML semântico/);
assert.match(codePlanPrompt,/navegação por teclado/);
assert.match(codePlanPrompt,/layout responsivo/);
assert.match(codePlanPrompt,/Preserve o framework e a estrutura já existentes/);

const irreversiblePrompt=BACHCognition.buildPrompt("Apague um arquivo.",[],[],"","",null,null,{
 responseShape:"direct_answer",
 execution:{route:"tools",mode:"execute",stages:["confirm_before_irreversible_action"],capabilities:["local_tool_registry"],requiresVerification:true,confirmBeforeIrreversibleAction:true}
});
assert.match(irreversiblePrompt,/Não exclua, sobrescreva, publique nem mova recursos sem autorização explícita/);


assert.equal(BACHCognition.isMediaQuestion("O que foi dito nesse áudio?", "audio"),true,"perguntas sobre áudio devem chegar ao aviso seguro de transcrição indisponível");
assert.equal(BACHCognition.isMediaQuestion("Qual é o assunto desse áudio?", "audio"),true,"perguntas referenciais sobre o áudio devem ser reconhecidas");
assert.equal(BACHCognition.isMediaQuestion("Qual é o assunto principal?", "audio"),false,"uma pergunta sem referência ao áudio não deve ser desviada");
assert.equal(BACHCognition.isMediaQuestion("Qual é a capital da França?", "audio"),false,"uma pergunta independente não deve ser confundida com o áudio");
assert.equal(BACHCognition.isMediaQuestion("Descreva essa imagem", "imagem"),true,"perguntas referenciais devem recuperar a evidência visual");
assert.equal(BACHCognition.isMediaQuestion("Quais objetos aparecem na foto?", "imagem"),true,"perguntas sobre objetos devem recuperar a detecção visual");
assert.equal(BACHCognition.isMediaQuestion("Qual é a capital da França?", "imagem"),false,"perguntas independentes não devem ser desviadas para a imagem");
assert.equal(BACHCognition.isMediaQuestion("Imagine que você encontrou um objeto desconhecido e formule três hipóteses.", "arquivo"),false,"um arquivo de texto anterior não pode capturar uma pergunta abstrata sobre objetos");
assert.equal(BACHCognition.isMediaQuestion("Como identificaria o objeto problemático usando observações e testes?", "arquivo"),false,"palavras visuais isoladas não devem desviar perguntas para a leitura de um arquivo de texto");
assert.equal(BACHCognition.isMediaQuestion("Explique o conteúdo deste arquivo.", "arquivo"),false,"arquivos de texto não são evidência visual e devem seguir o fluxo de documentos");
assert.equal(BACHCognition.isMediaQuestion("O que tem aqui?", "imagem"),true,"referências demonstrativas continuam válidas quando existe imagem atual");
assert.equal(BACHCognition.isMediaQuestion("x".repeat(501), "audio"),false,"perguntas excessivamente longas não devem entrar no roteador de mídia");

assert.equal(BACHCognition.isInstructionTunedManifest({
 architecture:"BACHGPT-byte-bpe-decoder-v1",
 trained_from_scratch:true
}),false,"checkpoint-base não pode ser tratado como chat ajustado");
assert.equal(BACHCognition.isInstructionTunedManifest({
 architecture:"BACHGPT-byte-bpe-chat-v1",
 initialized_from_pretrained:true,
 training_objective:"assistant-only next-token loss"
}),false,"fine-tuning sem gate e revisão humana não pode entrar no chat");
assert.equal(BACHCognition.isInstructionTunedManifest({
 architecture:"BACHGPT-byte-bpe-chat-v2",
 base_architecture:"BACHGPT-byte-bpe-decoder-v2",
 tokenizer_type:"byte-bpe-v2",
 eos_token_id:1024,
 vocab_size:1025,
 initialized_from_pretrained:true,
 trained_from_scratch:false,
 base_checkpoint_sha256:"a".repeat(64),
 base_tokenizer_sha256:"b".repeat(64),
 dataset_sha256:"c".repeat(64),
 training_objective:"assistant-only next-token loss with explicit EOS target",
 export_verified:true,
 export_verification:{status:"passed"},
 quality_gate:{passed:true},
 human_review:{approved:true}
}),true,"somente modelo exportado, aprovado no gate e revisado pode entrar no chat");

const noModel=await BACHCognition.respond("teste",{llm:{hasModel:()=>false,loadModel:async()=>null}});
assert.equal(noModel,null,"a geração deve continuar bloqueada sem modelo conversacional aprovado");

assert.equal(BACHCognition.isCoherentOutput("Oi! Tudo bem? Posso ajudar com isso."),true,
 "respostas curtas e naturais em português devem passar pela barreira");
assert.equal(BACHCognition.isCoherentOutput("jogo ".repeat(20)),false,
 "loops de uma palavra devem ser bloqueados");
assert.equal(BACHCognition.isCoherentOutput("A história 180250 180250250 180250 180250250 180250."),false,
 "sequências numéricas repetitivas devem ser bloqueadas");
assert.equal(BACHCognition.isCoherentOutput("//////////////////////// ###########"),false,
 "saídas dominadas por símbolos devem ser bloqueadas");
assert.equal(BACHCognition.isCoherentOutput([
 "anel","Cas","Drama Tor","INa Mor","I","A tal","O am","Bunn"
].join("\n")),false,
 "respostas multilinha dominadas por palavras soltas devem ser descartadas");
assert.equal(BACHCognition.isCoherentOutput("const resposta = 42;\nreturn resposta;"),true,
 "código não deve ser rejeitado pelo filtro de prosa");

// Recuperação e memória continuam úteis sem carregar o modelo do chat.
const searchKnowledge=async()=>[
 {score:.99,exactMatchRatio:1,sourceMatchCoverage:1,retrievalMode:"lexical",text:"A recuperação local é definida como a consulta de documentos aprovados no projeto BACH.",source:{id:"GOOD",title:"Documento aprovado",author:"Equipe",path:"docs/projeto.md"}},
 {score:.99,exactMatchRatio:.2,sourceMatchCoverage:.2,retrievalMode:"lexical",text:"Trecho genérico que não responde à pergunta.",source:{id:"NOISE",title:"Texto genérico",path:"generic.md"}},
 {score:.99,exactMatchRatio:0,sourceMatchCoverage:0,retrievalMode:"semantic",neuralScore:.82,text:"A composição local usa evidências relevantes para organizar a resposta.",source:{id:"SEM",title:"Fonte semântica",path:"semantic.md"}}
];
const localFallback=await BACHCognition.retrieve("Como funciona o projeto BACH?",{limit:3,searchKnowledge});
assert.ok(localFallback?.retrievalOnly,"a recuperação local deve funcionar sem o Transformer conversacional");
assert.match(localFallback.text,/Documento aprovado/);
assert.match(localFallback.text,/Fonte semântica/);
assert.doesNotMatch(localFallback.text,/Texto genérico|NOISE/,"resultados de baixa cobertura não podem contaminar o fallback");

// Em nomes próprios que aparecem em chunks adjacentes da mesma obra, um trecho
// pode cobrir metade da consulta; a cobertura agregada por fonte mantém a exigência
// de que a fonte completa cubra os dois termos distintivos.
const characterPassage=await BACHCognition.retrieve("Bentinho e Capitu?",{
 searchKnowledge:async()=>[
  {score:.91,exactMatchRatio:.5,sourceMatchCoverage:1,retrievalMode:"lexical",
   exactMatchCount:1,matchedTerms:["capitu"],text:"O narrador constrói uma narrativa ambígua: o leitor ora duvide, ora acredite na inocência de Capitu.",
   source:{id:"PG-55752",title:"Dom Casmurro",path:"literatura/dom-casmurro.txt"}}
 ]
});
assert.ok(characterPassage?.text,"passagem com metade da consulta e cobertura de fonte integral deve ser aproveitada");
assert.match(characterPassage.text,/Capitu/);
const weakCharacterPassage=await BACHCognition.retrieve("Bentinho e Capitu?",{
 searchKnowledge:async()=>[{
  score:.91,exactMatchRatio:.5,sourceMatchCoverage:.5,retrievalMode:"lexical",
  exactMatchCount:1,matchedTerms:["capitu"],text:"Capitu aparece como personagem de Dom Casmurro.",
  source:{id:"PG-55752",title:"Dom Casmurro",path:"literatura/dom-casmurro.txt"}
 }]
});
assert.equal(weakCharacterPassage,null,
 "um chunk parcial sem cobertura integral da fonte não pode entrar no fallback");
const borderlineCharacterPassage=await BACHCognition.retrieve("Bentinho e Capitu?",{
 searchKnowledge:async()=>[{
  score:.91,exactMatchRatio:.75,sourceMatchCoverage:.70,retrievalMode:"lexical",
  exactMatchCount:1,matchedTerms:["capitu"],text:"Capitu aparece como personagem de Dom Casmurro.",
  source:{id:"PG-55752",title:"Dom Casmurro",path:"literatura/dom-casmurro.txt"}
 }]
});
assert.equal(borderlineCharacterPassage,null,
 "cobertura de fonte abaixo de 0,75 não deve passar pelo fallback lexical");

let memoryBuildCalls=0;
const memoryFallback=await BACHCognition.retrieve("Onde paramos no projeto BACH?",{
 searchKnowledge:async()=>[],
 getMemoryContext:()=>{
  memoryBuildCalls++;
  return "Episódios anteriores relevantes (memória local):\n1. [decision · BACH AI] Decidimos preservar a main e validar o RAG antes de integrar.";
 }
});
assert.equal(memoryBuildCalls,1,"pergunta de continuidade deve consultar a memória uma vez");
assert.ok(memoryFallback?.memoryUsed,"memória episódica pertinente deve funcionar sem geração neural");
assert.match(memoryFallback.text,/preservar a main/);

// Pergunta factual coberta por RAG forte não deve pagar o custo de construir memória.
let unnecessaryMemoryCalls=0;
const factualFallback=await BACHCognition.retrieve("O que é fotossíntese?",{
 searchKnowledge:async()=>[{
  score:.95,exactMatchRatio:1,sourceMatchCoverage:1,retrievalMode:"lexical",
  text:"A fotossíntese converte energia luminosa em energia química nas plantas.",
  source:{id:"BIO-LOCAL",title:"Biologia",path:"docs/biologia.md"}
 }],
 getMemoryContext:()=>{unnecessaryMemoryCalls++;return "Episódios anteriores relevantes: decisão antiga.";}
});
assert.ok(factualFallback?.text,"pergunta factual com evidência forte deve receber resposta");
assert.equal(factualFallback.memoryUsed,false,"memória não deve ser anexada à resposta factual sem intenção de continuidade");
assert.equal(unnecessaryMemoryCalls,0,"memória não deve ser construída quando RAG já resolveu pergunta factual");
assert.equal(await BACHCognition.retrieve("Explique um assunto sem relação com a BACH.",{
 searchKnowledge:async()=>[]
}),null,"sem evidência forte nem memória pertinente o sistema deve se abster");
let generated=false,memoryRequested=false;
const baseModel=await BACHCognition.respond("Crie um código",{
 llm:{
  hasModel:()=>true,
  loadModel:async()=>({architecture:"BACHGPT-byte-bpe-decoder-v1",trained_from_scratch:true}),
  generate:async()=>{generated=true;return "texto incoerente";}
 },
 getMemoryContext:()=>{memoryRequested=true;return "memória que não deve ser carregada"; }
});
assert.equal(baseModel,null,"checkpoint-base deve ficar fora da conversa");
assert.equal(generated,false,"o modelo-base não deve gerar resposta ao usuário");
assert.equal(memoryRequested,false,"memória contextual não deve ser construída quando o gate do modelo reprova");

// Integração controlada: quando status, manifesto, hash, gate e revisão humana
// aprovam, o cérebro recebe o ledger web e só devolve síntese com citações válidas.
const previousWindow=globalThis.window;
const previousFetch=globalThis.fetch;
globalThis.window={location:{href:"https://bach.test/index.html"}};
let missingStatusCalls=0;
globalThis.fetch=async input=>{
 if(String(input).includes("status.json")){
  missingStatusCalls++;
  return new Response("",{status:404});
 }
 return new Response("",{status:404});
};
BACHCognition.clearPublishedStatusCache();
assert.equal(await BACHCognition.prepare(),false,"status 404 deve manter o modelo conversacional indisponível");
assert.equal(await BACHCognition.prepare(),false,"status negativo em cache continua bloqueando o modelo");
assert.equal(missingStatusCalls,1,"status 404 não deve ser consultado novamente a cada mensagem");
let modelLoadAttempts=0;
const unavailableModel=await BACHCognition.respond("teste",{
 llm:{hasModel:()=>true,loadModel:async()=>{modelLoadAttempts++;return{};},generate:async()=>"não deve gerar"}
});
assert.equal(unavailableModel,null,"sem status publicado, o fallback local deve continuar ativo");
assert.equal(modelLoadAttempts,0,"a ausência do status não deve disparar carregamento do modelo");
globalThis.fetch=async input=>{
 if(String(input).includes("status.json")){
  return new Response(JSON.stringify({published:true,model_onnx_sha256:"abc123"}),{status:200,headers:{"content-type":"application/json"}});
 }
 return new Response("",{status:404});
};
BACHCognition.clearPublishedStatusCache();
const approvedManifest={
 architecture:"BACHGPT-byte-bpe-chat-v2",
 base_architecture:"BACHGPT-byte-bpe-decoder-v2",
 tokenizer_type:"byte-bpe-v2",
 eos_token_id:1024,
 vocab_size:1025,
 initialized_from_pretrained:true,
 trained_from_scratch:false,
 base_checkpoint_sha256:"a".repeat(64),
 base_tokenizer_sha256:"b".repeat(64),
 dataset_sha256:"c".repeat(64),
 training_objective:"assistant-only next-token loss with explicit EOS target",
 export_verified:true,
 export_verification:{status:"passed"},
 quality_gate:{passed:true},
 human_review:{approved:true},
 onnx_sha256:"abc123"
};
let bridgePrompt="";
const bridge=await BACHCognition.respond("Compare os dados das fontes",{
 llm:{
  hasModel:()=>true,
  loadModel:async()=>approvedManifest,
  generate:async prompt=>{
   bridgePrompt=prompt;
   return "As fontes divergem sobre a capacidade. [E1] A primeira ficha informa 5.000 mAh. [E1] A segunda ficha informa 5.200 mAh. [E2]";
  }
 },
 evidence,
 researchMode:true,
 requireKnowledgeIndex:false
});
assert.ok(bridge?.text,"com modelo aprovado, a ponte cognitiva deve retornar a síntese validada");
assert.match(bridgePrompt,/TRECHO LITERAL/);
assert.match(bridge.text,/Trechos exatos e origem de cada evidência/);
assert.equal(bridge.evidenceAudit.valid,true);
const incoherentApproved=await BACHCognition.respond("Responda em português.",{
 llm:{
  hasModel:()=>true,
  loadModel:async()=>approvedManifest,
  generate:async()=>"resposta ".repeat(30)
 },
 requireKnowledgeIndex:false
});
assert.equal(incoherentApproved,null,
 "até um runtime publicado deve descartar uma geração claramente repetitiva");
const rejectedDraft=await BACHCognition.respond("Compare os dados das fontes",{
 llm:{
  hasModel:()=>true,
  loadModel:async()=>approvedManifest,
  generate:async()=>"A capacidade é 5.000 mAh e a outra fonte está errada."
 },
 evidence,
 researchMode:true,
 requireKnowledgeIndex:false
});
assert.equal(rejectedDraft,null,"rascunho sem citações e sem reconhecer conflito deve cair no fallback determinístico");

const truncatedDraft = await BACHCognition.respond("Analise o conteúdo completo sem omitir etapas.",{
 llm:{
  hasModel:()=>true,
  loadModel:async()=>approvedManifest,
  generate:async(prompt,options)=>{
   options.onMetrics?.({promptTruncated:true,omittedPromptTokens:37});
   return "Resposta provisória baseada em entrada incompleta.";
  }
 },
 requireKnowledgeIndex:false
});
assert.equal(truncatedDraft.promptTruncated,true,
 "o orquestrador deve identificar o aviso de truncamento vindo do runtime");
assert.equal(truncatedDraft.omittedPromptTokens,37);
assert.match(truncatedDraft.text,/não vou usar essa geração cortada/i,
 "uma resposta baseada em mensagem cortada nunca deve ser apresentada como resposta final");

// O núcleo pré-treinado próprio pode ser carregado a pedido do proprietário
// em modo experimental, sem ser confundido com um SFT aprovado/publicado.
const experimentalStatus={
 schema_version:1,
 enabled:true,
 mode:"pretrained-base-experimental",
 model_base_url:"./artifacts/bach-core/",
 model_architecture:"BACHGPT-byte-bpe-decoder-v1",
 tokenizer_type:"byte-bpe-v1",
 runtime_format:"onnx-kv-cache-v1",
 model_parameters:957184,
 vocab_size:1024,
 context:256,
 onnx_export_verified:true,
 owner_requested_experimental_inference:true,
 conversational_sft:false,
 eos_token_id:null,
 production_approved:false,
 public_chat_model_published:false
};
const experimentalManifest={
 architecture:"BACHGPT-byte-bpe-decoder-v1",
 tokenizer_type:"byte-bpe-v1",
 trained_from_scratch:true,
 parameters:957184,
 vocab_size:1024,
 context:256,
 runtime_format:"onnx-kv-cache-v1",
 kv_cache:true,kv_cache_layers:4,kv_cache_heads:4,kv_cache_head_dim:32,
 eos_token_id:null,
 export_verified:true,
 export_verification:{status:"passed",method:"onnxruntime-vs-pytorch"}
};
assert.equal(BACHCognition.isExperimentalBaseManifest(experimentalManifest,experimentalStatus),true,
 "o checkpoint-base BPE v1 com ONNX verificado deve ser reconhecido apenas no modo experimental explícito");
assert.equal(BACHCognition.isExperimentalBaseManifest(experimentalManifest,{...experimentalStatus,enabled:false}),false,
 "o carregador deve recusar status experimental desativado");
assert.equal(BACHCognition.isExperimentalBaseManifest({...experimentalManifest,tokenizer_type:"byte-bpe-v2"},experimentalStatus),false,
 "o status experimental não pode aceitar tokenizer incompatível");
assert.equal(BACHCognition.isExperimentalBaseManifest({...experimentalManifest,export_verified:false},experimentalStatus),false,
 "o modo experimental também exige paridade numérica ONNX verificada");

const experimentalStatusV2={
 schema_version:1,
 enabled:true,
 mode:"pretrained-base-experimental",
 model_base_url:"./artifacts/bach-core/",
 model_architecture:"BACHGPT-byte-bpe-decoder-v2",
 tokenizer_type:"byte-bpe-v2",
 runtime_format:"onnx-kv-cache-v1",
 model_parameters:2215296,
 vocab_size:2048,
 context:220,
 eos_token_id:2047,
 onnx_sha256:"e8c0e740e83fa2187d7ddbb1d095f405a7de804117d38d6a28c1fd03ee79a581",
 onnx_export_verified:true,
 owner_requested_experimental_inference:true,
 conversational_sft:false,
 production_approved:false,
 public_chat_model_published:false
};
const experimentalManifestV2={
 architecture:"BACHGPT-byte-bpe-decoder-v2",
 tokenizer_type:"byte-bpe-v2",
 eos_token_id:2047,
 trained_from_scratch:true,
 parameters:2215296,
 vocab_size:2048,
 context:220,
 runtime_format:"onnx-kv-cache-v1",
 kv_cache:true,kv_cache_layers:4,kv_cache_heads:6,kv_cache_head_dim:32,
 onnx_sha256:"e8c0e740e83fa2187d7ddbb1d095f405a7de804117d38d6a28c1fd03ee79a581",
 export_verified:true,
 export_verification:{status:"passed",method:"onnxruntime-vs-pytorch"}
};
assert.equal(BACHCognition.isExperimentalBaseManifest(experimentalManifestV2,experimentalStatusV2),true,
 "o checkpoint-base BPE v2 verificado deve ser reconhecido somente no modo experimental explícito");
assert.equal(BACHCognition.isExperimentalBaseManifest(experimentalManifestV2,{...experimentalStatusV2,production_approved:true}),false,
 "o núcleo experimental não pode ser promovido implicitamente para produção");
assert.equal(BACHCognition.isExperimentalBaseManifest({...experimentalManifestV2,tokenizer_type:"byte-bpe-v1"},experimentalStatusV2),false,
 "BPE v2 deve rejeitar tokenizer incompatível");
assert.equal(BACHCognition.isExperimentalBaseManifest({...experimentalManifestV2,eos_token_id:2048},experimentalStatusV2),false,
 "BPE v2 deve rejeitar EOS fora do vocabulário");

let activeExperimentalStatus=experimentalStatus;
globalThis.fetch=async input=>{
 const url=String(input);
 if(url.includes("experimental-status.json"))return new Response(JSON.stringify(activeExperimentalStatus),{
  status:200,headers:{"content-type":"application/json"}
 });
 if(url.includes("status.json"))return new Response("",{status:404});
 return new Response("",{status:404});
};
BACHCognition.clearPublishedStatusCache();
// A página não pode carregar o checkpoint experimental durante a inicialização normal.
let prepareExperimentalLoads=0;
const prepareExperimentalLLM={loadModel:async()=>{prepareExperimentalLoads++;return experimentalManifest;}};
assert.equal(await BACHCognition.prepare({llm:prepareExperimentalLLM}),false,
 "sem modelo publicado, a preparação normal deve manter o cérebro neural fechado");
assert.equal(prepareExperimentalLoads,0,
 "a preparação normal não pode carregar o checkpoint experimental");

let defaultExperimentalLoads=0,defaultExperimentalGenerations=0;
const defaultExperimentalLLM={
 hasModel:()=>true,
 loadModel:async()=>{defaultExperimentalLoads++;return experimentalManifest;},
 generate:async()=>{defaultExperimentalGenerations++;return "jogo ".repeat(20);}
};
assert.equal(await BACHCognition.respond("Oi, vamos conversar.",{
 llm:defaultExperimentalLLM,requireKnowledgeIndex:false
 }),null,"o checkpoint experimental não deve responder no chat normal");
assert.equal(defaultExperimentalLoads,0,"o chat normal não deve carregar o checkpoint experimental");
assert.equal(defaultExperimentalGenerations,0,"o chat normal não deve chamar o gerador experimental");

let experimentalLoadOptions=null,experimentalGenerateOptions=null;
const experimentalLLM={
 hasModel:()=>true,
 loadModel:async options=>{experimentalLoadOptions=options;return experimentalManifest;},
 generate:async(prompt,options)=>{experimentalGenerateOptions=options;return "Resposta experimental do Transformer próprio."; }
};
const loadedExperimental=await BACHCognition.loadExperimentalBaseModel(experimentalLLM,{});
assert.equal(loadedExperimental.mode,"experimental-base");
assert.equal(experimentalLoadOptions.experimental,true);
assert.equal(experimentalLoadOptions.baseUrl,"./artifacts/bach-core/");

// A promessa de carregamento precisa pertencer à instância do motor que a iniciou.
// O site e o smoke test podem importar módulos com URLs/cache versions diferentes.
let secondInstanceLoads=0;
const secondExperimentalLLM={
 loadModel:async options=>{
  secondInstanceLoads++;
  assert.equal(options.experimental,true);
  return experimentalManifest;
 }
};
const secondInstanceLoad=await BACHCognition.loadExperimentalBaseModel(secondExperimentalLLM,{});
assert.equal(secondInstanceLoad.mode,"experimental-base");
assert.equal(secondInstanceLoads,1,"uma segunda instância LLM não pode herdar a promessa da primeira");
await BACHCognition.loadExperimentalBaseModel(secondExperimentalLLM,{});
assert.equal(secondInstanceLoads,1,"a mesma instância deve reutilizar o próprio carregamento");
const experimentalReply=await BACHCognition.respond("Explique o que é um computador.",{
 llm:experimentalLLM,
 allowExperimentalGeneration:true,
 requireKnowledgeIndex:false,
 maxNewTokens:24
});
assert.ok(experimentalReply?.text,"o Transformer experimental deve produzir uma resposta quando carregado");
assert.match(experimentalReply.origin,/experimental/i);
assert.equal(experimentalGenerateOptions.experimental,true);
assert.equal(experimentalGenerateOptions.baseUrl,"./artifacts/bach-core/",
 "a geração precisa usar o mesmo diretório do checkpoint que foi carregado");
assert.equal(experimentalReply.experimental,true);

let rejectedExperimentalGeneration=0;
const incoherentExperimentalLLM={
 hasModel:()=>true,
 loadModel:async()=>experimentalManifest,
 generate:async()=>{rejectedExperimentalGeneration++;return "jogo ".repeat(20);}
};
const incoherentReply=await BACHCognition.respond("Explique o que é um computador.",{
 llm:incoherentExperimentalLLM,
 allowExperimentalGeneration:true,
 requireKnowledgeIndex:false
});
assert.equal(rejectedExperimentalGeneration,2,
 "saída neural repetitiva recebe somente uma tentativa adicional");
assert.equal(incoherentReply,null,
 "geração experimental com repetição extrema deve continuar bloqueada");

let imperfectGenerations=0;
const imperfectExperimentalLLM={
 hasModel:()=>true,
 loadModel:async()=>experimentalManifest,
 generate:async()=>{imperfectGenerations++;return "Os sistemas funciona durante a madrugada.";}
};
const imperfectReply=await BACHCognition.respond("Como os sistemas funcionam?",{
 llm:imperfectExperimentalLLM,
 allowExperimentalGeneration:true,
 requireKnowledgeIndex:false,
 history:[
  {type:"user",text:"Estamos falando de sistemas."},
  {type:"bot",text:"Certo."}
 ]
});
assert.equal(imperfectGenerations,1,
 "falha linguística comum deve ser registrada, não escondida por uma segunda resposta");
assert.match(imperfectReply?.text||"",/Os sistemas funciona durante a madrugada/);
assert.match(imperfectReply?.text||"",/ainda não validado/i);
assert.equal(imperfectReply?.responseAudit?.passed,false,
 "uma resposta experimental imperfeita precisa permanecer explicitamente reprovada");

let experimentalMemoryReads=0;
let isolatedExperimentalPrompt="";
const isolatedExperimentalLLM={
 hasModel:()=>true,
 loadModel:async()=>experimentalManifest,
 generate:async(prompt)=>{isolatedExperimentalPrompt=prompt;return "Resposta local sem memória externa.";}
};
const isolatedExperimentalReply=await BACHCognition.respond("Retome o assunto anterior.",{
 llm:isolatedExperimentalLLM,
 allowExperimentalGeneration:true,
 requireKnowledgeIndex:false,
 history:[
  {type:"user",text:"Estamos falando do meu projeto."},
  {type:"bot",text:"Sim, do seu projeto."}
 ],
 getMemoryContext:()=>{experimentalMemoryReads++;return "SEGREDO_RAG_CONTEUDO_EXTERNO";}
});
assert.ok(isolatedExperimentalReply?.text,"o modo experimental deve gerar usando apenas o histórico fornecido");
assert.equal(experimentalMemoryReads,0,
 "o checkpoint-base experimental não pode consultar memória/RAG");
assert.doesNotMatch(isolatedExperimentalPrompt,/SEGREDO_RAG_CONTEUDO_EXTERNO/,
 "conteúdo de memória/RAG não pode entrar no prompt experimental");
assert.match(isolatedExperimentalPrompt,/Estamos falando do meu projeto/,
 "o histórico da própria conversa precisa continuar disponível");

activeExperimentalStatus=experimentalStatusV2;
let v2LoadOptions=null;
const experimentalLLMV2={
 loadModel:async options=>{v2LoadOptions=options;return experimentalManifestV2;}
};
const loadedExperimentalV2=await BACHCognition.loadExperimentalBaseModel(experimentalLLMV2,{});
assert.equal(loadedExperimentalV2.mode,"experimental-base");
assert.equal(v2LoadOptions.experimental,true);
assert.equal(v2LoadOptions.baseUrl,"./artifacts/bach-core/");

if(previousWindow===undefined)delete globalThis.window;else globalThis.window=previousWindow;
if(previousFetch===undefined)delete globalThis.fetch;else globalThis.fetch=previousFetch;

console.log("BACHCognition: RAG, evidências, citações, SFT aprovado e carregamento experimental do núcleo próprio aprovados.");
