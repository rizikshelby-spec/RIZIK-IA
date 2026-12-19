/* BACH AI — adaptador Qwen3 remoto próprio do projeto (experimental).
 * O gateway é hospedado pelo projeto HARUNEXA; nenhuma API comercial é usada.
 * Se estiver indisponível, o fluxo continua para BACHGPT aprovado e fallback local.
 */
const DEFAULT_BASE = "https://harunexa-qwen3-rizik.onrender.com";
const LIVE_ORIGIN = "https://rizikshelby-spec.github.io";
const MAX_CONTEXT_CHARS = 2850;
let readyPromise = null;

function baseUrl() {
  const configured = globalThis.BACH_QWEN3_CONFIG?.apiBaseUrl;
  return String(configured || DEFAULT_BASE).replace(/\/+$/, "");
}
function allowedOrigin() {
  return typeof location !== "undefined" && location.origin === LIVE_ORIGIN;
}
function compact(value, limit) {
  return String(value || "").replace(/\s+/g, " ").trim().slice(0, limit);
}
async function waitUntilReady(timeoutMs = 90000) {
  if (!allowedOrigin() && globalThis.BACH_QWEN3_CONFIG?.allowTestOrigin !== true) return false;
  if (readyPromise) return readyPromise;
  readyPromise = (async () => {
    const started = Date.now();
    while (Date.now() - started < timeoutMs) {
      try {
        const response = await fetch(baseUrl() + "/health", { method: "GET", cache: "no-store" });
        if (response.ok) {
          const health = await response.json();
          if (health.ready === true && health.provider === "qwen3" && health.generation_enabled === true) return true;
        }
      } catch (_) { return false; }
      await new Promise(resolve => setTimeout(resolve, 7000));
    }
    return false;
  })().finally(() => { readyPromise = null; });
  return readyPromise;
}
function makeMessages(question, options = {}) {
  const memory = compact(options.memory, 600);
  const media = compact(options.mediaContext, 450);
  const system = [
    "Você é BACH, assistente em português brasileiro. Responda com clareza e naturalidade.",
    "Responda diretamente à última mensagem do usuário. Não copie nem repita instruções ou a pergunta.",
    "Para cumprimentos, cumprimente naturalmente e pergunte no que pode ajudar.",
    "Não invente fatos, fontes, ações executadas ou capacidades. Se não souber, diga isso.",
    memory ? "Memória local relevante: " + memory : "",
    media ? "Contexto de mídia processado localmente (pode conter erros): " + media : ""
  ].filter(Boolean).join("\n");
  const messages = [{ role: "system", content: system }];
  const history = Array.isArray(options.history) ? options.history.slice(-5) : [];
  for (const item of history) {
    const role = item?.type === "user" ? "user" : "assistant";
    const content = compact(item?.text, 380);
    // A interface já adiciona a mensagem atual ao histórico antes de chamar o motor.
    // Não a envie duas vezes: isso incentiva o modelo pequeno a ecoar o próprio prompt.
    if (content && !(role === "user" && content === compact(question, 700))) messages.push({ role, content });
  }
  messages.push({ role: "user", content: compact(question, 700) });
  let total = messages.reduce((sum, item) => sum + item.content.length, 0);
  while (total > MAX_CONTEXT_CHARS && messages.length > 2) {
    const removed = messages.splice(1, 1)[0];
    total -= removed.content.length;
  }
  return messages;
}
async function respond(question, options = {}) {
  const prompt = compact(question, 700);
  if (!prompt) return null;
  if (!await waitUntilReady()) return null;
  const requestId = "bach-" + (globalThis.crypto?.randomUUID?.() || Date.now() + "-" + Math.random().toString(16).slice(2));
  const payload = {
    model: "Qwen3-0.6B",
    messages: makeMessages(prompt, options),
    temperature: 0.65,
    max_tokens: Math.min(128, Math.max(32, Number(options.maxNewTokens) || 96)),
    stream: false,
    chat_template_kwargs: { enable_thinking: false }
  };
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch(baseUrl() + "/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Request-ID": requestId },
        body: JSON.stringify(payload)
      });
      if (response.status === 429 && attempt === 0) {
        await new Promise(resolve => setTimeout(resolve, 2500));
        continue;
      }
      if (!response.ok) return null;
      const data = await response.json();
      const answer = String(data?.choices?.[0]?.message?.content || "").trim();
      if (!answer || answer.length > 5000) return null;
      return { text: answer, origin: "🧠 BACH • Qwen3 0.6B (experimental)", model: "qwen3" };
    } catch (error) {
      console.warn("Qwen3 indisponível; BACH continuará pelo modelo próprio/fallback:", error);
      return null;
    }
  }
  return null;
}
export const BACHQwen3 = { respond, waitUntilReady, makeMessages };
