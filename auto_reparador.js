/* BACH AI 7.9 — MÓDULO 50: AUTO-REPARADOR INTELIGENTE & ENRIQUECEDOR DE FALAS
 * - Lê e valida resultados de pesquisa antes de exibir (corrige desvios como artigos aleatórios da Wikipédia).
 * - Reformula e repesquisa automaticamente em caso de falha, memorizando o melhor caminho.
 * - Resgata mensagens antes do fallback, evita respostas repetidas e enriquece falas curtas/secas.
 */

const K_REP = "bach_auto_reparos_v1";
const K_FIX_MAP = "bach_repair_query_map_v1";

const STOP = new Set((
  "a o as os um uma uns umas de do da dos das em no na nos nas por para pra com sem que e eh se ao aos " +
  "mais menos como mas foi ser ou ja tambem seu sua seus suas isso isto este esta esse essa sao tem ha sobre entre " +
  "ate quando muito nao sim me te lhe eu tu ele ela nos eles elas meu minha meus minhas voce vc voces entao " +
  "pesquisa pesquisar pesquise procure procura buscar busque explica explicar explique fala fale conta conte diga diz"
).split(" "));

const norm = t => String(t || "").toLowerCase().normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .replace(/\b(vc|vce)\b/g, "voce")
  .replace(/\b(oq|oqe|oque)\b/g, "o que")
  .replace(/\bpq\b/g, "porque")
  .replace(/[^a-z0-9\s]/g, " ")
  .replace(/\s+/g, " ")
  .trim();

const stem = w => {
  if (!w || w.length <= 4) return w;
  return w.replace(/(coes|oes|aes)$/, "ao").replace(/(ando|endo|indo|mente)$/, "").replace(/s$/, "");
};

function palavrasReais(texto) {
  return norm(texto)
    .split(" ")
    .filter(w => (w.length >= 3 || /^\d+$/.test(w)) && !STOP.has(w))
    .map(stem);
}

function loadLogs() {
  try {
    const a = JSON.parse(localStorage.getItem(K_REP) || "[]");
    return Array.isArray(a) ? a : [];
  } catch { return []; }
}

function registrarReparo(tipo, entrada, detalhe, acao) {
  try {
    const logs = loadLogs();
    logs.push({
      at: Date.now(),
      tipo: String(tipo).slice(0, 35),
      entrada: String(entrada || "").slice(0, 120),
      detalhe: String(detalhe || "").slice(0, 140),
      acao: String(acao || "").slice(0, 120)
    });
    localStorage.setItem(K_REP, JSON.stringify(logs.slice(-60)));
  } catch {}
}

function loadQueryMap() {
  try {
    const o = JSON.parse(localStorage.getItem(K_FIX_MAP) || "{}");
    return (o && typeof o === "object" && !Array.isArray(o)) ? o : {};
  } catch { return {}; }
}

function aplicarAprendizadoPrevio(query) {
  const key = palavrasReais(query).sort().join(" ");
  if (!key) return null;
  const mapa = loadQueryMap();
  return Object.hasOwn(mapa, key) ? mapa[key] : null;
}

function salvarAprendizadoQuery(origQuery, queryBoa) {
  const key = palavrasReais(origQuery).sort().join(" ");
  if (!key || !queryBoa || norm(origQuery) === norm(queryBoa)) return;
  try {
    const mapa = loadQueryMap();
    mapa[key] = String(queryBoa).slice(0, 140);
    const keys = Object.keys(mapa);
    if (keys.length > 80) delete mapa[keys[0]];
    localStorage.setItem(K_FIX_MAP, JSON.stringify(mapa));
  } catch {}
}

/* ================= 1. AUDITORIA & AUTO-CORREÇÃO DE PESQUISAS ================= */

function calcularRelevancia(query, textoResposta) {
  const qStems = [...new Set(palavrasReais(query))];
  if (!qStems.length) return { score: 1, hits: 0, total: 0 };

  const respNorm = norm(textoResposta);
  const rStems = new Set(palavrasReais(textoResposta));
  let hits = 0;
  for (const qs of qStems) {
    if (rStems.has(qs) || respNorm.includes(qs)) hits++;
  }
  return { score: hits / qStems.length, hits, total: qStems.length };
}

