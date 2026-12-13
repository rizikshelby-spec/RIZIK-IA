import assert from "node:assert/strict";
import fs from "node:fs";
import { ExecutorSandbox } from "../executor_sandbox.js";

const source = fs.readFileSync(new URL("../executor_sandbox.js", import.meta.url), "utf8");
const ajuda = await ExecutorSandbox.executar("/executar", {});
assert.match(ajuda.texto, /não é isolamento de sistema operacional/i);
assert.match(ajuda.texto, /loop síncrono infinito/i);
assert.match(source, /frame\.setAttribute\("sandbox", "allow-scripts"\)/);
assert.match(source, /connect-src 'none'/);
assert.doesNotMatch(source, /sandbox[^\n]*allow-same-origin/);
assert.match(source, /Tempo limite de/);
console.log("OK: executor documenta limites, restringe origem e bloqueia conexões de rede no iframe.");
