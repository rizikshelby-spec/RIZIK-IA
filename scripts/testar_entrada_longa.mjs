import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { BACHCognition } from "../bach_cognition.js";
import { BACHRuntime } from "../bach_runtime.js";
const classifyLongInput = BACHCognition.classifyLongInput;

const neutral = "Este trecho registra informações gerais, descreve o contexto e apresenta detalhes observados durante a leitura. ";
const makeLong = value => value.length > 600 ? value : value + neutral.repeat(12);
const cases = [
  {
    name: "pergunta longa com várias partes",
    text: makeLong("Estou tentando entender o comportamento da BACH. Preciso que você examine o fluxo, identifique onde a intenção se perde, explique por que a mensagem pode ser arquivada e proponha uma correção sem alterar os pesos. ")
  },
  {
    name: "pedido de pesquisa e comparação",
    text: makeLong("Pesquise na internet abordagens para compreensão de instruções longas, compare as estratégias, separe evidências de hipóteses e apresente os limites de cada uma. ")
  },
  {
    name: "pedido colocado depois do contexto",
    text: makeLong(neutral.repeat(7) + "Agora, com base nesse material, explique as causas do problema e organize uma sequência de correções verificáveis.")
  },
  {
    name: "pergunta no final de uma mensagem longa",
    text: makeLong(neutral.repeat(7) + "O que faz a intenção desaparecer durante o roteamento e como podemos impedir isso?")
  }
];
for (const item of cases) {
  const result = classifyLongInput(item.text);
  assert.equal(result.route, "request", item.name + " deve continuar no fluxo de pedido, não no arquivo");
  assert.equal(result.archive, false, item.name + " não deve ser arquivado automaticamente");
}

const multiline = [
  "Preciso que você compare duas explicações e indique qual responde melhor à pergunta original.",
  "Considere as premissas, os exemplos e as limitações descritas em cada uma.",
  "Não ignore as condições mencionadas no início da mensagem.",
  "Apresente as diferenças e justifique sua conclusão sem inventar dados.",
  "Mantenha a resposta organizada e direta."
].join("\n");
assert.ok(multiline.length > 220 && multiline.length <= 600);
assert.equal(classifyLongInput(multiline, {forceLong:true}).route, "request",
  "pedido distribuído em várias linhas deve continuar no fluxo de conversa");

const longQuestion = makeLong(
  "Preciso que você analise esta situação em partes, compare as causas, preserve as restrições e apresente uma conclusão organizada. "
);
const compactPrompt = BACHCognition.buildPrompt(longQuestion, [
  {text:"Evidência local útil.",source:{title:"Fonte local",path:"docs/fonte.md"}}
], [{type:"user",text:"Histórico antigo que não deve ocupar o contexto"}],
  "Memória antiga sem relação", "", null, null);
assert.ok(compactPrompt.includes(longQuestion.trim()),
  "o prompt compacto deve preservar integralmente a mensagem longa");
assert.ok(compactPrompt.includes("Usuário:\n" + longQuestion.trim()),
  "o pedido longo deve permanecer identificado no bloco integral do usuário");
assert.doesNotMatch(compactPrompt,/Histórico antigo que não deve ocupar o contexto/,
  "histórico não relacionado não deve expulsar partes do pedido longo");

const shortBudget = BACHRuntime.planContextBudget(80,256,128,true);
assert.equal(shortBudget.maxNewTokens,128);
assert.equal(shortBudget.promptBudget,128);
assert.equal(shortBudget.promptTruncated,false);

const balancedBudget = BACHRuntime.planContextBudget(180,256,128,true);
assert.equal(balancedBudget.maxNewTokens,76,
  "o orçamento de saída deve diminuir para preservar toda a entrada");
assert.equal(balancedBudget.promptBudget,180);
assert.equal(balancedBudget.promptTruncated,false);

const overflowBudget = BACHRuntime.planContextBudget(300,256,128,true);
assert.equal(overflowBudget.maxNewTokens,32,
  "o runtime deve preservar um mínimo de resposta sem fingir que a entrada cabe");
assert.equal(overflowBudget.promptBudget,224);
assert.equal(overflowBudget.promptTruncated,true);
assert.equal(overflowBudget.omittedPromptTokens,76);

const nonKvBudget = BACHRuntime.planContextBudget(300,256,128,false);
assert.equal(nonKvBudget.promptBudget,256);
assert.equal(nonKvBudget.promptTruncated,true);

const article = neutral.repeat(14) + "No final, o autor explica como os acontecimentos foram registrados.";
assert.equal(classifyLongInput(article).route, "archive",
  "texto longo sem solicitação deve continuar sendo tratado como conteúdo para leitura");

const summary = "Resuma esse texto\n" + neutral.repeat(8);
assert.equal(classifyLongInput(summary).route, "summary",
  "pedido explícito de resumo deve preservar a rota antiga de resumo");

assert.equal(classifyLongInput("=== CONVERSA ===\n" + neutral.repeat(12), {
  isPastedConversation: true
}).route, "chat-log", "registro de conversa colado deve continuar sendo arquivado");

assert.equal(classifyLongInput("const total = 1 + 2;\n".repeat(80), {
  isCode: true
}).route, "code", "código deve continuar na rota de conteúdo/código");

assert.equal(classifyLongInput("Me explica isso?").route, "short",
  "mensagens curtas não devem ser desviadas pelo classificador de texto longo");

const indexSource = readFileSync(new URL("../index.html", import.meta.url), "utf8");
assert.match(indexSource, /BACHCognition\.classifyLongInput\?\.\(texto/,
  "o site precisa consultar o classificador antes de arquivar a mensagem");
assert.match(indexSource, /temFormatoLongo && entradaLonga\.route !== "request"/,
  "a rota de arquivamento não pode capturar pedidos explicitamente identificados");

console.log("Entrada longa: intenção explícita preservada; textos, logs e código continuam separados.");