function gerarQueriesAlternativas(query) {
  const raw = String(query || "").trim();
  const n = norm(raw);
  const ano = String(new Date().getFullYear());
  const alts = [];

  if (/\b(rank|ranking|top|parada|paradas|mais\s+(?:tocadas|ouvidas))\b/.test(n)) {
    const limpo = n.replace(/\b(qual|quais|esta|no mundo|mundial|hoje)\b/g, "").trim();
    alts.push(limpo + " spotify billboard charts " + ano);
    alts.push("musicas mais ouvidas " + limpo + " " + ano);
  } else if (/\b(eleic\w*|ganhou|venceu|presidente|prefeito|governador)\b/.test(n)) {
    const qLimpa = n.replace(/\b(quem|qual|quais|nas|nos|no|na|em)\b/g, " ").replace(/\s+/g, " ").trim();
    alts.push("resultado oficial " + qLimpa + " vencedores");
    alts.push(qLimpa + " brasil apuracao tse");
  } else if (/\b(acontecendo|noticias|manchetes|novidades)\b/.test(n)) {
    alts.push("principais noticias de hoje brasil e mundo g1 bbc");
  } else {
    const limpo = raw
      .replace(/^(?:pesquise|pesquisa|procure|busca|o que e|quem foi|me fala sobre|fala sobre)\s+/i, "")
      .replace(/[?!.]+$/, "")
      .trim();
    const palavras = limpo.split(/\s+/).filter(Boolean);
    if (palavras.length >= 2 && palavras.length <= 5) {
      alts.push('"' + limpo + '" significado conceito');
      alts.push(limpo + " explicacao completa resumo");
    } else if (limpo) {
      alts.push(limpo + " explicacao em portugues");
    }
  }

  return [...new Set(alts.map(a => a.trim()).filter(a => a && norm(a) !== n))].slice(0, 2);
}

function avaliarResultadoPesquisa(query, resultado) {
  const txt = String(resultado?.texto || "").trim();
  if (!txt) return { ok: false, motivo: "resultado vazio", sugestoesQuery: gerarQueriesAlternativas(query) };

  // Detecta lixo de interface de buscadores ou propagandas
  if (/^(?:•\s*(?:Tudo|Modo De IA)\b|.*estacio\.br\s*›)/im.test(txt)) {
    return { ok: false, motivo: "abas ou anúncios de buscador vazaram", sugestoesQuery: gerarQueriesAlternativas(query) };
  }

  const qStems = [...new Set(palavrasReais(query))];
  const rel = calcularRelevancia(query, txt);

  // Checa se a primeira frase (lead) fugiu completamente do tema em consultas de 2+ palavras
  const primeiraFrase = txt.split(/\n/)[0] || "";
  const relLead = calcularRelevancia(query, primeiraFrase);

  if (qStems.length >= 2 && rel.hits <= 1 && rel.score < 0.5) {
    return { ok: false, motivo: "baixa aderência ao tema (" + rel.hits + "/" + rel.total + ")", sugestoesQuery: gerarQueriesAlternativas(query) };
  }

  if (qStems.length >= 2 && relLead.hits === 0 && /\*Fontes(?:\s+consultadas)?:\s*Wikipédia/i.test(txt)) {
    return { ok: false, motivo: "artigo da Wikipédia fora do assunto pedido", sugestoesQuery: gerarQueriesAlternativas(query) };
  }

  return { ok: true, motivo: "coerente", sugestoesQuery: [] };
}

function repararPesquisaFalhou(query, motivo = "") {
  const q = String(query || "").trim();
  registrarReparo("pesquisa-resgate", q, motivo || "sem retorno direto", "resposta assistiva contextual");
  return {
    texto:
      "🔎 Eu vasculhei os buscadores e bases online por **“" + q + "”**, mas as fontes retornaram resultados muito genéricos ou bloqueados no momento.\n\n" +
      "**Como podemos resolver agora:**\n" +
      "• Se for sobre um **livro, filme, conceito ou música**, tente incluir uma palavra extra (ex.: `livro " + q + "` ou `significado de " + q + "`).\n" +
      "• Se for sobre **notícia recente ou ranking**, me diga o país/plataforma (ex.: `Spotify Brasil` ou `TSE`).\n" +
      "• Ou se quiser que eu analise a ideia pelo ponto de vista prático, pode me contar o contexto que eu desenvolvo com você!",
    origem: "🛠️ auto-reparador de pesquisa"
  };
}

/* ================= 2. RESGATE ANTES DE FALLBACK & MAIS FALAS ================= */

const FALAS_CONTINUACAO = [
  "Se quiser que eu aprofunde algum ponto, dê exemplos práticos ou mude para outro assunto, é só me falar!",
  "Quer continuar explorando isso ou prefere partir para outra dúvida ou ideia?",
  "Estou acompanhando tudo por aqui — me diga qual direção você quer seguir agora!"
];

