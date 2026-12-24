import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const index = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const runner = readFileSync(new URL("./avaliar_bach_ia1_31_e2e.mjs", import.meta.url), "utf8");

const production = index.match(/loadMod\("compreensao_instrucoes\.js",\s*"([^"]+)"\)/);
assert.ok(production, "index.html precisa declarar o caminho de produção do parser IA 1.");
assert.match(runner, /const parserModuleMatch = INDEX_HTML\.match\(/,
  "O avaliador precisa descobrir a versão diretamente do index.html.");
assert.match(runner, /parser_module: PRODUCTION_PARSER_MODULE\.replace/,
  "O relatório precisa registrar a versão real de produção.");
assert.match(runner, /new URL\(parserModulePath, location\.href\)/,
  "A instrumentação precisa importar exatamente o módulo carregado no site.");
assert.doesNotMatch(runner, /compreensao_instrucoes\.js\?v=1/,
  "O avaliador não pode fixar uma versão antiga do parser.");

console.log(JSON.stringify({
  status: "passed",
  suite: "instrumentação de IA 1 no E2E",
  productionParser: production[1],
  reportTracksProductionModule: true
}, null, 2));
