import assert from "node:assert/strict";
import { criarCacheRequisicoes } from "../cache_requisicoes.mjs";

let agora = 1000;
const cache = criarCacheRequisicoes({ maxEntradas: 2, maxCaracteres: 1024, agora: () => agora });
let chamadas = 0;

const primeiro = await cache.executar("busca:a", async () => {
  chamadas++;
  return "resultado A";
}, 500);
assert.equal(primeiro, "resultado A");
assert.equal(await cache.executar("busca:a", async () => {
  chamadas++;
  return "resultado novo";
}, 500), "resultado A");
assert.equal(chamadas, 1, "resultado válido deve ser reutilizado");

agora += 501;
assert.equal(await cache.executar("busca:a", async () => {
  chamadas++;
  return "resultado atualizado";
}, 500), "resultado atualizado");
assert.equal(chamadas, 2, "resultado expirado deve ser atualizado");

let libera;
const trava = new Promise(resolve => { libera = resolve; });
let chamadasConcorrentes = 0;
const produtor = async () => {
  chamadasConcorrentes++;
  await trava;
  return "resposta compartilhada";
};
const p1 = cache.executar("concorrente", produtor, 500);
const p2 = cache.executar("concorrente", produtor, 500);
await Promise.resolve();
await Promise.resolve();
assert.equal(chamadasConcorrentes, 1, "requisições simultâneas iguais devem compartilhar uma chamada");
libera();
assert.deepEqual(await Promise.all([p1, p2]), ["resposta compartilhada", "resposta compartilhada"]);

await cache.executar("busca:b", async () => "B".repeat(700), 500);
await cache.executar("busca:c", async () => "C".repeat(700), 500);
assert.ok(cache.estatisticas().entradas <= 2, "cache deve respeitar limite de entradas");
assert.ok(cache.estatisticas().caracteres <= 1024, "cache deve respeitar limite de memória");
cache.limpar();
assert.equal(cache.estatisticas().entradas, 0);

console.log("OK: cache TTL, expiração, deduplicação concorrente, limite de memória e limpeza.");