const RESPOSTAS_EMOCAO = {
  cansado: [
    "Dias puxados assim drenam tanto o corpo quanto a cabeça. Se você conseguir desacelerar um pouco hoje, priorize só o que é urgente e deixe o resto para depois de descansar. Foi o trabalho ou a rotina acumulada que pesou mais?",
    "Cansaço acumulado cobra a conta rápido mesmo. Às vezes tentar resolver tudo no limite só aumenta o desgaste — fazer uma pausa curta e tomar água ajuda a clarear um pouco. Quer conversar para distrair a cabeça ou organizar o que falta fazer?"
  ],
  triste: [
    "Sinto muito que você esteja passando por um momento pesado assim. Nem sempre dá para resolver tudo na hora, mas colocar para fora e organizar o pensamento ajuda a tirar parte do peso. Quer me contar o que aconteceu hoje?",
    "Entendo como isso pesa. Quando várias coisas apertam ao mesmo tempo, parece que nada anda — mas você não precisa carregar tudo sozinho. Se quiser desabafar sem filtro ou pensar em uma saída prática passo a passo, estou aqui."
  ],
  animado: [
    "Que energia boa! Dá gosto ver quando as coisas encaixam e fluem bem assim. O que te deixou animado hoje — algum projeto novo, conquista ou novidade boa?",
    "Massa demais! Aproveita esse embalo positivo — se quiser usar essa motivação para tirar alguma ideia do papel ou só trocar ideia, conta comigo!"
  ]
};

const pick = arr => arr[Math.floor(Math.random() * arr.length)];

function repararAntesDeFallback(entrada, ctx = {}) {
  const s = String(entrada || "").trim();
  const n = norm(s);
  if (!n || s.startsWith("/")) return null;

  const palavras = n.split(" ").filter(Boolean);
  const ultBot = String(ctx.ultimoBot || "").trim();

  // 1) Se parece uma pergunta real que escapou das regras anteriores -> envia para pesquisa multi-sites
  const ehPerguntaReal = (/\?$/.test(s) || /^(?:qual|quais|quem|como|onde|quando|porque|por que|quanto|quantos|o que|oque|existe|existem|vale a pena)\b/.test(n)) &&
    palavrasReais(s).length >= 2 &&
    !/\b(vc|voce|bach|erro|errou|dialogo|dialogos)\b/.test(n);

  if (ehPerguntaReal) {
    registrarReparo("resgate-pergunta", s, "não capturada antes do fallback", "encaminhada para pesquisa multi-sites");
    return { acao: "pesquisar", query: s };
  }

  // 2) Desabafo ou estado emocional sutil
  if (/\b(exausto|cansad[oa]|sem forca|sem energia|esgotad[oa]|acabado|dormir mal)\b/.test(n)) {
    registrarReparo("resgate-emocao", s, "cansaço detectado", "resposta empática rica");
    return { texto: pick(RESPOSTAS_EMOCAO.cansado), origem: "💬 conversa empática" };
  }
  if (/\b(chatead[oa]|triste|desanimad[oa]|pra baixo|solidao|dificil|complicado|decepcionad[oa]|ansios[oa])\b/.test(n)) {
    registrarReparo("resgate-emocao", s, "desabafo detectado", "resposta acolhedora");
    return { texto: pick(RESPOSTAS_EMOCAO.triste), origem: "💬 conversa empática" };
  }
  if (/\b(feliz|animad[oa]|empolgad[oa]|consegui|deu bom|deu certo|venci|passei)\b/.test(n)) {
    registrarReparo("resgate-emocao", s, "animação detectada", "resposta positiva");
    return { texto: pick(RESPOSTAS_EMOCAO.animado), origem: "💬 conversa" };
  }

  // 3) Frase declarativa sobre tecnologia, planos, rotina ou opinião sem resposta fixa
  if (palavras.length >= 4 && !/^(?:oi|ola|ok|sim|nao|aham|uhum)$/.test(n)) {
    const tema = ctx.ultimoTema || ctx.session?.lastTopic || "";
    registrarReparo("resgate-papo", s, "frase livre sem regra fixa", "continuação natural com mais fala");
    return {
      texto:
        "Entendi o que você trouxe sobre **“" + s.slice(0, 70) + (s.length > 70 ? "..." : "") + "”**!" +
        (tema ? " (Considerando que estávamos falando de **" + tema + "**.)" : "") +
        "\n\nVocê quer que eu **pesquise mais informações reais** sobre isso, **analise prós e contras**, ou só está compartilhando sua visão para a gente bater papo?",
      origem: "🧠 diálogo inteligente"
    };
  }

  // 4) Reação muito curta quando há última fala do bot
  if (palavras.length <= 3 && ultBot && !/Não peguei|Não captei/i.test(ultBot)) {
    const tema = ctx.ultimoTema || ctx.session?.lastTopic || "";
    if (/^(?:serio|jura|nossa|caramba|legal|interessante|maneiro|foda|brabo|top|show)$/.test(n)) {
      return {
        texto: "Pois é" + (tema ? " — esse tema de **" + tema + "** rende bastante coisa interessante" : "") + "! Quer que eu puxe mais detalhes sobre algum ponto específico disso ou prefere explorar outro assunto agora?",
        origem: "💬 conversa natural"
      };
    }
  }

  return null;
}

