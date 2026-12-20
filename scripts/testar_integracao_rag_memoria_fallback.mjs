import { strict as assert } from "node:assert";
import { BACHCognition } from "../bach_cognition.js";

// Exercita a rota real de recuperação e composição sem carregar nem chamar LLM.
const question = "Qual decisão foi registrada sobre o projeto BACH?";
let memoryCalls = 0;
let knowledgeCalls = 0;
const result = await BACHCognition.retrieve(question, {
  searchKnowledge: async (query) => {
    knowledgeCalls++;
    assert.equal(query, question.replace(/[?!.]+$/, "").trim(),
      "a recuperação deve normalizar a pontuação final antes de consultar o índice");
    return [{
      score: 0.92,
      exactMatchRatio: 1,
      exactMatchCount: 3,
      sourceMatchCoverage: 1,
      neuralScore: 0.91,
      retrievalMode: "hybrid",
      text: "O projeto BACH mantém a recuperação local e preserva a memória episódica para continuidade entre conversas.",
      source: { id: "BACH-LOCAL", title: "Decisões do projeto BACH", path: "bach/decisoes.md" }
    }];
  },
  getMemoryContext: () => {
    memoryCalls++;
    return "Episódios anteriores relevantes (memória local):\n1. [decision · resolved · BACH AI] Decidimos preservar a recuperação local e manter a memória episódica entre conversas.";
  },
  limit: 3
});

assert.equal(knowledgeCalls, 1, "a recuperação RAG deve ser consultada uma vez");
assert.equal(memoryCalls, 1, "a memória contextual deve ser consultada quando a pergunta trata do projeto");
assert.ok(result?.text, "RAG + memória devem produzir resposta sem depender de modelo conversacional");
assert.equal(result.hits, 1, "a resposta deve preservar a evidência local validada");
assert.equal(result.memoryUsed, true, "a resposta deve sinalizar uso de memória");
assert.match(result.text, /recuperação local|memória episódica/i);
assert.match(result.text, /fontes locais|origem/i);


let fallbackMemoryCalls = 0;
const memoryOnly = await BACHCognition.retrieve("Qual decisão ficou registrada no projeto BACH?", {
  searchKnowledge: async () => [],
  getMemoryContext: () => {
    fallbackMemoryCalls++;
    return "Episódios anteriores relevantes (memória local):\n1. [decision · resolved · BACH AI] Decidimos preservar a recuperação local e manter a memória episódica entre conversas.";
  }
});
assert.equal(fallbackMemoryCalls, 1, "o fallback deve consultar memória mesmo sem hits RAG");
assert.ok(memoryOnly?.text, "memória relevante deve sustentar uma resposta de continuidade sem RAG");
assert.equal(memoryOnly.hits, 0, "não deve inventar evidência RAG");
assert.equal(memoryOnly.memoryUsed, true);
assert.match(memoryOnly.text, /preservar a recuperação local/i, "a decisão recuperada precisa aparecer no texto final");
assert.match(memoryOnly.text, /conversa anterior/i, "a resposta deve identificar que se trata de memória histórica");


let followupMemoryCalls = 0;
const followup = await BACHCognition.retrieve("E o prazo?", {
  searchKnowledge: async () => [{
    score: 0.90,
    exactMatchRatio: 1,
    exactMatchCount: 1,
    sourceMatchCoverage: 1,
    neuralScore: 0.88,
    retrievalMode: "hybrid",
    text: "O prazo registrado para a próxima revisão é dia 18.",
    source: { id: "BACH-PRAZO", title: "Prazo de revisão", path: "bach/prazos.md" }
  }],
  getMemoryContext: () => {
    followupMemoryCalls++;
    return "Episódios anteriores relevantes (memória local):\n1. [decision · resolved · BACH AI] Decidimos revisar os dados primeiro e formatar o material depois; o prazo combinado foi dia 18.";
  }
});
assert.equal(followupMemoryCalls, 1, "perguntas curtas de continuidade devem carregar memória mesmo com hit RAG");
assert.equal(followup?.memoryUsed, true, "o contexto anterior deve ser combinado à evidência nova");
assert.match(followup.text, /prazo combinado foi dia 18/i, "a resposta deve recuperar o detalhe da conversa anterior");

console.log(JSON.stringify({
  status: "passed",
  flow: ["pergunta", "RAG local", "memória contextual", "composição determinística"],
  llm: "não chamado",
  evidenceHits: result.hits,
  memoryUsed: result.memoryUsed
}, null, 2));
