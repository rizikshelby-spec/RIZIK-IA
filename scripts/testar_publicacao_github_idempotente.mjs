import assert from "node:assert/strict";
import { EditorADM } from "../editor_adm.js";

function storage(seed = {}) {
  const map = new Map(Object.entries(seed));
  return {
    map,
    getItem: key => map.has(key) ? map.get(key) : null,
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: key => map.delete(key),
    clear: () => map.clear(),
    key: i => [...map.keys()][i] ?? null,
    get length() { return map.size; }
  };
}

const sessao = storage({
  gh_adm_token_v1: JSON.stringify({
    repo: "rizikshelby-spec/RIZIK-IA",
    token: "token-de-teste-longo-123456",
    branch: "bach/test-branch",
    expiresAt: Date.now() + 60000
  })
});
globalThis.sessionStorage = sessao;
globalThis.localStorage = storage();

const base64 = text => Buffer.from(text, "utf8").toString("base64");
const decodificarBase64 = text => Buffer.from(text, "base64").toString("utf8");
let chamadas = [];
let respostaGet = null;
let respostaPut = { ok: true, status: 201, json: async () => ({ content: { sha: "novo-sha" } }) };
let erroGet = null;
globalThis.fetch = async (url, options = {}) => {
  chamadas.push({ url, options });
  if (options.method === "PUT") return respostaPut;
  if (erroGet) throw erroGet;
  return respostaGet;
};

// Caso 1: o GitHub já recebeu a versão numa tentativa anterior; não criar outro commit.
respostaGet = {
  ok: true,
  status: 200,
  json: async () => ({ sha: "sha-atual", content: base64("arquivo idêntico") })
};
let resultado = await EditorADM.publicarGitHub("saber.js", "arquivo idêntico");
assert.equal(resultado.ok, true);
assert.equal(resultado.alreadyCurrent, true);
assert.equal(chamadas.length, 1);
assert.equal(chamadas[0].options.method, undefined, "Conteúdo idêntico não pode gerar PUT.");

// Caso 2: conteúdo diferente usa SHA atual e salva backup antes da escrita.
chamadas = [];
respostaGet = {
  ok: true,
  status: 200,
  json: async () => ({ sha: "sha-antigo", content: base64("versão anterior") })
};
resultado = await EditorADM.publicarGitHub("saber.js", "versão nova");
assert.equal(resultado.ok, true);
assert.equal(resultado.alreadyCurrent, false);
assert.equal(chamadas.length, 2);
const put = chamadas[1].options;
assert.equal(put.method, "PUT");
const body = JSON.parse(put.body);
assert.equal(body.sha, "sha-antigo");
assert.equal(decodificarBase64(body.content), "versão nova");
const backup = JSON.parse(sessao.getItem("gh_adm_last_backup_v1"));
assert.equal(backup.content, "versão anterior");

// Caso 3: arquivo inexistente (404) permite criar, sem SHA.
chamadas = [];
respostaGet = { ok: false, status: 404, json: async () => ({}) };
resultado = await EditorADM.publicarGitHub("novo.js", "novo conteúdo");
assert.equal(resultado.ok, true);
assert.equal(chamadas.length, 2);
assert.equal(chamadas[1].options.method, "PUT");
assert.equal(Object.hasOwn(JSON.parse(chamadas[1].options.body), "sha"), false);

// Caso 4: erro de permissão/servidor durante GET nunca deve disparar PUT.
for (const status of [401, 403, 429, 500, 503]) {
  chamadas = [];
  respostaGet = { ok: false, status, json: async () => ({ message: "consulta recusada" }) };
  resultado = await EditorADM.publicarGitHub("saber.js", "novo conteúdo");
  assert.equal(resultado.ok, false, "GET HTTP " + status + " precisa falhar fechado.");
  assert.equal(chamadas.length, 1, "GET HTTP " + status + " não pode ser seguido por PUT.");
  assert.match(resultado.motivo, new RegExp(String(status)));
}

// Caso 5: timeout/rede e respostas sem SHA não podem gerar escrita cega.
chamadas = [];
erroGet = new Error("network timeout");
resultado = await EditorADM.publicarGitHub("saber.js", "novo conteúdo");
assert.equal(resultado.ok, false);
assert.equal(chamadas.length, 1);
assert.match(resultado.motivo, /network timeout/);
erroGet = null;

chamadas = [];
respostaGet = { ok: true, status: 200, json: async () => ({ content: base64("antigo") }) };
resultado = await EditorADM.publicarGitHub("saber.js", "novo conteúdo");
assert.equal(resultado.ok, false);
assert.equal(chamadas.length, 1);
assert.match(resultado.motivo, /sem-SHA/);

// Caso 6: rejeitar caminho e conteúdo fora dos limites antes de qualquer fetch.
chamadas = [];
assert.equal((await EditorADM.publicarGitHub("../fora.js", "x")).ok, false);
assert.equal((await EditorADM.publicarGitHub("arquivo.js", "x".repeat(500001))).ok, false);
assert.equal(chamadas.length, 0);

console.log("OK: publicação idempotente, retry sem commits redundantes, SHA obrigatório, GET fail-closed, backup e validação prévia.");
