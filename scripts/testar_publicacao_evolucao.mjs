import assert from "node:assert/strict";

function storage() {
  const map = new Map();
  return {
    getItem: key => map.get(key) ?? null,
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: key => map.delete(key),
    clear: () => map.clear(),
    key: index => [...map.keys()][index] ?? null,
    get length() { return map.size; }
  };
}
globalThis.localStorage = storage();
globalThis.sessionStorage = storage();
const { publicarArquivosDaProposta } = await import("../evolucao_adm.js?test=publicacao-retomavel");

const proposta = {
  arquivosPropostos: [
    { path: "saber.js", codigo: "export const a = 1;", motivo: "teste" },
    { path: "base.js", codigo: "export const b = 2;", motivo: "teste" }
  ],
  idsAnalisados: ["erro-1"]
};
const chamadas = [];
let falharBase = true;

const primeira = await publicarArquivosDaProposta(proposta, {
  hasGHFn: () => true,
  publicarFn: async (path, codigo) => {
    chamadas.push(path);
    if (path === "base.js" && falharBase) throw new Error("timeout");
    return { ok: true };
  }
});
assert.equal(primeira.completo, false);
assert.deepEqual(primeira.publicados, ["saber.js"]);
assert.equal(proposta.publicados.includes("saber.js"), true);
assert.ok(primeira.falhos.some(x => x.path === "base.js" && /timeout/.test(x.erro)));
assert.deepEqual(chamadas, ["saber.js", "base.js"]);

// Retomar a mesma proposta não pode republicar o arquivo já concluído.
falharBase = false;
const segunda = await publicarArquivosDaProposta(proposta, {
  hasGHFn: () => true,
  publicarFn: async path => {
    chamadas.push(path);
    return { ok: true };
  }
});
assert.equal(segunda.completo, true);
assert.deepEqual(segunda.publicados.sort(), ["base.js", "saber.js"]);
assert.deepEqual(chamadas, ["saber.js", "base.js", "base.js"]);

// Resposta HTTP recusada e exceção devem gerar falha sem marcar sucesso.
const falhaHTTP = await publicarArquivosDaProposta({
  arquivosPropostos: [{ path: "config.json", codigo: "{}", motivo: "teste" }]
}, {
  hasGHFn: () => true,
  publicarFn: async () => ({ ok: false, motivo: "HTTP 403" })
});
assert.equal(falhaHTTP.completo, false);
assert.deepEqual(falhaHTTP.publicados, []);
assert.match(falhaHTTP.falhos[0].erro, /403/);

// Sem credencial não publica e mantém lista explícita de pendências.
const semConfig = await publicarArquivosDaProposta({
  arquivosPropostos: [{ path: "saber.js", codigo: "x", motivo: "teste" }]
}, {
  hasGHFn: () => false,
  publicarFn: async () => { throw new Error("não deveria chamar"); }
});
assert.equal(semConfig.semConfig, true);
assert.equal(semConfig.completo, false);
assert.equal(semConfig.falhos[0].erro, "sem-ghconfig");

// Toda a proposta é validada antes de qualquer publicação: caminho traversal,
// caminhos absolutos, separador invertido, controle e duplicata conflitante.
for (const path of ["../fora.js", "/raiz.js", "pasta\\arquivo.js", "pasta/\u0000ruim.js", ""]) {
  let chamadasInvalidas = 0;
  const resultado = await publicarArquivosDaProposta({
    arquivosPropostos: [{ path, codigo: "x" }]
  }, {
    hasGHFn: () => true,
    publicarFn: async () => { chamadasInvalidas++; return { ok: true }; }
  });
  assert.equal(resultado.completo, false, "Caminho inválido deve bloquear proposta: " + path);
  assert.equal(chamadasInvalidas, 0, "Nenhum arquivo pode ser publicado se a proposta tiver caminho inválido.");
}

let chamadasDuplicata = 0;
const duplicataConflitante = await publicarArquivosDaProposta({
  arquivosPropostos: [
    { path: "saber.js", codigo: "versão A" },
    { path: "saber.js", codigo: "versão B" }
  ]
}, {
  hasGHFn: () => true,
  publicarFn: async () => { chamadasDuplicata++; return { ok: true }; }
});
assert.equal(duplicataConflitante.completo, false);
assert.equal(chamadasDuplicata, 0, "Duplicatas conflitantes devem abortar antes do primeiro efeito.");

const codigoGrande = await publicarArquivosDaProposta({
  arquivosPropostos: [{ path: "grande.js", codigo: "x".repeat(480001) }]
}, {
  hasGHFn: () => true,
  publicarFn: async () => ({ ok: true })
});
assert.equal(codigoGrande.completo, false);
assert.match(codigoGrande.falhos[0].erro, /proposta-invalida/);

console.log("OK: publicação de evolução retomável, falha parcial, HTTP, rede, configuração, validação de caminho e deduplicação.");
