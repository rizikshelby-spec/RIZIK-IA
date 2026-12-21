/*
 * CATÁLOGOS DE MÍDIA — BACH AI
 *
 * Este módulo NÃO contém nem chama outra IA, LLM, chatbot ou gerador externo.
 * Ele consulta catálogos estruturados e entrega dados + fontes ao cérebro próprio
 * da BACH, que continua responsável por interpretar e redigir a resposta.
 *
 * Catálogos: AniList (anime/mangá), TVmaze (séries), Open Library (livros),
 * Apple iTunes Search (música) e Wikipédia (jogos).
 */
const norm = value => String(value || "").slice(0, 600).toLowerCase()
  .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .replace(/[^a-z0-9\s./_-]/g, " ").replace(/\s+/g, " ").trim();

function classificarTipoPesquisaMidia(raw) {
  const t = norm(raw);
  if (/\b(anime|animes|manga|mangas)\b/.test(t)) return /\bmangas?\b/.test(t) ? "manga" : "anime";
  if (/\b(livro|livros|romance|romances|obra literaria)\b/.test(t)) return "livro";
  if (/\b(serie|series|seriado|seriados)\b/.test(t)) return "serie";
  if (/\b(filme|filmes|cinema)\b/.test(t)) return "filme";
  if (/\b(jogo|jogos|game|games|videogame|videogames)\b/.test(t)) return "jogo";
  if (/\b(musica|musicas|album|albuns|cantor|cantora|banda|cancao|cancoes)\b/.test(t)) return "musica";
  return "";
}

function ehPedidoPesquisaMidia(raw) {
  const tipo = classificarTipoPesquisaMidia(raw);
  if (!tipo || tipo === "filme") return false;
  const t = norm(raw);
  const intencao = /\b(sobre|qual|quais|quem|como|historia|sinopse|enredo|elenco|temporadas|episodios|capitulos|autor|autora|escritor|escritora|lancou|lancamento|ano|final|explicado|onde assistir|onde ler|onde jogar|pesquise|pesquisa|buscar|busque|procure|informacoes|me fale|me conta|me explique|bom|boa|bons|boas|ruim|ruins|legal|interessante|chato|chata|recomendado|recomendada|recomenda|recomende|vale a pena|vale assistir|presta|nota|avaliacao|critica|melhores|melhor|indique|indica)\b/.test(t);
  return intencao || /[?¿]\s*$/.test(String(raw || "").trim());
}

function extrairTituloMidia(raw) {
  return String(raw || "")
    .replace(/^(?:por favor\s+)?(?:me\s+)?(?:pesquise|pesquisar|pesquisa|procure|procurar|busque|buscar|quero saber|me fale|fale|explique|informacoes sobre|me recomenda|me recomende|recomende|indique|indica)\s+/i, "")
    .replace(/^(?:qual|quais)\s+(?:(?:e|eh|é)\s+)?/i, "")
    .replace(/^(?:o|a|os|as)\s+/i, "")
    .replace(/^(?:anime|animes|manga|mangá|mangas|mangás|livro|livros|romance|romances|serie|série|seriado|jogo|jogos|game|games|videogame|musica|música|musicas|músicas|album|álbum|banda)\s+/i, "")
    .replace(/\b(?:elenco|atores|atrizes|sinopse|historia|história|enredo|final explicado|onde assistir|onde ler|onde jogar|temporadas|episodios|episódios|capitulos|capítulos|autor|autora|escritor|escritora|ano de lancamento|ano de lançamento)\b/gi, " ")
    .replace(/\s+(?:(?:e|eh|é)\s+)?(?:muito\s+)?(?:bom|boa|bons|boas|ruim|ruins|legal|interessante|chato|chata|recomendado|recomendada|vale a pena|vale assistir|presta|recomenda|recomendo|indica|indicado|indicada)\s*[?!.]*$/i, " ")
    .replace(/[?!.]+$/g, "").replace(/\s+/g, " ").trim().slice(0, 120);
}

function safeUrl(value) {
  try {
    const u = new URL(String(value || ""));
    return u.protocol === "https:" || u.protocol === "http:" ? u.href : "";
  } catch { return ""; }
}

