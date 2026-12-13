import assert from "node:assert/strict";

function criarStorage({ falharEscrita = false } = {}) {
  const mapa = new Map();
  return {
    mapa,
    getItem: key => mapa.get(key) ?? null,
    setItem: (key, value) => {
      if (falharEscrita) throw new Error("QuotaExceededError");
      mapa.set(key, String(value));
    },
    removeItem: key => mapa.delete(key),
    clear: () => mapa.clear(),
    key: index => [...mapa.keys()][index] ?? null,
    get length() { return mapa.size; }
  };
}

const agoraOriginal = Date.now;
let agora = 1_900_000_000_000;
Date.now = () => agora;

const storage = criarStorage();
globalThis.localStorage = storage;
globalThis.sessionStorage = storage;
delete globalThis.indexedDB;

const { Arquivos } = await import("../arquivos.js?test=confirmacao-exclusao");
const item = Arquivos.salvar({
  nome: "contrato importante.txt",
  pasta: "Documentos",
  texto: "Conteúdo que não deve ser apagado sem confirmação."
});
assert.equal(Arquivos.total(), 1);

const pedido = Arquivos.comando("/apagar contrato importante.txt");
assert.match(pedido, /Confirmação necessária/i);
assert.match(pedido, /\/confirmar apagar contrato importante\.txt/);
assert.equal(Arquivos.total(), 1, "Solicitar exclusão não pode remover o arquivo.");

const nomeDivergente = Arquivos.comando("/confirmar apagar outro arquivo.txt");
assert.match(nomeDivergente, /não corresponde/i);
assert.equal(Arquivos.total(), 1, "Nome divergente não pode confirmar a exclusão.");

const cancelado = Arquivos.comando("/cancelar apagar");
assert.match(cancelado, /cancelada/i);
assert.equal(Arquivos.total(), 1, "Cancelar deve preservar o arquivo.");
assert.match(Arquivos.comando("/confirmar apagar contrato importante.txt"), /Não há exclusão pendente/i);

Arquivos.comando("/apagar contrato importante.txt");
agora += 120_001;
const expirado = Arquivos.comando("/confirmar apagar contrato importante.txt");
assert.match(expirado, /expirou/i);
assert.equal(Arquivos.total(), 1, "Confirmação expirada não pode apagar o arquivo.");

agora += 1;
Arquivos.comando("/apagar contrato importante.txt");
const confirmado = Arquivos.comando("/confirmar apagar contrato importante.txt");
assert.match(confirmado, /Exclusão confirmada/i);
assert.equal(Arquivos.total(), 0);
const tombstones = JSON.parse(storage.getItem("bach_arquivos_exclusoes_v1"));
assert.ok(tombstones.includes(item.id), "ID excluído precisa ficar registrado persistentemente.");

// Simula recarregamento do módulo e valida que a cópia compacta antiga não reaparece.
storage.setItem("bach_arquivos_v1", JSON.stringify([{
  id: item.id,
  nome: item.nome,
  pasta: item.pasta,
  tipo: "texto",
  texto: "cópia antiga",
  resumo: "",
  tamanho: 12,
  em: agora
}]));
const recarregado = await import("../arquivos.js?test=confirmacao-exclusao-reload");
assert.equal(recarregado.Arquivos.total(), 0, "Tombstone persistente deve impedir ressurreição após reload.");

// Se o storage não aceita escrita, o fluxo deve falhar fechado e manter o arquivo.
const storageCheio = criarStorage({ falharEscrita: true });
globalThis.localStorage = storageCheio;
globalThis.sessionStorage = storageCheio;
const semQuota = await import("../arquivos.js?test=confirmacao-exclusao-quota");
const local = semQuota.Arquivos.salvar({
  nome: "backup.txt",
  pasta: "Documentos",
  texto: "não apagar sem registro durável"
});
semQuota.Arquivos.comando("/apagar backup.txt");
const falhaQuota = semQuota.Arquivos.comando("/confirmar apagar backup.txt");
assert.match(falhaQuota, /não consegui gravar/i);
assert.equal(semQuota.Arquivos.total(), 1, "Falha ao persistir tombstone deve preservar o arquivo.");
assert.equal(storageCheio.getItem("bach_arquivos_exclusoes_v1"), null);

Date.now = agoraOriginal;
console.log("OK: dupla confirmação, nome vinculado, cancelamento, expiração, tombstone após reload e falha de quota fail-closed.");
