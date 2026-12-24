import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const index = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const runner = readFileSync(new URL("./avaliar_bach_ia1_31_e2e.mjs", import.meta.url), "utf8");

const productionLoad = index.match(
  /loadMod\(\s*["']compreensao_instrucoes\.js["']\s*,\s*["']([^"']+)["']/
);
assert.ok(productionLoad, "index.html precisa carregar o módulo IA 1.");

assert.ok(
  runner.includes("document.querySelectorAll('script[type=\"module\"]')"),
  "O E2E precisa inspecionar o script de módulo real carregado pelo site."
);
assert.ok(
  runner.includes("moduleScripts.match("),
  "O E2E precisa extrair a URL do parser da declaração usada em produção."
);
assert.ok(
  runner.includes("new URL(modulePath, location.href).href"),
  "A instrumentação deve importar exatamente a URL de produção, incluindo a query de cache."
);
assert.ok(
  runner.includes("engine.interpretar = function"),
  "A instrumentação precisa observar a mesma função interpretar usada pelo chat."
);
assert.ok(
  runner.includes("report.parser_module = loaded.modulePath"),
  "O relatório precisa registrar qual versão do parser foi instrumentada."
);
assert.ok(
  !runner.includes("compreensao_instrucoes.js?v=1"),
  "O avaliador não pode voltar a importar uma versão hardcoded e defasada."
);

console.log(JSON.stringify({
  status: "passed",
  suite: "integridade da instrumentação IA 1 no E2E",
  productionParser: productionLoad[1],
  importsSameModuleAsChat: true
}, null, 2));
