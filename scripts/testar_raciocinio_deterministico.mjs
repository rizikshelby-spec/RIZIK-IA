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

const sequentialPercent=RaciocinioIA.resolverCalculoDireto("Calcule 1000 * 1,20 * 0,80");
assert.equal(sequentialPercent?.value,960,
 "aumento de 20% seguido de redução de 20% deve aplicar fatores sucessivos");
const regularExpenses=RaciocinioIA.resolverCalculoDireto("1250 + 430 + 280 + 850 + 220");
assert.equal(regularExpenses?.value,3030,"despesas regulares devem somar R$ 3.030");
const totalExpenses=RaciocinioIA.resolverCalculoDireto("3030 + 180");
assert.equal(totalExpenses?.value,3210,"despesa inesperada deve entrar no total");
const remainingBalance=RaciocinioIA.resolverCalculoDireto("3650 - 3210");
assert.equal(remainingBalance?.value,440,"saldo após despesas deve ser R$ 440");
const savingsTarget=RaciocinioIA.resolverCalculoDireto("10% de 3650");
assert.equal(savingsTarget?.value,365,"10% da renda deve ser R$ 365");
const afterSavings=RaciocinioIA.resolverCalculoDireto("440 - 365");
assert.equal(afterSavings?.value,75,"saldo após poupança deve ser R$ 75");
const netForceAcceleration=RaciocinioIA.resolverCalculoDireto("(10 - 2) / 2");
assert.equal(netForceAcceleration?.value,4,"força resultante/massa deve dar 4 m/s²");
const finalVelocity=RaciocinioIA.resolverCalculoDireto("4 * 3");
assert.equal(finalVelocity?.value,12,"velocidade após três segundos deve ser 12 m/s");
const displacement=RaciocinioIA.resolverCalculoDireto("0.5 * 4 * 3 ^ 2");
assert.equal(displacement?.value,18,"deslocamento partindo do repouso deve ser 18 m");


const decimal=RaciocinioIA.resolverCalculoDireto("1,5 + 2,25");
assert.equal(decimal?.value,3.75);

const power=RaciocinioIA.resolverCalculoDireto("2 ^ 5");
assert.equal(power?.value,32);

const negativePower=RaciocinioIA.resolverCalculoDireto("Calcule -2 ^ 2");
assert.equal(negativePower?.value,-4,
 "a potência deve ser calculada antes do sinal unário: -2^2 = -4");
const groupedNegativePower=RaciocinioIA.resolverCalculoDireto("Calcule (-2) ^ 2");
assert.equal(groupedNegativePower?.value,4,
 "parênteses devem permitir elevar uma base negativa: (-2)^2 = 4");
const rightAssociativePower=RaciocinioIA.resolverCalculoDireto("Calcule 2 ^ 3 ^ 2");
assert.equal(rightAssociativePower?.value,512,
 "potências consecutivas devem associar à direita: 2^(3^2) = 512");
const negativeExponent=RaciocinioIA.resolverCalculoDireto("Calcule 2 ^ -3");
assert.equal(negativeExponent?.value,0.125,
 "expoentes negativos devem ser aceitos e calculados corretamente");
const negativeBaseOddPower=RaciocinioIA.resolverCalculoDireto("Calcule (-2) ^ 3");
assert.equal(negativeBaseOddPower?.value,-8,
 "base negativa elevada a expoente ímpar deve preservar o sinal");


const multiplyAdd=RaciocinioIA.resolverCalculoDireto("Calcule 17 × 24 + 18");
assert.equal(multiplyAdd?.value,426,
 "o resolvedor deve normalizar multiplicação Unicode e precedência");
assert.match(multiplyAdd.texto,/426/);

const wordMath=RaciocinioIA.resolverCalculoDireto("Calcule 17 vezes 24 mais 18");
assert.equal(wordMath?.value,426,
 "o resolvedor deve aceitar operadores escritos em português");

assert.equal(RaciocinioIA.resolverCalculoDireto("8 / 0"),null,"divisão por zero deve ser rejeitada");
assert.equal(RaciocinioIA.resolverCalculoDireto("2 ^ 999"),null,"expoentes excessivos devem ser rejeitados");
assert.equal(RaciocinioIA.resolverCalculoDireto("2 + process.exit()"),null,"entrada não aritmética não deve ser executada");
assert.equal(RaciocinioIA.resolverCalculoDireto("Como você está?"),null,"conversa comum não pode ser capturada como conta");
assert.equal(RaciocinioIA.resolverCalculoDireto("1 + 2; alert(1)"),null,"separadores e código devem ser rejeitados");

