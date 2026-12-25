import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { BACHCapacidadesProfundas as Prof } from "../capacidades_profundas.js";
import { auditarSemIAExterna } from "../capacidades_avancadas.js";

// Regra do mantenedor também nesta camada: só a BACH, nenhuma outra IA.
const fonte = readFileSync(new URL("../capacidades_profundas.js", import.meta.url), "utf8");
assert.equal(auditarSemIAExterna(fonte).ok, true);

// Atenção: token repetido atende ao original; máscara causal respeitada.
const atencao = Prof.atencaoMultiCabeca(
  [[2, 0, 0, 0], [0, 2, 0, 0], [2, 0, 0, 0]],
  { cabecas: 2, causal: true }
);
assert.equal(atencao.saida.length, 3);
assert.equal(atencao.pesosPorCabeca[0][0][2], 0); // não vê o futuro
assert.ok(atencao.pesosPorCabeca[0][2][0] > atencao.pesosPorCabeca[0][2][1]);

// Aprendizado contínuo com EWC esquece menos que sem proteção.
function gerarTarefa(sinal, n = 60) {
  const dados = [];
  for (let i = 0; i < n; i++) {
    const x0 = (i % 10) / 5 - 1;
    const x1 = ((i * 7) % 10) / 5 - 1;
    dados.push({ x: [x0, x1], y: sinal(x0, x1) ? 1 : 0 });
  }
  return dados;
}
const tarefaA = gerarTarefa((x0) => x0 > 0);
const tarefaB = gerarTarefa((x0, x1) => x1 > 0);
const comEWC = Prof.criarClassificadorContinuo(2);
comEWC.treinarTarefa(tarefaA);
const acuraciaAAntes = comEWC.acuracia(tarefaA);
comEWC.treinarTarefa(tarefaB, { lambdaEWC: 5 });
const semEWC = Prof.criarClassificadorContinuo(2);
semEWC.treinarTarefa(tarefaA);
semEWC.treinarTarefa(tarefaB, { lambdaEWC: 0 });
assert.ok(acuraciaAAntes >= 0.9, `A antes: ${acuraciaAAntes}`);
assert.ok(
  comEWC.acuracia(tarefaA) >= semEWC.acuracia(tarefaA),
  `EWC deveria reter A melhor: ${comEWC.acuracia(tarefaA)} vs ${semEWC.acuracia(tarefaA)}`
);
// Trade-off estabilidade/plasticidade: proteger A custa um pouco de B,
// mas sem EWC a tarefa A desaba (esquecimento catastrófico).
assert.ok(comEWC.acuracia(tarefaA) > semEWC.acuracia(tarefaA));
assert.ok(comEWC.acuracia(tarefaB) >= 0.65, `B com EWC: ${comEWC.acuracia(tarefaB)}`);

// Buffer de replay priorizado.
const buffer = Prof.criarBufferReplay(3);
buffer.adicionar("comum", 0.1);
buffer.adicionar("surpreendente", 5);
buffer.adicionar("medio", 1);
buffer.adicionar("descartavel", 0.01);
assert.equal(buffer.tamanho, 3);
assert.ok(buffer.amostrar(2).includes("surpreendente"));

// Conformal: conjunto cobre a verdade na taxa alvo e sinaliza incerteza.
const calibracao = [];
for (let i = 0; i < 100; i++) {
  const p = 0.45 + (i % 40) / 100; // 0.45..0.84 para o rótulo certo
  calibracao.push({ probabilidades: { sim: p, nao: 1 - p }, rotulo: "sim" });
}
const conformal = Prof.calibrarConformal(calibracao, { alfa: 0.1 });
assert.equal(conformal.coberturaAlvo, 0.9);
const conjuntoCerto = conformal.conjunto({ sim: 0.95, nao: 0.05 });
assert.deepEqual(conjuntoCerto.rotulos, ["sim"]);
assert.equal(conjuntoCerto.incerto, false);
const conjuntoDuvida = conformal.conjunto({ sim: 0.51, nao: 0.49 });
assert.equal(conjuntoDuvida.incerto, true);

// ECE: confiança honesta tem erro baixo; confiança mentirosa, alto.
const honesto = Array.from({ length: 100 }, (_, i) => ({ confianca: 0.8, correto: i < 80 }));
const mentiroso = Array.from({ length: 100 }, (_, i) => ({ confianca: 0.99, correto: i < 50 }));
assert.ok(Prof.erroCalibracaoEsperado(honesto) < 0.05);
assert.ok(Prof.erroCalibracaoEsperado(mentiroso) > 0.4);

// MCTS encontra o caminho do ouro.
const mundo = {
  inicio: { posicao: "inicio" },
  acoes: (estado) => (estado.posicao === "inicio" ? ["esquerda", "direita"]
    : estado.posicao === "direita" ? ["ouro", "pedra"] : []),
  aplicar: (estado, acao) => ({ posicao: acao }),
  terminal: (estado) => ["esquerda", "ouro", "pedra"].includes(estado.posicao),
  recompensa: (estado) => (estado.posicao === "ouro" ? 1 : 0),
};
const decisao = Prof.buscarMCTS(mundo.inicio, { ...mundo, simulacoes: 400 });
assert.equal(decisao.melhorAcao, "direita", JSON.stringify(decisao.estatisticas));

