import assert from "node:assert/strict";
import fs from "node:fs";

const workflow = fs.readFileSync(new URL("../.github/workflows/treinar-bach.yml", import.meta.url), "utf8");
const validacao = fs.readFileSync(new URL("../.github/workflows/validar-bach.yml", import.meta.url), "utf8");

assert.match(workflow, /^on:\s*\n\s+workflow_dispatch:/m, "Treino deve exigir disparo manual.");
assert.doesNotMatch(workflow, /^\s{2}(?:push|schedule):/m, "Treino não pode iniciar automaticamente em main nem por cron.");
assert.match(workflow, /permissions:\s*\n\s+contents:\s+read/m, "Workflow não deve ter permissão de escrita no repositório.");
assert.doesNotMatch(workflow, /\b(?:git\s+push|git\s+commit)\b/i, "Treinamento não pode publicar commits automaticamente.");
assert.match(workflow, /uses:\s+actions\/upload-artifact@/);
assert.match(workflow, /name:\s+Disponibilizar candidato para revisão humana/);
assert.match(workflow, /retention-days:\s+14/);
assert.match(workflow, /usar_dados_nuvem:/);
assert.match(workflow, /default:\s+false/);
assert.match(workflow, /node scripts\/testar_voz\.mjs/);
assert.match(workflow, /node scripts\/testar_avaliacao_rag\.mjs/);
assert.match(validacao, /node scripts\/testar_workflow_treino\.mjs/);
console.log("OK: treino manual, sem escrita na main, com artefato para revisão e suíte completa.");
