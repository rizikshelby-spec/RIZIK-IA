import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { BACHQwen3 } from "../bach_qwen3.js";
import { RaciocinioIA } from "../raciocinio_ia.js";
import { evaluateRun } from "./avaliar_qualidade_conversacional.mjs";

const DEFAULT_BASE_URL = "https://harunexa-qwen3-rizik.onrender.com";
const DEFAULT_ORIGIN = "https://rizikshelby-spec.github.io";
const DEFAULT_BENCHMARK = new URL("../avaliacao/conversas/benchmark-ptbr.json", import.meta.url);
const pause = ms => new Promise(resolvePromise => setTimeout(resolvePromise, ms));

function evidenceContext(evidence) {
  if (!Array.isArray(evidence) || !evidence.length) return "";
  return evidence.map(item =>
    "[" + String(item.id || "") + "] " + String(item.text || "") +
    (item.url ? "\nURL: " + String(item.url) : "")
  ).join("\n\n");
}

export function buildBaselineMessages(test, extraOptions = {}) {
  if (!test || typeof test.prompt !== "string" || !test.prompt.trim()) {
    throw new TypeError("Caso de benchmark sem prompt válido.");
  }
  return BACHQwen3.makeMessages(test.prompt, {
    history: Array.isArray(test.history) ? test.history : [],
    knowledgeContext: evidenceContext(test.evidence),
    reasoningMode: test.requires_reasoning === true ? true : undefined,
    reasoningPlan: test.reasoning_plan || null,
    correctionHint: extraOptions.correctionHint || null
  });
}


export function resolveBaselineTool(test){
  // Casos model_only medem o Qwen3 real; ferramentas locais não podem fazê-los passar.
  if(test?.model_only===true)return null;
  const historical=BACHQwen3.resolveHistoricalFollowup(test?.prompt||"",test?.history||[]);
  if(historical)return {tool:"conversation-memory",answer:historical};
  const schedule=RaciocinioIA.resolverPrazoDiasTrabalho(test?.prompt||"");
  if(schedule?.texto)return {tool:"business-day-calendar",answer:schedule.texto};
  const calculation=RaciocinioIA.resolverCalculoDireto(test?.prompt||"");
  if(calculation?.texto)return {tool:"deterministic-calculator",answer:calculation.texto};
  return null;
}

async function waitForModel(fetchImpl, baseUrl, options) {
  const deadline = Date.now() + options.readyTimeoutMs;
  let lastStatus = "not_checked";
  while (Date.now() < deadline) {
    try {
      const response = await fetchImpl(baseUrl + "/health", {
        method: "GET",
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(20000)
      });
      const body = await response.json().catch(() => ({}));
      lastStatus = body.error || body.status || String(response.status);
      if (response.ok && body.ready === true && body.provider === "qwen3") return body;
    } catch (error) {
      lastStatus = String(error?.message || error);
    }
    await options.sleepImpl(options.healthPollMs);
  }
  throw new Error("Qwen3 não ficou pronto dentro do limite. Último estado: " + lastStatus);
}

function retryDelay(response, fallbackMs) {
  const header = Number(response.headers?.get?.("Retry-After"));
  return Number.isFinite(header) && header > 0 ? Math.max(fallbackMs, header * 1000) : fallbackMs;
}

