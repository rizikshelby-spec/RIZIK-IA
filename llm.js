/* BACH AI — Gerenciador do motor de linguagem.
 * O Transformer BACH Generative Core está em desenvolvimento e treinamento do zero.
 * Até existir checkpoint treinado + runtime validado, não afirma que gera linguagem.
 */

const K_ENGINE = "bach_engine_prefs_v1";

const DEFAULT_CFG = {
  provider: "bach-nativa",
  key: "",
  url: "",
  model: "BACH-AI-7.10",
  reasoningDepth: "normal" // "rapido" | "normal" | "profundo"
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

function hasModel() {
  return false;
}

function label() {
  const c = loadPrefs();
  return "BACH Generative Core (em construção • " + c.reasoningDepth + ")";
}

function command(raw) {
  const t = String(raw || "").trim();
  if (!/^\/(ia|chave|modelo)(?:\s+|$)/i.test(t)) return null;

  const arg = t.replace(/^\/(ia|chave|modelo)\s*/i, "").trim().toLowerCase();

  if (/^\/chave\b/i.test(t)) {
    return {
      handled: true,
      secret: true,
      text: "🧠 A **BACH AI** não usa chaves externas — ela opera 100% com cérebro, rede neural, DST e pesquisa próprios."
    };
  }

  if (/^(rapido|rápido|normal|profundo)$/.test(arg)) {
    const depth = arg.replace("á", "a");
    savePrefs({ reasoningDepth: depth });
    return {
      handled: true,
      secret: false,
      text: "⚙️ Profundidade do motor próprio ajustada para **`" + depth + "`**."
    };
  }

  const c = loadPrefs();
  return {
    handled: true,
    secret: false,
    text: "🧠 **BACH Generative Core**\n" +
      "• Estado: **arquitetura e treinador próprios adicionados; checkpoint ainda não treinado**\n" +
      "• Arquitetura: **Transformer decoder-only causal, com predição do próximo caractere**\n" +
      "• Treino: **do zero, com corpus autorizado e validação separada**\n" +
      "• Runtime de inferência no navegador: **próxima etapa; ainda não conectado ao chat**\n" +
      "• Profundidade configurada: **`" + c.reasoningDepth + "`**\n\n" +
      "A BACH não chama outro modelo para responder. Ainda não vou apresentar o protótipo como um LLM pronto."
  };
}

async function generate() {
  throw new Error("BACH Generative Core ainda não possui checkpoint treinado nem runtime de inferência conectado.");
}

export const LLM = { getConfig, hasModel, label, command, generate, savePrefs };
