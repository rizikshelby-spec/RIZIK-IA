import { strict as assert } from "node:assert";
import { BACHMemory } from "../memoria_contextual.js";
import { BACHCognition } from "../bach_cognition.js";

function createStorage() {
  const values = new Map();
  return {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, String(value)); },
    removeItem(key) { values.delete(key); }
  };
}

const storage = createStorage();
const brain = {
  getProfile: () => ({}),
  getSessionState: () => ({ threadLog: [] })
};

// O diálogo alterna conversa, pesquisa e resultado de ferramenta antes do follow-up.
const history = [
  { type: "user", text: "Vamos corrigir os dados primeiro e formatar depois. O prazo combinado é dia 18." },
  { type: "bot", text: "Combinado: primeiro corrigimos os dados; depois formatamos. Prazo: dia 18." },
  { type: "user", text: "Pesquise como organizar uma auditoria de dados." },
  { type: "bot", text: "A pesquisa encontrou orientações gerais sobre auditoria e validação de dados." },
  { type: "user", text: "E o prazo?" }
];

const context = BACHMemory.buildContext("E o prazo?", brain, { history, storage });
assert.match(context, /prazo combinado é dia 18/i,
  "o episódio anterior deve sobreviver à alternância entre conversa e pesquisa");
assert.match(context, /Episódios anteriores relevantes/i,
  "a origem histórica deve permanecer identificável");

let memoryCalls = 0;
const result = await BACHCognition.retrieve("E o prazo?", {
  searchKnowledge: async () => [{
    score: 0.91,
    exactMatchRatio: 1,
    exactMatchCount: 1,
    sourceMatchCoverage: 1,
    neuralScore: 0.88,
    retrievalMode: "hybrid",
    text: "Uma auditoria de dados deve registrar critérios, validações e responsáveis.",
    source: { id: "AUDITORIA-GERAL", title: "Auditoria de dados", path: "auditoria/dados.md" }
  }],
  getMemoryContext: () => {
    memoryCalls++;
    return BACHMemory.buildContext("E o prazo?", brain, { history, storage });
  },
  minScore: 0.45
});

assert.equal(memoryCalls, 1, "o follow-up deve carregar memória mesmo com hit RAG");
assert.equal(result?.memoryUsed, true, "a resposta deve combinar memória e evidência nova");
assert.match(result.text, /dia 18/i, "a resposta final deve recuperar o prazo da conversa");
assert.equal(result.hits, 1, "a evidência RAG nova deve continuar separada da memória");

console.log(JSON.stringify({
  status: "passed",
  scenario: "conversa -> pesquisa -> resultado de ferramenta -> follow-up",
  memoryUsed: result.memoryUsed,
  ragHits: result.hits
}, null, 2));
