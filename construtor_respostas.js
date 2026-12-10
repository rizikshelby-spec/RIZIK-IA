/* BACH AI 7.9 — CONSTRUTOR NATURAL DE RESPOSTAS (Camada NLG Anti-Fallback Seco)
 * - Nunca força opções ou entidades antigas quando o usuário faz pergunta nova, muda de assunto ou manda frase livre.
 * - Só esclarece opções em casos genuínos de indecisão/referência vaga.
 */

import { GerenciadorDialogo } from "./gerenciador_dialogo.js?v=78";

const norm = t => String(t || "").toLowerCase().normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .replace(/[^a-z0-9\s]/g, " ")
  .replace(/\s+/g, " ")
  .trim();

const RE_INDECISAO = /^(?:qual|quais|qual deles|qual delas|tanto faz|qualquer um|qualquer uma|nao sei|sei la|sla|vc escolhe|voce escolhe|escolhe ai|esse|essa|aquele|aquela|nao entendi as opcoes)$/;
const RE_SEGUIR_VAGO = /^(?:e agora|fala mais|conta mais|continua|continue|vai|manda|pode|sim|isso|esse|essa)$/;

function construirEsclarecimento(raw, ctx = {}) {
  const s = String(raw || "").trim();
  const n = norm(s);
  if (!n || s.startsWith("/")) return null;

  const est = GerenciadorDialogo.getEstado();
  if (est.ultimaAcao === "fallback") return null;

  const h = Array.isArray(ctx.history) ? ctx.history : [];
  const ultBot = [...h].reverse().find(m => m && m.type !== "user" && m.text)?.text || "";

  // Nunca sequestra perguntas completas, provocações, referências à IA ou temas novos
  const parecePerguntaOuTemaNovo = /\?$/.test(s) ||
    /^(?:o que|oq|qual|quais|quem|como|onde|quando|porque|por que|quanto)\b/.test(n) ||
    /\b(vc|voce|bach|erro|errou|errado|errada|pesquisa|link|codigo|testar)\b/.test(n);

  if (parecePerguntaOuTemaNovo) return null;

  if (est.opcoesOferecidas?.length >= 2 && est.ultimaAcao !== "conversa" && RE_INDECISAO.test(n)) {
    const respOp = "Ainda estamos entre **" + est.opcoesOferecidas.join("**, **") + "**" +
      (est.assunto ? " (sobre **" + est.assunto + "**)" : "") +
      ". Qual dessas opções você prefere?";
    if (ultBot.trim() !== respOp.trim()) return respOp;
  }

  if (est.entidade && est.assunto && /^(mecanica|local)$/.test(est.ultimaAcao) && RE_SEGUIR_VAGO.test(n)) {
    const respLoc = "Seguindo no assunto de **" + est.assunto + "** (e **" + est.entidade + "**): você quer ver o **passo a passo** ou que eu mostre a **localização no mapa**?";
    if (ultBot.trim() !== respLoc.trim()) return respLoc;
  }

  if (est.assunto && RE_SEGUIR_VAGO.test(n)) {
    const sugestao = "Estamos em **" + est.assunto + "** — você quer aprofundar isso, ver outro exemplo ou mudar de assunto?";
    if (ultBot.trim() !== sugestao.trim()) return sugestao;
  }

  return null;
}

export const ConstrutorRespostas = { construirEsclarecimento };
