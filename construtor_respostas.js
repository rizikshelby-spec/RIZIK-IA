/* BACH AI 7.8 — CONSTRUTOR NATURAL DE RESPOSTAS (Camada NLG Anti-Fallback Seco)
 * Quando nenhum módulo resolve direto, constrói uma resposta ancorada no contexto real
 * do diálogo (assunto, entidade, veículo, opções abertas) evitando frases genéricas.
 */

import { GerenciadorDialogo } from "./gerenciador_dialogo.js?v=78";

function construirEsclarecimento(raw, ctx = {}) {
  const s = String(raw || "").trim();
  const est = GerenciadorDialogo.getEstado();
  const h = Array.isArray(ctx.history) ? ctx.history : [];
  const ultBot = [...h].reverse().find(m => m && m.type !== "user" && m.text)?.text || "";

  if (est.opcoesOferecidas?.length >= 2) {
    return "Ainda estamos decidindo entre **" + est.opcoesOferecidas.join("**, **") + "**" +
      (est.assunto ? " (sobre **" + est.assunto + "**)" : "") +
      ". Qual dessas opções faz mais sentido pra você agora?";
  }

  if (est.entidade && est.assunto) {
    return "Seguindo no assunto de **" + est.assunto + "** (e **" + est.entidade + "**): você quer ver o **passo a passo** ou que eu mostre a **localização no mapa**?";
  }

  if (est.assunto && est.ultimaAcao !== "fallback") {
    const sugestao = "Estamos em **" + est.assunto + "** — não peguei bem o que você quis dizer com “" + s.slice(0, 50) + "”. Quer aprofundar isso, ver outro exemplo ou mudar de assunto?";
    if (ultBot.trim() !== sugestao.trim()) return sugestao;
  }

  return null;
}

export const ConstrutorRespostas = { construirEsclarecimento };