async function inferOne(fetchImpl, baseUrl, origin, test, messages, options, requestId) {
  const structuredReasoning=BACHQwen3.shouldUseStructuredReasoning(test.prompt,{
    reasoningMode:test.requires_reasoning===true?true:undefined,
    reasoningPlan:test.reasoning_plan||null
  });
  const codeRequest=BACHQwen3.isCodeGenerationRequest(test.prompt);
  const payload = {
    model: "Qwen3-0.6B",
    messages,
    temperature: structuredReasoning ? 0.35 : 0.55,
    max_tokens: codeRequest||structuredReasoning ? 128 : 112,
    stream: false,
    // O gateway implantado ainda fixa enable_thinking=false; este é o protocolo estruturado em linguagem natural.
    chat_template_kwargs: { enable_thinking: false }
  };
  let lastError = "Falha desconhecida";
  let causalRetryUsed=false;
  let truncationRetryUsed=false;
  let transientRetryCount=0;
  let responseRetryNumber=0;
  let activeRequestId=requestId;
  let activeMessages=messages;
  for (let attempt = 0; attempt < 7; attempt++) {
    payload.messages=activeMessages;
    const started = Date.now();
    try {
      const response = await fetchImpl(baseUrl + "/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: origin,
          "X-Request-ID": activeRequestId
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(180000)
      });
      const transientGatewayStatus=[502,503,504].includes(response.status);
      const maxTransientRetries=Number.isInteger(options.maxTransientRetries)?options.maxTransientRetries:3;
      if ([429,502,503,504].includes(response.status) && transientRetryCount < maxTransientRetries && attempt < 6) {
        transientRetryCount++;
        responseRetryNumber++;
        activeRequestId=requestId+"-retry-"+responseRetryNumber;
        const delay=response.status===429
          ?retryDelay(response,options.rateLimitRetryMs)
          :Math.min(10000*(2**(transientRetryCount-1)),30000);
        await options.sleepImpl(delay);
        if(transientGatewayStatus){
          // O gateway pode responder 502 enquanto o servidor do modelo reinicia após OOM.
          // Só repetimos a inferência depois que o endpoint de saúde confirmar o Qwen3 pronto.
          await waitForModel(fetchImpl,baseUrl,{
            readyTimeoutMs:options.recoveryTimeoutMs||120000,
            healthPollMs:options.recoveryHealthPollMs||5000,
            sleepImpl:options.sleepImpl
          });
        }
        continue;
      }
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error("HTTP " + response.status + ": " + String(body.error || body.message || "erro do gateway"));
      }
      const rawAnswer=String(body?.choices?.[0]?.message?.content||"").trim();
      const finishReason=body?.choices?.[0]?.finish_reason||null;
      if(!codeRequest&&finishReason==="length"){
        if(structuredReasoning&&!truncationRetryUsed){
          truncationRetryUsed=true;
          responseRetryNumber++;
          activeRequestId=requestId+"-r"+responseRetryNumber;
          activeMessages=buildBaselineMessages(test,{
            correctionHint:BACHQwen3.buildConciseReasoningRetryHint(test.prompt,"truncated")
          });
          payload.temperature=0.25;
          payload.max_tokens=128;
          continue;
        }
        return {
          id:test.id,answer:"",raw_answer:rawAnswer,truncated:true,
          code_contract_failed:false,code_contract_validation:null,
          causal_validation:null,structured_reasoning:structuredReasoning,
          code_request:codeRequest,model_only:test.model_only===true,latency_ms:Date.now()-started,
          finish_reason:finishReason,usage:body?.usage||null,request_id:activeRequestId
        };
      }
      const truncatedCode=codeRequest&&(
        finishReason==="length"||
        (rawAnswer.includes("```")&&(rawAnswer.split("```").length-1)%2!==0)
      );
      const repairedCode=codeRequest&&!truncatedCode
        ?BACHQwen3.repairCodeContract(test.prompt,rawAnswer)
        :rawAnswer;
      const codeContractValidation=codeRequest&&!truncatedCode
        ?BACHQwen3.validateCodeContract(test.prompt,repairedCode)
        :null;
      const failedCodeContract=!!codeContractValidation&&!codeContractValidation.valid;
      const causalValidation=BACHQwen3.validateKnownCausalConsistency(test.prompt,repairedCode);
      if(!failedCodeContract&&!causalValidation.valid&&!causalRetryUsed){
        causalRetryUsed=true;
        responseRetryNumber++;
        activeRequestId=requestId+"-r"+responseRetryNumber;
        activeMessages=buildBaselineMessages(test,{
          correctionHint:BACHQwen3.buildConciseReasoningRetryHint(test.prompt,"causal")
        });
        payload.temperature=0.25;
        payload.max_tokens=128;
        continue;
      }
      const adaptedAnswer=codeRequest
        ?repairedCode
        :BACHQwen3.normalizePortugueseAnswer(test.prompt,rawAnswer);
      return {
        id: test.id,
        answer: truncatedCode||failedCodeContract||!causalValidation.valid ? "" : adaptedAnswer,
        raw_answer: rawAnswer,
        truncated: truncatedCode,
        code_contract_failed: failedCodeContract,
        code_contract_validation: codeContractValidation,
        causal_validation: causalValidation,
        structured_reasoning: structuredReasoning,
        code_request: codeRequest,
        model_only: test.model_only === true,
        latency_ms: Date.now() - started,
        finish_reason: finishReason,
        usage: body?.usage || null,
        request_id: activeRequestId
      };
    } catch (error) {
      lastError = String(error?.message || error);
      if (attempt < 6 && transientRetryCount < 2 &&
          /timeout|fetch failed|temporarily unavailable|ECONNRESET|ECONNREFUSED|socket hang up/i.test(lastError)) {
        transientRetryCount++;
        responseRetryNumber++;
        activeRequestId=requestId+"-retry-"+responseRetryNumber;
        await options.sleepImpl(Math.min(1500*transientRetryCount,3000));
        continue;
      }
      throw error;
    }
  }
  throw new Error("Não foi possível executar o caso " + test.id + ": " + lastError);
}

