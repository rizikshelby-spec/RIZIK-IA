import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../index.html", import.meta.url), "utf8");

assert.match(source, /async function rotear\(texto, profundidadeRoteamento = 0\)/,
  "o roteador deve receber a profundidade de reprocessamento");
assert.match(source, /if \(profundidadeRoteamento > 2\)/,
  "o roteador deve impor um limite para impedir recursão ilimitada");
assert.match(source, /return rotear\(segCorr\.query, profundidadeRoteamento \+ 1\)/,
  "o reprocessamento deve incrementar a profundidade");
assert.doesNotMatch(source, /return rotear\(segCorr\.query\);/,
  "nenhum reprocessamento pode reiniciar a profundidade em zero");

assert.match(source,/const planoCognitivoInicial = AgenteCognitivo\.plan\(texto/);
assert.match(source,/const planoEspecialista = Especialistas\.plan\(texto/);
assert.match(source,/planoCognitivoInicial\.specialist = planoEspecialista/);
assert.ok(source.indexOf("const planoCognitivoInicial = AgenteCognitivo.plan(texto")<
  source.indexOf("const planoEspecialista = Especialistas.plan(texto"));
assert.ok(source.indexOf("const planoEspecialista = Especialistas.plan(texto")<
  source.indexOf("const respostaCognitiva = await BACHCognition.respond"),
  "o planejamento deve acontecer antes da primeira geração");
assert.match(source,/!planoCognitivoInicial\.shouldResearch/,
  "a geração livre não deve responder antes da rota de pesquisa");
assert.match(source,/allowExperimentalGeneration\s*:\s*experimentalConversationTurn/,
  "somente turnos de conversa com opt-in local podem usar o Transformer-base experimental");
assert.ok(source.includes("experimentalChatEnabled()"),
  "o modo experimental precisa ser opt-in local, não ativado na inicialização normal");
assert.ok(source.includes("experimentalCommand"),
  "o usuário precisa poder ativar e desativar o modo experimental explicitamente");
assert.doesNotMatch(source,/NLUNeural\.registrarSucessoAposFalha/,
  "uma nova mensagem não pode rotular automaticamente a falha anterior");
assert.match(source,/rede_neural\.js\?v=85/);
assert.match(source,/nlu_neural\.js\?v=83/);
assert.match(source,/compreensao_instrucoes\.js\?v=2/,
  "o parser atualizado precisa de uma nova chave de cache");
assert.match(source,/agente_cognitivo\.js\?v=9/,
  "o roteador atualizado precisa de uma nova chave de cache");
assert.match(source,/bach_cognition\.js\?v=36/,
  "o cérebro cognitivo atualizado precisa de uma nova chave de cache");
assert.match(source,/bach-audit-build.*2026-12-24-bach-controlled-intent-review-01/,
  "o build publicado precisa carregar um marcador novo");

assert.match(source,/const planoAutoPesquisa = planoCognitivoInicial/,
  "o restante do roteador deve reutilizar o mesmo plano em vez de planejar novamente");
assert.match(source,/cognitivePlan: planoCognitivoInicial/,
  "o cérebro próprio deve receber o plano operacional");

const loaderStart=source.indexOf("const [\n  mBrain");
const bindingsStart=loaderStart>=0?source.indexOf("const [",loaderStart):-1;
const importsStart=bindingsStart>=0?source.indexOf("] = await Promise.all([",bindingsStart):-1;
const loaderEnd=importsStart>=0?source.indexOf("\n]);",importsStart):-1;
assert.ok(loaderStart>=0&&importsStart>bindingsStart&&loaderEnd>importsStart,
  "a lista de módulos deve ter limites verificáveis");
const loaderBindings=source.slice(bindingsStart+7,importsStart).split(",").map(x=>x.trim()).filter(Boolean);
const loaderModules=[...source.slice(importsStart,loaderEnd).matchAll(/loadMod\("([^"]+)"/g)].map(x=>x[1]);
assert.equal(loaderBindings.length,loaderModules.length,
  "cada import deve corresponder exatamente à variável do destructuring");
assert.equal(new Set(loaderModules).size,loaderModules.length,
  "um módulo não pode aparecer duplicado e deslocar os demais imports");
for(const [binding,module] of [["mAgente","agente_cognitivo.js"],["mCogn","bach_cognition.js"],["mMem","memoria_contextual.js"],["mPerc","bach_percepcao.js"],["mSources","fontes_ui.js"],["mEspecialistas","especialistas.js"]]){
 assert.equal(loaderBindings.indexOf(binding),loaderModules.indexOf(module),
  binding+" deve receber exatamente "+module);
}

const skillRouter = readFileSync(new URL("../registry.js", import.meta.url), "utf8");
assert.match(skillRouter,/const PRIORIDADE_ROTA =/);
assert.match(skillRouter,/const PRIORIDADE_ESPECIALISTA =/);
assert.match(skillRouter,/matematica: \["inteligencia", "ciencias"/);
assert.match(skillRouter,/historia: \["mundo", "saberes-pro"/);
assert.match(skillRouter,/code: \["programacao-termux", "dev-ferramentas"/);
assert.match(skillRouter,/deterministic: \["inteligencia", "financas", "ciencias"/);
assert.match(skillRouter,/ordenarHandlers\(mode, context\.cognitivePlan\?\.execution\?\.route, context\.cognitivePlan\?\.specialist\?\.primary\)/,
  "o seletor de ferramentas deve aplicar a rota cognitiva à prioridade dos módulos");

assert.match(source,/AgenteCognitivo\.shouldPreferVerifiedToolResult/,
  "o roteador deve reconhecer um resultado determinístico local");
assert.match(source,/!resultadoLocalDeterministico/,
  "o Transformer experimental não deve reescrever resultados de ferramentas verificadas");
assert.ok(source.indexOf("const resultadoLocalDeterministico")<source.indexOf("if (podeResponderComModelo)"),
  "a decisão de prioridade da ferramenta local deve ocorrer antes da geração neural");

const legacyMind = readFileSync(new URL("../mente.js", import.meta.url), "utf8");
assert.match(source,/Mente\.responder\(texto, \{ alvo, history, cognitivePlan: planoCognitivoInicial \}\)/,
  "o roteador deve enviar o plano ao módulo de diálogo");
assert.match(legacyMind,/opts\?\.cognitivePlan&&opts\.cognitivePlan\.shouldResearch!==true/,
  "a heurística antiga de perguntas não pode ignorar a decisão de não pesquisar");


const modelAttemptIndex = source.indexOf("const respostaCognitiva = await BACHCognition.respond");
const experimentalFailureGuardIndex = source.indexOf("if (experimentalConversationTurn && proprioTentado)");
const correctionFallbackIndex = source.indexOf("const segCorr = AutoCorretor.processarSeguimentoDeCorrecao");
const brainFallbackIndex = source.indexOf("const r = RizikBrain.think(texto)");
const linkHandlingIndex = source.indexOf("if(pediuAnaliseLink||palavrasRestantes<=12)");
assert.ok(modelAttemptIndex >= 0 && modelAttemptIndex < experimentalFailureGuardIndex,
  "a BACH deve tentar o Transformer antes de aplicar a proteção de falha experimental");
assert.ok(experimentalFailureGuardIndex > linkHandlingIndex &&
  experimentalFailureGuardIndex < correctionFallbackIndex &&
  experimentalFailureGuardIndex < brainFallbackIndex,
  "a falha experimental deve ficar visível antes dos fallbacks heurísticos, sem bloquear análise de links");
assert.match(source,/if \(experimentalConversationTurn && proprioTentado\)/,
  "a proteção só pode atuar quando o turno é conversacional e o Transformer foi realmente tentado");
assert.match(source,/geração experimental não validada/);
assert.match(source,/rede_neural\.js\?v=85/,
  "o classificador de intenções precisa usar a versão de cache revisada");
assert.match(source,/nlu_neural\.js\?v=83/,
  "o NLU precisa usar a versão de cache que compartilha o classificador revisado");

console.log("Proteção de roteamento: limite recursivo e incremento validados.");
