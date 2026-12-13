const STOP = new Set(["para","com","uma","uns","das","dos","the","and","how","que","por","como","sobre","video","videos","filme","filmes","assistir","tutorial"]);

export function normalizarTexto(valor) {
  return String(valor || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

export function termosDaBusca(busca) {
  return normalizarTexto(busca).split(/[^a-z0-9]+/).filter(t => t.length > 2 && !STOP.has(t));
}

export function pontuarResultado(busca, item) {
  const termos = termosDaBusca(busca);
  if (!termos.length || !item || typeof item !== "object") return 0;
  const titulo = normalizarTexto(item.tituloRaw || item.titulo || "");
  const descricao = normalizarTexto(item.desc || "");
  const tokensTitulo = new Set(titulo.split(/[^a-z0-9]+/).filter(Boolean));
  const tituloHits = termos.filter(t => tokensTitulo.has(t)).length;
  const descricaoHits = termos.filter(t => descricao.includes(t)).length;
  // Título pesa muito mais que descrição; descrição sozinha não torna um vídeo relevante.
  return tituloHits / termos.length * 0.85 + descricaoHits / termos.length * 0.15;
}

export function filtrarEOrdenarVideos(busca, items, limite = 24) {
  const vistos = new Set();
  return (Array.isArray(items) ? items : [])
    .map((item, indice) => ({ item, indice, score: pontuarResultado(busca, item) }))
    .filter(x => {
      const url = String(x.item?.url || "");
      if (!/^https?:\/\//i.test(url) || !x.item?.tituloRaw || x.score < 0.50 || vistos.has(url)) return false;
      vistos.add(url);
      return true;
    })
    .sort((a, b) => b.score - a.score || a.indice - b.indice)
    .slice(0, Math.max(0, Math.min(60, Number(limite) || 24)))
    .map(x => ({ ...x.item, relevancia: Number(x.score.toFixed(3)) }));
}

export function validarLinkDeVideo(valor) {
  try {
    const u = new URL(valor);
    if (!/^https?:$/.test(u.protocol)) return null;
    const host = u.hostname.toLowerCase().replace(/^www\./, "");
    if ((host === "youtube.com" || host === "m.youtube.com") && u.searchParams.get("v")) {
      return { provider: "YouTube", id: u.searchParams.get("v"), url: u.href };
    }
    if (host === "youtu.be" && u.pathname.length > 1) {
      return { provider: "YouTube", id: u.pathname.slice(1).split("/")[0], url: u.href };
    }
    if (host === "dailymotion.com" && /^\/video\/[A-Za-z0-9]+/.test(u.pathname)) {
      return { provider: "Dailymotion", id: u.pathname.split("/")[2], url: u.href };
    }
    if (host === "vimeo.com" && /^\/(?:video\/)?\d+/.test(u.pathname)) {
      return { provider: "Vimeo", id: u.pathname.split("/").filter(Boolean).pop(), url: u.href };
    }
    return null;
  } catch { return null; }
}
