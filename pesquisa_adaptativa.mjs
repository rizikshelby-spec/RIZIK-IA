const norm = value => String(value || "")
  .toLowerCase()
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .replace(/[^a-z0-9\s]/g, " ")
  .replace(/\s+/g, " ")
  .trim();

const STOP = new Set("a o as os um uma uns umas de do da dos das em no na nos nas por para com sem que e se ao aos mais menos como mas foi ser ou ja tambem seu sua isso isto este esta esse essa sao tem ha foram sobre entre ate quando muito muitos muita muitas nao sim me te eu voce voces entao seria fazer faz vai vou vao vamos vem vir ter tinha cada outro outra outros outras qual quais onde quem quanto porque mesmo pelo pela pelos pelas era eram".split(" "));

export function classificarIntencaoPesquisa(query) {
  const q = norm(query);
  const termos = q.split(" ").filter(t => t.length > 1 && !STOP.has(t));
  const atualidade = /\b(hoje|agora|atual|atualmente|recente|recentes|noticia|noticias|preco|precos|cotacao|resultado|placar|lancamento|estreia|202[5-9]|20[3-9][0-9])\b/.test(q);
  const comparacao = /\b(comparar|comparacao|diferenca|versus|vs)\b/.test(q);
  const tutorial = /\b(como|tutorial|passo a passo|configurar|instalar|consertar|resolver|montar|criar)\b/.test(q);
  // Anos de calendário indicam atualidade, não identificadores técnicos.
  const temIdentificadorNumerico = /\b(?!19\d{2}\b|20\d{2}\b)\d{2,}\b/.test(q);
  const exata = temIdentificadorNumerico || /\b(erro|codigo|modelo|versao|api|http|0x[a-f0-9]+)\b/.test(q);
  const ampla = termos.length >= 5 && !exata && !comparacao && !tutorial;
  const tipo = exata ? "exata" : atualidade ? "atualidade" : comparacao ? "comparacao" : tutorial ? "tutorial" : ampla ? "ampla" : "geral";
  return { tipo, termos, atualidade, comparacao, tutorial, exata };
}

export function avaliarQualidadeResultados(results, queryTerms = []) {
  const lista = Array.isArray(results) ? results : [];
  const termos = [...new Set((queryTerms || []).map(norm).filter(Boolean))];
  if (!lista.length) return { fraco: true, total: 0, dominios: 0, cobertura: 0, consenso: 0, motivo: "sem-resultados" };
  const dominios = new Set(lista.map(item => String(item?.dominio || "").toLowerCase()).filter(Boolean));
  let relevantes = 0;
  let consenso = 0;
  for (const item of lista) {
    const texto = norm([item?.titulo, item?.snippet, item?.url].filter(Boolean).join(" "));
    const hits = termos.filter(term => texto.includes(term)).length;
    if (termos.length ? hits >= Math.min(2, termos.length) : texto.length > 20) relevantes++;
    if (Array.isArray(item?.provedores) && item.provedores.length > 1) consenso++;
  }
  const cobertura = relevantes / lista.length;
  const consensoRatio = consenso / lista.length;
  const fraco = lista.length < 3 || dominios.size < 2 || cobertura < 0.34;
  const motivo = lista.length < 3 ? "poucos-resultados" : dominios.size < 2 ? "baixa-diversidade" : cobertura < 0.34 ? "baixa-relevancia" : "adequado";
  return { fraco, total: lista.length, dominios: dominios.size, cobertura, consenso: consensoRatio, motivo };
}

export function criarConsultaComplementar(query, intent, year = new Date().getFullYear()) {
  const original = String(query || "").trim();
  if (!original || intent?.exata) return original;
  if (intent?.atualidade) return /\b20\d{2}\b/.test(original) ? original : original + " " + year;
  if (intent?.tutorial) return /\b(guia|passo a passo|tutorial)\b/i.test(original) ? original : original + " guia passo a passo";
  if (intent?.comparacao) return /\b(diferencas|comparacao|versus|vs)\b/i.test(original) ? original : original + " diferenças comparação";
  if (intent?.tipo === "ampla") return original + " fontes especializadas";
  return original;
}
