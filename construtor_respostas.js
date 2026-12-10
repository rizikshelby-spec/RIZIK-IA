/* BACH AI 7.9 — CONSTRUTOR NATURAL DE RESPOSTAS (Camada NLG Anti-Fallback Seco)
 * Só oferece opções reais do domínio e nunca força opções velhas quando o usuário muda de assunto.
 */

import { GerenciadorDialogo } from "./gerenciador_dialogo.js?v=78";

const norm = t => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();

function construirEsclarecimento(raw, ctx = {}) {
  const s = String(raw || "").trim();
  const n = norm(s);
  const est = GerenciadorDialogo.getEstado();
  const h = Array.isArray(ctx.history) ? ctx.history : [];
  const ultBot = [...h].reverse().find(m => m && m.type !== "user" && m.text)?.text || "";

  // Se o usuário mandou um assunto novo curto ou provocação, não mistura com opções antigas
  const pareceNovoTemaOuGiria = /\b(musica|musicas|filme|anime|jogo|jogos|youtube|github|mae|pai|voce|vc|link|codigo|testar)\b/.test(n);

  if (!pareceNovoTemaOuGiria && est.opcoesOferecidas?.length >= 2) {
    const jaRespondeuOpcao = est.opcoesOferecidas.some(op => n === norm(op) || norm(op).includes(n));
    if (!jaRespondeuOpcao) {
      return "Ainda estamos entre **" + est.opcoesOferecidas.join("**, **") + "**" +
        (est.assunto ? " (sobre **" + est.assunto + "**)" : "") +
        ". Qual dessas opções você prefere?";
    }
  }

  if (!pareceNovoTemaOuGiria && est.entidade && est.assunto) {
    return "Seguindo no assunto de **" + est.assunto + "** (e **" + est.entidade + "**): você quer ver o **passo a passo** ou que eu mostre a **localização no mapa**?";
  }

  if (est.assunto && est.ultimaAcao !== "fallback" && !pareceNovoTemaOuGiria) {
    const sugestao = "Estamos em **" + est.assunto + "** — não peguei bem o que você quis dizer com “" + s.slice(0, 50) + "”. Quer aprofundar isso, ver outro exemplo ou mudar de assunto?";
    if (ultBot.trim() !== sugestao.trim()) return sugestao;
  }

  return null;
}

export const ConstrutorRespostas = { construirEsclarecimento };
