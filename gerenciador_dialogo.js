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

const ACOES_DST = new Set([
  "conversa", "fallback", "youtube", "github", "local", "mecanica", "viagem",
  "culinaria", "recomendacao", "clima", "preco", "codigo", "estudos", "saude",
  "identidade", "utilidades", "raciocinio", "pesquisa"
]);

function ehDadoSensivelDST(valor) {
  const s = String(valor || "").trim();
  return /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i.test(s) ||
    /\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/.test(s) ||
    /(?:\+?55\s*)?(?:\(?\d{2}\)?[ .-]?)9?\d{4}[ .-]?\d{4}\b/.test(s) ||
    /\b(?:\d[ -]?){13,19}\b/.test(s) ||
    /\b(?:senha|password|passcode|token|secret|api[_ -]?key|chave privada)\s*(?::|=|é\s+|e\s+)\s*\S{4,}/i.test(s) ||
    /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9_]{12,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9_-]{16,}|AIza[0-9A-Za-z_-]{20,}\b/i.test(s);
}

function textoSeguroDST(valor, limite) {
  if (typeof valor !== "string") return "";
  const texto = valor.replace(/[\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim();
  return texto && !ehDadoSensivelDST(texto) ? texto.slice(0, limite) : "";
}

function listaSeguraDST(lista, quantidade, tamanho) {
  if (!Array.isArray(lista)) return [];
  const saida = [];
  for (const item of lista.slice(0, quantidade * 3)) {
    const texto = textoSeguroDST(item, tamanho);
    if (texto && !saida.some(x => norm(x) === norm(texto))) saida.push(texto);
    if (saida.length >= quantidade) break;
  }
  return saida;
}

function limparFrameDST(frame) {
  if (!frame || typeof frame !== "object" || Array.isArray(frame)) return null;
  const camposOriginais = [
    frame.assunto, frame.entidade, frame.perguntaAberta,
    ...(Array.isArray(frame.itensLista) ? frame.itensLista : []),
    ...(Array.isArray(frame.opcoesOferecidas) ? frame.opcoesOferecidas : [])
  ];
  if (camposOriginais.some(valor => typeof valor === "string" && ehDadoSensivelDST(valor))) return null;
  const limpo = {
    assunto: textoSeguroDST(frame.assunto, 100),
    entidade: textoSeguroDST(frame.entidade, 60),
    itensLista: listaSeguraDST(frame.itensLista, 12, 65),
    opcoesOferecidas: listaSeguraDST(frame.opcoesOferecidas, 6, 32),
    perguntaAberta: textoSeguroDST(frame.perguntaAberta, 220),
    ultimaAcao: ACOES_DST.has(frame.ultimaAcao) ? frame.ultimaAcao : "conversa",
    turnosNoAssunto: Number.isFinite(frame.turnosNoAssunto)
      ? Math.max(0, Math.min(10000, Math.floor(frame.turnosNoAssunto)))
      : 0
  };
  return limpo.assunto || limpo.entidade || limpo.itensLista.length || limpo.opcoesOferecidas.length
    ? limpo
    : null;
}

function sanearEstadoDST(raw) {
  const src = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  return {
    assunto: textoSeguroDST(src.assunto, 100),
    entidade: textoSeguroDST(src.entidade, 60),
    veiculo: ["moto", "carro"].includes(src.veiculo) ? src.veiculo : "",
    cidade: textoSeguroDST(src.cidade, 45),
    itensLista: listaSeguraDST(src.itensLista, 12, 65),
    opcoesOferecidas: listaSeguraDST(src.opcoesOferecidas, 6, 32),
    perguntaAberta: textoSeguroDST(src.perguntaAberta, 220),
    ultimaAcao: ACOES_DST.has(src.ultimaAcao) ? src.ultimaAcao : "conversa",
    turnosNoAssunto: Number.isFinite(src.turnosNoAssunto)
      ? Math.max(0, Math.min(10000, Math.floor(src.turnosNoAssunto)))
      : 0,
    pilha: Array.isArray(src.pilha)
      ? src.pilha.slice(-12).map(limparFrameDST).filter(Boolean)
      : [],
    atualizadoEm: Number.isFinite(src.atualizadoEm) && src.atualizadoEm > 0
      ? src.atualizadoEm
      : Date.now()
  };
}

function criarFrameDST(src = estado) {
  return limparFrameDST({
    assunto: src.assunto,
    entidade: src.entidade,
    itensLista: src.itensLista,
    opcoesOferecidas: src.opcoesOferecidas,
    perguntaAberta: src.perguntaAberta,
    ultimaAcao: src.ultimaAcao,
    turnosNoAssunto: src.turnosNoAssunto
  });
}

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
    if (raw && typeof raw === "object" && !Array.isArray(raw)) return sanearEstadoDST(raw);
  } catch {}
  return estadoPadrao();
}

