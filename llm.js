/* BACH AI 7.13 — Estado do núcleo próprio e interface de geração
 * O núcleo local combina regras, memória, diálogo, ferramentas e uma MLP de intenções.
 * Ainda não contém um modelo generativo autoregressivo (LLM) carregado.
 * Nenhum provedor externo de IA é usado como motor de conversa.
 */

const K_ENGINE = "bach_engine_prefs_v1";

const DEFAULT_CFG = {
  provider: "bach-nativa",
  key: "",
  url: "",
  model: "BACH-NATIVE-CORE-7.13",
  reasoningDepth: "normal"
};

function loadPrefs() {
  try {
    const raw = JSON.parse(localStorage.getItem(K_ENGINE) || "null");
    if (raw && typeof raw === "object" && !Array.isArray(raw)) {
      const depth = ["rapido", "normal", "profundo"].includes(raw.reasoningDepth)
        ? raw.reasoningDepth
        : "normal";
      return { ...DEFAULT_CFG, reasoningDepth: depth };
    }
  } catch {}
  return { ...DEFAULT_CFG };
}

function savePrefs(patch = {}) {
  const atual = loadPrefs();
  const next = {
    ...DEFAULT_CFG,
    reasoningDepth: ["rapido", "normal", "profundo"].includes(patch.reasoningDepth)
      ? patch.reasoningDepth
      : atual.reasoningDepth
  };
  try { localStorage.setItem(K_ENGINE, JSON.stringify(next)); } catch {}
  return next;
}

function getConfig() {
  return loadPrefs();
}

function getStatus() {
  const c = loadPrefs();
  return {
    appVersion: "7.13",
    provider: "bach-nativa",
    modelId: c.model,
    generativeModelLoaded: false,
    generationAvailable: false,
    neuralClassifier: {
      architecture: "MLP",
      inputDimension: 384,
      hiddenUnits: 64,
      intentClasses: 12
    },
    reasoningDepth: c.reasoningDepth,
    externalAIProvider: false
  };
}

function hasModel() {
  return getStatus().generativeModelLoaded;
}

function label() {
  const c = loadPrefs();
  return "BACH AI 7.13 (núcleo próprio • MLP de intenções • sem LLM generativo • " + c.reasoningDepth + ")";
}

function command(raw) {
  const t = String(raw || "").trim();
  if (!/^\/(ia|chave|modelo)(?:\s+|$)/i.test(t)) return null;

  const arg = t.replace(/^\/(ia|chave|modelo)\s*/i, "").trim().toLowerCase();

  if (/^\/chave\b/i.test(t)) {
    return {
      handled: true,
      secret: true,
      text: "🧠 A BACH AI não usa chaves de provedores de IA. O núcleo conversacional e o classificador são próprios; os módulos de pesquisa podem consultar fontes externas, mas não chamam outra IA para gerar as respostas."
    };
  }

  if (/^(rapido|rápido|normal|profundo)$/.test(arg)) {
    const depth = arg.replace("á", "a");
    savePrefs({ reasoningDepth: depth });
    return {
      handled: true,
      secret: false,
      text: "⚙️ Profundidade do processamento local ajustada para **" + depth + "**."
    };
  }

  const status = getStatus();
  return {
    handled: true,
    secret: false,
    text:
      "🧠 **ESTADO REAL DO MOTOR BACH AI 7.13**\n\n" +
      "• **Núcleo conversacional:** regras próprias, memória, gerenciador de diálogo, raciocínio estruturado e ferramentas locais.\n" +
      "• **Rede neural:** MLP 384 → 64 → 12, usada para classificar e encaminhar 12 intenções.\n" +
      "• **Geração por LLM próprio:** ainda não implementada/carregada. A MLP não gera texto token a token.\n" +
      "• **Provedores externos de IA:** nenhum usado como motor de conversa.\n" +
      "• **Pesquisa:** os módulos podem consultar sites e fontes externas; isso não significa que outra IA esteja respondendo.\n" +
      "• **Profundidade configurada:** " + status.reasoningDepth + ".\n\n" +
      "Ajuste o processamento local com: /ia rapido, /ia normal ou /ia profundo."
  };
}

async function generate() {
  throw new Error("LLM generativo próprio ainda não implementado: a BACH usa atualmente regras, módulos e MLP de classificação de intenções.");
}

export const LLM = { getConfig, getStatus, hasModel, label, command, generate, savePrefs };
