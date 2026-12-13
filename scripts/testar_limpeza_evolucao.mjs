import assert from "node:assert/strict";

const KEYS = {
  fail: "bach_failures_v1",
  corr: "bach_autocorrecoes_v1",
  adm: "bach_adm_erros_v1",
  evol: "bach_evolucao_adm_v1"
};

function criarStorage(seed = {}, falhas = {}) {
  const mapa = new Map(Object.entries(seed));
  return {
    mapa,
    getItem(key) {
      if (falhas.getItem) throw new Error("StorageReadError");
      return mapa.has(key) ? mapa.get(key) : null;
    },
    setItem(key, value) {
      if (falhas.setItem?.(key)) throw new Error("QuotaExceededError");
      mapa.set(key, String(value));
    },
    removeItem(key) {
      if (falhas.removeItem?.(key)) throw new Error("StorageUnavailable");
      mapa.delete(key);
    },
    clear() { mapa.clear(); },
    key(index) { return [...mapa.keys()][index] ?? null; },
    get length() { return mapa.size; }
  };
}

function seed() {
  return {
    [KEYS.fail]: JSON.stringify([{ id: "fail-1" }]),
    [KEYS.corr]: JSON.stringify([{ id: "corr-1" }, { id: "corr-2" }]),
    [KEYS.adm]: JSON.stringify([{ id: "adm-1" }, { id: "adm-2" }, { id: "adm-3" }]),
    [KEYS.evol]: JSON.stringify({
      processados: ["erro-antigo"],
      historico: [{ at: 123, saberes: 2, arquivos: 1 }],
      totalEvolucoes: 7
    })
  };
}

const nowOriginal = Date.now;
let now = 2_000_000_000_000;
Date.now = () => now;

const armazenamento = criarStorage(seed());
globalThis.localStorage = armazenamento;
globalThis.sessionStorage = armazenamento;
const { EvolucaoADM } = await import("../evolucao_adm.js?test=limpeza-confirmacao");

// Confirmação isolada e usuário sem privilégio não podem disparar a limpeza.
const confirmarSemPedido = await EvolucaoADM.comando("/evoluir confirmar-limpeza", true, {});
assert.match(confirmarSemPedido.texto, /Não há solicitação de limpeza pendente/i);
const tentarSemAdm = await EvolucaoADM.comando("/evoluir limpar", false, {});
assert.match(tentarSemAdm.texto, /exclusivo do modo administrador/i);
for (const [key, value] of Object.entries(seed())) assert.equal(armazenamento.getItem(key), value);

// O pedido apenas mostra o escopo; não pode apagar imediatamente.
const pedido = await EvolucaoADM.comando("/evoluir limpar", true, {});
assert.match(pedido.texto, /Confirmação necessária/i);
assert.match(pedido.texto, /3.*registros/s);
for (const [key, value] of Object.entries(seed())) assert.equal(armazenamento.getItem(key), value);

// Mudança nos dados entre pedido e confirmação invalida a aprovação.
armazenamento.setItem(KEYS.fail, JSON.stringify([{ id: "novo-erro" }]));
const mudou = await EvolucaoADM.comando("/evoluir confirmar-limpeza", true, {});
assert.match(mudou.texto, /registros mudaram/i);
assert.notEqual(armazenamento.getItem(KEYS.fail), null);
assert.notEqual(armazenamento.getItem(KEYS.adm), null);

// Nova solicitação pode ser cancelada sem qualquer alteração.
const antesCancelar = Object.fromEntries(Object.keys(seed()).map(k => [k, armazenamento.getItem(k)]));
await EvolucaoADM.comando("/evoluir limpar", true, {});
const cancelado = await EvolucaoADM.comando("/evoluir cancelar-limpeza", true, {});
assert.match(cancelado.texto, /cancelada/i);
for (const [key, value] of Object.entries(antesCancelar)) assert.equal(armazenamento.getItem(key), value);

// Confirmação expirada não executa a limpeza.
await EvolucaoADM.comando("/evoluir limpar", true, {});
now += 60_001;
const expirado = await EvolucaoADM.comando("/evoluir confirmar-limpeza", true, {});
assert.match(expirado.texto, /expirou/i);
assert.notEqual(armazenamento.getItem(KEYS.adm), null);

// Confirmação válida apaga três conjuntos e zera processados, preservando histórico.
const pedidoFinal = await EvolucaoADM.comando("/evoluir limpar", true, {});
assert.match(pedidoFinal.texto, /Confirmação necessária/i);
const confirmado = await EvolucaoADM.comando("/evoluir confirmar-limpeza", true, {});
assert.match(confirmado.texto, /concluída e verificada/i);
for (const key of [KEYS.fail, KEYS.corr, KEYS.adm]) assert.equal(armazenamento.getItem(key), null);
const stateFinal = JSON.parse(armazenamento.getItem(KEYS.evol));
assert.deepEqual(stateFinal.processados, []);
assert.equal(stateFinal.totalEvolucoes, 7);
assert.equal(stateFinal.historico.length, 1);

// Falha parcial ao remover deve tentar restaurar todos os dados anteriores.
let falharUmaVez = true;
const storageComFalha = criarStorage(seed(), {
  removeItem: key => {
    if (key === KEYS.corr && falharUmaVez) {
      falharUmaVez = false;
      throw new Error("StorageUnavailable");
    }
  }
});
globalThis.localStorage = storageComFalha;
globalThis.sessionStorage = storageComFalha;
const { EvolucaoADM: BrainFalhaRemocao } = await import("../evolucao_adm.js?test=limpeza-rollback-remove");
await BrainFalhaRemocao.comando("/evoluir limpar", true, {});
const rollbackRemocao = await BrainFalhaRemocao.comando("/evoluir confirmar-limpeza", true, {});
assert.match(rollbackRemocao.texto, /Restaurei e conferi/i);
for (const [key, value] of Object.entries(seed())) assert.equal(storageComFalha.getItem(key), value);

// Falha única ao salvar estado final deve restaurar os logs removidos.
let falharEstadoUmaVez = true;
const storageComFalhaEstado = criarStorage(seed(), {
  setItem: key => {
    if (key === KEYS.evol && falharEstadoUmaVez) {
      falharEstadoUmaVez = false;
      throw new Error("QuotaExceededError");
    }
  }
});
globalThis.localStorage = storageComFalhaEstado;
globalThis.sessionStorage = storageComFalhaEstado;
const { EvolucaoADM: BrainFalhaEstado } = await import("../evolucao_adm.js?test=limpeza-rollback-state");
await BrainFalhaEstado.comando("/evoluir limpar", true, {});
const rollbackEstado = await BrainFalhaEstado.comando("/evoluir confirmar-limpeza", true, {});
assert.match(rollbackEstado.texto, /Restaurei e conferi/i);
for (const [key, value] of Object.entries(seed())) assert.equal(storageComFalhaEstado.getItem(key), value);

// Falha ao ler storage deve negar o pedido, não assumir que as listas estão vazias.
globalThis.localStorage = criarStorage({}, { getItem: true });
globalThis.sessionStorage = globalThis.localStorage;
const { EvolucaoADM: BrainSemLeitura } = await import("../evolucao_adm.js?test=limpeza-sem-leitura");
const semLeitura = await BrainSemLeitura.comando("/evoluir limpar", true, {});
assert.match(semLeitura.texto, /não consegui ler/i);

Date.now = nowOriginal;
console.log("OK: confirmação explícita, escopo vinculado, cancelamento, expiração, mudanças concorrentes e rollback de falhas na limpeza.");
