/* BACH AI 7.9 — GERENCIADOR DE DIÁLOGO (DST Blindado + Multi-Perguntas + Rastreio Cognitivo)
 * - Extrai opções concretas inclusive destacadas em negrito (**A** ou **B**) nas perguntas da IA.
 * - Limpa corretamente o assunto ativo quando muda para saúde, estudos, identidade, utilidades ou fallback.
 * - Reconhece todos os fallbacks para não prender o usuário em tópico errado.
 */

const K_DST = "bach_dst_state_v1";

const norm = t => String(t || "").toLowerCase().normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .replace(/\s+/g, " ")
  .trim();

const LUGAR_RE = /\b(borracharia|mecanica|mecanico|oficina(?:\s+mecanica)?|posto(?:\s+de\s+(?:combustivel|gasolina|saude))?|hospital|upa|pronto\s+socorro|farmacia|drogaria|supermercado|mercado|padaria|restaurante|auto\s+eletrica|dentista|clinica|cartorio|correios|papelaria|pet\s*shop|veterinario|barbearia|estacionamento)\b/;

const NAO_CIDADE_RE = /\b(casa|rua|aula|trabalho|servico|curso|site|codigo|youtube|github|internet|web|celular|pc|computador|javascript|js|python|html|css|sql|php|java|programar|programacao|portugues|ingles|espanhol|geral|cima|baixo|paz|ordem|termux|acode)\b/i;

function estadoPadrao() {
  return {
    assunto: "",
    entidade: "",
    veiculo: "",
    cidade: "",
    itensLista: [],
    opcoesOferecidas: [],
    perguntaAberta: "",
    ultimaAcao: "conversa",
    turnosNoAssunto: 0,
    pilha: [],
    atualizadoEm: Date.now()
  };
}

function load() {
  try {
    const raw = JSON.parse(sessionStorage.getItem(K_DST) || "null");
    if (raw && typeof raw === "object" && !Array.isArray(raw)) {
      return {
        ...estadoPadrao(),
        ...raw,
        turnosNoAssunto: Number.isFinite(raw.turnosNoAssunto) ? raw.turnosNoAssunto : 0,
        itensLista: Array.isArray(raw.itensLista) ? raw.itensLista.slice(0, 12) : [],
        opcoesOferecidas: Array.isArray(raw.opcoesOferecidas) ? raw.opcoesOferecidas.slice(0, 6) : [],
        pilha: Array.isArray(raw.pilha) ? raw.pilha.slice(-12) : []
      };
    }
  } catch {}
  return estadoPadrao();
}

let estado = load();

function save() {
  try {
    estado.atualizadoEm = Date.now();
    sessionStorage.setItem(K_DST, JSON.stringify(estado));
    return true;
  } catch {
    return false;
  }
}

function getEstado() {
  return {
    ...estado,
    itensLista: [...(estado.itensLista || [])],
    opcoesOferecidas: [...(estado.opcoesOferecidas || [])],
    pilha: [...(estado.pilha || [])]
  };
}

function resetar() {
  const anterior = estado;
  estado = estadoPadrao();
  if (!save()) {
    estado = anterior;
    return false;
  }
  return true;
}

function voltarAssuntoAnterior() {
  if (!estado.pilha?.length) return null;
  const anterior = estado.pilha.pop();
  estado = {
    ...estado,
    assunto: anterior.assunto || "",
    entidade: anterior.entidade || "",
    itensLista: anterior.itensLista || [],
    opcoesOferecidas: anterior.opcoesOferecidas || [],
    perguntaAberta: anterior.perguntaAberta || "",
    ultimaAcao: anterior.ultimaAcao || "conversa",
    turnosNoAssunto: anterior.turnosNoAssunto || 1
  };
  save();
  return getEstado();
}

function extrairEntidadeLugar(txt) {
  const m = norm(txt).match(LUGAR_RE);
  return m ? m[1] : "";
}

