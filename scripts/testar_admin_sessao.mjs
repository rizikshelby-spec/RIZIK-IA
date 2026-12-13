import assert from "node:assert/strict";
import fs from "node:fs";

const repoRoot = new URL("../", import.meta.url);
const ler = caminho => fs.readFileSync(new URL(caminho, repoRoot), "utf8");

function criarStorage(seed = {}, falharEscrita = false) {
  const dados = new Map(Object.entries(seed));
  return {
    getItem: chave => dados.has(chave) ? dados.get(chave) : null,
    setItem: (chave, valor) => {
      if (falharEscrita) throw new Error("QuotaExceededError");
      dados.set(chave, String(valor));
    },
    removeItem: chave => dados.delete(chave),
    clear: () => dados.clear(),
    key: i => [...dados.keys()][i] ?? null,
    get length() { return dados.size; },
    _dados: dados
  };
}

const index = ler("index.html");
const registrySource = ler("registry.js");
const editorSource = ler("editor_adm.js");

// O modo ADM é apenas da sessão em memória. Uma flag local antiga nunca autentica.
assert.match(index, /modoCriador\s*=\s*false/);
assert.match(index, /removeItem\(KEY_CRIADOR_LEGADO\)/);
assert.doesNotMatch(index, /localStorage\.getItem\(KEY_CRIADOR_LEGADO\)/);
assert.doesNotMatch(index, /localStorage\.setItem\(KEY_CRIADOR_LEGADO/);
assert.doesNotMatch(index, /localStorage\.getItem\(KEY_CRIADOR\b/);
assert.doesNotMatch(index, /localStorage\.setItem\(KEY_CRIADOR\b/);
assert.match(index, /Acesso ADM validado nesta sessão/i);

// O roteador deve negar por padrão: false, undefined, null e contexto omitido não são ADM.
assert.equal((registrySource.match(/context\.modoCriador !== true/g) || []).length, 2);
assert.doesNotMatch(registrySource, /context\.modoCriador === false/);

// O token nunca deve ser lido/escrito por meio do localStorage.
assert.match(editorSource, /sessionStorage\.setItem\(K_GH/);
assert.doesNotMatch(editorSource, /localStorage\.getItem\(K_GH/);
assert.doesNotMatch(editorSource, /localStorage\.setItem\(K_GH/);
assert.match(editorSource, /localStorage\.removeItem\(K_GH\)/);
assert.doesNotMatch(editorSource, /fixo/);

const legacyLocal = criarStorage({
  gh_adm_token_v1: JSON.stringify({ repo: "owner/repo", token: "github_pat_legacy_example_token", branch: "main" })
});
const session = criarStorage();
globalThis.localStorage = legacyLocal;
globalThis.sessionStorage = session;

const { EditorADM } = await import("../editor_adm.js?test=admin-session-only");
assert.equal(EditorADM.hasGH(), false, "Token legado em localStorage deve ser ignorado.");
assert.equal(legacyLocal.getItem("gh_adm_token_v1"), null, "Cópia persistente antiga deve ser removida.");

const semAuth = EditorADM.comandoConfig(
  "/ghconfig owner/repo github_pat_synthetic_example_123456",
  false
);
assert.equal(semAuth.handled, true);
assert.equal(semAuth.secret, true);
assert.equal(session.getItem("gh_adm_token_v1"), null, "Usuário sem ADM não pode guardar token.");

const auth = EditorADM.comandoConfig(
  "/ghconfig owner/repo github_pat_synthetic_example_123456",
  true
);
assert.equal(auth.handled, true);
assert.equal(auth.secret, true);
assert.match(auth.texto, /não foi salvo permanentemente/i);
assert.equal(legacyLocal.getItem("gh_adm_token_v1"), null);
const salvoSessao = JSON.parse(session.getItem("gh_adm_token_v1"));
assert.equal(salvoSessao.repo, "owner/repo");
assert.equal(salvoSessao.branch, "main");
assert.equal(salvoSessao.fixo, undefined);
assert.ok(Number.isFinite(salvoSessao.expiresAt));
assert.ok(salvoSessao.expiresAt > Date.now());
assert.ok(salvoSessao.expiresAt <= Date.now() + 2 * 60 * 60 * 1000 + 1000,
  "Token temporário deve expirar em no máximo duas horas.");

// O antigo sufixo "fixo" não deve criar uma credencial persistente.
const fixo = EditorADM.comandoConfig(
  "/ghconfig outro/repo github_pat_synthetic_example_123456 main fixo",
  true
);
assert.equal(fixo.handled, true);
assert.equal(fixo.secret, true);
assert.equal(legacyLocal.getItem("gh_adm_token_v1"), null);
assert.equal(EditorADM.hasGH(), true, "Token válido da sessão atual não deve ser destruído por uma linha malformada.");

// Expiração deve revogar o token mesmo com a aba ainda aberta.
session.setItem("gh_adm_token_v1", JSON.stringify({
  ...salvoSessao,
  expiresAt: Date.now() - 1
}));
assert.equal(EditorADM.hasGH(), false, "Token expirado não pode continuar autorizando publicação.");
assert.equal(session.getItem("gh_adm_token_v1"), null, "Token expirado deve ser apagado do sessionStorage.");

// Logout/revogação remove a credencial temporária.
const sair = EditorADM.comandoConfig("/ghsair", true);
assert.equal(sair.handled, true);
assert.equal(EditorADM.hasGH(), false);
assert.equal(session.getItem("gh_adm_token_v1"), null);

// Se sessionStorage falhar, não há fallback silencioso para armazenamento persistente.
globalThis.localStorage = criarStorage();
globalThis.sessionStorage = criarStorage({}, true);
const { EditorADM: EditorSemStorage } = await import("../editor_adm.js?test=admin-session-quota");
const semStorage = EditorSemStorage.comandoConfig(
  "/ghconfig owner/repo github_pat_synthetic_example_123456",
  true
);
assert.equal(semStorage.handled, true);
assert.match(semStorage.texto, /não consegui guardar/i);
assert.equal(globalThis.localStorage.getItem("gh_adm_token_v1"), null);

console.log("OK: ADM por sessão, negação por padrão, token GitHub sem persistência, rejeição de modo fixo e falha fechada sem sessionStorage.");