const calendar=RaciocinioIA.resolverDiasUteisDireto(
 "Uma tarefa leva três dias de trabalho. Ela começa na terça-feira, a terça conta como o primeiro dia e domingo não é dia útil. Em que dia termina?"
);
assert.equal(calendar?.value,"quinta-feira",
 "terça-feira deve ser contada como dia 1 e domingo deve ser ignorado");
assert.match(calendar.texto,/terça-feira: dia 1/);
assert.match(calendar.texto,/quarta-feira: dia 2/);
assert.match(calendar.texto,/quinta-feira: dia 3/);
assert.match(calendar.texto,/Resultado: termina na quinta-feira/);

const excludedWeekend=RaciocinioIA.resolverDiasUteisDireto(
 "Uma tarefa leva dois dias de trabalho, começa na sexta-feira. Sábado e domingo não são dias de trabalho. Quando termina?"
);
assert.equal(excludedWeekend?.value,"segunda-feira",
 "o resolvedor deve pular exatamente os dias explicitamente excluídos");

assert.equal(RaciocinioIA.resolverDiasUteisDireto("Como você está?"),null,
 "conversa comum não pode ser capturada pelo resolvedor de calendário");
assert.equal(RaciocinioIA.resolverDiasUteisDireto("Uma viagem dura três dias."),null,
 "durações sem regra de dias úteis e sem data inicial não devem ser capturadas");


const budget=RaciocinioIA.processar(
 "Minha renda mensal é de R$ 3.650. Pago aluguel de R$ 1.250, contas de R$ 430, transporte de R$ 280, alimentação de R$ 850 e escola de R$ 220. Tive uma despesa inesperada de R$ 180 e quero poupar 10% da renda. Quanto sobra?"
);
assert.ok(budget,"o problema narrativo de orçamento deve ser reconhecido");
assert.equal(budget.value.income,3650);
assert.equal(budget.value.regularExpenses,3030);
assert.equal(budget.value.totalExpenses,3210);
assert.equal(budget.value.balance,440);
assert.equal(budget.value.savingsTarget,365);
assert.equal(budget.value.afterSavings,75);
assert.match(budget.texto,/R\$ 75,00/);

const incompleteBudget=RaciocinioIA.processar(
 "Minha renda mensal é R$ 3.650 e pago aluguel de R$ 1.250. Quanto sobra?"
);
assert.equal(incompleteBudget,null,
 "o resolvedor não deve inventar categorias nem despesas ausentes");


const physics=RaciocinioIA.resolverFisicaNarrativa(
 "Um objeto de 2 kg recebe força de 10 N, com atrito de 2 N contrário ao movimento, durante 3 segundos, partindo do repouso. Qual aceleração, velocidade e deslocamento?"
);
assert.ok(physics,"o problema narrativo de física deve ser reconhecido");
assert.equal(physics.value.netForce,8);
assert.equal(physics.value.acceleration,4);
assert.equal(physics.value.finalVelocity,12);
assert.equal(physics.value.displacement,18);
assert.match(physics.texto,/repouso/);
assert.equal(RaciocinioIA.resolverFisicaNarrativa(
 "Um objeto de 2 kg recebe força de 10 N e atrito de 2 N durante 3 segundos. Calcule."
),null,"sem velocidade inicial declarada, não presumir repouso");

const schedule=RaciocinioIA.resolverPlanejamentoNarrativo(
 "No projeto, a tarefa A leva 2 horas, B leva 3 horas e C leva 2 horas depois de A; D leva 1 hora depois de B e C. O início é às 9h. Quando termina?"
);
assert.ok(schedule,"o planejamento com dependências deve ser reconhecido");
assert.equal(schedule.value.tasks.A.end,"11:00");
assert.equal(schedule.value.tasks.B.end,"14:00");
assert.equal(schedule.value.tasks.C.end,"13:00");
assert.equal(schedule.value.tasks.D.start,"14:00");
assert.equal(schedule.value.end,"15:00");
assert.equal(RaciocinioIA.resolverPlanejamentoNarrativo(
 "O projeto começa às 9h e tem quatro tarefas sem dependências descritas."
),null,"não inventar dependências ausentes");

console.log("Raciocinio determinístico: aritmética, operadores em português e calendário de dias de trabalho aprovados.");
