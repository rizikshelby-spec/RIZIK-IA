/* BACH AI — Portão de promoção de checkpoints neurais.
 * Compara candidato e baseline nas mesmas amostras independentes.
 * Não treina pesos e não escolhe epochs: apenas aprova/rejeita publicação.
 */

function metricaValida(metricas) {
  if (!metricas ||
      !Number.isFinite(metricas.total) || metricas.total <= 0 ||
      !Number.isFinite(metricas.accuracy) || metricas.accuracy < 0 || metricas.accuracy > 1 ||
      !Number.isFinite(metricas.macroF1) || metricas.macroF1 < 0 || metricas.macroF1 > 1 ||
      !Number.isFinite(metricas.loss) || metricas.loss < 0 ||
      !metricas.perClass || typeof metricas.perClass !== "object" || Array.isArray(metricas.perClass)) return false;
  const classes = Object.values(metricas.perClass);
  return classes.length >= 2 && classes.every(item =>
    item && Number.isFinite(item.support) && item.support > 0 &&
    Number.isFinite(item.f1) && item.f1 >= 0 && item.f1 <= 1
  );
}

function metricaCalibracaoValida(metricas) {
  return Boolean(
    metricas &&
    Number.isFinite(metricas.ece) && metricas.ece >= 0 && metricas.ece <= 1 &&
    Number.isFinite(metricas.brier) && metricas.brier >= 0 && metricas.brier <= 2
  );
}

export function avaliarPromocaoNeural(candidato, baseline = null, calibracaoCandidata = null, calibracaoBaseline = null) {
  if (!metricaValida(candidato)) {
    return {
      accepted: false,
      status: "rejected-invalid-candidate",
      reason: "candidate-metrics-invalid",
      gains: [],
      regressions: ["As métricas da versão candidata são inválidas."]
    };
  }

  const gains = [];
  const regressions = [];
  const comparisons = [];
  if (!metricaValida(baseline)) {
    return {
      accepted: true,
      status: "accepted-without-baseline",
      reason: "no-compatible-baseline",
      gains: ["Primeiro checkpoint ou baseline incompatível; candidato passou na validação estrutural."],
      regressions,
      comparisons,
      tolerances: null
    };
  }

  const tol = {
    accuracy: 1 / candidato.total + 1e-9,
    macroF1: 0.025,
    loss: Math.max(0.03, baseline.loss * 0.10),
    perClassF1: 0.01,
    calibrationECE: 0.05,
    calibrationBrier: 0.04
  };

  function comparar(nome, anterior, novo, tolerancia, menorEhMelhor = false) {
    const delta = novo - anterior;
    const piora = menorEhMelhor ? delta > tolerancia : delta < -tolerancia;
    const melhora = menorEhMelhor ? delta < -1e-9 : delta > 1e-9;
    const item = {
      metric: nome,
      baseline: Number(anterior.toFixed(6)),
      candidate: Number(novo.toFixed(6)),
      delta: Number(delta.toFixed(6)),
      allowedRegression: Number(tolerancia.toFixed(6))
    };
    comparisons.push(item);
    if (piora) regressions.push(item);
    else if (melhora) gains.push(item);
  }

  comparar("accuracy", baseline.accuracy, candidato.accuracy, tol.accuracy);
  comparar("macroF1", baseline.macroF1, candidato.macroF1, tol.macroF1);
  comparar("loss", baseline.loss, candidato.loss, tol.loss, true);

  const classesBase = Object.keys(baseline.perClass);
  const classesCandidata = new Set(Object.keys(candidato.perClass));
  for (const classe of classesBase) {
    const base = baseline.perClass[classe];
    const novo = candidato.perClass[classe];
    if (!base || !novo || !Number.isFinite(base.f1) || !Number.isFinite(novo.f1) ||
        !Number.isFinite(base.support) || !Number.isFinite(novo.support) || base.support !== novo.support) {
      regressions.push({ metric: "perClassF1", class: classe, reason: "missing-or-incompatible-class-metrics" });
      continue;
    }
    const tolerancia = Math.max(tol.perClassF1, 1 / Math.max(1, base.support));
    comparar("perClassF1:" + classe, base.f1, novo.f1, tolerancia);
    classesCandidata.delete(classe);
  }
  if (classesCandidata.size) {
    regressions.push({ metric: "perClassF1", reason: "unexpected-classes", classes: [...classesCandidata] });
  }

  if (metricaCalibracaoValida(calibracaoCandidata) && metricaCalibracaoValida(calibracaoBaseline)) {
    comparar("calibrationECE", calibracaoBaseline.ece, calibracaoCandidata.ece, tol.calibrationECE, true);
    comparar("calibrationBrier", calibracaoBaseline.brier, calibracaoCandidata.brier, tol.calibrationBrier, true);
  }

  const accepted = regressions.length === 0;
  return {
    accepted,
    status: accepted ? "accepted" : "rejected-regression",
    reason: accepted ? "no-regression-outside-tolerance" : "candidate-regresses-beyond-tolerance",
    gains,
    regressions,
    comparisons,
    tolerances: tol
  };
}

export const PromocaoNeural = Object.freeze({ avaliar: avaliarPromocaoNeural });