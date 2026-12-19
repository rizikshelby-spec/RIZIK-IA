import assert from "node:assert/strict";
import {RaciocinioIA} from "../raciocinio_ia.js";

const add=RaciocinioIA.resolverCalculoDireto("Quanto é 2 + 2?");
assert.equal(add?.value,4);
assert.match(add.texto,/2 \+ 2 = \*\*4\*\*/);

const precedence=RaciocinioIA.resolverCalculoDireto("Calcule (3 + 5) * 2");
assert.equal(precedence?.value,16);

const divide=RaciocinioIA.resolverCalculoDireto("10 / 4");
assert.equal(divide?.value,2.5);

const percentage=RaciocinioIA.resolverCalculoDireto("Quanto é 25% de 80?");
assert.equal(percentage?.value,20);

const decimal=RaciocinioIA.resolverCalculoDireto("1,5 + 2,25");
assert.equal(decimal?.value,3.75);

const power=RaciocinioIA.resolverCalculoDireto("2 ^ 5");
assert.equal(power?.value,32);

assert.equal(RaciocinioIA.resolverCalculoDireto("8 / 0"),null,"divisão por zero deve ser rejeitada");
assert.equal(RaciocinioIA.resolverCalculoDireto("2 ^ 999"),null,"expoentes excessivos devem ser rejeitados");
assert.equal(RaciocinioIA.resolverCalculoDireto("2 + process.exit()"),null,"entrada não aritmética não deve ser executada");
assert.equal(RaciocinioIA.resolverCalculoDireto("Como você está?"),null,"conversa comum não pode ser capturada como conta");
assert.equal(RaciocinioIA.resolverCalculoDireto("1 + 2; alert(1)"),null,"separadores e código devem ser rejeitados");

console.log("Raciocinio determinístico: precedência, parênteses, porcentagem, decimais e bloqueios aprovados.");
