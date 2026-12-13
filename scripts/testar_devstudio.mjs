import assert from "node:assert/strict";
import { DevStudio } from "../devstudio.js";
const bom=DevStudio.analisarProjeto([
 {path:"src/main.js",content:["import {x} from " + JSON.stringify("." + "/" + "missing.js") + ";","const userInput = location.hash;","eval(userInput);"].join("\n")},
 {path:"package.json",content:JSON.stringify({scripts:{postinstall:"node setup.js"}})},
 {path:"data.json",content:'{"ok":true}'}
]);
assert.equal(bom.ok,true);
assert.equal(bom.arquivos.length,3);
assert.ok(bom.achados.some(x=>x.codigo==="IMPORT_NAO_ENCONTRADO"));
assert.ok(bom.achados.some(x=>x.codigo==="EXECUCAO_DINAMICA"));
assert.ok(bom.achados.some(x=>x.codigo==="SCRIPT_INSTALL"));
const segredo=DevStudio.analisarProjeto([{path:"config.js",content:"const token = 'ghp_1234567890abcdefghijkl';"}]);
assert.ok(segredo.achados.some(x=>x.codigo==="POSSIVEL_SEGREDO"));
const json=DevStudio.analisarProjeto([{path:"bad.json",content:"{invalido}"}]);
assert.ok(json.achados.some(x=>x.codigo==="JSON_INVALIDO"));
assert.equal(DevStudio.validarCaminho("../fora.js"),null);
assert.equal(DevStudio.validarCaminho("/etc/passwd"),null);
assert.equal(DevStudio.validarCaminho("src\\main.js"),"src/main.js");
const rejeitado=DevStudio.analisarProjeto([{path:"../secret",content:"x"}]);
assert.equal(rejeitado.rejeitados,1);
assert.match(DevStudio.handle("/devstudio",{}),/Anexe os arquivos/);
assert.match(DevStudio.handle("oi",{} )||"",/^$/);
console.log("OK: inventário, limites, caminhos, JSON, imports e padrões de risco do DevStudio.");
