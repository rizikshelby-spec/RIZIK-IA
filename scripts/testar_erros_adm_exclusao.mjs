import assert from "node:assert/strict";
import fs from "node:fs";

function storageSimulado(inicial = {}, falhas = {}) {
  const mapa = new Map(Object.entries(inicial));
  return {
    getItem: chave => mapa.has(chave) ? mapa.get(chave) : null,
    setItem: (chave, valor) => {
      if (falhas.setItem) throw new Error("QuotaExceededError");
      mapa.set(chave, String(valor));
    },
    removeItem: chave => {
      if (falhas.removeItem) throw new Error("StorageUnavailable");
      mapa.delete(chave);
    },
    clear: () => mapa.clear(),
    key: indice => [...mapa.keys()][indice] ?? null,
    get length() { return mapa.size; }
  };
}

globalThis.localStorage = storageSimulado();
globalThis.sessionStorage = globalThis.localStorage;
const { ErrosADM } = await import("../erros_adm.js?test=exclusao-atomica");

const primeiro = ErrosADM.registrar({ tipo: "teste", entrada: "primeiro erro de teste" });
const segundo = ErrosADM.registrar({ tipo: "teste", entrada: "segundo erro de teste" });
assert.ok(primeiro?.id && segundo?.id);
assert.equal(ErrosADM.contar(), 2);
assert.equal(ErrosADM.excluir("id-inexistente"), 0);
assert.equal(ErrosADM.excluir(primeiro.id), 1);
assert.equal(ErrosADM.contar(), 1);
assert.equal(ErrosADM.excluirVarios([segundo.id]), 1);
assert.equal(ErrosADM.contar(), 0);

const terceiro = ErrosADM.registrar({ tipo: "teste", entrada: "terceiro erro de teste" });
assert.ok(terceiro?.id);
assert.equal(ErrosADM.limparTudo(), true);
assert.equal(ErrosADM.contar(), 0);

// Storage de leitura funcional, mas incapaz de gravar/remover.
// Nenhuma ação destrutiva deve declarar sucesso nem alterar o estado observado.
const itens = [
  { id: "erro-1", at: 100, tipo: "teste", entrada: "registro um", resposta: "", motivo: "" },
  { id: "erro-2", at: 101, tipo: "teste", entrada: "registro dois", resposta: "", motivo: "" }
];
globalThis.localStorage = storageSimulado({
  bach_adm_erros_v1: JSON.stringify(itens)
}, { setItem: true, removeItem: true });
globalThis.sessionStorage = globalThis.localStorage;
const { ErrosADM: ErrosSemGravacao } = await import("../erros_adm.js?test=exclusao-sem-storage");
assert.equal(ErrosSemGravacao.excluir("erro-1"), -1);
assert.equal(ErrosSemGravacao.excluirVarios(["erro-1", "erro-2"]), -1);
assert.equal(ErrosSemGravacao.limparTudo(), false);
assert.equal(ErrosSemGravacao.registrar({ tipo: "teste", entrada: "nao deve ser confirmada" }), null);
assert.equal(ErrosSemGravacao.contar(), 2, "Falhas de persistência devem preservar os registros existentes.");

const index = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
assert.match(index, /confirm\("Excluir este registro de erro da Central ADM\?"/,
  "Exclusão individual também deve pedir confirmação.");
assert.match(index, /if \(removido < 0\).*O erro continua registrado/s,
  "A interface deve informar quando a gravação da exclusão falhar.");
assert.match(index, /if \(!ErrosADM\.limparTudo\(\)\).*continuam registrados/s,
  "A interface não pode simular sucesso ao limpar tudo sem persistência.");

console.log("OK: exclusão individual, múltipla e total; confirmação no botão; e falhas de storage sem sucesso falso.");
