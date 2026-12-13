import assert from "node:assert/strict";

function criarStorage() {
  const dados = new Map();
  return {
    getItem: chave => dados.has(chave) ? dados.get(chave) : null,
    setItem: (chave, valor) => dados.set(chave, String(valor)),
    removeItem: chave => dados.delete(chave),
    clear: () => dados.clear(),
    key: indice => [...dados.keys()][indice] ?? null,
    get length() { return dados.size; }
  };
}

globalThis.localStorage = criarStorage();
globalThis.sessionStorage = criarStorage();
globalThis.fetch = async () => ({ ok: false });

const { RedeNeural } = await import("../rede_neural.js?v=84");
const { NLUNeural, avaliarConfiancaPredicao } = await import("../nlu_neural.js?v=84");
await RedeNeural.ready;

assert.equal(avaliarConfiancaPredicao({
  calibrated: true,
  effectiveConfidence: 0.82,
  margin: 0.14,
  top3: [{ prob: 0.82 }, { prob: 0.68 }]
}).accepted, true, "Predição calibrada, forte e separada deve ser aceita.");

assert.equal(avaliarConfiancaPredicao({
  calibrated: true,
  effectiveConfidence: 0.77,
  margin: 0.30,
  top3: [{ prob: 0.77 }, { prob: 0.47 }]
}).reason, "low-confidence");

assert.equal(avaliarConfiancaPredicao({
  calibrated: true,
  effectiveConfidence: 0.90,
  margin: 0.08,
  top3: [{ prob: 0.90 }, { prob: 0.82 }]
}).reason, "ambiguous", "Confiança alta não basta quando duas classes estão muito próximas.");

assert.equal(avaliarConfiancaPredicao({
  calibrated: false,
  confidence: 0.86,
  margin: 0.17,
  top3: [{ prob: 0.86 }, { prob: 0.69 }]
}).accepted, false, "Sem calibração, a margem exigida deve ser mais conservadora.");

assert.equal(avaliarConfiancaPredicao({
  calibrated: false,
  confidence: 0.90,
  margin: 0.20,
  top3: [{ prob: 0.90 }, { prob: 0.70 }]
}).accepted, true);

assert.equal(avaliarConfiancaPredicao({
  calibrated: false,
  confidence: NaN,
  margin: 0.30,
  top3: [{ prob: 0.9 }, { prob: 0.6 }]
}).reason, "invalid");

const antes = RedeNeural.getStats();
const frase = "a explicacao ficou confusa depois da conversa";
const predicaoAntes = RedeNeural.predict(frase);
NLUNeural.marcarFalha(frase);
assert.equal(NLUNeural.registrarSucessoAposFalha("agora entendi melhor a explicacao", "pesquisa"), true);
const depois = RedeNeural.getStats();

assert.equal(depois.learnedCount, antes.learnedCount + 1, "Reformulação aceita deve entrar na fila de amostras.");
assert.equal(depois.epochs, antes.epochs, "Reformulação não pode treinar pesos automaticamente.");
assert.deepEqual(
  RedeNeural.predict(frase),
  predicaoAntes,
  "Apenas registrar uma amostra não pode alterar previsões nem pesos."
);

const persistido = JSON.parse(localStorage.getItem("bach_neural_local_v3"));
assert.ok(persistido.extraSamples.some(x => x[0] === frase && x[1] === "pesquisa"));

assert.equal(RedeNeural.registrarAmostra("texto com pessoa@example.com", "pesquisa"), false);
assert.equal(RedeNeural.registrarAmostra("texto de teste", "categoria_inexistente"), false);
console.log("OK: limiar de confiança + margem, abstenção seletiva e fila de amostras sem treino implícito.");