function limparDescricaoMidia(value, limit = 1100) {
  return String(value || "")
    .replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&").replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ").trim().slice(0, limit);
}

async function fetchJson(url, ms = 10000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    const response = await fetch(url, { signal: controller.signal, headers: { Accept: "application/json" } });
    return response.ok ? await response.json() : null;
  } catch { return null; }
  finally { clearTimeout(timer); }
}

async function fetchJsonPost(url, body, ms = 11000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal
    });
    return response.ok ? await response.json() : null;
  } catch { return null; }
  finally { clearTimeout(timer); }
}

function scoreTitle(item, title, getters) {
  const target = norm(title);
  let best = 0;
  for (const getter of getters) {
    const name = norm(getter(item) || "");
    if (!name) continue;
    if (name === target) best = Math.max(best, 100);
    else if (name.startsWith(target) || target.startsWith(name)) best = Math.max(best, 70);
    else if (name.includes(target) || target.includes(name)) best = Math.max(best, 45);
  }
  return best;
}

async function pesquisarAnimeOuManga(raw, type) {
  const title = extrairTituloMidia(raw);
  if (title.length < 2) return { texto: "🍥 Qual anime ou mangá você quer pesquisar?", origem: "catálogo AniList" };
  const query = [
    "query ($search: String!, $type: MediaType!) {",
    " Page(perPage: 6) { media(search: $search, type: $type, isAdult: false, sort: SEARCH_MATCH) {",
    " id title { romaji english native } coverImage { extraLarge large }",
    " description(asHtml: false) format episodes chapters volumes seasonYear",
    " averageScore popularity status genres siteUrl studios(isMain: true) { nodes { name } }",
    " } } }"
  ].join("\n");
  const data = await fetchJsonPost("https://graphql.anilist.co", {
    query,
    variables: { search: title, type: type === "manga" ? "MANGA" : "ANIME" }
  });
  const list = Array.isArray(data?.data?.Page?.media) ? data.data.Page.media : [];
  const searchUrl = "https://anilist.co/search/" + (type === "manga" ? "manga" : "anime") + "?search=" + encodeURIComponent(title);
  if (!list.length) return {
    texto: "Não encontrei uma ficha correspondente a **" + title + "** no catálogo AniList desta vez. Não vou inventar capa, episódios, capítulos ou nota.",
    origem: type === "manga" ? "📚 pesquisa de mangá" : "🍥 pesquisa de anime",
    fontes: [{ titulo: "AniList — pesquisa de " + title, url: searchUrl }]
  };
  const media = list.map(item => ({
    item,
    score: scoreTitle(item, title, [x => x.title?.english, x => x.title?.romaji, x => x.title?.native])
  })).sort((a, b) => b.score - a.score)[0].item;
  const name = media.title?.english || media.title?.romaji || media.title?.native || title;
  const alt = media.title?.romaji && media.title?.english && media.title.romaji !== media.title.english ? " (" + media.title.romaji + ")" : "";
  const cover = safeUrl(media.coverImage?.extraLarge || media.coverImage?.large);
  const description = limparDescricaoMidia(media.description, 1100);
  const statusNames = { FINISHED: "Concluído", RELEASING: "Em lançamento", NOT_YET_RELEASED: "Ainda não lançado", CANCELLED: "Cancelado", HIATUS: "Em hiato" };
  const details = [];
  if (media.format) details.push("**Formato:** " + String(media.format).replace(/_/g, " "));
  if (Number.isFinite(media.seasonYear)) details.push("**Ano:** " + media.seasonYear);
  if (type === "manga") {
    if (Number.isFinite(media.chapters)) details.push("**Capítulos:** " + media.chapters);
    if (Number.isFinite(media.volumes)) details.push("**Volumes:** " + media.volumes);
  } else if (Number.isFinite(media.episodes)) details.push("**Episódios:** " + media.episodes);
  if (statusNames[media.status]) details.push("**Status:** " + statusNames[media.status]);
  if (Array.isArray(media.genres) && media.genres.length) details.push("**Gêneros:** " + media.genres.slice(0, 6).join(", "));
  const studio = (media.studios?.nodes || []).map(x => x?.name).filter(Boolean).slice(0, 2).join(", ");
  if (studio) details.push("**Estúdio:** " + studio);
  if (Number.isFinite(media.averageScore) && media.averageScore > 0) {
    details.push("**Nota média no AniList:** " + media.averageScore + "/100 (nota do catálogo, não uma garantia de gosto pessoal).");
  }
  const body = [
    (cover ? "![" + (type === "manga" ? "Capa de " : "Pôster de ") + name + "](" + cover + ")\n\n" : "") +
      (type === "manga" ? "📚 **" : "🍥 **") + name + alt + "**",
    description ? "**Sinopse:** " + description : "O catálogo identificou a obra, mas não trouxe uma sinopse legível.",
    details.join("\n")
  ].filter(Boolean);
  if (!cover) body.push("🖼️ Não encontrei uma capa utilizável para esta ficha.");
  const itemUrl = safeUrl(media.siteUrl) || ("https://anilist.co/" + (type === "manga" ? "manga" : "anime") + "/" + media.id);
  return {
    texto: body.join("\n\n"),
    origem: type === "manga" ? "📚 ficha consultada no AniList" : "🍥 ficha consultada no AniList",
    fontes: [{ titulo: "AniList — " + name, url: itemUrl, snippet: description.slice(0, 200), readStatus: "read", evidenceContributed: true, imageUrl: cover }],
    ultimoTema: type + " " + name
  };
}

