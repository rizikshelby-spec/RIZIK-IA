import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

globalThis.BACH_QWEN3_CONFIG = {
  apiBaseUrl: "https://qwen3-test.invalid",
  allowTestOrigin: true
};

const { BACHQwen3 } = await import("../bach_qwen3.js");
const realFetch = globalThis.fetch;
const calls = [];

try {
  globalThis.fetch = async (url, options = {}) => {
    calls.push({ url: String(url), options });
    if (String(url).endsWith("/health")) {
      return new Response(JSON.stringify({
        ready: true,
        provider: "qwen3",
        generation_enabled: true
      }), { status: 200, headers: { "Content-Type": "application/json" } });
    }
    if (String(url).endsWith("/v1/chat/completions")) {
      return new Response(JSON.stringify({
        choices: [{ message: { content: "Estou bem e pronto para ajudar." } }]
      }), { status: 200, headers: { "Content-Type": "application/json" } });
    }
    throw new Error("URL inesperada: " + url);
  };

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
  assert.equal(BACHQwen3.shouldUseHistory("E como está?", [{type:"user",text:"Meu projeto é BACH."}]), true);
  assert.equal(BACHQwen3.shouldUseHistory("Qual é a capital do Chile?", [{type:"user",text:"Meu projeto é BACH."}]), false);
assert.equal(BACHQwen3.shouldUseHistory("Por que o céu é azul?", [{type:"user",text:"Estou falando do projeto BACH."}]), false);
  assert.equal(BACHQwen3.shouldUseHistory("Como funciona a fotossíntese?", [{type:"user",text:"Estou falando do projeto BACH."}]), false);
  assert.equal(BACHQwen3.shouldUseHistory("Por quê?", [{type:"user",text:"Estou falando do projeto BACH."}]), true);
  assert.equal(BACHQwen3.shouldUseHistory("E o preço do iPhone 14?", [{type:"user",text:"Estou comparando Honda e Yamaha."}]), false, "entidade nova não pode herdar conversa alheia");
  const plannedMessages = BACHQwen3.makeMessages("Como organizar o projeto?", {
    reasoningPlan: {type:"planejamento",topic:"organizar projeto",constraints:["baixo_custo","urgente"]}
  });
  assert.ok(plannedMessages[0].content.includes("Plano de raciocínio estruturado"));
  assert.ok(plannedMessages[0].content.includes("baixo_custo"));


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
  assert.equal(completion.options.headers["X-Request-ID"].startsWith("bach-"), true);

  const route = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const primary = route.lastIndexOf("BACHQwen3.respond(texto");
  const conversationFallback = route.indexOf("CerebroAvancado.responder(texto");
  const ownModel = route.lastIndexOf("BACHCognition.respond(texto");
  assert.ok(primary >= 0 && conversationFallback > primary, "Qwen3 deve receber primeiro a conversa normal após a triagem de pesquisa");
  assert.ok(ownModel > primary, "Qwen3 deve ser tentado antes do modelo próprio");
  assert.ok(route.includes("if (respostaQwen?.text)"), "resposta Qwen3 deve encerrar o fluxo principal");
  assert.ok(route.includes("catch (erroQwen)"), "falha Qwen3 deve ser capturada e permitir fallback");
  assert.ok(route.includes("history,") && route.includes("memory: BACHMemory.buildContext"), "histórico e memória locais devem ser encaminhados");
  assert.match(route,/Intelligence\.handle\(texto\)/,"a calculadora local segura deve ser chamada antes do Qwen");
  assert.match(route,/RaciocinioIA\.resolverCalculoDireto\?\.\(texto\)/,"o resolvedor contextual legado permanece como fallback");

  const withKnowledge = await BACHQwen3.respond("Explique o material do índice local.", {
    knowledgeHits: [{score:0.92,text:"A fotossíntese converte energia luminosa em energia química.",source:{title:"Biologia básica",author:"Equipe editorial",license:"CC BY",path:"biologia/fotossintese.md",url:"https://example.org/biologia"}}],
    maxNewTokens:96
  });
  assert.equal(withKnowledge?.knowledgeUsed,true);
  assert.equal(withKnowledge?.sources?.[0]?.id,"K1");
  assert.match(withKnowledge.text,/\[K1\]/);
  const knowledgeCall = calls.filter(x => x.url.endsWith("/v1/chat/completions")).at(-1);
  const knowledgePayload = JSON.parse(knowledgeCall.options.body);
  assert.ok(knowledgePayload.messages.some(m => m.content.includes("TRECHOS RECUPERADOS DA BASE LOCAL BACH") && m.content.includes("fotossíntese")));
  assert.match(withKnowledge.text,/biologia\/fotossintese\.md/);

  globalThis.fetch = async () => {
    throw new TypeError("Failed to fetch (simulated CORS/network rejection)");
  };
  const offline = await BACHQwen3.respond("Teste de contingência");
  assert.equal(offline, null, "erro de rede/CORS deve devolver null sem bloquear o fallback");
  console.log("PASS: Qwen3 recebe histórico e memória; erro de rede/CORS devolve null para o fallback local.");
} finally {
  globalThis.fetch = realFetch;
}
