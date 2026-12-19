import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

globalThis.BACH_QWEN3_CONFIG = {
  apiBaseUrl: "https://qwen3-test.invalid",
  allowTestOrigin: true
};

const { BACHQwen3 } = await import("../bach_qwen3.js");
const realFetch = globalThis.fetch;
const realDocument = globalThis.document;
globalThis.document = { baseURI: "https://bach.test/" };
const calls = [];

try {
  const localRagIndex = {
    schema_version: 1,
    algorithm: "bm25-local-v1",
    k1: 1.5,
    b: 0.75,
    document_count: 1,
    average_length: 7,
    document_frequency: { "fotossíntese": 1, "energia": 1, "luminosa": 1, "plantas": 1 },
    documents: [{
      text: "A fotossíntese é o processo pelo qual plantas convertem energia luminosa em energia química.",
      terms: ["a","fotossíntese","e","o","processo","pelo","qual","plantas","convertem","energia","luminosa","em","energia","quimica"],
      length: 14,
      source_id: "BIO-001",
      source_title: "Biologia — Fotossíntese",
      source_author: "Equipe editorial",
      source_license: "CC BY 4.0",
      source_url: "https://example.org/biologia/fotossintese",
      source_license_url: "https://creativecommons.org/licenses/by/4.0/",
      path: "biologia/fotossintese.md",
      chunk: 0
    }]
  };
  let passwordProbeCount=0;
  let truncationProbeCount=0;
  globalThis.fetch = async (url, options = {}) => {
    calls.push({ url: String(url), options });
    if (String(url).endsWith("/index.json")) {
      return new Response(JSON.stringify(localRagIndex), { status: 200, headers: { "Content-Type": "application/json" } });
    }
    if (String(url).endsWith("/health")) {
      return new Response(JSON.stringify({
        ready: true,
        provider: "qwen3",
        generation_enabled: true
      }), { status: 200, headers: { "Content-Type": "application/json" } });
    }
    if (String(url).endsWith("/v1/chat/completions")) {
      const body=JSON.parse(options.body);
      const prompt=body.messages.at(-1).content;
      let content="Estou bem e pronto para ajudar.";
      let finishReason="stop";
      if(/senha longa e exclusiva/i.test(prompt)&&/reutilizar a mesma senha/i.test(prompt)){
        passwordProbeCount++;
        content=passwordProbeCount===1
          ?"A senha longa dificulta a adivinhação, pois ela torna difícil identificar a chave com base em outras informações. Quando um serviço sofre vazamento de dados, a reutilização da mesma senha pode acarretar falhas no acesso a contas ou sistemas, aumentando o risco de ativação de vulnerabilidades."
          :"Uma senha exclusiva é mais segura porque dificulta a adivinhação. Se uma senha vazar em um serviço, as outras contas continuam protegidas.";
      } else if(/TESTE_TRUNCAMENTO_RACIOCINIO/.test(prompt)){
        truncationProbeCount++;
        if(truncationProbeCount===1){
          content="A primeira etapa foi calculada, mas a conclusão";
          finishReason="length";
        } else {
          content="O resultado completo é R$ 45.";
        }
      }
      return new Response(JSON.stringify({
        choices: [{ message: { content }, finish_reason: finishReason }]
      }), { status: 200, headers: { "Content-Type": "application/json" } });
    }
    throw new Error("URL inesperada: " + url);
  };
  const defaultTestFetch = globalThis.fetch;

  const result = await BACHQwen3.respond("E como está?", {
    history: [
      { type: "user", text: "Meu projeto se chama BACH." },
      { type: "bot", text: "Lembro do projeto BACH." }
    ],
    memory: "Projeto ativo: BACH AI; preservar histórico e ferramentas.",
    maxNewTokens: 96
  });

  assert.equal(result?.text, "Estou bem e pronto para ajudar.");
  assert.equal(result?.model, "qwen3");
  const completion = calls.find(x => x.url.endsWith("/v1/chat/completions"));
  assert.ok(completion, "deve enviar uma chamada de chat");
  const payload = JSON.parse(completion.options.body);
  assert.ok(payload.messages.some(m => m.role === "system" && m.content.includes("Projeto ativo: BACH AI")));
  assert.ok(payload.messages.some(m => m.role === "user" && m.content.includes("Meu projeto se chama BACH.")));
  assert.ok(payload.messages.some(m => m.role === "assistant" && m.content.includes("Lembro do projeto BACH.")));
  assert.equal(payload.messages.at(-1).content, "E como está?");
  assert.equal(BACHQwen3.shouldUseStructuredReasoning("Tudo bem?"),false,
    "cumprimentos não devem acionar o protocolo de raciocínio");
  assert.equal(BACHQwen3.shouldUseStructuredReasoning("Como você está?"),false,
    "conversa social simples não deve acionar raciocínio");
  assert.equal(BACHQwen3.shouldUseStructuredReasoning("Qual é a capital do Chile?"),false,
    "perguntas factuais diretas não precisam de raciocínio multietapas");
  assert.equal(BACHQwen3.shouldUseStructuredReasoning("Como funciona a fotossíntese?"),true,
    "perguntas explicativas devem acionar raciocínio estruturado");
  assert.equal(BACHQwen3.shouldUseStructuredReasoning("Explique por que uma senha exclusiva é mais segura."),true);
  assert.equal(BACHQwen3.shouldUseStructuredReasoning("Compare duas opções e justifique a escolha."),true);
  const reasoningQuestion="Explique por que uma senha longa e exclusiva é melhor do que reutilizar a mesma senha.";
  const observedBadPasswordAnswer="Uma senha longa e exclusiva é mais segura porque ela dificulta a recuperação, aumentando a chance de atingir a senha. Quando um serviço sofre vazamento de dados, o sistema pode revelar a senha, permitindo a pessoa que atingiu a senha.";
  assert.deepEqual(BACHQwen3.validateKnownCausalConsistency(reasoningQuestion,observedBadPasswordAnswer),
    {valid:false,reason:"causal_inversion_password_security"},
    "a resposta contraditória real do baseline deve ser rejeitada");
  const observedVaguePasswordAnswer="A senha longa dificulta a adivinhação, pois ela torna difícil identificar a chave com base em outras informações. Quando um serviço sofre vazamento de dados, a reutilização da mesma senha pode acarretar falhas no acesso a contas ou sistemas, aumentando o risco de ativação de vulnerabilidades.";
  assert.deepEqual(BACHQwen3.validateKnownCausalConsistency(reasoningQuestion,observedVaguePasswordAnswer),
    {valid:false,reason:"missing_password_reuse_breach_explanation"},
    "a resposta real do baseline que fala genericamente de vulnerabilidades deve ser rejeitada");
  assert.deepEqual(BACHQwen3.validateKnownCausalConsistency(reasoningQuestion,
    "A senha longa dificulta adivinhação. A senha vazada do site A não serve para entrar nas outras contas, porque cada conta usa senha diferente."),
    {valid:true,reason:null},
    "a resposta deve explicar explicitamente por que o vazamento de um serviço não libera as outras contas");
  assert.deepEqual(BACHQwen3.validateKnownCausalConsistency(reasoningQuestion,
    "Uma senha longa é mais difícil de adivinhar quando é exclusiva."),
    {valid:false,reason:"missing_password_reuse_breach_explanation"},
    "uma resposta que omite o efeito do vazamento nas outras contas deve ser corrigida");
  const reasoningMessages=BACHQwen3.makeMessages(reasoningQuestion);
  assert.ok(reasoningMessages[0].content.includes("RACIOCÍNIO:"));
  assert.ok(reasoningMessages[0].content.includes("RESPOSTA DE RACIOCÍNIO"));
  assert.ok(reasoningMessages[0].content.includes("SENHAS:"));
  assert.ok(reasoningMessages[0].content.length<=1900,
    "o prompt de sistema deve ser compacto para preservar espaço de contexto no Qwen3 0.6B");
  const concisePasswordHint=BACHQwen3.buildConciseReasoningRetryHint(reasoningQuestion,"causal");
  assert.match(concisePasswordHint,/até 22 palavras/);
  assert.match(concisePasswordHint,/outras contas/);
  const conciseBudgetHint=BACHQwen3.buildConciseReasoningRetryHint(
    "Uma pessoa tem R$ 120 e gasta 25% no mercado.", "truncated"
  );
  assert.match(conciseBudgetHint,/saldo final completo/);
  assert.match(conciseBudgetHint,/até 22 palavras/);
  const reasoningResponse=await BACHQwen3.respond(
    reasoningQuestion,
    {knowledgeSearch:false,maxNewTokens:96}
  );
  assert.equal(reasoningResponse?.model,"qwen3");
  assert.match(reasoningResponse?.text||"",/as outras contas continuam protegidas/);
  assert.doesNotMatch(reasoningResponse?.text||"",/aumenta a chance de ser atacada/i);
  assert.equal(passwordProbeCount,2,
    "uma inversão causal deve provocar uma única tentativa de correção com o mesmo Qwen3");
  const reasoningRequests=calls.filter(x=>x.url.endsWith("/v1/chat/completions")).slice(-2);
  const reasoningPayload=JSON.parse(reasoningRequests[0].options.body);
  const correctionPayload=JSON.parse(reasoningRequests[1].options.body);
  assert.equal(reasoningPayload.max_tokens,128,
    "tarefas de raciocínio devem usar todo o limite de saída atualmente aceito pelo gateway");
  assert.equal(reasoningPayload.temperature,0.35,
    "tarefas de raciocínio devem usar geração menos aleatória");
  assert.ok(reasoningPayload.messages[0].content.includes("causa e efeito"));
  assert.equal(reasoningPayload.chat_template_kwargs.enable_thinking,false,
    "o adaptador não deve afirmar que o gateway atual aceita o modo nativo de pensamento");
  assert.ok(correctionPayload.messages[0].content.includes("CORREÇÃO:"));
  assert.ok(correctionPayload.messages[0].content.includes("senha vazada de um serviço não serve para entrar nas outras contas"),
    "a tentativa corretiva deve exigir a relação de isolamento entre serviços");
  assert.equal(correctionPayload.temperature,0.25,
    "a correção semântica deve usar uma segunda tentativa mais focada");
  assert.notEqual(reasoningRequests[0].options.headers["X-Request-ID"],reasoningRequests[1].options.headers["X-Request-ID"],
    "a revisão causal deve usar um novo ID para não colidir com o cache de idempotência do gateway");

  const truncationResponse=await BACHQwen3.respond(
    "Explique o resultado do TESTE_TRUNCAMENTO_RACIOCINIO em poucas palavras.",
    {knowledgeSearch:false}
  );
  assert.equal(truncationResponse?.model,"qwen3");
  assert.equal(truncationResponse?.text,"O resultado completo é R$ 45.");
  assert.equal(truncationProbeCount,2,
    "uma resposta de raciocínio truncada deve provocar uma única nova geração");
  const truncationRequests=calls.filter(x=>x.url.endsWith("/v1/chat/completions")).slice(-2);
  const truncationPayload=JSON.parse(truncationRequests[0].options.body);
  const completedPayload=JSON.parse(truncationRequests[1].options.body);
  assert.equal(truncationPayload.max_tokens,128);
  assert.equal(completedPayload.max_tokens,128);
  assert.notEqual(truncationRequests[0].options.headers["X-Request-ID"],truncationRequests[1].options.headers["X-Request-ID"],
    "a nova geração após truncamento deve usar um ID de requisição diferente");
  assert.ok(completedPayload.messages[0].content.includes("CORREÇÃO:"));
  assert.equal(BACHQwen3.shouldUseHistory("E como está?", [{type:"user",text:"Meu projeto é BACH."}]), true);
  const ownMessageHistory=[
    {type:"user",text:"Como podemos melhorar a memória da BACH?"},
    {type:"bot",text:"Sugeri preservar os pares de mensagens e resumir decisões antigas."}
  ];
  assert.equal(BACHQwen3.shouldUseHistory("O que você respondeu agora?",ownMessageHistory),true,
    "perguntas sobre respostas anteriores da BACH devem recuperar o histórico");
  assert.equal(BACHQwen3.shouldUseHistory("O que eu acabei de pedir?",ownMessageHistory),true,
    "perguntas sobre pedidos anteriores do usuário devem recuperar o histórico");
  assert.equal(BACHQwen3.resolveHistoricalFollowup("O que você respondeu agora?",ownMessageHistory),null,
    "o texto das mensagens deve seguir para o modelo, sem uma resposta canned de memória");
  const ownMessageContext=BACHQwen3.makeMessages("O que você respondeu agora?",{history:ownMessageHistory});
  assert.ok(ownMessageContext.some(item=>item.role==="user"&&item.content.includes("Como podemos melhorar")));
  assert.ok(ownMessageContext.some(item=>item.role==="assistant"&&item.content.includes("preservar os pares de mensagens")));
  assert.equal(BACHQwen3.shouldUseHistory("Qual é a capital do Chile?", [{type:"user",text:"Meu projeto é BACH."}]), false);
assert.equal(BACHQwen3.shouldUseHistory("Por que o céu é azul?", [{type:"user",text:"Estou falando do projeto BACH."}]), false);
  assert.equal(BACHQwen3.shouldUseHistory("Como funciona a fotossíntese?", [{type:"user",text:"Estou falando do projeto BACH."}]), false);
  assert.equal(BACHQwen3.shouldUseHistory("Por quê?", [{type:"user",text:"Estou falando do projeto BACH."}]), true);
  assert.equal(BACHQwen3.shouldUseHistory("E o preço do iPhone 14?", [{type:"user",text:"Estou comparando Honda e Yamaha."}]), false, "entidade nova não pode herdar conversa alheia");
  const plannedMessages = BACHQwen3.makeMessages("Como organizar o projeto?", {
    reasoningPlan: {type:"planejamento",topic:"organizar projeto",constraints:["baixo_custo","urgente"]}
  });
  assert.ok(plannedMessages[0].content.includes("Plano (estrutura, não evidência)"));
  assert.ok(plannedMessages[0].content.includes("baixo_custo"));


  const fastFallback = await BACHQwen3.withTimeout(new Promise(resolve=>setTimeout(()=>resolve({sources:["late"]}),40)),5,{context:"",sources:[],timedOut:true});
  assert.equal(fastFallback.timedOut,true,"a primeira carga RAG lenta deve liberar o chat");
  const fastResult = await BACHQwen3.withTimeout(Promise.resolve({sources:["ready"]}),100,{context:"",sources:[]});
  assert.deepEqual(fastResult.sources,["ready"],"RAG já carregado deve ser usado sem atraso");
  assert.equal(BACHQwen3.shouldRetrieveKnowledge("Explique por que o céu é azul."),true);
  assert.equal(BACHQwen3.shouldRetrieveKnowledge("Como você está?"),false,"cumprimentos não devem consultar o RAG");

  assert.equal(BACHQwen3.shouldRetrieveKnowledge("Quero saber como funciona a fotossíntese."),true);
  assert.equal(BACHQwen3.shouldRetrieveKnowledge("Meu dia foi cansativo."),false,"desabafo casual não deve acionar RAG automaticamente");
  assert.equal(BACHQwen3.shouldUseHistory("Como funciona a fotossíntese?", [{type:"user",text:"Estou falando do projeto BACH."}]),false,
    "pergunta completa com objeto não pode herdar histórico");
  assert.equal(BACHQwen3.buildKnowledgeQuery("E como está?",[{type:"user",text:"Estou falando do projeto BACH."}]),"E como está?",
    "continuação conversacional não deve virar consulta RAG");
  assert.equal(BACHQwen3.shouldRetrieveKnowledge("E como está?"),false,
    "continuação casual não deve iniciar busca de conhecimento");
  const styleHeavyQuery = BACHQwen3.cleanKnowledgeQuery(
    "Explique a relação entre cores, pigmentos e luz em português brasileiro, usando a base de conhecimento local quando houver evidência relevante."
  );
  assert.equal(styleHeavyQuery,"a relação entre cores, pigmentos e luz",
    "instruções de estilo e uso da ferramenta não podem contaminar a consulta RAG");
  assert.equal(BACHQwen3.buildKnowledgeQuery(
    "Explique a relação entre cores, pigmentos e luz em português brasileiro, usando a base de conhecimento local quando houver evidência relevante."
  ),styleHeavyQuery);
  assert.equal(BACHQwen3.isFactualFollowup("E como está?"),false);
  assert.equal(BACHQwen3.isFactualFollowup("E o preço?"),true);
  assert.equal(BACHQwen3.isFactualFollowup("E a população?"),true);
  const conversationalKnowledge = BACHQwen3.buildKnowledgeQuery("E como está?", [
    {type:"user",text:"Estou desenvolvendo o projeto BACH AI."}
  ]);
  assert.equal(conversationalKnowledge,"E como está?");
  const factualKnowledge = BACHQwen3.buildKnowledgeQuery("E o preço?", [
    {type:"user",text:"Estou comparando uma Honda CG 160 com uma Yamaha Fazer 150."}
  ]);
  assert.match(factualKnowledge,/Honda CG 160/);
  assert.equal(BACHQwen3.shouldRetrieveKnowledge(factualKnowledge),true);

  const contextualKnowledgeQuery=BACHQwen3.buildKnowledgeQuery("E o preço?",[
    {type:"user",text:"Estou comparando a Honda CG 160 com a Yamaha Fazer 150."},
    {type:"bot",text:"A Honda e a Yamaha têm propostas diferentes."}
  ]);
  assert.match(contextualKnowledgeQuery,/Honda CG 160.*E o preço/);
  assert.equal(BACHQwen3.shouldRetrieveKnowledge(contextualKnowledgeQuery),true,
    "follow-up factual deve consultar o RAG com o assunto anterior");
  const independentKnowledgeQuery=BACHQwen3.buildKnowledgeQuery("Qual é a capital do Chile?",[
    {type:"user",text:"Estou comparando a Honda CG 160 com a Yamaha Fazer 150."}
  ]);
  assert.doesNotMatch(independentKnowledgeQuery,/Honda CG 160|Yamaha Fazer/);

  assert.equal(BACHQwen3.shouldUseHistory("E o preço?",[{type:"user",text:"Estou comparando a Honda CG 160 com a Yamaha Fazer 150."}]),true);

  const contextualQuery=BACHQwen3.buildKnowledgeQuery("E o preço?",[
    {type:"user",text:"Estou comparando a Honda CG 160 com a Yamaha Fazer 150."}
  ]);
  assert.match(contextualQuery,/Honda CG 160.*E o preço/);
  assert.equal(BACHQwen3.shouldRetrieveKnowledge(contextualQuery),true,
    "pergunta curta factual deve consultar RAG com contexto do assunto anterior");
  const independentQuery=BACHQwen3.buildKnowledgeQuery("Qual é a capital do Chile?",[
    {type:"user",text:"Estou comparando a Honda CG 160 com a Yamaha Fazer 150."}
  ]);
  assert.doesNotMatch(independentQuery,/Honda CG 160|Yamaha Fazer/);

  assert.equal(BACHQwen3.shouldUseHistory("Qual é a capital do Chile?",[{type:"user",text:"Estou comparando a Honda CG 160 com a Yamaha Fazer 150."}]),false);

  const sameTurn = BACHQwen3.makeMessages("Olá, responda com uma frase curta.", {
    history: [
      { type: "user", text: "Olá, responda com uma frase curta." },
      { type: "bot", text: "Estou aqui." }
    ]
  });
  assert.equal(
    sameTurn.filter(m => m.role === "user" && m.content === "Olá, responda com uma frase curta.").length,
    1,
    "a mensagem atual, já presente no histórico da interface, não pode ser duplicada"
  );
  assert.equal(sameTurn.at(-1).content, "Olá, responda com uma frase curta.");

  const coherentHistory = BACHQwen3.makeMessages("E como terminou?", {
    history: [
      {type:"user",text:"Estou montando a BACH."},
      {type:"bot",text:"Vamos organizar o projeto."},
      {type:"user",text:"Primeiro, melhorar a memória."},
      {type:"bot",text:"A memória já tem recuperação episódica."},
      {type:"user",text:"Depois, avaliar o cérebro."},
      {type:"bot",text:"Vamos medir coerência e continuidade."},
      {type:"user",text:"E como terminou?"}
    ]
  });
  const priorTurns = coherentHistory.slice(1, -1);
  assert.ok(priorTurns.length <= 6, "o histórico deve respeitar o limite de contexto");
  assert.equal(priorTurns[0]?.role, "user", "o histórico não pode começar com resposta órfã do assistente");
  assert.ok(priorTurns.every((m,i)=>i===0||m.role!==priorTurns[i-1].role),
    "o histórico deve preservar alternância entre usuário e assistente");
  assert.equal(coherentHistory.at(-1).content, "E como terminou?");
  const manyTurns=[];
  for(let i=1;i<=8;i++){
    manyTurns.push({type:"user",text:"Turno antigo "+i+": decisão sobre módulo "+i+" do projeto BACH."});
    manyTurns.push({type:"bot",text:"Resumo do turno "+i+": módulo "+i+" foi discutido."});
  }
  const longDialogue=BACHQwen3.makeMessages("E qual foi a última decisão?",{history:manyTurns});
  const retained=longDialogue.slice(1,-1);
  assert.equal(retained.length,6,"conversa longa deve manter no máximo três pares recentes");
  assert.equal(retained[0].role,"user","conversa longa não pode iniciar com fala isolada do assistente");
  assert.equal(retained.at(-1).role,"assistant","o par mais recente deve preservar a última resposta do assistente");
  assert.ok(retained.some(m=>m.content.includes("Turno antigo 8")),"o contexto deve preservar o conteúdo mais recente");
  assert.ok(!retained.some(m=>m.content.includes("Turno antigo 1")),"o contexto deve descartar turnos antigos quando atingir o limite");
  assert.equal(longDialogue.at(-1).content,"E qual foi a última decisão?");
  // Regressão: contexto grande deve podar pares antigos sem exceder o limite.
  const oversizedHistory=[];
  for(let i=1;i<=8;i++){
    oversizedHistory.push({type:"user",text:"Turno "+i+" — "+("decisão de projeto ".repeat(28))});
    oversizedHistory.push({type:"bot",text:"Resposta "+i+" — "+("resumo do módulo ".repeat(28))});
  }
  const boundedMessages=BACHQwen3.makeMessages("E como está?",{
    history:oversizedHistory,
    memory:"Memória relevante: "+"m".repeat(200),
    mediaContext:"Contexto visual: "+"v".repeat(100),
    knowledgeContext:"Trecho relevante da base local. ".repeat(100)
  });
  assert.ok(
    boundedMessages.reduce((sum,message)=>sum+message.content.length,0)<=2850,
    "o prompt completo deve respeitar o limite de caracteres mesmo com histórico e RAG grandes"
  );
  const boundedTurns=boundedMessages.filter(message=>message.role==="user"||message.role==="assistant").slice(0,-1);
  assert.ok(boundedTurns.length<=6,"a poda por limite deve manter no máximo seis mensagens anteriores");
  assert.ok(!boundedTurns.length||boundedTurns[0].role==="user",
    "se houver histórico retido, ele deve começar com uma fala do usuário");
  assert.ok(boundedTurns.every((message,index)=>index===0||message.role!==boundedTurns[index-1].role),
    "a poda do limite deve preservar alternância entre os papéis");
  assert.equal(completion.options.headers["X-Request-ID"].startsWith("bach-"), true);

  const projectStatusHistory=[
    {type:"user",text:"A BACH precisa funcionar sem depender de Gemini ou de APIs comerciais."},
    {type:"bot",text:"Vou preservar essa restrição."},
    {type:"user",text:"O Qwen3 ficará como cérebro principal, mas continua experimental."},
    {type:"bot",text:"Certo, sem tratar o modelo como aprovado."},
    {type:"user",text:"A HARUNEXA ainda não foi aprovada como IA conversacional."},
    {type:"bot",text:"O treinamento continua bloqueado até a auditoria e a avaliação independente."},
    {type:"user",text:"Precisamos medir coerência e continuidade."},
    {type:"bot",text:"Isso será avaliado em um conjunto separado."}
  ];
  const statusMessages=BACHQwen3.makeMessages("E a situação da BACH e da HARUNEXA?",{
    history:projectStatusHistory
  });
  const historyFacts=statusMessages.find(message=>
    message.role==="system"&&message.content.includes("FATOS RELEVANTES DO HISTÓRICO")
  );
  assert.ok(historyFacts,"perguntas de status devem receber resumo factual do histórico");
  assert.match(historyFacts.content,/Qwen3 ficará como cérebro principal, mas continua experimental/);
  assert.match(historyFacts.content,/HARUNEXA ainda não foi aprovada como IA conversacional/);
  assert.match(historyFacts.content,/treinamento continua bloqueado até a auditoria/);
  assert.equal(statusMessages.filter(message=>message.role==="system").length,1,
    "fatos de continuidade devem ser incorporados ao system existente, não criar mensagens system duplicadas");
  assert.equal(BACHQwen3.historyFactsForQuestion("E como terminou?",projectStatusHistory),"",
    "uma continuação comum deve usar o histórico normal sem duplicar fatos no prompt");
  assert.equal(BACHQwen3.isCodeGenerationRequest(
    "Escreva uma função JavaScript chamada somarPares que receba um array."
  ),true);
  assert.equal(BACHQwen3.isCodeGenerationRequest("Explique o que é JavaScript."),false);
  assert.equal(BACHQwen3.resolveHistoricalFollowup("E qual era o prazo combinado?",[
    {type:"user",text:"O plano de migração prevê 30 dias para terminar."},
    {type:"bot",text:"Esse é o prazo total do plano."},
    {type:"user",text:"Quero manter o prazo no resumo."},
    {type:"bot",text:"Anotado para o resumo desta conversa."}
  ]),"O prazo combinado foi de 30 dias.");
  const projectAnswer=BACHQwen3.resolveHistoricalFollowup("E a situação da BACH e da HARUNEXA?",projectStatusHistory);
  assert.ok(projectAnswer.includes("Qwen3 ficará como cérebro principal, mas continua experimental"));
  assert.ok(projectAnswer.includes("HARUNEXA ainda não foi aprovada como IA conversacional"));
  assert.ok(projectAnswer.includes("treinamento continua bloqueado até a auditoria"));
  const shortFollowup=BACHQwen3.resolveHistoricalFollowup("E como ficou?",projectStatusHistory);
  assert.ok(shortFollowup,"pergunta curta de continuidade deve recuperar o histórico relevante");
  assert.ok(shortFollowup.includes("Qwen3 ficará como cérebro principal, mas continua experimental"));
  assert.ok(shortFollowup.includes("HARUNEXA ainda não foi aprovada como IA conversacional"));

  const oneEvidence=[{
    id:"K1",text:"A ficha técnica informa bateria de 5.000 mAh.",url:"https://example.org/ficha"
  }];
  const equivalentNumber=BACHQwen3.validateEvidenceAnswer("A capacidade é 5,000 mAh.",oneEvidence);
  assert.equal(equivalentNumber.valid,true,"5,000 e 5.000 devem ser normalizados como a mesma quantidade");
  assert.ok(equivalentNumber.answer.includes("[K1]"));
  assert.equal(BACHQwen3.validateEvidenceAnswer("A capacidade é 5.200 mAh. [K1]",oneEvidence).valid,false,
    "valor numérico não presente na fonte deve ser rejeitado");
  assert.equal(BACHQwen3.validateEvidenceAnswer("A ficha diz 5.000 mAh. [K9]",oneEvidence).valid,false,
    "ID de citação desconhecido deve ser rejeitado");
  assert.equal(BACHQwen3.validateEvidenceAnswer("Resposta sem citação.",[
    ...oneEvidence,{id:"K2",text:"Outro trecho da ficha.",url:"https://example.org/outro"}
  ]).valid,false,"com múltiplas fontes, não se deve escolher uma citação por palpite");

  globalThis.fetch=async (url,options={})=>{
    calls.push({url:String(url),options});
    if(String(url).endsWith("/health"))return new Response(JSON.stringify({
      ready:true,provider:"qwen3",generation_enabled:true
    }),{status:200,headers:{"Content-Type":"application/json"}});
    if(String(url).endsWith("/v1/chat/completions"))return new Response(JSON.stringify({
      choices:[{message:{content:"function somarPares(arr) { return arr.filter(n => n % 2 === 0).reduce((s, n) => s + n, 0);"},finish_reason:"length"}]
    }),{status:200,headers:{"Content-Type":"application/json"}});
    throw new Error("URL inesperada: "+url);
  };
  const incompleteCode=await BACHQwen3.respond(
    "Escreva uma função JavaScript chamada somarPares que receba um array, some somente os números pares e devolva zero para entrada que não seja array.",
    {knowledgeSearch:false,maxNewTokens:96}
  );
  assert.equal(incompleteCode,null,"código interrompido deve acionar o fallback, não ser exibido pela metade");
  const incompletePayload=JSON.parse(calls.filter(item=>item.url.endsWith("/v1/chat/completions")).at(-1).options.body);
  assert.equal(incompletePayload.max_tokens,128,"pedidos de código devem usar o limite máximo permitido pelo gateway");

  const explicitCodePrompt="Escreva uma função JavaScript chamada somarPares. Use Array.isArray para validar a entrada e reduce para somar os valores.";
  const loopInsteadOfReduce="function somarPares(arr) { if (!Array.isArray(arr)) return 0; let total = 0; for (const n of arr) if (n % 2 === 0) total += n; return total; }";
  assert.deepEqual(BACHQwen3.validateCodeContract(explicitCodePrompt,loopInsteadOfReduce),
    {valid:false,violations:["reduce"]},
    "uma implementação completa que ignore o método explicitamente pedido deve ser rejeitada");
  const compliantCode="function somarPares(arr) { if (!Array.isArray(arr)) return 0; return arr.filter(n => n % 2 === 0).reduce((sum, n) => sum + n, 0); }";
  assert.deepEqual(BACHQwen3.validateCodeContract(explicitCodePrompt,compliantCode),
    {valid:true,violations:[]},
    "uma implementação que cumpre os métodos pedidos deve passar");

  globalThis.fetch=async (url,options={})=>{
    calls.push({url:String(url),options});
    if(String(url).endsWith("/health"))return new Response(JSON.stringify({
      ready:true,provider:"qwen3",generation_enabled:true
    }),{status:200,headers:{"Content-Type":"application/json"}});
    if(String(url).endsWith("/v1/chat/completions"))return new Response(JSON.stringify({
      choices:[{message:{content:"A bateria tem 5.200 mAh. [K1]"},finish_reason:"stop"}]
    }),{status:200,headers:{"Content-Type":"application/json"}});
    throw new Error("URL inesperada: "+url);
  };
  const unsupportedRag=await BACHQwen3.respond("Qual é a capacidade da bateria informada pela ficha?",{
    knowledgeHits:[{
      score:0.95,lexicalScore:0.8,
      text:"A ficha técnica informa bateria de 5.000 mAh.",
      source:{title:"Ficha técnica",url:"https://example.org/ficha"}
    }],
    maxNewTokens:96
  });
  assert.equal(unsupportedRag,null,
    "resposta com valor numérico incompatível deve ser rejeitada antes de chegar à interface");

  globalThis.fetch=async (url,options={})=>{
    calls.push({url:String(url),options});
    if(String(url).endsWith("/health"))return new Response(JSON.stringify({
      ready:true,provider:"qwen3",generation_enabled:true
    }),{status:200,headers:{"Content-Type":"application/json"}});
    if(String(url).endsWith("/v1/chat/completions"))return new Response(JSON.stringify({
      choices:[{message:{content:loopInsteadOfReduce},finish_reason:"stop"}]
    }),{status:200,headers:{"Content-Type":"application/json"}});
    throw new Error("URL inesperada: "+url);
  };
  const nonCompliantCode=await BACHQwen3.respond(explicitCodePrompt,{knowledgeSearch:false});
  assert.equal(nonCompliantCode,null,
    "código completo que ignora um método explicitamente pedido deve seguir para o fallback local");

  const route = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const primary = route.lastIndexOf("BACHQwen3.respond(texto");
  const conversationFallback = route.indexOf("CerebroAvancado.responder(texto");
  const ownModel = route.lastIndexOf("BACHCognition.respond(texto");
  assert.ok(primary >= 0 && conversationFallback > primary, "Qwen3 deve receber primeiro a conversa normal após a triagem de pesquisa");
  assert.ok(ownModel > primary, "Qwen3 deve ser tentado antes do modelo próprio");
  assert.ok(route.includes("if (respostaQwen?.text)"), "resposta Qwen3 deve encerrar o fluxo principal");
  assert.ok(route.includes("catch (erroQwen)"), "falha Qwen3 deve ser capturada e permitir fallback");
  assert.ok(route.includes("history,") && route.includes("memory: BACHMemory.buildContext"), "histórico e memória locais devem ser encaminhados");
  assert.match(route,/RaciocinioIA\.resolverCalculoDireto\?\.\(texto\)/,"o resolvedor contextual legado permanece como fallback");
  const scheduleRoute=route.indexOf("RaciocinioIA.resolverPrazoDiasTrabalho?.(texto)");
  const calculationRoute=route.indexOf("RaciocinioIA.resolverCalculoDireto?.(texto)");
  assert.ok(scheduleRoute>=0&&calculationRoute>scheduleRoute&&primary>calculationRoute,
    "calendário e aritmética determinísticos devem resolver antes de chamar o Qwen3");

  globalThis.fetch = defaultTestFetch;
  const withKnowledge = await BACHQwen3.respond("Explique a fotossíntese das plantas.", {
    knowledgeHits: [{score:0.92,lexicalScore:0.48,text:"A fotossíntese das plantas converte energia luminosa em energia química.",source:{title:"Biologia básica",author:"Equipe editorial",license:"CC BY",path:"biologia/fotossintese.md",url:"https://example.org/biologia"}}],
    maxNewTokens:96
  });
  assert.equal(withKnowledge?.knowledgeUsed,true);
  assert.equal(withKnowledge?.sources?.[0]?.id,"K1");
  assert.match(withKnowledge.text,/\[K1\]/);
  const knowledgeCall = calls.filter(x => x.url.endsWith("/v1/chat/completions")).at(-1);
  const knowledgePayload = JSON.parse(knowledgeCall.options.body);
  assert.ok(knowledgePayload.messages.some(m => m.content.includes("TRECHOS RECUPERADOS DA BASE LOCAL BACH") && m.content.includes("fotossíntese")));
  assert.match(withKnowledge.text,/biologia\/fotossintese\.md/);
  const directNoise = await BACHQwen3.respond("Explique a fotossíntese das plantas.", {
    knowledgeHits: [{score:0.99,lexicalScore:0.50,text:"Ubirajara narra a jornada de um guerreiro e sua tribo.",source:{title:"Ubirajara",path:"ubirajara.txt"}}],
    maxNewTokens:96
  });
  assert.equal(directNoise?.knowledgeUsed,false,
    "trecho pré-fornecido sem correspondência com a pergunta também deve ser descartado");

  const strictEvidence = BACHQwen3.formatKnowledge([
    {score:0.91,lexicalScore:0.42,text:"O Tratado das Cores explica a relação entre cores e luz.",source:{title:"Tratado das Cores",path:"tratado-das-cores.txt"}},
    {score:0.94,lexicalScore:0.31,text:"Ubirajara narra a jornada de um guerreiro e sua tribo.",source:{title:"Ubirajara: Lenda Tupi",path:"ubirajara-alencar.txt"}},
    {score:0.99,lexicalScore:0,text:"Um trecho semanticamente próximo, mas sem termo da consulta.",source:{title:"Trecho sem correspondência",path:"sem-correspondencia.txt"}}
  ],"Explique a relação entre cores e luz.");
  assert.equal(strictEvidence.sources.length,1,"somente trecho com correspondência lexical direta pode ser evidência");
  assert.equal(strictEvidence.sources[0].title,"Tratado das Cores");
  assert.ok(strictEvidence.sources[0].lexicalScore>0);
  const lightEvidence = BACHQwen3.formatKnowledge([
    {score:0.91,lexicalScore:0.42,text:"O Tratado das Cores explica como a luz modifica as cores observadas.",source:{title:"Tratado das Cores",path:"tratado-das-cores.txt"}}
  ],"Explique a relação entre cores, pigmentos e luz.");
  assert.equal(lightEvidence.sources.length,1,"o termo substantivo curto 'luz' deve contar para a relevância lexical");
  assert.deepEqual(lightEvidence.sources[0].matchedTerms,["cores","luz"]);
  const weakEvidence=BACHQwen3.formatKnowledge([
    {score:0.99,lexicalScore:0.31,text:"Cores e luz aparecem em um texto geral.",source:{title:"Texto genérico",path:"generico.txt"}}
  ],"Explique cores, pigmentos, luz, energia e calor.");
  assert.equal(weakEvidence.sources.length,0,
    "o adaptador não deve anexar fontes que cobrem menos da metade dos termos distintivos");

  const autoRag = await BACHQwen3.respond("Explique a fotossíntese das plantas.", {
    knowledgeIndexUrl: "https://bach.test/rag/index.json",
    maxNewTokens: 96
  });
  assert.equal(autoRag?.knowledgeUsed,true,"o adaptador deve recuperar conhecimento do índice local sem receber knowledgeHits prontos");
  assert.equal(autoRag?.sources?.[0]?.id,"K1");
  assert.equal(autoRag?.sources?.[0]?.title,"Biologia — Fotossíntese");
  assert.match(autoRag?.text||"",/biologia\/fotossintese\.md/);
  const autoRagPayload=JSON.parse(calls.filter(x=>x.url.endsWith("/v1/chat/completions")).at(-1).options.body);
  assert.ok(autoRagPayload.messages.some(m=>m.content.includes("TRECHOS RECUPERADOS DA BASE LOCAL BACH")&&m.content.includes("fotossíntese")),
    "o trecho realmente recuperado do índice deve ser encaminhado ao Qwen3");

  globalThis.fetch = async () => {
    throw new TypeError("Failed to fetch (simulated CORS/network rejection)");
  };
  const offline = await BACHQwen3.respond("Teste de contingência");
  assert.equal(offline, null, "erro de rede/CORS deve devolver null sem bloquear o fallback");
  console.log("PASS: Qwen3 recebe histórico e memória; erro de rede/CORS devolve null para o fallback local.");
} finally {
  globalThis.fetch = realFetch;
  if (realDocument === undefined) delete globalThis.document; else globalThis.document = realDocument;
}