async function pesquisarSerie(raw) {
  const title = extrairTituloMidia(raw);
  if (title.length < 2) return { texto: "📺 Qual série você quer pesquisar?", origem: "catálogo TVmaze" };
  const results = await fetchJson("https://api.tvmaze.com/search/shows?q=" + encodeURIComponent(title));
  const list = Array.isArray(results) ? results.filter(x => x?.show?.name) : [];
  if (!list.length) return {
    texto: "Não encontrei uma ficha de série correspondente a **" + title + "** no TVmaze desta vez.",
    origem: "📺 pesquisa de séries",
    fontes: [{ titulo: "TVmaze — pesquisa de séries", url: "https://www.tvmaze.com/search?q=" + encodeURIComponent(title) }]
  };
  const item = list.map(x => ({ item: x.show, score: scoreTitle(x.show, title, [s => s.name]) }))
    .sort((a, b) => b.score - a.score)[0].item;
  const show = item;
  const cover = safeUrl(show.image?.original || show.image?.medium);
  const summary = limparDescricaoMidia(show.summary, 1000);
  const details = [];
  if (show.premiered) details.push("**Estreia:** " + show.premiered.slice(0, 4));
  if (show.status) details.push("**Status:** " + show.status);
  if (Array.isArray(show.genres) && show.genres.length) details.push("**Gêneros:** " + show.genres.slice(0, 5).join(", "));
  if (Number.isFinite(show.rating?.average)) details.push("**Nota média TVmaze:** " + show.rating.average + "/10 (média do catálogo).");
  const seasons = await fetchJson("https://api.tvmaze.com/shows/" + encodeURIComponent(show.id) + "/seasons");
  if (Array.isArray(seasons) && seasons.length) details.push("**Temporadas catalogadas:** " + seasons.length);
  const body = [
    (cover ? "![Pôster de " + show.name + "](" + cover + ")\n\n" : "") + "📺 **" + show.name + "**",
    summary ? "**Sinopse:** " + summary : "O catálogo identificou a série, mas não trouxe uma sinopse legível.",
    details.join("\n")
  ].filter(Boolean);
  if (!cover) body.push("🖼️ Não encontrei um pôster utilizável para esta ficha.");
  const url = safeUrl(show.url) || ("https://www.tvmaze.com/search?q=" + encodeURIComponent(title));
  return {
    texto: body.join("\n\n"),
    origem: "📺 ficha consultada no TVmaze",
    fontes: [{ titulo: "TVmaze — " + show.name, url, snippet: summary.slice(0, 200), readStatus: "read", evidenceContributed: true, imageUrl: cover }],
    ultimoTema: "série " + show.name
  };
}

