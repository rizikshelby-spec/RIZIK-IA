import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const indexHtml = readFileSync(new URL("index.html", root), "utf8");
const cognition = readFileSync(new URL("bach_cognition.js", root), "utf8");
const status = JSON.parse(readFileSync(new URL("artifacts/bach-core/experimental-status.json", root), "utf8"));

const flagDeclaration =
  'const BACH_EXPERIMENTAL_INFERENCE = new URLSearchParams(window.location.search).get("bachExperimental") === "1";';
assert.ok(indexHtml.includes(flagDeclaration), "o modo experimental deve exigir o parâmetro explícito bachExperimental=1");

const callSites = [...indexHtml.matchAll(/allowExperimentalGeneration:\\s*([A-Za-z_$][\\w$]*)/g)];
assert.equal(callSites.length, 2, "os dois caminhos de geração da interface precisam usar a mesma política");
assert.ok(callSites.every(match => match[1] === "BACH_EXPERIMENTAL_INFERENCE"),
  "nenhum caminho normal pode ativar diretamente o checkpoint experimental");
assert.doesNotMatch(indexHtml, /allowExperimentalGeneration:\\s*true/,
  "a interface não pode habilitar a base experimental por padrão");

const enabled = search => new URLSearchParams(search).get("bachExperimental") === "1";
assert.equal(enabled(""), false, "sem parâmetro, modo experimental deve ficar desligado");
assert.equal(enabled("?bachExperimental=0"), false);
assert.equal(enabled("?bachExperimental=true"), false);
assert.equal(enabled("?other=1"), false);
assert.equal(enabled("?bachExperimental=1"), true, "opt-in explícito deve continuar disponível para depuração");

assert.ok(cognition.includes("if(!manifest&&options.allowExperimentalGeneration!==true)return null;"),
  "BACHCognition deve bloquear a base experimental sem opt-in");
assert.equal(status.enabled, true, "a base experimental continua disponível para testes explícitos");
assert.equal(status.conversational_sft, false);
assert.equal(status.production_approved, false);
assert.equal(status.public_chat_model_published, false);
assert.equal(status.chat_quality_gate, "not_passed_candidate_preserved_separately");

console.log(JSON.stringify({
  status: "passed",
  default_experimental_inference: false,
  explicit_debug_opt_in: true,
  normal_chat_calls_checked: callSites.length,
  model_remains_unapproved: true
}, null, 2));
