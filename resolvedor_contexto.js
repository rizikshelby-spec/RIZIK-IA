/* BACH AI 7.8 — RESOLVEDOR DE CONTEXTO E CO-REFERÊNCIA
 * Reescreve mensagens curtas/ambíguas usando os slots ativos do GerenciadorDialogo
 * ANTES de enviar para o roteador principal — evitando falhas de continuação.
 */

import { GerenciadorDialogo } from "./gerenciador_dialogo.js?v=78";

const norm = t => String(t || "").toLowerCase().normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .replace(/\b(vc|vce)\b/g, "voce")
  .replace(/\b(oq|oqe|oque)\b/g, "o que")
  .replace(/\bpq\b/g, "porque")
  .replace(/\b(pra|oara)\b/g, "para")
  .replace(/[^a-z0-9\s]/g, " ")
  .replace(/\s+/g, " ")
  .trim();

function resolver(raw, ctx = {}) {
  const s = String(raw || "").trim();
  if (!s || s.startsWith("/") || s.length > 180 || /https?:\/\//i.test(s) || ctx.alvo) {
    return null;
  }

  const t = norm(s);
  if (!t) return null;

  const est = GerenciadorDialogo.getEstado();

  // 1) Voltar para o assunto anterior na pilha
  if (/^(?:volta|voltar|retoma|retomar)\s+(?:no|pro|para\s+o|ao)?\s*assunto(?:\s+anterior)?$/.test(t) ||
      /^(?:e\s+)?aquilo\s+que\s+estavamos\s+falando$/.test(t)) {
    const ant = GerenciadorDialogo.voltarAssuntoAnterior();
    if (ant?.assunto) {
      return {
        respostaDireta: "🔄 Voltamos para **" + ant.assunto + "**" + (ant.entidade ? " (" + ant.entidade + ")" : "") + ". O que você quer ver ou continuar sobre isso?",
        origem: "🧠 retorno de assunto"
      };
    }
    return {
      respostaDireta: "Não há nenhum assunto anterior salvo na pilha desta conversa ainda. Sobre o que quer falar agora?",
      origem: "🧠 diálogo"
    };
  }

  // 2) Pedido curto de localização/mapa usando entidade/assunto do diálogo
  const pedeLocal = /^(?:mostra|mostre|cade|cadê|manda|envia|ver|qual\s+e|onde\s+fica)\s+(?:a\s+|o\s+)?(?:localizacao|endereco|mapa|rota|mais\s+proxim[oa]|mais\s+perto)(?:\s+dela|\s+dele|\s+disso|\s+aqui\s+perto)?$/.test(t) ||
    /^(?:localizacao|onde\s+fica\s+isso|aqui\s+perto|tem\s+algum[a]?\s+perto)$/.test(t);

  if (pedeLocal) {
    let lugar = est.entidade;
    if (!lugar && est.veiculo && /pneu|mecanica|borracharia|motor|carburador/.test(norm(est.assunto))) {
      lugar = /pneu/.test(norm(est.assunto)) ? "borracharia" : "mecanica";
    }
    if (lugar) {
      const cid = est.cidade ? " em " + est.cidade : "";
      return { reescrever: "onde fica " + lugar + cid };
    }
  }

  // 3) Escolha ordinal quando a IA ofereceu opções ("raiada ou liga leve", "rápido ou caprichado")
  if (est.opcoesOferecidas?.length >= 2) {
    const ordMap = {
      "a primeira": 0, "o primeiro": 0, "primeira": 0, "primeiro": 0, "1": 0, "opcao 1": 0,
      "a segunda": 1, "o segundo": 1, "segunda": 1, "segundo": 1, "2": 1, "opcao 2": 1,
      "a terceira": 2, "o terceiro": 2, "terceira": 2, "terceiro": 2, "3": 2, "opcao 3": 2
    };
    if (Object.hasOwn(ordMap, t) && est.opcoesOferecidas[ordMap[t]]) {
      return { reescrever: est.opcoesOferecidas[ordMap[t]] };
    }
    if (/^(?:tanto faz|qualquer um|qualquer uma|escolhe voce|vc escolhe)$/.test(t)) {
      return { reescrever: est.opcoesOferecidas[0] };
    }
  }

  // 4) Seleção de item de lista numerada (receitas, filmes, animes, buscas)
  if (est.itensLista?.length >= 2) {
    const mOrd = t.match(/^(?:o|a|fala\s+(?:sobre|do|da)|me\s+fala\s+(?:sobre|do|da)|detalhes\s+(?:do|da)|receita\s+(?:do|da)|escolho\s+(?:o|a)|quero\s+(?:o|a))?\s*(primeiro|primeira|segundo|segunda|terceiro|terceira|quarto|quarta|quinto|quinta|[1-8])$/);
    if (mOrd) {
      const mapa = {
        primeiro: 0, primeira: 0, "1": 0,
        segundo: 1, segunda: 1, "2": 1,
        terceiro: 2, terceira: 2, "3": 2,
        quarto: 3, quarta: 3, "4": 3,
        quinto: 4, quinta: 4, "5": 4,
        "6": 5, "7": 6, "8": 7
      };
      const idx = mapa[mOrd[1]];
      if (idx !== undefined && est.itensLista[idx]) {
        const item = est.itensLista[idx];
        if (est.ultimaAcao === "culinaria") return { reescrever: "receita de " + item };
        return { reescrever: "me explica detalhes sobre " + item };
      }
    }
  }

  // 5) Pergunta curta de preço/valor sobre o assunto ativo
  if (est.assunto && /^(?:e\s+)?(?:o|os)?\s*(?:precos?|valores?)$|^quanto\s+(?:custa|custam|ta|esta)$/.test(t)) {
    return { reescrever: "preço de " + est.assunto };
  }

  // 6) Perguntas curtas de continuação ("por quê?", "como assim?", "explica melhor", "e depois?")
  if (est.assunto && t.split(" ").length <= 5) {
    if (/^(?:por que|porque|como assim|nao entendi essa parte|explica isso|explica melhor|detalha isso|sem resumir)$/.test(t)) {
      return { reescrever: "aprofunde sobre " + est.assunto };
    }
    if (/^(?:e\s+depois|e\s+agora|proximo\s+passo|tem\s+mais|mais\s+detalhes)$/.test(t)) {
      if (est.ultimaAcao === "youtube") return { reescrever: "busca no youtube mais videos sobre " + est.assunto.replace(/^youtube\s+/i, "") };
      if (est.ultimaAcao === "github") return { reescrever: "procura no github " + est.assunto.replace(/^github\s+/i, "") };
      return { reescrever: "aprofunde sobre " + est.assunto + " passo a passo" };
    }
  }

  return null;
}

export const ResolvedorContexto = { resolver };
