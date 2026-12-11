/* BACH AI 7.9 — CONSTRUTOR NATURAL DE RESPOSTAS (Camada NLG Estilo ChatGPT + Claude)
 * - Nunca força opções ou entidades antigas quando o usuário faz pergunta nova ou muda de assunto.
 * - Evita loop quando a última resposta já era um pedido de esclarecimento ou continuação.
 */

import { GerenciadorDialogo } from "./gerenciador_dialogo.js?v=78";

const norm = t => String(t || "").toLowerCase().normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .replace(/[^a-z0-9\s]/g, " ")
  .replace(/\s+/g, " ")
  .trim();

const RE_INDECISAO = /^(?:qual|quais|qual deles|qual delas|tanto faz|qualquer um|qualquer uma|nao sei|sei la|sla|vc escolhe|voce escolhe|escolhe ai|esse|essa|aquele|aquela|nao entendi as opcoes)$/;
const RE_SEGUIR_VAGO = /^(?:e agora|fala mais|conta mais|continua|continue|vai|manda|pode|isso|esse|essa)$/;

const giro = Object.create(null);
function variar(k, opcoes, ultBot = "") {
  const ult = String(ultBot || "").trim();
  for (let i = 0; i < opcoes.length; i++) {
    giro[k] = ((giro[k] ?? -1) + 1) % opcoes.length;
    const cand = opcoes[giro[k]];
    if (cand.trim() !== ult) return cand;
  }
  return opcoes[0];
}

function construirEsclarecimento(raw, ctx = {}) {
  const s = String(raw || "").trim();
  const n = norm(s);
  if (!n || s.startsWith("/")) return null;

  const est = GerenciadorDialogo.getEstado();
  if (est.ultimaAcao === "fallback") return null;

  const h = Array.isArray(ctx.history) ? ctx.history : [];
  const ultBot = [...h].reverse().find(m => m && m.type !== "user" && m.text)?.text || "";

  // Evita entrar em loop se a fala anterior do bot já era esclarecimento/fallback
  if (/você quer que eu explique outro ponto|Ainda estamos em \*\*|quer que eu aprofunde com exemplos|Não peguei direito|Faltou um pouco de contexto|essa resposta não acertou/i.test(ultBot)) {
    return null;
  }

  // Nunca sequestra perguntas completas, provocações, referências à IA ou temas novos
  const parecePerguntaOuTemaNovo = /\?$/.test(s) ||
    /^(?:o que|oq|qual|quais|quem|como|onde|quando|porque|por que|quanto)\b/.test(n) ||
    /\b(vc|voce|tu|bach|erro|errou|errado|errada|pesquisa|link|codigo|testar|arrume|arruma)\b/.test(n);

  if (parecePerguntaOuTemaNovo) return null;

  if (est.opcoesOferecidas?.length >= 2 && est.ultimaAcao !== "conversa" && RE_INDECISAO.test(n)) {
    const listaOp = est.opcoesOferecidas.map(o => "**" + o + "**").join(" ou ");
    const prefixo = est.assunto ? "Sobre **" + est.assunto + "**, " : "";
    return variar("esc-op", [
      prefixo + "ficamos entre " + listaOp + ". Qual dessas opções faz mais sentido para o que você precisa agora?",
      "Se quiser que eu escolha a mais prática entre " + listaOp + ", é só dizer `" + est.opcoesOferecidas[0] + "` — ou me diga qual prefere!"
    ], ultBot);
  }

  if (est.entidade && est.assunto && /^(mecanica|local)$/.test(est.ultimaAcao) && RE_SEGUIR_VAGO.test(n)) {
    return variar("esc-loc", [
      "Seguindo em **" + est.assunto + "** (e **" + est.entidade + "**): prefere ver o passo a passo para resolver ou abrir a localização mais próxima no mapa?",
      "Posso te passar os próximos cuidados em **" + est.assunto + "** ou localizar **" + est.entidade + "** perto de você. Qual prefere?"
    ], ultBot);
  }

  if (est.assunto && RE_SEGUIR_VAGO.test(n)) {
    return variar("esc-ass", [
      "Ainda estamos em **" + est.assunto + "** — quer que eu aprofunde com exemplos práticos, pesquise mais detalhes ou prefere mudar de tema?",
      "Sobre **" + est.assunto + "**: posso detalhar o próximo passo ou partir para outro assunto se você preferir."
    ], ultBot);
  }

  return null;
}

function estruturarResposta({ abertura = "", blocos = [], fechamento = "" } = {}) {
  const partes = [];
  if (abertura) partes.push(String(abertura).trim());
  for (const b of (Array.isArray(blocos) ? blocos : [])) {
    if (!b) continue;
    if (typeof b === "string") partes.push(b.trim());
    else if (b.titulo && Array.isArray(b.itens) && b.itens.length) {
      partes.push("**" + b.titulo + "**\n" + b.itens.map(x => "• " + x).join("\n"));
    }
  }
  if (fechamento) partes.push(String(fechamento).trim());
  return partes.filter(Boolean).join("\n\n");
}

export const ConstrutorRespostas = {
  construirEsclarecimento,
  estruturarResposta
};