function ehPerguntaMetaOuGenerica(pergunta) {
  const n = norm(pergunta);
  return (/\b(falar ou fazer|saber ou ajustar|ver outro exemplo|mudar de assunto|trocar de assunto|puxar outro assunto|outro ponto|outra coisa|faz mais sentido|o que voce quer (?:falar|saber|ver|fazer|ajustar)|quer aprofundar|quer que eu aprofunde|quer continuar|sair desse assunto|algo especifico|sugira melhorias|explique outro ponto)\b/).test(n);
}

function limparOpcao(p) {
  return String(p || "")
    .replace(/\*\*/g, "")
    .replace(/^(?:adaptar\s+para|focar\s+(?:mais\s+)?em|mais|pelo|pela|no|na|em|de|do|da|para|a|o|um|uma|só|apenas)\s+/i, "")
    .replace(/\s+em\s+[A-ZÀ-Ÿ].*$/, "")
    .replace(/[?!.]+$/, "")
    .trim();
}

function opcaoValida(p) {
  if (!p || p.length < 2 || p.length > 32) return false;
  if (p.split(/\s+/).length > 4) return false;
  const pn = norm(p);
  if (/^(?:falar|fazer|saber|ajustar|ver|mudar|trocar|continuar|aprofundar|isso|aquilo|agora|aqui|algo|outro|outra|sim|nao)$/.test(pn)) return false;
  if (/^(?:quer|voce|que|como|pode|sugira|explique|mostrar|ver|falar|fazer|esta)$/.test(pn)) return false;
  return true;
}

function extrairOpcoesDeUmaFrase(frase) {
  const original = String(frase || "").trim();
  const limpa = original.replace(/\*\*/g, "").trim();
  if (!limpa || !(/\?/).test(limpa) || ehPerguntaMetaOuGenerica(limpa)) return [];

  const negritos = [...original.matchAll(/\*\*([^*\n]{2,30})\*\*/g)]
    .map(m => limparOpcao(m[1]))
    .filter(opcaoValida);
  if (negritos.length >= 2 && /\bou\b/i.test(limpa)) {
    return [...new Set(negritos)].slice(0, 4);
  }

  const mOu = limpa.match(/(?:entre|prefere(?:\s+algo)?|quer adaptar para|quer focar(?:\s+mais)?\s+em|pretende(?:\s+estudar)?(?:\s+mais)?|ja esta(?:\s+tentando)?|esta escolhendo|é de roda|sua \d+ é|mais|pelo|por)\s+([^?]+?\s+ou\s+[^?]+)\??$/i);
  if (!mOu) return [];

  const bruto = mOu[1];
  const partes = bruto
    .split(/\s+ou\s+|\s*,\s*/i)
    .map(limparOpcao)
    .filter(opcaoValida);

  const unicas = [...new Set(partes)].slice(0, 4);
  return unicas.length >= 2 ? unicas : [];
}

function extrairOpcoesDaPergunta(textoCompleto) {
  const perguntas = String(textoCompleto || "").match(/[^?\n]+\?/g) || [];
  const acumuladas = [];
  for (const p of perguntas) {
    for (const op of extrairOpcoesDeUmaFrase(p)) {
      if (!acumuladas.includes(op)) acumuladas.push(op);
    }
  }
  return acumuladas.slice(0, 6);
}

function extrairItensLista(texto) {
  const semCod = String(texto || "").replace(/```[\s\S]*?```/g, "");
  return [...semCod.matchAll(/^(?:•|\d+[.)])\s+\*{0,2}([^:\n*—–-]+(?:\([^)\n]+\))?)/gm)]
    .map(m => m[1].replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").trim())
    .filter(x => x.length >= 2 && x.length <= 65)
    .slice(0, 12);
}

