import { strict as assert } from "node:assert";
import { BACHCognition } from "../bach_cognition.js";

const classify=BACHCognition.classifyRequestStrategy;
assert.equal(typeof classify,"function","o seletor de estratégia deve estar disponível no orquestrador");

const direct=classify("O que é fotossíntese?");
assert.equal(direct.intent,"conversation");
assert.equal(direct.strategy,"direct");

const research=classify("Pesquise as versões mais recentes do padrão e compare fontes.",{researchMode:true});
assert.equal(research.intent,"research");
assert.equal(research.strategy,"evidence_first");

const programming=classify("Corrija este código JavaScript e explique o erro.");
assert.equal(programming.intent,"programming");
assert.equal(programming.strategy,"inspect_then_explain_or_validate");

const calculation=classify("Quanto é 17 * 23?");
assert.equal(calculation.intent,"calculation");
assert.equal(calculation.strategy,"solve_and_check");

const analysis=classify("Analise o problema, compare as alternativas e proponha uma correção.");
assert.equal(analysis.intent,"analysis");
assert.equal(analysis.multiTask,true);

const creation=classify("Escreva uma mensagem curta de aniversário.");
assert.equal(creation.intent,"creation");

const action=classify("Publique a nova versão do site.");
assert.equal(action.intent,"action");

const continuation=classify("Vamos continuar de onde paramos?",{history:[{type:"user",text:"Integração do RAG"}]});
assert.equal(continuation.continuity,true);

const simplePrompt=BACHCognition.buildPrompt("O que é fotossíntese?",[],[]);
assert.match(simplePrompt,/intenção=conversation; estratégia=direct/);
assert.match(simplePrompt,/responda diretamente/i);
assert.ok(simplePrompt.endsWith("Usuário:\nO que é fotossíntese?\nBACH:\n"),
 "a política não pode deslocar os marcadores do formato de conversa");

const researchPrompt=BACHCognition.buildPrompt("Pesquise o preço atual.",[],[],"","",null,null,{researchMode:true});
assert.match(researchPrompt,/nenhuma evidência lida foi anexada/i);
assert.match(researchPrompt,/não simule navegação/i);

const evidencePrompt=BACHCognition.buildPrompt("Compare estas fontes.",[],[],"","",{
 passages:[{id:"E1",text:"Trecho verificado",title:"Fonte",domain:"exemplo.org",url:"https://exemplo.org"}]
},null,{researchMode:true});
assert.match(evidencePrompt,/use somente os trechos efetivamente fornecidos/i);
assert.match(evidencePrompt,/identificadores existentes/i);

const codePrompt=BACHCognition.buildPrompt("Corrija este código Python.",[],[]);
assert.match(codePrompt,/não afirme que executou código ou testes sem execução real/i);

const mathPrompt=BACHCognition.buildPrompt("Calcule 12 * 14.",[],[]);
assert.match(mathPrompt,/confira operação, unidades e arredondamento/i);

const longRequest="Analise este cenário, compare as opções e proponha uma solução verificável.\n"+("Contexto adicional relevante. ").repeat(30);
const longPrompt=BACHCognition.buildPrompt(longRequest,[],[]);
assert.match(longPrompt,/intenção=analysis; estratégia=cover_all_tasks_in_order/);
assert.ok(longPrompt.includes(longRequest.trim()),"a rota de entrada longa deve preservar todo o conteúdo, desconsiderando apenas espaços externos");

console.log("Política de decisão: estratégia proporcional, pesquisa com evidência, programação, cálculo, análise e continuidade aprovados.");