async function pesquisarLivro(raw) {
  const title = extrairTituloMidia(raw);
  if (title.length < 2) return { texto: "📚 Qual livro ou autor você quer pesquisar?", origem: "catálogo Open Library" };
  const params = new URLSearchParams({
    title,
    fields: "key,title,author_name,first_publish_year,cover_i,edition_count,subject,ratings_average,ratings_count",
    limit: "6"
  });
  const data = await fetchJson("https://openlibrary.org/search.json?" + params.toString());
  const docs = Array.isArray(data?.docs) ? data.docs : [];
  const searchUrl = "https://openlibrary.org/search?q=" + encodeURIComponent(title);
  if (!docs.length) return {
    texto: "Não encontrei uma ficha de livro correspondente a **" + title + "** no Open Library desta vez.",
    origem: "📚 pesquisa de livros",
    fontes: [{ titulo: "Open Library — pesquisa", url: searchUrl }]
  };
  const doc = docs.map(item => ({ item, score: scoreTitle(item, title, [x => x.title]) }))
    .sort((a, b) => b.score - a.score)[0].item;
  const name = String(doc.title || title);
  const cover = Number.isFinite(doc.cover_i) ? "https://covers.openlibrary.org/b/id/" + doc.cover_i + "-L.jpg" : "";
  const details = [];
  if (Array.isArray(doc.author_name) && doc.author_name.length) details.push("**Autor(es):** " + doc.author_name.slice(0, 3).join(", "));
  if (Number.isFinite(doc.first_publish_year)) details.push("**Primeira publicação catalogada:** " + doc.first_publish_year);
  if (Number.isFinite(doc.edition_count)) details.push("**Edições catalogadas:** " + doc.edition_count);
  if (Array.isArray(doc.subject) && doc.subject.length) details.push("**Assuntos:** " + doc.subject.slice(0, 5).join(", "));
  if (Number.isFinite(doc.ratings_average) && Number(doc.ratings_count) > 0) {
    details.push("**Média no Open Library:** " + Number(doc.ratings_average).toFixed(1) + "/5 (" + doc.ratings_count + " avaliações registradas).");
  }
  const url = "https://openlibrary.org" + String(doc.key || "");
  const body = [
    (cover ? "![Capa de " + name + "](" + cover + ")\n\n" : "") + "📚 **" + name + "**",
    details.join("\n") || "O catálogo encontrou o título, mas não forneceu metadados adicionais."
  ];
  if (!cover) body.push("🖼️ O catálogo não forneceu uma capa utilizável para esta ficha.");
  return {
    texto: body.join("\n\n"),
    origem: "📚 ficha consultada no Open Library",
    fontes: [{ titulo: "Open Library — " + name, url, readStatus: "read", evidenceContributed: true, imageUrl: cover }],
    ultimoTema: "livro " + name
  };
}

async function pesquisarMusica(raw) {
  const title = extrairTituloMidia(raw);
  if (title.length < 2) return { texto: "🎵 Qual música, álbum, artista ou banda você quer pesquisar?", origem: "catálogo Apple Music/iTunes" };
  const params = new URLSearchParams({ term: title, media: "music", entity: "song", country: "BR", limit: "6" });
  const data = await fetchJson("https://itunes.apple.com/search?" + params.toString());
  const results = Array.isArray(data?.results) ? data.results : [];
  const searchUrl = "https://music.apple.com/br/search?term=" + encodeURIComponent(title);
  if (!results.length) return {
    texto: "Não encontrei resultados musicais correspondentes a **" + title + "** no catálogo consultado.",
    origem: "🎵 pesquisa musical",
    fontes: [{ titulo: "Apple Music / iTunes — pesquisa", url: searchUrl }]
  };
  const track = results.map(item => ({
    item,
    score: scoreTitle(item, title, [x => x.trackName, x => x.collectionName, x => x.artistName])
  })).sort((a, b) => b.score - a.score)[0].item;
  const name = String(track.trackName || track.collectionName || title);
  const album = String(track.collectionName || "");
  const cover = safeUrl(String(track.artworkUrl100 || "").replace(/\/\d+x\d+bb\./, "/600x600bb."));
  const url = safeUrl(track.trackViewUrl || track.collectionViewUrl) || searchUrl;
  const details = [];
  if (track.artistName) details.push("**Artista:** " + track.artistName);
  if (album) details.push("**Álbum:** " + album);
  if (track.primaryGenreName) details.push("**Gênero:** " + track.primaryGenreName);
  if (track.releaseDate) details.push("**Ano informado no catálogo:** " + String(track.releaseDate).slice(0, 4));
  const body = [
    (cover ? "![Capa de " + (album || name) + "](" + cover + ")\n\n" : "") + "🎵 **" + name + "**",
    details.join("\n")
  ].filter(Boolean);
  if (!cover) body.push("🖼️ O catálogo não forneceu uma arte de capa utilizável.");
  return {
    texto: body.join("\n\n"),
    origem: "🎵 ficha consultada no catálogo Apple",
    fontes: [{ titulo: "Apple Music / iTunes — " + name, url, readStatus: "read", evidenceContributed: true, imageUrl: cover }],
    ultimoTema: "música " + name
  };
}

