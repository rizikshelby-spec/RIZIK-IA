/* BACH AI 7.8 — GERENCIADOR DE DIÁLOGO (Dialogue State Tracker + Slot Filling)
 * Mantém os slots estruturados da conversa atual (assunto, entidade, veículo, cidade,
 * opções oferecidas, lista de itens e pilha de assuntos para retorno).
 */

const K_DST = "bach_dst_state_v1";

const norm = t => String(t || "").toLowerCase().normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .replace(/\s+/g, " ")
  .trim();

const LUGAR_RE = /\b(borracharia|mecanica|mecanico|oficina(?:\s+mecanica)?|posto(?:\s+de\s+(?:combustivel|gasolina|saude))?|hospital|upa|pronto\s+socorro|farmacia|drogaria|supermercado|mercado|padaria|restaurante|auto\s+eletrica)\b/;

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
        itensLista: Array.isArray(raw.itensLista) ? raw.itensLista.slice(0, 10) : [],
        opcoesOferecidas: Array.isArray(raw.opcoesOferecidas) ? raw.opcoesOferecidas.slice(0, 5) : [],
        pilha: Array.isArray(raw.pilha) ? raw.pilha.slice(-4) : []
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
  } catch {}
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
  estado = estadoPadrao();
  save();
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
    ultimaAcao: anterior.ultimaAcao || "conversa"
  };
  save();
  return getEstado();
}

function extrairEntidadeLugar(txt) {
  const m = norm(txt).match(LUGAR_RE);
  return m ? m[1] : "";
}

function extrairOpcoesDaPergunta(pergunta) {
  const limpa = String(pergunta || "").replace(/\*\*/g, "").trim();
  if (!limpa || !/\?/.test(limpa)) return [];

  const mOu = limpa.match(/(?:entre|prefere|quer|vai querer|é de roda|é|fica|escolhe|focar em)\s+([^?]+?\s+ou\s+[^?]+)\??$/i) ||
    limpa.match(/([^.,:;\n]{2,35})\s+ou\s+([^.,:;\n?]{2,35})\??$/i);
  if (!mOu) return [];

  const bruto = mOu[2] ? (mOu[1] + " ou " + mOu[2]) : mOu[1];
  const partes = bruto
    .split(/\s+ou\s+|\s*,\s*/i)
    .map(p => p.replace(/^(?:a|o|um|uma|em|no|na|de|do|da|mais|para|só|apenas)\s+/i, "").replace(/[?!.]+$/, "").trim())
    .filter(p => p.length >= 2 && p.length <= 36);

  return [...new Set(partes)].slice(0, 4);
}

function extrairItensLista(texto) {
  return [...String(texto || "").matchAll(/^(?:•|\d+[.)])\s+\*{0,2}([^:\n*—–-]+(?:\([^)\n]+\))?)/gm)]
    .map(m => m[1].replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").trim())
    .filter(x => x.length >= 2 && x.length <= 65)
    .slice(0, 10);
}

function inferirAcao(origem = "", texto = "") {
  const o = norm(origem);
  const t = norm(texto);
  if (/youtube/.test(o)) return "youtube";
  if (/github/.test(o)) return "github";
  if (/localizacao|mapa/.test(o)) return "local";
  if (/mecanica/.test(o)) return "mecanica";
  if (/culinaria|receita/.test(o)) return "culinaria";
  if (/recomend/.test(o)) return "recomendacao";
  if (/clima/.test(o)) return "clima";
  if (/preco/.test(o)) return "preco";
  if (/internet|fatos|pesquisa/.test(o)) return "pesquisa";
  if (/nao peguei direito|nao captei|faltou um pouco|o que foi\?/.test(t)) return "fallback";
  return "conversa";
}

function atualizarComEntradaUsuario(raw) {
  const s = String(raw || "").trim();
  if (!s || s.startsWith("/") || s.length > 500) return getEstado();
  const n = norm(s);

  if (/^(?:sair|fechar|encerrar|mudar de assunto|trocar de assunto|outro assunto|esquece esse assunto)$/.test(n)) {
    if (estado.assunto) {
      estado.pilha.push({
        assunto: estado.assunto,
        entidade: estado.entidade,
        itensLista: estado.itensLista,
        opcoesOferecidas: estado.opcoesOferecidas,
        perguntaAberta: estado.perguntaAberta,
        ultimaAcao: estado.ultimaAcao
      });
      estado.pilha = estado.pilha.slice(-4);
    }
    estado.assunto = "";
    estado.entidade = "";
    estado.opcoesOferecidas = [];
    estado.perguntaAberta = "";
    estado.itensLista = [];
    save();
    return getEstado();
  }

  if (/\b(moto|motocicleta|cg|titan|fan\s*\d+|biz|bros|fazer|twister)\b/.test(n)) estado.veiculo = "moto";
  else if (/\b(carro|automovel|gol|uno|palio|celta|onix|hb20|civic|corolla)\b/.test(n)) estado.veiculo = "carro";

  try {
    const cidLS = localStorage.getItem("bach_cidade");
    if (cidLS && cidLS.trim().length >= 2) estado.cidade = cidLS.trim();
  } catch {}

  const mCid = s.match(/\b(?:moro em|sou de|aqui em|em)\s+([A-Za-zÀ-ÿ\s]{3,35}(?:\s+[A-Z]{2})?)$/i);
  if (mCid && !/\b(casa|rua|aula|trabalho|servico|curso|site|codigo|youtube|github)\b/i.test(mCid[1])) {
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
    save();
    return getEstado();
  }

  if (/fechamos esse assunto|sai(mos)? desse assunto/i.test(txt)) {
    estado.assunto = "";
    estado.entidade = "";
    estado.opcoesOferecidas = [];
    estado.perguntaAberta = "";
    estado.itensLista = [];
    estado.ultimaAcao = "conversa";
    save();
    return getEstado();
  }

  const novoAssunto = String(assuntoDetectado || "").trim();
  if (novoAssunto && novoAssunto !== estado.assunto && estado.assunto) {
    estado.pilha.push({
      assunto: estado.assunto,
      entidade: estado.entidade,
      itensLista: estado.itensLista,
      opcoesOferecidas: estado.opcoesOferecidas,
      perguntaAberta: estado.perguntaAberta,
      ultimaAcao: estado.ultimaAcao
    });
    estado.pilha = estado.pilha.slice(-4);
  }
  if (novoAssunto) estado.assunto = novoAssunto.slice(0, 100);

  const entBot = extrairEntidadeLugar(txt);
  if (entBot) estado.entidade = entBot;

  const linhas = txt.replace(/```[\s\S]*?```/g, "").split(/\n+/).map(l => l.trim()).filter(Boolean);
  const ultPerg = [...linhas].reverse().find(l => /\?/.test(l)) || "";
  estado.perguntaAberta = ultPerg.slice(0, 220);
  estado.opcoesOferecidas = extrairOpcoesDaPergunta(ultPerg);

  const itens = extrairItensLista(txt);
  if (itens.length >= 2) estado.itensLista = itens;

  estado.ultimaAcao = acao;
  save();
  return getEstado();
}

function descreverEstado() {
  const e = getEstado();
  return "🧭 **ESTADO ATUAL DO DIÁLOGO (DST):**\n\n" +
    "• **Assunto ativo:** " + (e.assunto || "(nenhum)") + "\n" +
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
