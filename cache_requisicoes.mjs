/* Cache de requisições públicas da BACH.
 * Memória limitada, TTL por chamada e deduplicação de requisições simultâneas.
 * Não persiste dados entre sessões e não armazena respostas acima do limite.
 */
export function criarCacheRequisicoes(opcoes = {}) {
  const maxEntradas = Number.isFinite(opcoes.maxEntradas) ? Math.max(1, opcoes.maxEntradas) : 40;
  const maxCaracteres = Number.isFinite(opcoes.maxCaracteres) ? Math.max(1024, opcoes.maxCaracteres) : 1500000;
  const agora = typeof opcoes.agora === "function" ? opcoes.agora : () => Date.now();
  const entradas = new Map();
  const pendentes = new Map();
  let caracteres = 0;
  let hits = 0;
  let misses = 0;
  let deduplicadas = 0;

  function remover(chave) {
    const item = entradas.get(chave);
    if (!item) return;
    caracteres -= item.tamanho;
    entradas.delete(chave);
  }

  function limparExpiradas() {
    const instante = agora();
    for (const [chave, item] of entradas) {
      if (item.expira <= instante) remover(chave);
    }
  }

  function guardar(chave, valor, ttl) {
    if (typeof valor !== "string" || !valor.length || valor.length > maxCaracteres || ttl <= 0) return;
    remover(chave);
    while (entradas.size >= maxEntradas || caracteres + valor.length > maxCaracteres) {
      const maisAntiga = entradas.keys().next().value;
      if (maisAntiga === undefined) return;
      remover(maisAntiga);
    }
    entradas.set(chave, { valor, expira: agora() + ttl, tamanho: valor.length });
    caracteres += valor.length;
  }

  async function executar(chave, produtor, ttl = 60000) {
    if (typeof produtor !== "function") throw new TypeError("produtor precisa ser uma função");
    const id = String(chave);
    limparExpiradas();

    const guardado = entradas.get(id);
    if (guardado) {
      entradas.delete(id);
      entradas.set(id, guardado);
      hits++;
      return guardado.valor;
    }

    const emAndamento = pendentes.get(id);
    if (emAndamento) {
      deduplicadas++;
      return emAndamento;
    }

    misses++;
    const promessa = Promise.resolve().then(produtor);
    pendentes.set(id, promessa);
    try {
      const valor = await promessa;
      guardar(id, valor, ttl);
      return valor;
    } finally {
      if (pendentes.get(id) === promessa) pendentes.delete(id);
    }
  }

  function limpar() {
    entradas.clear();
    pendentes.clear();
    caracteres = 0;
  }

  function estatisticas() {
    return { entradas: entradas.size, caracteres, hits, misses, deduplicadas, pendentes: pendentes.size };
  }

  return { executar, limpar, estatisticas };
}
