import assert from "node:assert/strict";
import fs from "node:fs";
import { criarSombraPortasPalavras } from "../bach_sombra_portas_palavras.js";
import { Buscador, loaderNode } from "../bach_palavras.js";
import { auditarSemIAExterna } from "../capacidades_avancadas.js";

const dados = new Map();
const storage = {
  getItem: (k) => dados.get(k) ?? null,
  setItem: (k, v) => dados.set(k, String(v)),
  removeItem: (k) => dados.delete(k),
};
const buscador = new Buscador(await loaderNode(new URL("../data/palavras/shards", import.meta.url).pathname));
const sombra = criarSombraPortasPalavras({ storage, limite: 10, buscador });

// Portas gerais: emergência, ajuda, saúde, matemática nunca verbete.
assert.equal((await sombra.registrar("tô morrendo")).porta, "EMERGENCIA");
assert.equal((await sombra.registrar("no que você ajuda?")).porta, "AJUDA");
assert.equal((await sombra.registrar("como paro de fumar?")).porta, "SAUDE_GERAL");
assert.equal((await sombra.registrar("acrescente 19 a 44")).porta, "MATH");
assert.equal((await sombra.registrar("quem é você?")).porta, "IDENTIDADE");
assert.equal((await sombra.registrar("sair")).porta, "ENCERRAR");

// Sem porta: palavras consulta shard, guarda só via/distância/bytes.
const r1 = await sombra.registrar("o que é fotossíntese?");
assert.equal(r1.porta, "SEM_PORTA");
assert.equal(r1.palavrasVia, "exato");
assert.equal(r1.palavrasDistancia, 0);
assert.ok(r1.shardBytes > 0);
const r2 = await sombra.registrar("o que é fotossintse?");
assert.equal(r2.palavrasVia, "typo");
const r3 = await sombra.registrar("o que é palavra-inventada-xyzq?");
assert.equal(r3.palavrasVia, "nulo");

// Sem texto, sem título, sem resposta, sem valor guardado.
const guardado = [...dados.values()].join(" ");
for (const proibido of ["morrendo", "fumar", "fotoss", "Fotossíntese", "É 63"]) {
  assert.equal(guardado.includes(proibido), false, "não guarda: " + proibido);
}
assert.deepEqual(Object.keys(r1).sort(),
  ["em", "latenciaMs", "palavrasDistancia", "palavrasVia", "porta", "shardBytes", "tamanhoMensagem", "versao"]);
assert.equal(sombra.resumo().total, 9);
assert.ok(sombra.exportar().includes("sem texto da mensagem"));

// Desligar para de registrar; ligar volta; limpar apaga.
sombra.desligar();
assert.equal(await sombra.registrar("oi"), null);
sombra.ligar();
assert.ok(await sombra.registrar("oi"));
sombra.limpar();
assert.equal(sombra.resumo().total, 0);

// Auditoria: só BACH, sem IA externa nos módulos novos.
for (const f of ["bach_sombra_portas_palavras.js", "bach_portas_geral.js", "bach_palavras.js"]) {
  const codigo = fs.readFileSync(new URL("../" + f, import.meta.url), "utf8");
  assert.equal(auditarSemIAExterna(codigo).ok, true, f);
}
console.log("testar_bach_sombra_portas_palavras OK");