async function buscarPaginaWiki(title, language) {
  const base = language === "en" ? "https://en.wikipedia.org/w/api.php" : "https://pt.wikipedia.org/w/api.php";
  const search = await fetchJson(base + "?" + new URLSearchParams({
    action: "query", list: "search", srsearch: title + " video game",
    srlimit: "6", format: "json", origin: "*"
  }).toString());
  const found = Array.isArray(search?.query?.search) ? search.query.search : [];
  if (!found.length) return null;
  const target = norm(title);
  const best = found.map(row => {
    const name = norm(row.title), snippet = norm(row.snippet || "");
    let score = name === target ? 100 : name.includes(target) ? 60 : 0;
    if (/\b(video game|jogo eletronico|jogo de video)\b/.test(name + " " + snippet)) score += 25;
    return { row, score };
  }).sort((a, b) => b.score - a.score)[0]?.row;
  if (!best?.title) return null;
  const detail = await fetchJson(base + "?" + new URLSearchParams({
    action: "query", prop: "extracts|pageimages", exintro: "1", explaintext: "1",
    exsentences: "10", piprop: "thumbnail|original", pithumbsize: "780",
    titles: best.title, format: "json", origin: "*"
  }).toString());
  const page = Object.values(detail?.query?.pages || {}).find(p => p?.extract);
  if (!page) return null;
  return {
    title: best.title,
    summary: limparDescricaoMidia(page.extract, 1200),
    image: safeUrl(page.thumbnail?.source || page.original?.source),
    url: "https://" + (language === "en" ? "en" : "pt") + ".wikipedia.org/wiki/" + encodeURIComponent(best.title.replace(/ /g, "_"))
  };
}

async function pesquisarJogo(raw) {
  const title = extrairTituloMidia(raw);
  if (title.length < 2) return { texto: "🎮 Qual jogo você quer pesquisar?", origem: "pesquisa de jogos" };
  let game = await buscarPaginaWiki(title, "pt");
  if (!game) game = await buscarPaginaWiki(title, "en");
  if (!game) return {
    texto: "Não encontrei uma ficha de jogo suficientemente correspondente a **" + title + "** nas páginas consultadas. Não vou inventar notas, história ou requisitos.",
    origem: "🎮 pesquisa de jogos",
    fontes: [{ titulo: "Pesquisar jogo — " + title, url: "https://www.google.com/search?q=" + encodeURIComponent(title + " video game") }]
  };
  const body = [
    (game.image ? "![Capa de " + game.title + "](" + game.image + ")\n\n" : "") + "🎮 **" + game.title + "**",
    "**Sobre o jogo:** " + game.summary
  ];
  if (!game.image) body.push("🖼️ Não encontrei uma imagem de capa utilizável para esta ficha.");
  if (/\b(bom|boa|ruim|vale a pena|recomenda|recomendado|legal|interessante)\b/i.test(raw)) {
    body.push("**Sobre sua pergunta:** a página consultada ajuda a identificar o jogo e sua proposta, mas não é uma avaliação independente do jogo.");
  }
  return {
    texto: body.join("\n\n"),
    origem: "🎮 ficha de jogo baseada em página de referência",
    fontes: [{ titulo: "Wikipédia — " + game.title, url: game.url, snippet: game.summary.slice(0, 200), readStatus: "read", evidenceContributed: true, imageUrl: game.image || "" }],
    ultimoTema: "jogo " + game.title
  };
}

