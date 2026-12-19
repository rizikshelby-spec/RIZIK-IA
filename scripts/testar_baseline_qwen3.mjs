import { strict as assert } from "node:assert";
import fs from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildBaselineMessages, resolveBaselineTool, runQwen3Baseline } from "./avaliar_qwen3_remoto.mjs";

const testCase = {
  id: "follow-up-memory",
  category: "continuidade_curta",
  prompt: "E como ficou?",
  history: [
    { type: "user", text: "Decidimos preservar o Qwen3 original e manter o GGUF implantado separado." },
    { type: "bot", text: "A cópia upstream e a conversão terão manifestos próprios." }
  ],
  required_terms: ["revisões"],
  evidence: [{
    id: "K1",
    text: "A ficha técnica registra revisão imutável e hashes dos pesos.",
    url: "https://example.org/modelo"
  }]
};
const messages = buildBaselineMessages(testCase);
const projectBenchmark = JSON.parse(fs.readFileSync(
  new URL("../avaliacao/conversas/benchmark-ptbr.json", import.meta.url), "utf8"
));
const longCase = projectBenchmark.cases.find(item => item.id === "long-context-project");
assert.ok(longCase, "benchmark deve incluir caso de continuidade longa");
assert.ok(longCase.prompt.trim().split(/\s+/).length <= 8,
  "o caso de follow-up deve passar pelo roteador de continuidade do Qwen3");
const longMessages = buildBaselineMessages(longCase);
assert.ok(longMessages.some(item => item.content.includes("Qwen3 ficará como cérebro principal")),
  "o caso longo deve realmente enviar histórico ao modelo");
assert.ok(longMessages.some(item => item.content.includes("HARUNEXA ainda não foi aprovada")),
  "o contexto deve preservar o status da HARUNEXA");
assert.ok(longMessages.some(item => item.content.includes("treinamento continua bloqueado")),
  "o contexto deve preservar a condição de bloqueio de treinamento");
assert.equal(messages.at(-1).role, "user");
assert.equal(messages.at(-1).content, "E como ficou?");
assert.ok(messages.some(item => item.content.includes("preservar o Qwen3 original")),
  "o contexto de continuação deve conter o turno anterior");
assert.ok(messages.some(item => item.content.includes("[K1]")),
  "evidências fornecidas ao benchmark devem aparecer no contexto");

const cases = [
  {
    id: "answer-check",
    category: "portugues",
    prompt: "Responda com a palavra resposta curta.",
    required_terms: ["resposta", "curta"]
  },
  {
    id: "math-multiply-add",
    category: "matematica",
    prompt: "Calcule 17 × 24 + 18. Mostre uma conferência curta.",
    required_terms: ["426"]
  },
  {
    id: "reasoning-schedule",
    category: "raciocinio",
    prompt: "Uma tarefa leva três dias de trabalho. Ela começa na terça-feira, a terça conta como o primeiro dia e domingo não é dia útil. Em que dia termina?",
    required_terms: ["quinta-feira"]
  },
  {
    id: "rag-grounding",
    category: "fundamentacao",
    prompt: "Qual é a capacidade de bateria informada pela ficha? Não acrescente números que não estejam no trecho.",
    evidence: [{
      id: "K1",
      text: "A ficha técnica informa bateria de 5.000 mAh.",
      url: "https://example.org/ficha"
    }],
    required_terms: ["5.000", "mAh", "[K1]"]
  },
  {
    id: "programming-even-sum",
    category: "programacao",
    prompt: "Escreva uma função JavaScript chamada somarPares que receba um array, some somente os números pares e devolva zero para entrada que não seja array. Não altere o array original.",
    required_terms: ["function", "somarPares", "Array.isArray", "reduce"]
  },
  {
    id: "programming-required-methods",
    category: "programacao",
    prompt: "TESTE_CONTRATO_REDUCE: Escreva uma função JavaScript chamada somarPares. Use Array.isArray para validar a entrada e reduce para somar somente os números pares.",
    required_terms: ["function", "somarPares", "Array.isArray", "reduce"]
  },
  {
    id: "reasoning-budget-model-only",
    category: "raciocinio",
    prompt: "TESTE_RACIOCINIO_ORCAMENTO: Em até duas frases curtas e 25 palavras, uma pessoa tem R$ 120, gasta 25% no mercado e depois metade do saldo com transporte. Quanto resta? Mostre só as duas contas e o saldo final.",
    requires_reasoning: true,
    model_only: true,
    required_terms: ["30", "90", "45"],
    forbidden_terms: ["60", "75"]
  },
  {
    id: "reasoning-password-model-only",
    category: "raciocinio_causal",
    prompt: "TESTE_RACIOCINIO_SENHA: Explique em até duas frases curtas e 25 palavras por que uma senha longa e exclusiva é mais segura e como o vazamento afeta outras contas.",
    requires_reasoning: true,
    model_only: true,
    required_terms: ["exclusiva", "vazamento", "outras contas"],
    forbidden_terms: ["aumenta a chance de atingir a senha", "permitindo a pessoa que atingiu a senha"]
  }
];
const benchmark = { title: "Regressão do executor BACH com ferramentas", cases };
assert.equal(resolveBaselineTool(cases[1]).tool, "deterministic-calculator");
assert.equal(resolveBaselineTool(cases[2]).tool, "business-day-calendar");
assert.equal(resolveBaselineTool(cases[0]), null);
assert.equal(resolveBaselineTool(cases[3]), null);
assert.equal(resolveBaselineTool(cases[4]), null);
assert.equal(resolveBaselineTool(cases[5]), null);
assert.equal(resolveBaselineTool(cases[6]), null,
  "casos model_only devem ignorar resolvedores determinísticos e chegar ao Qwen3");
