/* BACH AI — fusão e normalização de resultados de pesquisa.
 * Não decide se uma fonte é verdadeira: apenas consolida listas e rankings.
 */
const RASTREIO = /^(utm_[a-z0-9_]+|fbclid|gclid|dclid|msclkid|mc_cid|mc_eid|igshid|ref_src|vero_id)$/i;

export function normalizarUrlPesquisa(valor, validarUrl = x => x) {
  const segura = validarUrl(valor);
  if (!segura) return null;
  try {
    const u = new URL(segura);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    u.hash = "";
    u.hostname = u.hostname.toLowerCase().replace(/^www\./, "");
    for (const chave of [...u.searchParams.keys()]) {
      if (RASTREIO.test(chave)) u.searchParams.delete(chave);
    }
    const pares = [...u.searchParams.entries()].sort(([ka, va], [kb, vb]) =>
      ka.localeCompare(kb) || va.localeCompare(vb)
    );
    u.search = "";
    for (const [k, v] of pares) u.searchParams.append(k, v);
    if (u.pathname.length > 1) u.pathname = u.pathname.replace(/\/+$/, "");
    return u.href;
  } catch {
    return null;
  }
}

export function fundirResultadosBusca(listas, opcoes = {}) {
  const constante = Number.isFinite(opcoes.constante) ? Math.max(1, opcoes.constante) : 60;
  const limite = Number.isFinite(opcoes.limite) ? Math.max(1, Math.min(50, Math.floor(opcoes.limite))) : 20;
  const maxPorHost = Number.isFinite(opcoes.maxPorHost) ? Math.max(1, Math.floor(opcoes.maxPorHost)) : 3;
  const validarUrl = typeof opcoes.validarUrl === "function" ? opcoes.validarUrl : x => x;
  const mapa = new Map();

  for (const lista of Array.isArray(listas) ? listas : []) {
    const provedor = String(lista?.provedor || "desconhecido");
    const itens = Array.isArray(lista?.itens) ? lista.itens : [];
    const vistosNestaLista = new Set();
    for (let i = 0; i < itens.length; i++) {
      const item = itens[i];
      const url = normalizarUrlPesquisa(item?.url, validarUrl);
      if (!url || vistosNestaLista.has(url)) continue;
      vistosNestaLista.add(url);
      let atual = mapa.get(url);
      if (!atual) {
        let dominio = "";
        try { dominio = new URL(url).hostname; } catch {}
        atual = { ...item, url, dominio, provedores: [], posicoes: [], scoreRRF: 0 };
        mapa.set(url, atual);
      } else {
        if ((!atual.titulo || atual.titulo.length < 4) && item?.titulo) atual.titulo = item.titulo;
        if ((!atual.snippet || atual.snippet.length < 40) && item?.snippet) atual.snippet = item.snippet;
      }
      if (!atual.provedores.includes(provedor)) atual.provedores.push(provedor);
      const posicao = i + 1;
      atual.posicoes.push({ provedor, posicao });
      atual.scoreRRF += 1 / (constante + posicao);
    }
  }

  const ordenados = [...mapa.values()].sort((a, b) =>
    b.scoreRRF - a.scoreRRF ||
    b.provedores.length - a.provedores.length ||
    Math.min(...a.posicoes.map(x => x.posicao)) - Math.min(...b.posicoes.map(x => x.posicao)) ||
    a.url.localeCompare(b.url)
  );

  const saida = [], contagem = new Map(), adiados = [];
  for (const item of ordenados) {
    const host = item.dominio;
    const n = contagem.get(host) || 0;
    if (n >= maxPorHost) { adiados.push(item); continue; }
    saida.push(item);
    contagem.set(host, n + 1);
    if (saida.length >= limite) break;
  }
  if (saida.length < limite) {
    const usados = new Set(saida.map(x => x.url));
    for (const item of [...adiados, ...ordenados]) {
      if (usados.has(item.url)) continue;
      saida.push(item);
      usados.add(item.url);
      if (saida.length >= limite) break;
    }
  }
  return saida;
}