function comporRespostaMidia(raw, result) {
  const sourceText = String(result?.texto || "").trim();
  if (!sourceText) return "";

  const sourceLines = sourceText.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const coverMatch = sourceText.match(/!\[([^\]]{0,120})\]\((https?:\/\/[^)\s]+)\)/i);
  const coverUrl = coverMatch ? safeUrl(coverMatch[2]) : "";
  const coverAlt = coverMatch ? limparDescricaoMidia(coverMatch[1], 120) : "";
  // A linha da capa é um bloco visual, nunca o título da obra.
  const titleLine = sourceLines.find(line => !/^!\[[^\]]*\]\(https?:\/\/[^)\s]+\)$/i.test(line)) || "";
  const title = titleLine
    .replace(/^(?:📚|📺|🎵|🎮|🍥|🎬)\s*/u, "")
    .replace(/^\*\*|\*\*$/g, "")
    .trim();
  if (!title || title.length > 100) return "";

  const source = String(result?.fontes?.[0]?.titulo || result?.origem || "catálogo consultado")
    .replace(/^📚|^📺|^🎵|^🎮|^🍥|^🎬/u, "").trim();
  const summaryMatch = sourceText.match(/(?:\*\*)?(?:Sinopse(?: e contexto)?|Sobre o jogo):(?:\*\*)?\s*([\s\S]*?)(?=\n\n|$)/i);
  const summary = limparDescricaoMidia(summaryMatch?.[1] || "", 900);
  const facts = [];
  const factPattern = /^(?:\*\*)?([^*\n:]+):(?:\*\*)?\s*(.+)$/gm;
  let match;
  while ((match = factPattern.exec(sourceText))) {
    const label = limparDescricaoMidia(match[1], 70);
    const value = limparDescricaoMidia(match[2], 220);
    if (!label || !value || /^(sinopse|sinopse e contexto|sobre o jogo)$/i.test(label)) continue;
    if (!facts.some(item => item.label.toLowerCase() === label.toLowerCase())) facts.push({ label, value });
  }

  const lines = [];
  // Preserva a capa como imagem independente; não a embute no título em negrito.
  if (coverUrl) lines.push("![" + (coverAlt || "Capa de " + title) + "](" + coverUrl + ")");
  lines.push("Pesquisei **" + title + "**. A ficha consultada em " + source + " identifica esta obra.");
  if (summary) lines.push("A descrição catalogada: " + summary);
  if (facts.length) {
    const useful = facts.slice(0, 5).map(item => item.label + ": " + item.value);
    lines.push("Os dados disponíveis também informam " + useful.join("; ") + ".");
  }
  const asksOpinion = /\b(bom|boa|bons|boas|ruim|ruins|vale a pena|vale assistir|vale ler|vale jogar|recomenda|recomendado|recomendada|presta|interessante)\b/i.test(String(raw || ""));
  if (asksOpinion) {
    const rating = facts.find(item => /nota|m[eé]dia|avalia[cç][aã]o/i.test(item.label));
    if (rating) {
      lines.push("Sobre se vale a pena: " + rating.label + " " + rating.value + ". Esse número pertence ao catálogo citado; é um indicador limitado e não garante que você vá gostar.");
    } else {
      lines.push("Sobre se é bom: a fonte consultada não trouxe uma avaliação verificável nesta ficha. A descrição ajuda a entender a proposta, mas não permite afirmar que a crítica ou o público aprovam.");
    }
  }
  lines.push("Usei os dados disponíveis no catálogo; informações ausentes não foram presumidas.");
  return lines.join("\n\n");
}

async function pesquisarMidia(raw) {
  const type = classificarTipoPesquisaMidia(raw);
  if (type === "anime" || type === "manga") return pesquisarAnimeOuManga(raw, type);
  if (type === "serie") return pesquisarSerie(raw);
  if (type === "livro") return pesquisarLivro(raw);
  if (type === "musica") return pesquisarMusica(raw);
  if (type === "jogo") return pesquisarJogo(raw);
  return null;
}

export const BACHCatalogos = {
  classificarTipoPesquisaMidia,
  ehPedidoPesquisaMidia,
  extrairTituloMidia,
  pesquisarMidia,
  comporRespostaMidia,
  pesquisarAnimeOuManga,
  pesquisarSerie,
  pesquisarLivro,
  pesquisarMusica,
  pesquisarJogo
};