/* ================= 3. AUTO-REVISÃO DA RESPOSTA ANTES DE ENVIAR ================= */

function enriquecerERepararResposta(entrada, resposta, origem = "", ctx = {}) {
  let out = String(resposta || "").trim();
  if (!out) return out;

  const ultBot = String(ctx.ultimoBot || "").trim();
  const ehSistemaOuCodigo = /^\/|^(?:===|📦|🩺|🛡️|⌨️|🚨|▶️|📋|📄|💻|🐙|📺)/.test(out) ||
    /```/.test(out) ||
    /adm|auditoria|sandbox|cópia|dicionário|clima|localização/i.test(origem);

  // 1) Anti-repetição exata (se a IA gerou exatamente o mesmo texto da mensagem anterior)
  if (!ehSistemaOuCodigo && ultBot && out === ultBot && out.length > 25) {
    registrarReparo("anti-repeticao", entrada, "resposta idêntica à anterior", "variação contextual");
    const tema = ctx.ultimoTema || ctx.session?.lastTopic || "";
    return "Percebi que eu ia repetir a mesma resposta de antes — desculpa por isso!" +
      (tema ? " Sobre **" + tema + "**, me diz exatamente qual parte faltou responder ou qual detalhe novo você quer ver." : " Me diga com outras palavras o que você quer saber agora que eu mudo a abordagem!");
  }

  // 2) Enriquecer respostas muito secas/curtas em conversa normal ("da mais falas")
  const ehConversaNormal = /conversa|diálogo|contexto|memória|habilidades/i.test(origem);
  if (ehConversaNormal && !ehSistemaOuCodigo && out.length < 72 && !/[?!]\s*$/.test(out) && !/https?:\/\//i.test(out)) {
    const gancho = ctx.ultimoTema
      ? " Estamos falando de **" + ctx.ultimoTema + "** — " + pick(FALAS_CONTINUACAO).charAt(0).toLowerCase() + pick(FALAS_CONTINUACAO).slice(1)
      : " " + pick(FALAS_CONTINUACAO);
    out += "\n\n" + gancho;
  }

  return out;
}

function getStats() {
  const logs = loadLogs();
  const mapa = loadQueryMap();
  return {
    totalReparos: logs.length,
    queriesAprendidas: Object.keys(mapa).length,
    ultimos: logs.slice(-8).reverse()
  };
}

function comando(raw) {
  const t = String(raw || "").trim();
  if (!/^\/reparos(?:\s+limpar)?$/i.test(t)) return null;

  if (/limpar$/i.test(t)) {
    try { localStorage.removeItem(K_REP); localStorage.removeItem(K_FIX_MAP); } catch {}
    return "🧹 Histórico e aprendizados do **Auto-Reparador** limpos.";
  }

  const st = getStats();
  if (!st.totalReparos && !st.queriesAprendidas) {
    return "🛠️ **AUTO-REPARADOR INTELIGENTE (Módulo 50)**\n\n• Status: 🟢 Ativo e monitorando pesquisas e diálogos.\n• Nenhum reparo foi necessário ainda nesta sessão.";
  }

  return "🛠️ **AUTO-REPARADOR INTELIGENTE (Módulo 50)**\n\n" +
    "• Reparos automáticos feitos: **" + st.totalReparos + "**\n" +
    "• Buscas melhoradas e memorizadas: **" + st.queriesAprendidas + "**\n\n" +
    "**Últimas correções automáticas:**\n" +
    st.ultimos.map((x, i) => (i + 1) + ". `[" + x.tipo + "]` “" + x.entrada + "” → " + x.acao + " *(" + x.detalhe + ")*").join("\n") +
    "\n\n💡 Para zerar esses registros: `/reparos limpar`";
}

export const AutoReparador = {
  aplicarAprendizadoPrevio,
  salvarAprendizadoQuery,
  avaliarResultadoPesquisa,
  gerarQueriesAlternativas,
  repararPesquisaFalhou,
  repararAntesDeFallback,
  enriquecerERepararResposta,
  comando,
  getStats
};
