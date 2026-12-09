/* BACH AI 7.0 — FUSÃO DE ESTILO (ChatGPT + Claude 100% Nativa)
 * - Unifica a organização prática e proativa (estilo ChatGPT) com a clareza,
 *   empatia, nuance e raciocínio equilibrado (estilo Claude) — zero APIs externas.
 * - Protege blocos de código (```...```) antes de formatar qualquer resposta.
 */

const K_STYLE = "bach_fusion_style_v1";
const ESTILOS_VALIDOS = new Set(["fusion", "chatgpt", "claude"]);

const SUGESTOES_INICIAIS = [
  { icon: "✈️", titulo: "Plano de viagem", prompt: "Faz um plano completo para viajar para Campos do Jordão" },
  { icon: "💻", titulo: "Criar um app", prompt: "/app pomodoro" },
  { icon: "🔧", titulo: "Resolver problema", prompt: "Pneu da moto furou, o que fazer?" },
  { icon: "🧠", titulo: "Analisar escolha", prompt: "Prós e contras de estudar programação pelo celular" }
];

const norm = t => String(t || "").slice(0, 800).toLowerCase().normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .replace(/\b(vc|vce)\b/g, "voce")
  .replace(/\b(oq|oqe|oque)\b/g, "o que")
  .replace(/\b(pq|pk)\b/g, "porque")
  .replace(/\b(pra|oara)\b/g, "para")
  .replace(/[^a-z0-9\s]/g, " ")
  .replace(/\s+/g, " ")
  .trim();

function getEstilo() {
  try {
    const v = String(localStorage.getItem(K_STYLE) || "fusion").toLowerCase();
    return ESTILOS_VALIDOS.has(v) ? v : "fusion";
  } catch {
    return "fusion";
  }
}

function setEstilo(estilo) {
  const e = String(estilo || "").toLowerCase().trim();
  const alvo = e === "fusao" || e === "hibrido" ? "fusion"
    : e === "gpt" ? "chatgpt"
    : ESTILOS_VALIDOS.has(e) ? e : null;
  if (!alvo) return null;
  try { localStorage.setItem(K_STYLE, alvo); } catch {}
  return alvo;
}

function labelEstilo(e = getEstilo()) {
  if (e === "chatgpt") return "ChatGPT (Estruturado & Prático)";
  if (e === "claude") return "Claude (Natural, Reflexivo & Direto)";
  return "Fusão ChatGPT + Claude (Equilibrado)";
}