let estado = load();

function save() {
  try {
    const seguro = sanearEstadoDST({ ...estado, atualizadoEm: Date.now() });
    const serial = JSON.stringify(seguro);
    if (serial.length > 40000) {
      console.warn("DST não salvo: o contexto excedeu o limite local.");
      return false;
    }
    estado = seguro;
    sessionStorage.setItem(K_DST, serial);
    return true;
  } catch (erro) {
    console.warn("DST não pôde ser persistido:", erro);
    return false;
  }
}

function getEstado() {
  return sanearEstadoDST(estado);
}

function resetar() {
  estado = estadoPadrao();
  save();
}

function voltarAssuntoAnterior() {
  if (!estado.pilha?.length) return null;
  const anterior = limparFrameDST(estado.pilha.pop());
  if (!anterior) { save(); return null; }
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

  // Opções explicitamente destacadas preservam o rótulo original (incluindo preposições como "No celular").
  const negritos = [...original.matchAll(/\*\*([^*\n]{2,30})\*\*/g)]
    .map(m => String(m[1] || "").replace(/[?!.]+$/, "").trim())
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
  if (!s || s.startsWith("/") || s.length > 500 || ehDadoSensivelDST(s)) return getEstado();
  const n = norm(s).replace(/[?!.]+$/, "").trim();

  if (/^(?:sair|saor|saior|ssair|fechar|encerrar)$/.test(n) ||
      /^(?:(?:vamos|bora|quero|queria|pode|podemos)\s+)?(?:mudar|muda|mude|trocar|troca|troque)\s+(?:o\s+|de\s+)?assunto$/.test(n) ||
      /^(?:outro\s+assunto|esquece\s+esse\s+assunto|deixa\s+esse\s+assunto)$/.test(n)) {
    if (estado.assunto) {
      const frame = criarFrameDST();
      if (frame) estado.pilha.push(frame);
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
    const cidadeSegura = textoSeguroDST(cidLS, 45);
    if (cidadeSegura.length >= 2) estado.cidade = cidadeSegura;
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

  const novoAssunto = textoSeguroDST(assuntoDetectado, 100);
  const ehAssuntoRuido = !novoAssunto || /\b(burr|erro|oq|voce|vc|tu|bem e o seu)\b/.test(norm(novoAssunto));
  const assuntoLimpo = ehAssuntoRuido ? "" : novoAssunto;

  const mudouAssunto = Boolean(assuntoLimpo && assuntoLimpo !== estado.assunto);
  if (mudouAssunto && estado.assunto) {
    const frame = criarFrameDST();
    if (frame) estado.pilha.push(frame);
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
  estado.perguntaAberta = textoSeguroDST(ultPerg, 220);
  estado.opcoesOferecidas = listaSeguraDST(extrairOpcoesDaPergunta(semCod), 6, 32);

  if (/^(recomendacao|culinaria|github|youtube)$/.test(acao)) {
    const itens = listaSeguraDST(extrairItensLista(txt), 12, 65);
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