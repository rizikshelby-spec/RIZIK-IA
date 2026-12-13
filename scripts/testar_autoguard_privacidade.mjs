import assert from "node:assert/strict";

const dados = new Map();
globalThis.localStorage = {
  getItem: key => dados.get(key) ?? null,
  setItem: (key, value) => dados.set(key, String(value)),
  removeItem: key => dados.delete(key),
  clear: () => dados.clear(),
  key: index => [...dados.keys()][index] ?? null,
  get length() { return dados.size; }
};

const { AutoGuard } = await import("../autoguard.js?test=redacao-privacidade");
AutoGuard.recordFailure({
  module: "teste",
  type: "erro",
  input: "entrada com email pessoa@example.com",
  detail: "não deve ser armazenada"
});
assert.equal(dados.has("bach_failures_v1"), false,
  "Entrada com e-mail deve ser descartada antes de entrar na Failure Memory.");

AutoGuard.recordFailure({
  module: "teste",
  type: "erro",
  input: "pedido genérico",
  detail: "Falha ao processar pessoa@example.com; CPF 123.456.789-09; telefone 11999999999; cartão 4111 1111 1111 1111; senha: segredo123; token ghp_12345678901234567890; Bearer abcdefghijklmnop"
});
const falhas = JSON.parse(dados.get("bach_failures_v1"));
assert.equal(falhas.length, 1);
const serial = JSON.stringify(falhas);
for (const proibido of [
  "pessoa@example.com",
  "123.456.789-09",
  "11999999999",
  "4111 1111 1111 1111",
  "segredo123",
  "ghp_12345678901234567890",
  "abcdefghijklmnop"
]) assert.equal(serial.includes(proibido), false, "O log não pode reter: " + proibido);
assert.match(falhas[0].detail, /\[EMAIL\]/);
assert.match(falhas[0].detail, /\[CPF\]/);
assert.match(falhas[0].detail, /\[TELEFONE\]/);
assert.match(falhas[0].detail, /\[NUMERO_RESTRITO\]/);
assert.match(falhas[0].detail, /\[OCULTO\]/);
assert.doesNotMatch(falhas[0].detail, /\b(?:4111|1111|119999|123456)\b/,
  "A redação não pode deixar fragmentos reconhecíveis de cartão, telefone ou CPF.");

AutoGuard.recordFailure({
  module: "educacao",
  type: "explicacao",
  input: "explique como proteger contas usando senhas únicas e autenticação multifator",
  detail: "conteúdo educativo sobre senhas e segurança"
});
const atualizadas = JSON.parse(dados.get("bach_failures_v1"));
assert.equal(atualizadas.length, 2,
  "Texto educativo sobre senhas não deve ser classificado como credencial real.");

AutoGuard.recordFailure({
  module: "worker pessoa@example.com",
  type: "ghp_12345678901234567890",
  input: "pedido genérico",
  detail: "erro de runtime"
});
const semPIICampos = JSON.stringify(JSON.parse(dados.get("bach_failures_v1")).at(-1));
assert.equal(semPIICampos.includes("pessoa@example.com"), false, "Campo module precisa ser redigido.");
assert.equal(semPIICampos.includes("ghp_12345678901234567890"), false, "Campo type precisa ser redigido.");
assert.match(semPIICampos, /\[EMAIL\]/);
assert.match(semPIICampos, /\[TOKEN_GH\]/);

console.log("OK: Failure Memory descarta entradas com PII e redige e-mail, CPF, telefone, cartões, senhas, tokens e metadados de módulo/tipo.");
