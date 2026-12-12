/* BACH AI 7.9 — Leitor Real de Vídeos & Filtro Anti-Captcha / Anti-Falsos */

const STOP = new Set(
  ("a o as os um uma uns umas de do da dos das em no na nos nas por para pra " +
   "com sem que e eh se ao aos me manda mandar mande envia enviar envie passa passar passe " +
   "quero ver assistir video videos youtube dailymotion vimeo net internet site sites link links sobre").split(" ")
);

const BLOQUEIO_PAG = /(?:confirme que e humano|verify you are human|just a moment|attention required|cloudflare|captcha|site:youtube\.com|bing\.com\/search|google\.com\/search|404 not found|video unavailable|sign in)/i;
const DOMINIO_LIXO = /(?:bing\.com|yahoo\.com|google\.com|duckduckgo\.com|yandex\.|baidu\.com|msn\.com)/i;

const norm = t => String(t || "").toLowerCase().normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .replace(/[^a-z0-9\s]/g, " ")
  .replace(/\s+/g, " ")
  .trim();

function batePalavra(textoNorm, w) {
  if (!w) return false;
  const rad = w.length >= 6 ? w.slice(0, -2) : w.length === 5 ? w.slice(0, -1) : w;
  const reExata = new RegExp("(?:^|\\s)" + w + "(?:\\s|$)");
  if (reExata.test(textoNorm)) return true;
  if (rad.length >= 4) {
    const reRad = new RegExp("(?:^|\\s)" + rad + "[a-z0-9]*");
    return reRad.test(textoNorm);
  }
  return false;
}

export function extrairTermosFieis(pedido) {
  const limpo = norm(pedido)
    .replace(/^(?:pode|consegue|quero|queria|me|abre|abrir|manda|mandar|mande|busca|buscar|procura|procurar|pesquisa|pesquisar)\s+/g, "");
  return limpo.split(" ").filter(w => (w.length >= 3 || /^\d+$/.test(w)) && !STOP.has(w));
}

export function avaliarFidelidade(titulo, desc, pedido) {
  if (BLOQUEIO_PAG.test(norm(titulo))) {
    return { fiel: false, score: 0, acertos: 0, total: 0 };
  }
  const termos = extrairTermosFieis(pedido);
  if (!termos.length) return { fiel: true, score: 50, acertos: 0, total: 0 };

  const tNorm = norm(titulo);
  const dNorm = norm(desc);
  const frase = termos.join(" ");
  let acertosTit = 0;
  let acertosTot = 0;

  for (const w of termos) {
    const noTit = batePalavra(tNorm, w);
    const naDesc = batePalavra(dNorm, w);
    if (noTit) acertosTit++;
    if (noTit || naDesc) acertosTot++;
  }

  const bonusFrase = tNorm.includes(frase) ? 45 : dNorm.includes(frase) ? 18 : 0;
  const minTot = termos.length === 1 ? 1 : termos.length === 2 ? 2 : Math.ceil(termos.length * 0.65);
  const minTit = termos.length === 1 ? 1 : Math.ceil(termos.length * 0.5);
  const fiel = acertosTot >= minTot && acertosTit >= minTit;
  const score = Math.round((acertosTit / termos.length) * 65 + (acertosTot / termos.length) * 25 + bonusFrase);
  return { fiel, score, acertos: acertosTot, total: termos.length };
}

async function fetchComTimeout(url, ms = 5500, json = true) {
  const c = new AbortController();
  const id = setTimeout(() => c.abort(), ms);
  try {
    const r = await fetch(url, { signal: c.signal });
    if (!r.ok) return { ok: false, status: r.status, data: null };
    return { ok: true, status: r.status, data: json ? await r.json() : await r.text() };
  } catch {
    return { ok: false, status: 0, data: null };
  } finally {
    clearTimeout(id);
  }
}

function extrairIdYT(u) {
  const m = String(u || "").match(/(?:youtube\.com\/(?:watch\?(?:[^&\s]*&)?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/i);
  return m ? m[1] : null;
}

export async function lerEVerificarVideo(item, pedido) {
  const url = String(item?.url || "").trim();
  try {
    if (DOMINIO_LIXO.test(new URL(url).hostname)) {
      return { ...item, abre: false, fidelidade: { fiel: false, score: 0 } };
    }
  } catch {
    return { ...item, abre: false, fidelidade: { fiel: false, score: 0 } };
  }

  let titulo = String(item?.tituloRaw || item?.titulo || "").replace(/^[📺🎥🎬🎞️🌐\s]+/, "").trim();
  let desc = String(item?.desc || "");
  let abre = false;
  let embedOk = false;
  let urlFinal = url;
  let thumb = item?.thumb || "";

  const ytId = extrairIdYT(url);
  if (ytId) {
    urlFinal = "https://www.youtube.com/watch?v=" + ytId;
    const oe = await fetchComTimeout("https://www.youtube.com/oembed?url=" + encodeURIComponent(urlFinal) + "&format=json");
    if (oe.ok && oe.data?.title) {
      titulo = oe.data.title;
      desc = (oe.data.author_name || "") + " " + desc;
      thumb = oe.data.thumbnail_url || thumb;
      abre = true;
      embedOk = true;
    }
  } else if (/dailymotion\.com\/video\/([A-Za-z0-9]+)/i.test(url)) {
    const oe = await fetchComTimeout("https://www.dailymotion.com/services/oembed?url=" + encodeURIComponent(url) + "&format=json");
    if (oe.ok && oe.data?.title) {
      titulo = oe.data.title;
      thumb = oe.data.thumbnail_url || thumb;
      abre = true;
      embedOk = true;
    }
  } else if (/vimeo\.com\/(?:video\/)?(\d+)/i.test(url)) {
    const oe = await fetchComTimeout("https://vimeo.com/api/oembed.json?url=" + encodeURIComponent(url));
    if (oe.ok && oe.data?.title) {
      titulo = oe.data.title;
      desc = oe.data.description || desc;
      abre = true;
      embedOk = true;
    }
  } else if (item?.apiVerificado && titulo) {
    abre = true;
    embedOk = true;
  } else {
    const pg = await fetchComTimeout("https://r.jina.ai/" + url, 6500, false);
    if (pg.ok && pg.data && !BLOQUEIO_PAG.test(norm(pg.data.slice(0, 800)))) {
      const mTit = pg.data.match(/^Title:\s*(.+)$/m);
      if (mTit) titulo = mTit[1].trim();
      desc = pg.data.slice(0, 600);
      abre = titulo.length >= 4;
    }
  }

  if (!abre || !titulo || BLOQUEIO_PAG.test(norm(titulo))) {
    return { ...item, url: urlFinal, abre: false, fidelidade: { fiel: false, score: 0 } };
  }

  const fidelidade = avaliarFidelidade(titulo, desc, pedido);
  return {
    ...item,
    url: urlFinal,
    titulo: (item.icon || "🎬") + " " + titulo.replace(/[\[\]]/g, "").slice(0, 74),
    desc,
    thumb,
    abre: true,
    embedOk,
    fidelidade
  };
}