// Síntese de programa descobre a regra 2x + y (ou equivalente menor).
const sintese = Prof.sintetizarPrograma([
  { entrada: [1, 1], saida: 3 },
  { entrada: [2, 0], saida: 4 },
  { entrada: [0, 3], saida: 3 },
  { entrada: [3, 2], saida: 8 },
  { entrada: [-1, 1], saida: -1 },
]);
assert.equal(sintese.encontrada, true);
assert.equal(sintese.avaliar(5, 2), 12, sintese.expressao);
assert.equal(sintese.avaliar(0, 0), 0);

// Regressão simbólica aproxima y = x^2 + 1 com ruído pequeno.
const pontos = [];
for (let x = -2; x <= 2; x += 0.5) {
  pontos.push({ x, y: x * x + 1 + ((Math.round(x * 10) % 3) - 1) * 0.02 });
}
const regressao = Prof.regressaoSimbolica(pontos, { geracoes: 90 });
assert.ok(regressao.rmse < 0.35, `${regressao.expressao} rmse=${regressao.rmse}`);
assert.ok(Math.abs(regressao.avaliar(3) - 10) < 2.5, regressao.expressao);

// Modelo de mundo prevê e mede surpresa.
const modeloMundo = Prof.criarModeloMundo();
for (let i = 0; i < 9; i++) modeloMundo.observar("porta-fechada", "abrir", "porta-aberta");
modeloMundo.observar("porta-fechada", "abrir", "porta-fechada");
const previsao = modeloMundo.prever("porta-fechada", "abrir");
assert.equal(previsao[0].estado, "porta-aberta");
assert.ok(previsao[0].probabilidade > 0.8);
assert.ok(
  modeloMundo.surpresa("porta-fechada", "abrir", "porta-fechada") >
  modeloMundo.surpresa("porta-fechada", "abrir", "porta-aberta")
);
assert.equal(modeloMundo.incerteza("nunca-visto", "agir"), 1);

// Otimização bayesiana sugere dentro do intervalo, perto do pico conhecido.
const otimizacao = Prof.otimizarBayesiano(
  [
    { x: 0.1, y: -0.36 },
    { x: 0.4, y: -0.09 },
    { x: 0.9, y: -0.04 },
  ],
  { intervalo: [0, 1] }
);
assert.ok(otimizacao.sugestao >= 0 && otimizacao.sugestao <= 1);
assert.ok(otimizacao.sugestao > 0.45, `sugestão ${otimizacao.sugestao}`);
assert.ok(otimizacao.melhoriaEsperada >= 0);
assert.ok(Math.abs(otimizacao.posterior(0.9).media - -0.04) < 0.15);

// Causal: paradoxo de Simpson — ingênuo negativo, ajustado positivo.
const dadosCausais = [];
const encher = (gravidade, tratado, total, curados) => {
  for (let i = 0; i < total; i++) {
    dadosCausais.push({ gravidade, tratado, curado: i < curados ? 1 : 0 });
  }
};
encher("leve", true, 20, 18);
encher("leve", false, 80, 64);
encher("grave", true, 80, 40);
encher("grave", false, 20, 4);
const causal = Prof.estimarEfeitoCausal(dadosCausais, {
  tratamento: "tratado",
  resultado: "curado",
  confundidores: ["gravidade"],
});
assert.ok(causal.efeitoIngenuo < 0, `ingênuo ${causal.efeitoIngenuo}`);
assert.ok(causal.efeitoAjustado > 0.05, `ajustado ${causal.efeitoAjustado}`);

// Interação tardia MaxSim.
const notaBoa = Prof.pontuarInteracaoTardia(
  [[1, 0], [0, 1]],
  [[0.9, 0.1], [0.1, 0.9], [0.5, 0.5]]
);
const notaRuim = Prof.pontuarInteracaoTardia(
  [[1, 0], [0, 1]],
  [[-1, 0], [0, -1]]
);
assert.ok(notaBoa > 0.85, `MaxSim bom ${notaBoa}`);
assert.ok(notaRuim <= 0);

// Meta-aprendizado: adaptação rápida a tarefa nova parecida.
function tarefaMeta(deslocamento) {
  const dados = [];
  for (let i = 0; i < 40; i++) {
    const x0 = (i % 10) / 5 - 1;
    const x1 = ((i * 3) % 10) / 5 - 1;
    dados.push({ x: [x0, x1], y: x0 + 0.5 * x1 + deslocamento > 0 ? 1 : 0 });
  }
  return dados;
}
const meta = Prof.metaAprender(
  [tarefaMeta(-0.1), tarefaMeta(0.1), tarefaMeta(0)],
  { dimensao: 2 }
);
const adaptado = meta.adaptar(tarefaMeta(0.05), { passos: 5 });
assert.ok(adaptado.acuracia(tarefaMeta(0.05)) >= 0.85,
  `meta acurácia ${adaptado.acuracia(tarefaMeta(0.05))}`);

console.log(
  "Capacidades profundas: atenção, EWC, replay, conformal, calibração, MCTS, " +
  "síntese, regressão simbólica, modelo de mundo, otimização bayesiana, " +
  "causal, MaxSim e meta-aprendizado validados — só a BACH."
);