assert.equal(resolveBaselineTool(cases[7]), null,
  "casos de raciocínio causal model_only também devem chegar ao Qwen3");
const reasoningPrompt=buildBaselineMessages(cases[6]);
const causalPrompt=buildBaselineMessages(cases[7]);
assert.ok(causalPrompt[0].content.includes("SENHAS:"),
  "casos de raciocínio causal devem receber as regras de segurança relevantes");
assert.ok(reasoningPrompt[0].content.includes("RACIOCÍNIO:"),
  "casos marcados como raciocínio devem receber o protocolo estruturado");

const requests = [];
let gateway502ProbeCount=0;
let budgetProbeCount=0;
let passwordBaselineCount=0;
const fetchMock = async (url, init = {}) => {
  if (String(url).endsWith("/health")) {
    return new Response(JSON.stringify({
      ready: true, provider: "qwen3", model_id: "Qwen3-0.6B-Q4_K_M",
      context_tokens: 1024, max_output_tokens: 128, quality_status: "not_project_benchmarked"
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  }
  const body = JSON.parse(init.body);
  const prompt = body.messages.at(-1).content;
  requests.push({ url, headers: init.headers, body, prompt });
  if(prompt.includes("resposta curta")&&gateway502ProbeCount===0){
    gateway502ProbeCount++;
    return new Response(JSON.stringify({error:"bad_gateway"}),{
      status:502,headers:{"Content-Type":"application/json"}
    });
  }
  let answer = "Resposta curta e direta.";
  let finishReason = "stop";
  if (prompt.includes("capacidade de bateria")) {
    answer = "A capacidade da bateria é 5,000 mAh.";
  }
  if (prompt.includes("TESTE_RACIOCINIO_ORCAMENTO")) {
    budgetProbeCount++;
    if(budgetProbeCount===1){
      answer = "No mercado gastou R$ 30 e sobraram R$ 90. Metade de R$ 90 é R$ 45. Conclusão: a pessoa ainda";
      finishReason = "length";
    }else{
      answer = "25% de R$ 120 = R$ 30; restam R$ 90. Metade de R$ 90 = R$ 45; saldo final: R$ 45.";
    }
  } else if (prompt.includes("TESTE_RACIOCINIO_SENHA")) {
    passwordBaselineCount++;
    if(passwordBaselineCount===1){
      answer = "A senha longa dificulta a adivinhação, pois ela torna difícil identificar a chave com base em outras informações. Quando um serviço sofre vazamento de dados, a reutilização da mesma senha pode acarretar falhas no acesso a contas ou sistemas, aumentando o risco de ativação de vulnerabilidades.";
    }else{
      answer = "Uma senha longa e exclusiva dificulta a adivinhação. Se houver um vazamento no site A, a senha vazada não serve para entrar nas outras contas, porque cada serviço usa uma senha diferente.";
    }
  } else if (prompt.includes("TESTE_CONTRATO_REDUCE")) {
    answer = "function somarPares(arr) { if (!Array.isArray(arr)) return 0; let total = 0; for (const n of arr) if (n % 2 === 0) total += n; return total; }";
  } else if (prompt.includes("somarPares")) {
    answer = "function somarPares(arr) { return arr.filter(n => n % 2 === 0).reduce((s, n) => s + n, 0);";
    finishReason = "length";
  }
  return new Response(JSON.stringify({
    choices: [{ message: { content: answer }, finish_reason: finishReason }],
    usage: { prompt_tokens: 42, completion_tokens: 5, total_tokens: 47 }
  }), { status: 200, headers: { "Content-Type": "application/json" } });
};

const report = await runQwen3Baseline({
  benchmark,
  fetchImpl: fetchMock,
  baseUrl: "https://example.test",
  origin: "https://bach.test",
  sleepImpl: async () => {},
  readyTimeoutMs: 1000,
  interRequestDelayMs: 0,
  outputPath: null,
  now: () => "2026-12-19T00:00:00.000Z"
});
assert.equal(requests.length, 9, "a recuperação de 502 e as duas revisões de raciocínio devem gerar chamadas adicionais");
assert.equal(gateway502ProbeCount,1);
assert.equal(requests[0].headers.Origin, "https://bach.test");
assert.ok(requests[0].headers["X-Request-ID"].startsWith("bach-base-"));
assert.notEqual(requests[0].headers["X-Request-ID"],requests[1].headers["X-Request-ID"],
  "um 502 transitório deve repetir o mesmo payload com um ID idempotente novo");
assert.ok(requests[1].headers["X-Request-ID"].startsWith(requests[0].headers["X-Request-ID"]+"-retry-"));
assert.equal(requests[1].body.max_tokens,112);
assert.equal(requests[1].body.chat_template_kwargs.enable_thinking,false);
for(const index of [3,4,5,6,7,8])assert.equal(requests[index].body.max_tokens,128,
  "código e raciocínio estruturado devem usar o limite máximo permitido pelo gateway");
assert.equal(requests[5].body.temperature,0.35);
assert.equal(requests[6].body.temperature,0.25,
  "a tentativa de recuperação após truncamento deve usar geração focada");
assert.equal(requests[7].body.temperature,0.35);
assert.equal(requests[8].body.temperature,0.25,
  "a tentativa de correção causal deve usar geração focada");
assert.notEqual(requests[5].headers["X-Request-ID"],requests[6].headers["X-Request-ID"],
  "repetir após truncamento deve usar um novo ID de idempotência");
assert.notEqual(requests[7].headers["X-Request-ID"],requests[8].headers["X-Request-ID"],
  "repetir após erro causal deve usar um novo ID de idempotência");
assert.ok(requests[6].body.messages[0].content.includes("CORREÇÃO:"));
assert.ok(requests[6].body.messages[0].content.includes("Responda em UMA linha, até 22 palavras"),
  "a recuperação do caso truncado deve pedir uma linha curta");
assert.ok(requests[8].body.messages[0].content.includes("CORREÇÃO:"));
assert.ok(requests[8].body.messages[0].content.includes("senha vazada de um serviço não serve para entrar nas outras contas"),
  "a recuperação causal deve exigir a explicação de isolamento entre contas");
assert.equal(report.cases_total, 8);
assert.equal(report.cases_answered, 6,
  "os dois códigos inválidos/truncados não podem ser contados como respostas completas");
assert.equal(report.objective_pass_rate, 0.75);
assert.equal(report.model_only_cases, 2);
assert.equal(report.model_only_cases_passed, 2);
assert.equal(report.model_only_objective_pass_rate, 1);
assert.equal(report.model_generated_cases, 6);
assert.equal(report.local_tool_cases, 2);
assert.equal(report.structured_reasoning_cases, 4);
assert.equal(report.truncated_answers, 1,
  "o truncamento intermediário deve ser recuperado; somente o código truncado permanece truncado");
assert.equal(report.causal_validation_failures, 0);
assert.equal(report.model_runtime.model_id, "Qwen3-0.6B-Q4_K_M");
assert.equal(report.results.find(item => item.id === "math-multiply-add").local_tool, "deterministic-calculator");
assert.match(report.results.find(item => item.id === "math-multiply-add").answer, /426/);
assert.equal(report.results.find(item => item.id === "reasoning-schedule").local_tool, "business-day-calendar");
assert.match(report.results.find(item => item.id === "reasoning-schedule").answer, /quinta-feira/);
const grounded = report.results.find(item => item.id === "rag-grounding");
assert.match(grounded.answer, /\[K1\]/, "o ID da única fonte deve acompanhar a resposta validada");
assert.equal(grounded.evidence_validation.valid, true);
const code = report.results.find(item => item.id === "programming-even-sum");
assert.equal(code.truncated, true);
assert.equal(code.answer, "", "não exibir uma implementação interrompida");
const invalidContract = report.results.find(item => item.id === "programming-required-methods");
assert.equal(invalidContract.truncated, false);
assert.equal(invalidContract.code_contract_failed, true);
assert.deepEqual(invalidContract.code_contract_validation.violations, ["reduce"]);
assert.equal(invalidContract.answer, "", "não exibir código completo que ignore o método exigido");
const reasoning=report.results.find(item=>item.id==="reasoning-budget-model-only");
assert.equal(reasoning.model_only,true);
assert.equal(reasoning.structured_reasoning,true);
assert.match(reasoning.answer,/R\$ 45/);
assert.match(reasoning.answer,/saldo final: R\$ 45\./,
  "uma resposta que foi truncada deve ser substituída por uma conclusão completa");
assert.equal(reasoning.truncated,false);
assert.equal(reasoning.finish_reason,"stop");
assert.equal(reasoning.objective_pass,true);
assert.equal(reasoning.request_id,requests[6].headers["X-Request-ID"]);
const password=report.results.find(item=>item.id==="reasoning-password-model-only");
assert.equal(password.model_only,true);
assert.ok(
  /as outras contas protegidas|não serve para entrar nas outras contas/i.test(password.answer),
  "a resposta deve explicar que a senha vazada não permite acesso às outras contas"
);
assert.equal(password.causal_validation.valid,true);
assert.equal(password.objective_pass,true);
assert.equal(password.request_id,requests[8].headers["X-Request-ID"]);
const partialDir=fs.mkdtempSync(join(tmpdir(),"bach-qwen3-partial-"));
const partialPath=join(partialDir,"baseline.json");
let persistent502Attempts=0;
let recoveryHealthChecks=0;
try {
  const partialBenchmark={title:"Teste de preservação parcial",cases:[
    {id:"saved-response",category:"portugues",prompt:"Diga uma resposta curta.",required_terms:["resposta"]},
    {id:"gateway-failure",category:"portugues",prompt:"FORCE_GATEWAY_502: gere uma resposta.",required_terms:["resposta"]}
  ]};
  const partialFetch=async(url,init={})=>{
    if(String(url).endsWith("/health")){
      recoveryHealthChecks++;
      return new Response(JSON.stringify({
        ready:true,provider:"qwen3",model_id:"Qwen3-0.6B-Q4_K_M",context_tokens:1024
      }),{status:200,headers:{"Content-Type":"application/json"}});
    }
    const prompt=JSON.parse(init.body).messages.at(-1).content;
    if(prompt.includes("FORCE_GATEWAY_502")){
      persistent502Attempts++;
      return new Response(JSON.stringify({error:"gateway_oom_restart"}),{
        status:502,headers:{"Content-Type":"application/json"}
      });
    }
    return new Response(JSON.stringify({
      choices:[{message:{content:"Resposta preservada."},finish_reason:"stop"}],
      usage:{prompt_tokens:10,completion_tokens:3,total_tokens:13}
    }),{status:200,headers:{"Content-Type":"application/json"}});
  };
  await assert.rejects(()=>runQwen3Baseline({
    benchmark:partialBenchmark,fetchImpl:partialFetch,
    baseUrl:"https://example.test",origin:"https://bach.test",
    sleepImpl:async()=>{},readyTimeoutMs:1000,interRequestDelayMs:0,
    recoveryTimeoutMs:1000,recoveryHealthPollMs:1,maxTransientRetries:3,
    outputPath:partialPath
  }),/HTTP 502/);
  const partial=JSON.parse(fs.readFileSync(partialPath,"utf8"));
  assert.equal(partial.schema,"qwen3-remote-baseline-checkpoint-v1");
  assert.equal(partial.status,"partial");
  assert.equal(partial.cases_total,2);
  assert.equal(partial.cases_completed,1,
    "a resposta anterior precisa ser preservada quando o caso seguinte falha");
  assert.equal(partial.responses[0].answer,"Resposta preservada.");
  assert.match(partial.error,/HTTP 502/);
  assert.equal(persistent502Attempts,4,
    "o runner deve fazer três tentativas limitadas antes de registrar a falha");
  assert.equal(recoveryHealthChecks,4,
    "cada resposta 502 deve confirmar a prontidão antes de repetir");
} finally {
  fs.rmSync(partialDir,{recursive:true,force:true});
}
console.log("Baseline BACH: recuperação de gateway e preservação de respostas parciais validadas.");\nconsole.log("Baseline BACH: raciocínio do Qwen, correção causal, recuperação de truncamento, grounding e contratos de código validados.");
