/* BACH AI 7.2 - HISTÓRICO 2.0
   Guarda as conversas preservando códigos recentes (até 40 KB), evita títulos com comandos secretos
   (como /adm) e organiza por período (Hoje, Ontem, Últimos 7 dias, Anteriores). */

const KEY = "bach_sessoes_v1", KEY_ATUAL = "bach_conv_atual";
export const PAGINAS = 10, POR_PAGINA = 12, MAXIMO = PAGINAS * POR_PAGINA;

const norm = t => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

const RE_TITULO_OCULTO = /^\/(?:adm|admsenha|gerarhash|ghconfig|chave)\b|•{4,}/i;

function carregar() {
  try {
    const a = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(a) ? a : [];
  } catch {
    return [];
  }
}

function gravar(lista) {
  let l = lista.slice(0, MAXIMO);
  while (l.length) {
    try {
      localStorage.setItem(KEY, JSON.stringify(l));
      return true;
    } catch {
      if (l.length > 1) {
        l = l.slice(0, -1);
      } else {
        l = [{
          ...l[0],
          msgs: (l[0].msgs || []).slice(-25).map(m => ({ ...m, text: String(m.text || "").slice(0, 4000) }))
        }];
        try { localStorage.setItem(KEY, JSON.stringify(l)); return true; }
        catch { return false; }
      }
    }
  }
  return false;
}

const ordenar = l => l.slice().sort((a, b) => b.em - a.em);

function idAtual() {
  try {
    let id = localStorage.getItem(KEY_ATUAL);
    if (!id) {
      id = novoId();
      localStorage.setItem(KEY_ATUAL, id);
    }
    return id;
  } catch {
    return "sem-armazenamento";
  }
}

function limparTextoTitulo(t) {
  return String(t || "")
    .replace(/^📎\s*/, "Arquivo: ")
    .replace(/```[\s\S]*?```/g, "[código]")
    .replace(/\s+/g, " ")
    .trim();
}

function titulo(msgs) {
  const candidatas = (msgs || []).filter(m =>
    m && m.type === "user" && String(m.text || "").trim() && !RE_TITULO_OCULTO.test(String(m.text).trim())
  );
  const u = candidatas[0];
  if (!u) {
    const temAdm = (msgs || []).some(m => m && m.type === "user" && RE_TITULO_OCULTO.test(String(m.text || "")));
    return temAdm ? "Sessão administrativa" : "Conversa nova";
  }
  const t = limparTextoTitulo(u.text);
  return t.length > 52 ? t.slice(0, 51) + "…" : (t || "Conversa nova");
}

function previaUltima(msgs) {
  for (let i = msgs.length - 1; i >= 0; i--) {
    const m = msgs[i];
    if (!m || !m.text) continue;
    const raw = String(m.text).trim();
    if (!raw || RE_TITULO_OCULTO.test(raw)) continue;
    const limpo = raw
      .replace(/```[\s\S]*?```/g, "[código]")
      .replace(/[*_`#>]/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (!limpo) continue;
    return (m.type === "user" ? "Você: " : "BACH: ") + (limpo.length > 64 ? limpo.slice(0, 63) + "…" : limpo);
  }
  return "";
}

function grupoData(ts) {
  const agora = new Date();
  const hoje0 = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate()).getTime();
  const ontem0 = hoje0 - 86400000;
  const sem0 = hoje0 - 6 * 86400000;
  const em = Number(ts) || 0;
  if (em >= hoje0) return "Hoje";
  if (em >= ontem0) return "Ontem";
  if (em >= sem0) return "Últimos 7 dias";
  return "Anteriores";
}

function salvarAtual(msgs) {
  const lista = carregar(), id = idAtual();
  const util = (msgs || []).filter(m => m && String(m.text || "").trim());
  const i = lista.findIndex(s => s.id === id);
  if (!util.some(m => m.type === "user")) {
    if (i >= 0) {
      lista.splice(i, 1);
      gravar(lista);
    }
    return;
  }
  const recentes = util.slice(-50);
  const item = {
    id,
    titulo: titulo(util),
    em: Date.now(),
    msgs: recentes.map((m, idx) => ({
      type: m.type === "user" ? "user" : "bot",
      text: String(m.text).slice(0, idx >= recentes.length - 12 ? 40000 : 3000),
      ...(m.cit ? { cit: String(m.cit).slice(0, 160) } : {})
    }))
  };
  if (i >= 0) lista[i] = { ...lista[i], ...item, criada: lista[i].criada || item.em };
  else lista.push({ ...item, criada: item.em });
  gravar(ordenar(lista));
}

function listar(pagina = 1, termo = "") {
  const t = norm(termo).trim();
  let l = ordenar(carregar());
  if (t) l = l.filter(s => norm(s.titulo).includes(t) || s.msgs.some(m => norm(m.text).includes(t)));
  const totalPaginas = Math.min(PAGINAS, Math.max(1, Math.ceil(l.length / POR_PAGINA)));
  const p = Math.min(Math.max(1, pagina | 0), totalPaginas);
  return {
    pagina: p,
    paginas: totalPaginas,
    totalPaginas,
    total: l.length,
    atual: idAtual(),
    itens: l.slice((p - 1) * POR_PAGINA, p * POR_PAGINA).map(s => {
      const titLimpo = RE_TITULO_OCULTO.test(String(s.titulo || ""))
        ? titulo(s.msgs || [])
        : s.titulo;
      return {
        id: s.id,
        titulo: titLimpo,
        previa: previaUltima(s.msgs || []),
        grupo: grupoData(s.em),
        em: s.em,
        qtd: (s.msgs || []).length
      };
    })
  };
}

function abrir(id) {
  const s = carregar().find(x => x.id === id);
  if (!s) return null;
  try { localStorage.setItem(KEY_ATUAL, id); } catch {}
  return s.msgs;
}

function nova() {
  const id = novoId();
  try { localStorage.setItem(KEY_ATUAL, id); } catch {}
  return id;
}

function apagar(id) {
  gravar(carregar().filter(s => s.id !== id));
  if (id === idAtual()) return nova();
  return null;
}

function limparTudo() {
  try { localStorage.removeItem(KEY); } catch {}
  return nova();
}

const tudo = () => ordenar(carregar());

export const Historico = { salvarAtual, listar, abrir, nova, apagar, limparTudo, tudo, idAtual, PAGINAS, POR_PAGINA, MAXIMO };
