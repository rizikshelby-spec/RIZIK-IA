import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  criarSombraFluxo,
  CHAVE_REGISTROS,
  CHAVE_DESLIGADA,
} from "../bach_sombra_fluxo.js";
import { auditarSemIAExterna } from "../capacidades_avancadas.js";

// Regra só BACH também neste módulo.
const fonte = readFileSync(new URL("../bach_sombra_fluxo.js", import.meta.url), "utf8");
assert.equal(auditarSemIAExterna(fonte).ok, true);

// Armazenamento falso em memória, como o localStorage do navegador.
function armazenamentoFalso() {
  const dados = new Map();
  return {
    getItem: (chave) => dados.get(chave) ?? null,
    setItem: (chave, valor) => dados.set(chave, String(valor)),
    removeItem: (chave) => dados.delete(chave),
    dados,
  };
}

const storage = armazenamentoFalso();
const sombra = criarSombraFluxo({ storage, limite: 5 });

// Registra detecção, tipo, latência e se teria acionado.
const r1 = sombra.registrar("quanto é 12 + 30?");
assert.equal(r1.acionaria, true);
assert.equal(r1.principal, "conta");
assert.ok(r1.latenciaMs >= 0);
assert.equal(r1.dentroDoOrcamento, true);

const r2 = sombra.registrar("oi, tudo bem com você?");
assert.equal(r2.acionaria, false);
assert.equal(r2.principal, null);

const r3 = sombra.registrar("que dia é daqui a 10 dias?");
assert.equal(r3.acionaria, true);
assert.equal(r3.principal, "data");

// Privacidade: nenhum registro guarda o texto da mensagem.
const bruto = storage.dados.get(CHAVE_REGISTROS);
assert.ok(!bruto.includes("quanto é"));
assert.ok(!bruto.includes("tudo bem"));
for (const registro of sombra.registros()) {
  assert.equal("texto" in registro, false);
  assert.equal("mensagem" in registro, false);
  assert.equal("resposta" in registro, false);
}

// Mensagem vazia não registra.
assert.equal(sombra.registrar("   "), null);
assert.equal(sombra.resumo().total, 3);

// Resumo e exportação para rotular depois.
const resumo = sombra.resumo();
assert.equal(resumo.acionamentos, 2);
assert.equal(resumo.porTipo.conta, 1);
assert.equal(resumo.porTipo.data, 1);
assert.ok(resumo.latenciaP95Ms <= 300);
const exportado = JSON.parse(sombra.exportar());
assert.equal(exportado.registros.length, 3);

// Limite de registros: guarda só os mais recentes.
for (let i = 0; i < 5; i++) sombra.registrar("oi de novo");
assert.equal(sombra.registros().length, 5);

// Desligar: não registra mais. Religar: volta a registrar.
sombra.desligar();
assert.equal(sombra.ativo(), false);
assert.equal(storage.dados.get(CHAVE_DESLIGADA), "1");
assert.equal(sombra.registrar("quanto é 2 + 2?"), null);
sombra.ligar();
assert.equal(sombra.ativo(), true);
assert.ok(sombra.registrar("quanto é 2 + 2?"));

// Limpar apaga os registros.
sombra.limpar();
assert.equal(sombra.registros().length, 0);
assert.equal(storage.dados.has(CHAVE_REGISTROS), false);

// Falha de armazenamento não derruba nada: registrar não lança erro.
const storageQuebrado = {
  getItem: () => { throw new Error("falha"); },
  setItem: () => { throw new Error("falha"); },
  removeItem: () => { throw new Error("falha"); },
};
const sombraQuebrada = criarSombraFluxo({ storage: storageQuebrado });
assert.doesNotThrow(() => sombraQuebrada.registrar("quanto é 3 + 4?"));
assert.doesNotThrow(() => sombraQuebrada.desligar());
assert.doesNotThrow(() => sombraQuebrada.limpar());

// A ligação no index.html é mínima, opcional e protegida.
const index = readFileSync(new URL("../index.html", import.meta.url), "utf8");
assert.ok(index.includes('loadMod("bach_sombra_fluxo.js", "./bach_sombra_fluxo.js?v=1", true)'));
assert.ok(index.includes("try { BACHSombraFluxo.registrar(texto); } catch {}"));

console.log("Sombra no fluxo só registrando: detecção, tipo e latência gravados sem texto, desligável e à prova de falha.");
