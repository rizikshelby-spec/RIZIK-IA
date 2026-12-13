/* BACH AI — métricas offline de recuperação RAG.
 * Mede somente recuperação/ranking; não atribui fidelidade ou correção à resposta gerada.
 */

function chaveResultado(item) {
  if (typeof item === "string") return item.trim();
  if (!item || typeof item !== "object") return "";
  return String(item.id ?? item.arquivo ?? item.nome ?? "").trim();
}

function normalizarRelevantes(relevantes) {
  if (!Array.isArray(relevantes)) throw new TypeError("Cada caso precisa informar relevantes como lista.");
  const mapa = new Map();
  for (const item of relevantes) {
    const id = chaveResultado(item);
    if (!id) continue;
    const grade = typeof item === "object" && item !== null && Number.isFinite(item.grade)
      ? item.grade
      : 1;
    if (grade < 0 || grade > 4) throw new RangeError("A relevância graduada deve ficar entre 0 e 4.");
    if (grade > 0) mapa.set(id, Math.max(mapa.get(id) || 0, grade));
  }
  if (!mapa.size) throw new RangeError("Cada caso precisa ter ao menos um documento relevante.");
  return mapa;
}

function dcg(grades) {
  // Ganho exponencial padronizado para nDCG com relevância graduada (0 a 4).
  return grades.reduce((sum, grade, index) => sum + ((Math.pow(2, grade) - 1) / Math.log2(index + 2)), 0);
}

export function avaliarRAG(casos, recuperar, opcoes = {}) {
  if (!Array.isArray(casos) || casos.length === 0) throw new RangeError("Informe ao menos um caso de avaliação.");
  if (typeof recuperar !== "function") throw new TypeError("A função de recuperação é obrigatória.");
  const k = Number.isInteger(opcoes.k) ? opcoes.k : 3;
  if (k < 1 || k > 50) throw new RangeError("k deve ficar entre 1 e 50.");

  const porCaso = [];
  let somaPrecisao = 0, somaRecall = 0, somaRR = 0, somaNdcg = 0;
  let cobertos = 0, falhas = 0;

  for (let index = 0; index < casos.length; index++) {
    const caso = casos[index];
    if (!caso || typeof caso !== "object" || typeof caso.query !== "string" || !caso.query.trim()) {
      throw new TypeError("Consulta inválida no caso " + index + ".");
    }
    const relevantes = normalizarRelevantes(caso.relevantes);
    let resultados = [];
    let erro = null;
    try {
      const resposta = recuperar(caso.query, k);
      if (Array.isArray(resposta)) resultados = resposta.slice(0, k);
      else erro = "retriever_returned_non_array";
    } catch (e) {
      erro = String(e?.message || e).slice(0, 160);
    }
    if (erro) falhas++;

    const vistos = new Set();
    const ranqueados = [];
    for (const item of resultados) {
      const id = chaveResultado(item);
      if (!id || vistos.has(id)) continue;
      vistos.add(id);
      ranqueados.push({ id, grade: relevantes.get(id) || 0 });
    }
    const hits = ranqueados.filter(item => item.grade > 0).length;
    const recall = hits / relevantes.size;
    const precision = ranqueados.slice(0, k).filter(item => item.grade > 0).length / k;
    const primeiro = ranqueados.findIndex(item => item.grade > 0);
    const reciprocalRank = primeiro >= 0 ? 1 / (primeiro + 1) : 0;
    const dcgAtual = dcg(ranqueados.slice(0, k).map(item => item.grade));
    const ideal = [...relevantes.values()].sort((a, b) => b - a).slice(0, k);
    const dcgIdeal = dcg(ideal);
    const ndcg = dcgIdeal > 0 ? dcgAtual / dcgIdeal : 0;
    const coberto = hits > 0;
    if (coberto) cobertos++;

    somaPrecisao += precision;
    somaRecall += recall;
    somaRR += reciprocalRank;
    somaNdcg += ndcg;
    porCaso.push({
      query: caso.query,
      returned: ranqueados.slice(0, k).map(item => item.id),
      relevantCount: relevantes.size,
      hits,
      precisionAtK: Number(precision.toFixed(4)),
      recallAtK: Number(recall.toFixed(4)),
      reciprocalRank: Number(reciprocalRank.toFixed(4)),
      ndcgAtK: Number(ndcg.toFixed(4)),
      covered: coberto,
      error: erro
    });
  }

  const total = casos.length;
  return {
    metricScope: "retrieval_only",
    k,
    total,
    coverage: Number((cobertos / total).toFixed(4)),
    precisionAtK: Number((somaPrecisao / total).toFixed(4)),
    recallAtK: Number((somaRecall / total).toFixed(4)),
    mrr: Number((somaRR / total).toFixed(4)),
    ndcgAtK: Number((somaNdcg / total).toFixed(4)),
    retrievalErrors: falhas,
    perCase: porCaso
  };
}