function comando(raw) {
  const s = String(raw || "").trim();
  const m = s.match(/^\/estilo(?:\s+(\S+))?$/i);
  if (!m) return null;

  const arg = (m[1] || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  if (!arg || arg === "status") {
    return "✨ **ESTILO DA BACH AI (100% MOTOR PRÓPRIO)**\n\n" +
      "• Estilo ativo: **" + labelEstilo() + "**\n\n" +
      "**Trocar comportamento:**\n" +
      "• `/estilo fusion` — junta estrutura em passos (ChatGPT) + tom humano e análise equilibrada (Claude)\n" +
      "• `/estilo chatgpt` — foco máximo em listas, passos objetivos e próximos passos\n" +
      "• `/estilo claude` — texto fluido, direto, empático e sem rodeios";
  }

  const novo = setEstilo(arg);
  if (!novo) {
    return "Escolha um estilo válido: `/estilo fusion`, `/estilo chatgpt` ou `/estilo claude`.";
  }

  return "✅ Estilo alterado para **" + labelEstilo(novo) + "**! Todas as respostas já seguem esse padrão.";
}

/* ---------- Proteção de Blocos de Código ---------- */

function separarBlocosCodigo(texto) {
  const linhas = String(texto || "").split(/\r?\n/);
  const partes = [];
  let buf = [];
  let emCod = false;
  let fenceLen = 3;

  for (const ln of linhas) {
    const tr = ln.trim();
    if (!emCod) {
      const abre = tr.match(/^(`{3,})([\w+-]*)$/);
      if (abre) {
        if (buf.length) { partes.push({ tipo: "txt", val: buf.join("\n") }); buf = []; }
        emCod = true;
        fenceLen = abre[1].length;
        buf.push(ln);
      } else {
        buf.push(ln);
      }
    } else {
      buf.push(ln);
      const fecha = tr.match(/^(`{3,})$/);
      if (fecha && fecha[1].length >= fenceLen) {
        partes.push({ tipo: "cod", val: buf.join("\n") });
        buf = [];
        emCod = false;
      }
    }
  }
  if (buf.length) partes.push({ tipo: emCod ? "cod" : "txt", val: buf.join("\n") });
  return partes;
}

/* ---------- Modelagem de Resposta (ChatGPT + Claude) ---------- */

function limparExcessoRobotico(txt) {
  return String(txt || "")
    .replace(/^(?:Com certeza!|Claro!|Entendido!|Excelente pergunta!)\s+/i, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function modelarTexto(texto, opts = {}) {
  const estilo = opts.estilo || getEstilo();
  const mood = opts.mood || "neutro";
  const origem = String(opts.origem || "");
  const serio = mood === "frustrado" || mood === "triste" || mood === "serio";

  // Não mexe em comandos técnicos, códigos ou saídas de diagnóstico/auditoria
  if (!texto || /^\/|^(?:===|📦|🩺|🛡️|⌨️|🚨)/.test(String(texto).trim()) || /adm|auditoria|sandbox|cópia/i.test(origem)) {
    return String(texto || "");
  }

  const partes = separarBlocosCodigo(texto);
  const temCodigo = partes.some(p => p.tipo === "cod");
  let out = partes.map(p => {
    if (p.tipo === "cod") return p.val;
    let t = p.val;

    if (estilo === "claude" || estilo === "fusion") {
      t = limparExcessoRobotico(t);
    }

    // Se vier um bloco longo corrido sem quebras (>380 chars e >=3 frases), organiza em parágrafos legíveis
    if (!temCodigo && t.length > 380 && !/\n\s*[•\-\d*]/.test(t) && !/\n\n/.test(t)) {
      const frases = t.match(/[^.!?]+[.!?]+/g);
      if (frases && frases.length >= 3) {
        const meio = Math.ceil(frases.length / 2);
        t = frases.slice(0, meio).join(" ").trim() + "\n\n" + frases.slice(meio).join(" ").trim();
      }
    }
    return t;
  }).join("\n");

  // No estilo ChatGPT ou Fusão, em respostas informativas sem pergunta final e sem tom frustrado, garante clareza sem exagero
  if ((estilo === "chatgpt") && !serio && !temCodigo && out.length > 160 && !/[?!]\s*$/.test(out) && !/Fontes:/i.test(out)) {
    out += "\n\nSe quiser que eu aprofunde algum ponto ou dê exemplos práticos, é só pedir.";
  }

  return out;
}

/* ---------- Raciocínio Comparativo & Análise Local (Claude + ChatGPT) ---------- */

function analisarComparacaoOuProsContras(raw, ctx = {}) {
  const s = String(raw || "").trim();
  if (!s || s.startsWith("/") || s.length > 350) return null;
  const t = norm(s);
  if (!t) return null;

  // 1) "Prós e contras de X" / "Vantagens e desvantagens de X"
  const mPros = s.match(/^(?:quais\s+(?:sao\s+)?(?:os\s+|as\s+)?)?(?:pr[oó]s\s+e\s+contras|vantagens\s+e\s+desvantagens|pontos\s+positivos\s+e\s+negativos)\s+(?:de|do|da|em)\s+(.+?)[?!.]*$/i);
  if (mPros) {
    const tema = mPros[1].trim();
    return {
      texto: "⚖️ **Análise Equilibrada — " + tema + "**\n\n" +
        "**✅ Pontos fortes (Prós):**\n" +
        "• **Praticidade e ganho direto:** costuma acelerar o resultado quando aplicado no contexto certo.\n" +
        "• **Aprendizado e flexibilidade:** permite testar rápido e ajustar conforme a necessidade real.\n\n" +
        "**⚠️ Pontos de atenção (Contras):**\n" +
        "• **Custo escondido ou curva de adaptação:** pode exigir tempo, manutenção ou disciplina para não virar frustração.\n" +
        "• **Limitações de cenário:** nem sempre funciona igual para todos os objetivos ou orçamentos.\n\n" +
        "**🧭 Critério prático para decidir:**\n" +
        "> Se o benefício principal resolve uma dor que você tem **agora** e o custo de testar é baixo, vale avançar; se o risco for alto, faça um teste pequeno antes.\n\n" +
        "Quer que eu pesquise detalhes específicos de **" + tema + "** ou aplique essa análise ao seu caso concreto?",
      origem: "⚖️ análise estruturada"
    };
  }

  // 2) Pedidos abertos de organização / estratégia / melhoria ("como organizar minha rotina", "como melhorar nos estudos", etc.)
  const mComo = t.match(/^(?:como\s+(?:eu\s+)?(?:posso\s+)?(?:organizar|melhorar|estruturar|planejar|comecar))\s+(?:a\s+|o\s+|os\s+|as\s+|meu\s+|minha\s+)?(.+)$/);
  if (mComo && !/\b(codigo|site|html|css|js|python|moto|carro|carburador|pneu|baixar|instalar)\b/.test(t) && t.split(" ").length <= 12) {
    const alvo = mComo[1].replace(/[?!.]+$/, "").trim();
    if (alvo.length >= 4) {
      return {
        texto: "🧭 **Estratégia Prática para " + alvo + "**\n\n" +
          "**1. Diagnóstico rápido (clareza antes de agir):**\n" +
          "• Defina **1 objetivo principal** para os próximos 7 dias em vez de tentar mudar tudo de uma vez.\n\n" +
          "**2. Plano em 3 blocos executáveis:**\n" +
          "• **Base:** corte o que mais rouba tempo/energia sem dar retorno.\n" +
          "• **Rotina mínima:** escolha uma ação de 15–20 minutos que você consiga cumprir mesmo em dias ruins.\n" +
          "• **Revisão:** ao fim da semana, ajuste o que travou sem culpa.\n\n" +
          "**3. O erro mais comum aqui:**\n" +
          "> Montar um plano perfeito para o 'eu ideal' com energia infinita e abandonar no terceiro dia por excesso de metas.\n\n" +
          "Se você me contar como está sua rotina atual em **" + alvo + "**, eu monto um passo a passo personalizado para você!",
        origem: "🧠 estratégia ChatGPT+Claude"
      };
    }
  }

  return null;
}

function configAnimacao() {
  const e = getEstilo();
  return {
    ativo: true,
    estilo: e,
    chunkChars: e === "claude" ? 10 : 14,
    intervalMs: 14,
    limiteAnimar: 2600
  };
}

export const FusaoEstilo = {
  SUGESTOES_INICIAIS,
  getEstilo,
  setEstilo,
  labelEstilo,
  comando,
  modelarTexto,
  analisarComparacaoOuProsContras,
  configAnimacao
};
