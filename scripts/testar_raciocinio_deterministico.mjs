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

const multiplicationSymbol=RaciocinioIA.resolverCalculoDireto("Calcule 17 × 24 + 18. Mostre uma conferência curta.");
assert.equal(multiplicationSymbol?.value,426,"o símbolo × usado em perguntas naturais deve ser aceito");
assert.match(multiplicationSymbol.texto,/17 × 24 \+ 18 = \*\*426\*\*/);

const wordMath=RaciocinioIA.resolverCalculoDireto("Calcule 17 vezes 24 mais 18");
assert.equal(wordMath?.value,426,
 "o resolvedor deve aceitar operadores escritos por extenso em português");
const dividedBy=RaciocinioIA.resolverCalculoDireto("Quanto é 20 dividido por 4?");
assert.equal(dividedBy?.value,5,
 "o resolvedor deve aceitar divisão escrita por extenso");
const multiplySymbolAlternative=RaciocinioIA.resolverCalculoDireto("Calcule 6 ✕ 7");
assert.equal(multiplySymbolAlternative?.value,42,
 "o resolvedor deve aceitar o símbolo alternativo de multiplicação");

const schedule=RaciocinioIA.resolverPrazoDiasTrabalho(
 "Uma tarefa leva três dias de trabalho. Ela começa na terça-feira, a terça conta como o primeiro dia e domingo não é dia útil. Em que dia termina?"
);
assert.equal(schedule?.endDay,"quinta-feira");
assert.deepEqual(schedule?.countedDays,["terça-feira","quarta-feira","quinta-feira"]);
assert.deepEqual(schedule?.excludedDays,["domingo"]);
assert.match(schedule?.texto||"",/quinta-feira/);

const weekendSchedule=RaciocinioIA.resolverPrazoDiasTrabalho(
 "O trabalho leva três dias úteis. Começa na sexta-feira, a sexta conta como primeiro dia e sábado e domingo não são dias úteis."
);
assert.equal(weekendSchedule?.endDay,"terça-feira");
assert.deepEqual(weekendSchedule?.countedDays,["sexta-feira","segunda-feira","terça-feira"]);
assert.equal(RaciocinioIA.resolverPrazoDiasTrabalho(
 "Uma tarefa leva três dias de trabalho e começa na terça-feira, mas não informa se a terça conta como primeiro dia. Domingo não é dia útil."
),null,"não deve assumir contagem inclusiva sem a regra explícita");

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