function inferirAcao(origem = "", texto = "") {
  const o = norm(origem);
  const t = norm(texto);
  if (/nao peguei|nao captei|faltou um pouco|o que foi\?|ainda estamos (?:decidindo )?entre|seguindo no assunto de|estamos em \*\*[^*]+\*\*|essa resposta nao acertou|percebi varias teclas soltas|pode mandar o que queria dizer|nao achei novos resultados confiaveis|nao consegui responder isso melhor|voce quer que eu explique outro ponto|pode dizer de forma direta|sai fora do ponto|o que voce quer saber ou ajustar exatamente/.test(t)) {
    return "fallback";
  }
  if (/youtube/.test(o)) return "youtube";
  if (/github/.test(o)) return "github";
  if (/localizacao|mapa/.test(o)) return "local";
  if (/mecanica/.test(o)) return "mecanica";
  if (/viagem/.test(o)) return "viagem";
  if (/culinaria|receita/.test(o)) return "culinaria";
  if (/recomend/.test(o)) return "recomendacao";
  if (/clima/.test(o)) return "clima";
  if (/preco/.test(o)) return "preco";
  if (/criador de ia|sandbox|codigo/.test(o)) return "codigo";
  if (/estudante|simulado|quiz|flashcard/.test(o) || /simulado \(|quiz —/i.test(texto)) return "estudos";
  if (/primeiros socorros|emergencia|saude|fratura/.test(o)) return "saude";
  if (/sobre mim|minha memoria|habilidades|auto-evolucao|auditoria/.test(o)) return "identidade";
  if (/utilidades|calculo|financas|fisica|unidades/.test(o)) return "utilidades";
  if (/raciocinio|analise|decisao|comparativo|planejamento|diagnostico/.test(o)) return "raciocinio";
  if (/internet|fatos|pesquisa|auto-reparo/.test(o)) return "pesquisa";
  return "conversa";
}

function atualizarComEntradaUsuario(raw) {
  const s = String(raw || "").trim();
  if (!s || s.startsWith("/") || s.length > 500) return getEstado();
  const n = norm(s).replace(/[?!.]+$/, "").trim();

  if (/^(?:sair|saor|saior|ssair|fechar|encerrar)$/.test(n) ||
      /^(?:(?:vamos|bora|quero|queria|pode|podemos)\s+)?(?:mudar|muda|mude|trocar|troca|troque)\s+(?:o\s+|de\s+)?assunto$/.test(n) ||
      /^(?:outro\s+assunto|esquece\s+esse\s+assunto|deixa\s+esse\s+assunto)$/.test(n)) {
    if (estado.assunto) {
      estado.pilha.push({
        assunto: estado.assunto,
        entidade: estado.entidade,
        itensLista: estado.itensLista,
        opcoesOferecidas: estado.opcoesOferecidas,
        perguntaAberta: estado.perguntaAberta,
        ultimaAcao: estado.ultimaAcao,
        turnosNoAssunto: estado.turnosNoAssunto
      });
      estado.pilha = estado.pilha.slice(-12);
    }
    estado.assunto = "";
    estado.entidade = "";
    estado.opcoesOferecidas = [];
    estado.perguntaAberta = "";
    estado.itensLista = [];
    estado.ultimaAcao = "conversa";
    estado.turnosNoAssunto = 0;
    save();
    return getEstado();
  }

  if (/\b(moto|motocicleta|cg|titan|fan\s*\d+|biz|bros|fazer|twister)\b/.test(n)) estado.veiculo = "moto";
  else if (/\b(carro|automovel|gol|uno|palio|celta|onix|hb20|civic|corolla)\b/.test(n)) estado.veiculo = "carro";

  try {
    const cidLS = localStorage.getItem("bach_cidade");
    if (cidLS && cidLS.trim().length >= 2) estado.cidade = cidLS.trim();
  } catch {}

  const mCid = s.match(/\b(?:moro em|sou de|aqui em)\s+([A-Za-zÀ-ÿ\s]{3,35}(?:\s+[A-Z]{2})?)$/i);
  if (mCid && !NAO_CIDADE_RE.test(mCid[1])) {
    const cand = mCid[1].trim();
    if (cand.split(/\s+/).length <= 4) estado.cidade = cand;
  }

  const ent = extrairEntidadeLugar(s);
  if (ent) estado.entidade = ent;

  save();
  return getEstado();
}

function atualizarComRespostaBot(textoBot, origem = "", assuntoDetectado = "") {
  const txt = String(textoBot || "").trim();
  if (!txt || /^⏹|^⚠️/.test(txt)) return getEstado();

  const acao = inferirAcao(origem, txt);
  if (acao === "fallback") {
    estado.ultimaAcao = "fallback";
    estado.opcoesOferecidas = [];
    save();
    return getEstado();
  }

  if (/fechamos esse assunto|fechado,?\s*sa[íi]mos desse assunto|sa[íi]mos desse assunto/i.test(txt)) {
    estado.assunto = "";
    estado.entidade = "";
    estado.opcoesOferecidas = [];
    estado.perguntaAberta = "";
    estado.itensLista = [];
    estado.ultimaAcao = "conversa";
    estado.turnosNoAssunto = 0;
    save();
    return getEstado();
  }

  const novoAssunto = String(assuntoDetectado || "").trim();
  const ehAssuntoRuido = !novoAssunto || /\b(burr|erro|oq|voce|vc|tu|bem e o seu)\b/.test(norm(novoAssunto));
  const assuntoLimpo = ehAssuntoRuido ? "" : novoAssunto;

  const mudouAssunto = Boolean(assuntoLimpo && assuntoLimpo !== estado.assunto);
  if (mudouAssunto && estado.assunto) {
    estado.pilha.push({
      assunto: estado.assunto,
      entidade: estado.entidade,
      itensLista: estado.itensLista,
      opcoesOferecidas: estado.opcoesOferecidas,
      perguntaAberta: estado.perguntaAberta,
      ultimaAcao: estado.ultimaAcao,
      turnosNoAssunto: estado.turnosNoAssunto
    });
    estado.pilha = estado.pilha.slice(-12);
    estado.turnosNoAssunto = 1;
  } else if (assuntoLimpo || estado.assunto) {
    estado.turnosNoAssunto = (estado.turnosNoAssunto || 0) + 1;
  }

  if (assuntoLimpo) {
    estado.assunto = assuntoLimpo.slice(0, 100);
  } else if (acao !== "conversa") {
    estado.assunto = "";
  }

  const entBot = extrairEntidadeLugar(txt);
  if (entBot) {
    estado.entidade = entBot;
  } else if (mudouAssunto || !(/^(local|mecanica)$/).test(acao)) {
    estado.entidade = "";
  }

  const semCod = txt.replace(/```[\s\S]*?```/g, "");
  const linhas = semCod.split(/\n+/).map(l => l.trim()).filter(Boolean);
  const ultPerg = [...linhas].reverse().find(l => /\?/.test(l)) || "";
  estado.perguntaAberta = ultPerg.slice(0, 220);
  estado.opcoesOferecidas = extrairOpcoesDaPergunta(semCod);

  if (/^(recomendacao|culinaria|github|youtube)$/.test(acao)) {
    const itens = extrairItensLista(txt);
    estado.itensLista = itens.length >= 2 ? itens : [];
  } else if (mudouAssunto || acao !== "conversa") {
    estado.itensLista = [];
  }

  estado.ultimaAcao = acao;
  save();
  return getEstado();
}

function descreverEstado() {
  const e = getEstado();
  return "🧭 **ESTADO ATUAL DO DIÁLOGO (DST):**\n\n" +
    "• **Assunto ativo:** " + (e.assunto || "(nenhum)") + (e.turnosNoAssunto ? " (" + e.turnosNoAssunto + " turno(s))" : "") + "\n" +
    "• **Entidade/Local em foco:** " + (e.entidade || "(nenhum)") + "\n" +
    "• **Veículo:** " + (e.veiculo || "(não citado)") + " • **Cidade:** " + (e.cidade || "(não citada)") + "\n" +
    "• **Última ação:** `" + e.ultimaAcao + "`\n" +
    "• **Opções abertas:** " + (e.opcoesOferecidas.length ? e.opcoesOferecidas.join(" | ") : "(nenhuma)") + "\n" +
    "• **Itens de lista:** " + (e.itensLista.length ? e.itensLista.slice(0, 4).join(", ") : "(vazio)") + "\n" +
    "• **Assuntos na pilha:** " + (e.pilha.length ? e.pilha.map(p => p.assunto).join(" → ") : "(vazio)");
}

export const GerenciadorDialogo = {
  getEstado,
  resetar,
  voltarAssuntoAnterior,
  atualizarComEntradaUsuario,
  atualizarComRespostaBot,
  descreverEstado
};