export async function runQwen3Baseline({
  benchmark,
  fetchImpl = globalThis.fetch,
  baseUrl = process.env.BACH_QWEN3_BASE_URL || DEFAULT_BASE_URL,
  origin = process.env.BACH_QWEN3_ORIGIN || DEFAULT_ORIGIN,
  sleepImpl = pause,
  readyTimeoutMs = 8 * 60 * 1000,
  healthPollMs = 10000,
  interRequestDelayMs = Number(process.env.QWEN3_INTER_REQUEST_DELAY_MS) || 13000,
  rateLimitRetryMs = 15000,
  maxTransientRetries = 3,
  recoveryTimeoutMs = 120000,
  recoveryHealthPollMs = 5000,
  outputPath = "artifacts/qwen3-baseline.json",
  now = () => new Date().toISOString()
} = {}) {
  if (typeof fetchImpl !== "function") throw new TypeError("fetch não está disponível.");
  if (!benchmark || !Array.isArray(benchmark.cases) || benchmark.cases.length === 0) {
    throw new TypeError("Benchmark inválido ou vazio.");
  }
  const normalizedBase = String(baseUrl).replace(/\/+$/, "");
  const health = await waitForModel(fetchImpl, normalizedBase, {
    readyTimeoutMs, healthPollMs, sleepImpl
  });
  const responses = [];
  const timestamp = Date.now().toString(36);
  const writeCheckpoint=(status,error=null)=>{
    if(!outputPath)return;
    const checkpoint={
      schema:"qwen3-remote-baseline-checkpoint-v1",
      status,
      benchmark:benchmark.title||"BACH benchmark conversacional PT-BR",
      cases_total:benchmark.cases.length,
      cases_completed:responses.length,
      captured_at:now(),
      endpoint:normalizedBase,
      model_runtime:health,
      responses,
      error:error?String(error?.message||error):null,
      note:"Resultados parciais preservados para diagnóstico. Não equivalem a aprovação de qualidade."
    };
    fs.mkdirSync(resolve(outputPath,".."),{recursive:true});
    fs.writeFileSync(outputPath,JSON.stringify(checkpoint,null,2)+"\\n","utf8");
  };
  writeCheckpoint("running");

  for (let index = 0; index < benchmark.cases.length; index++) {
    const test = benchmark.cases[index];
    try {
    const localTool=resolveBaselineTool(test);
    if(localTool){
      responses.push({
        id:test.id,
        answer:localTool.answer,
        raw_answer:localTool.answer,
        local_tool:localTool.tool,
        truncated:false,
        latency_ms:0,
        finish_reason:"tool",
        structured_reasoning:false,
        model_only:false,
        request_id:null
      });
    }else{
      const messages = buildBaselineMessages(test);
      const safeId = String(test.id).replace(/[^A-Za-z0-9._-]/g, "-").slice(0, 24);
      const requestId = "bach-base-" + timestamp + "-" + safeId;
      const result = await inferOne(fetchImpl, normalizedBase, origin, test, messages, {
        sleepImpl, rateLimitRetryMs, maxTransientRetries,
        recoveryTimeoutMs, recoveryHealthPollMs
      }, requestId);
      if(Array.isArray(test.evidence)&&test.evidence.length&&result.answer){
        const validation=BACHQwen3.validateEvidenceAnswer(result.answer,test.evidence);
        result.evidence_validation=validation;
        if(validation.valid)result.answer=validation.answer;
        else result.answer="";
      }
      responses.push(result);
    }
    writeCheckpoint("running");
    } catch(error) {
      writeCheckpoint("partial",error);
      throw error;
    }
    if (index < benchmark.cases.length - 1) await sleepImpl(interRequestDelayMs);
  }

  const scored = evaluateRun(benchmark, responses.map(item => ({ id: item.id, answer: item.answer })));
  const byId = new Map(responses.map(item => [item.id, item]));
  scored.results = scored.results.map(row => {
    const response = byId.get(row.id);
    return {
      ...row,
      answer: response?.answer || "",
      raw_answer: response?.raw_answer || "",
      local_tool: response?.local_tool || null,
      truncated: response?.truncated || false,
      code_contract_failed: response?.code_contract_failed || false,
      code_contract_validation: response?.code_contract_validation || null,
      causal_validation: response?.causal_validation || null,
      code_request: response?.code_request || false,
      evidence_validation: response?.evidence_validation || null,
      latency_ms: response?.latency_ms ?? null,
      finish_reason: response?.finish_reason || null,
      request_id: response?.request_id || null,
      structured_reasoning: response?.structured_reasoning || false,
      model_only: response?.model_only || false
    };
  });
  const modelOnlyCases=benchmark.cases.filter(item=>item.model_only===true).length;
  const modelGeneratedCases=responses.filter(item=>!item.local_tool).length;
  const modelOnlyResults=scored.results.filter(item=>item.model_only);
  const modelOnlyPassed=modelOnlyResults.filter(item=>item.objective_pass).length;
  const report = {
    ...scored,
    model_only_cases: modelOnlyCases,
    model_only_cases_passed: modelOnlyPassed,
    model_only_objective_pass_rate: modelOnlyResults.length
      ?Number((modelOnlyPassed/modelOnlyResults.length).toFixed(4))
      :null,
    model_generated_cases: modelGeneratedCases,
    local_tool_cases: responses.filter(item=>item.local_tool).length,
    structured_reasoning_cases: responses.filter(item=>item.structured_reasoning).length,
    truncated_answers: responses.filter(item=>item.truncated).length,
    causal_validation_failures: responses.filter(item=>item.causal_validation&&!item.causal_validation.valid).length,
    run_type: "live-remote-baseline",
    captured_at: now(),
    model_runtime: health,
    endpoint: normalizedBase,
    request_settings: {
      temperature: "0.35 para raciocínio estruturado; 0.55 para conversas simples",
      max_tokens: "112 padrão; 128 para raciocínio estruturado ou código",
      context_tokens: health.context_tokens || 1024,
      native_thinking_enabled: false,
      structured_reasoning_enabled: true,
      inter_request_delay_ms: interRequestDelayMs
    },
    interpretation: "Diagnóstico do Qwen3 implantado. Casos model_only nunca usam resolvedores locais. Raciocínio estruturado é solicitado por prompt; o modo nativo <think> permanece desativado no gateway. Cobertura automática não substitui revisão humana nem autoriza treinamento ou promoção."
  };

  if (outputPath) {
    fs.mkdirSync(resolve(outputPath, ".."), { recursive: true });
    fs.writeFileSync(outputPath, JSON.stringify(report, null, 2) + "\n", "utf8");
  }
  console.log(JSON.stringify({
    benchmark: report.benchmark,
    cases_total: report.cases_total,
    cases_answered: report.cases_answered,
    objective_pass_rate: report.objective_pass_rate,
    required_term_coverage: report.required_term_coverage,
    exact_duplicate_rate: report.repetition.exact_duplicate_rate,
    repeated_fourgram_rate: report.repetition.repeated_fourgram_rate,
    language_warning_count: report.language_warning_count,
    grounded_cases: report.grounded_cases,
    grounded_cases_passed: report.grounded_cases_passed,
    local_tool_cases: responses.filter(item=>item.local_tool).length,
    model_generated_cases: responses.filter(item=>!item.local_tool).length,
    model_only_cases: benchmark.cases.filter(item=>item.model_only===true).length,
    model_only_cases_passed: report.model_only_cases_passed,
    model_only_objective_pass_rate: report.model_only_objective_pass_rate,
    structured_reasoning_cases: responses.filter(item=>item.structured_reasoning).length,
    truncated_answers: responses.filter(item=>item.truncated).length,
    causal_validation_failures: responses.filter(item=>item.causal_validation&&!item.causal_validation.valid).length,
    truncated_code_cases: responses.filter(item=>item.truncated&&item.code_request).length,
    code_contract_failures: responses.filter(item=>item.code_contract_failed).length,
    evidence_rejections: responses.filter(item=>item.evidence_validation&&!item.evidence_validation.valid).length,
    average_latency_ms: responses.filter(item=>!item.local_tool).length
      ? Math.round(responses.filter(item=>!item.local_tool).reduce((sum, item) => sum + item.latency_ms, 0) / responses.filter(item=>!item.local_tool).length)
      : null,
    output: outputPath
  }, null, 2));
  return report;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const benchmarkPath = process.argv[2] || fileURLToPath(DEFAULT_BENCHMARK);
  const benchmarkData = JSON.parse(fs.readFileSync(benchmarkPath, "utf8"));
  runQwen3Baseline({ benchmark: benchmarkData }).catch(error => {
    console.error("Baseline Qwen3 não concluído:", error?.message || error);
    process.exitCode = 1;
  });
}
