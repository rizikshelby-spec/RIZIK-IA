import assert from "node:assert/strict";
import fs from "node:fs";
import { criarSombraFinal, classificarPorta } from "../bach_sombra_final.js";
import { auditarSemIAExterna } from "../capacidades_avancadas.js";

// Classificação determinística por porta, na prioridade do sistema final.
assert.equal(classificarPorta("quanto é 2 + 2?").porta, "matematica");
assert.equal(classificarPorta("some vinte e cinco com 17").porta, "matematica");
assert.equal(classificarPorta("acrescente 19 a 44").porta, "matematica");
assert.equal(classificarPorta("quem é você?").porta, "identidade");
assert.equal(classificarPorta("qual o seu nome?").porta, "identidade");
assert.equal(classificarPorta("meu nome é Exemplo").porta, "memoria");
assert.equal(classificarPorta("qual meu nome?").porta, "memoria");
assert.equal(classificarPorta("oi").porta, "social");
assert.equal(classificarPorta("tchau").porta, "social");
assert.equal(classificarPorta("obrigado").porta, "social");
assert.equal(classificarPorta("o que é fotossíntese?").porta, "verbete_candidato");
assert.equal(classificarPorta("quem foi Machado de Assis?").porta, "verbete_candidato");
assert.equal(classificarPorta("e isso?").porta, "ambiguo");
assert.equal(classificarPorta("o que é isso?").porta, "ambiguo");
assert.equal(classificarPorta("escreve um poema sobre o mar").porta, "fora");
assert.equal(classificarPorta("quanto custa um carro?").porta, "fora");
// Prioridade: matemática vence mesmo com saudação; identidade vence verbete.
assert.equal(classificarPorta("oi, quanto é 3 vezes 4?").porta, "matematica");
assert.equal(classificarPorta("").porta, "fora");

// Registro só com metadados: sem texto, sem valor calculado, sem dado pessoal.
const dados = new Map();
const storage = {
  getItem: (k) => dados.get(k) ?? null,
  setItem: (k, v) => dados.set(k, String(v)),
  removeItem: (k) => dados.delete(k),
};
let relogioValor = 1000;
const sombra = criarSombraFinal({ storage, limite: 3, relogio: () => (relogioValor += 2) });
const r1 = sombra.registrar("quanto é 12345 + 67890?");
assert.equal(r1.porta, "matematica");
assert.equal(r1.tamanhoMensagem, "quanto é 12345 + 67890?".length);
assert.ok(typeof r1.latenciaMs === "number" && r1.latenciaMs >= 0);
assert.deepEqual(Object.keys(r1).sort(), ["em", "latenciaMs", "porta", "tamanhoMensagem", "tipo", "versao"]);
const r2 = sombra.registrar("meu nome é NomeSecretoExemplo e moro em CidadeSecretaExemplo");
assert.equal(r2.porta, "memoria");
assert.equal(sombra.registrar(""), null);
assert.equal(sombra.registrar(null), null);
const guardado = [...dados.values()].join(" ");
for (const proibido of ["12345", "67890", "80235", "NomeSecretoExemplo", "CidadeSecretaExemplo", "quanto"]) {
  assert.equal(guardado.includes(proibido), false, "não guarda texto nem valor: " + proibido);
}
assert.equal(sombra.resumo().total, 2);
assert.equal(sombra.resumo().porPorta.matematica, 1);
assert.ok(sombra.exportar().includes("sem texto da mensagem"));

// Teto de registros: guarda só os mais recentes.
sombra.registrar("oi");
sombra.registrar("tchau");
sombra.registrar("obrigado");
assert.equal(sombra.resumo().total, 3);
assert.equal(sombra.registros().at(-1).tipo, "agradecimento");

// Desligar para de registrar; ligar volta; limpar apaga.
sombra.desligar();
assert.equal(sombra.ativo(), false);
assert.equal(sombra.registrar("oi"), null);
sombra.ligar();
assert.equal(sombra.ativo(), true);
assert.ok(sombra.registrar("oi"));
sombra.limpar();
assert.equal(sombra.resumo().total, 0);

// Armazenamento quebrado: falha silenciosa, registro segue na memória.
const quebrado = criarSombraFinal({
  storage: {
    getItem() { throw new Error("x"); },
    setItem() { throw new Error("x"); },
    removeItem() { throw new Error("x"); },
  },
});
assert.ok(quebrado.registrar("o que é gravidade?"));
quebrado.desligar();
assert.equal(quebrado.registrar("oi"), null);

// Sem IA externa no módulo novo.
const codigo = fs.readFileSync(new URL("../bach_sombra_final.js", import.meta.url), "utf8");
assert.equal(auditarSemIAExterna(codigo).ok, true);

// Ligação no site: opcional, protegida e sem mudar a resposta.
const indice = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
assert.ok(indice.includes('loadMod("bach_sombra_final.js", "./bach_sombra_final.js?v=1", true)'));
assert.ok(indice.includes("window.BACHSombraFinal = BACHSombraFinal;"));
assert.ok(indice.includes("try { if (!profundidadeRoteamento) BACHSombraFinal.registrar(texto); } catch {}"));

console.log("Sombra final: classifica porta, registra só metadados sem texto, teto, desliga, exporta e não muda resposta.");
