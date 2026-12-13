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
  if (classes.length < 2 || !classes.every(item =>
    item && Number.isInteger(item.support) && item.support > 0 &&
    Number.isFinite(item.f1) && item.f1 >= 0 && item.f1 <= 1
  )) return false;
  return classes.reduce((sum, item) => sum + item.support, 0) === metricas.total;
}

function metricaCalibracaoValida(metricas) {
  return Boolean(
    metricas &&
    Number.isFinite(metricas.ece) && metricas.ece >= 0 && metricas.ece <= 1 &&
    Number.isFinite(metricas.brier) && metricas.brier >= 0 && metricas.brier <= 2
  );
}

export function avaliarPromocaoNeural(candidato, baseline = null, calibracaoCandidata = null, calibracaoBaseline = null, baselineStatus = "auto") {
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

  if (metricaValida(baseline) && baseline.total !== candidato.total) {
    return {
      accepted: false,
      status: "rejected-unpaired-baseline",
      reason: "different-test-support",
      gains,
      regressions: ["Baseline e candidato não foram avaliados no mesmo número de exemplos."],
      comparisons,
      tolerances: null
    };
  }

  if (baselineStatus !== "auto" && !["missing", "valid"].includes(baselineStatus)) {
    return {
      accepted: false,
      status: "rejected-invalid-baseline",
      reason: baselineStatus,
      gains,
      regressions: ["Existe um arquivo de pesos anterior, mas ele está inválido ou incompatível. A publicação foi bloqueada para preservar esse arquivo."],
      comparisons,
      tolerances: null
    };
  }

  if (baselineStatus === "missing") {
    if (baseline) {
      return {
        accepted: false,
        status: "rejected-baseline-state-mismatch",
        reason: "missing-baseline-has-metrics",
        gains,
        regressions: ["O estado informa ausência de baseline, mas foram recebidas métricas anteriores."],
        comparisons,
        tolerances: null
      };
    }
    return {
      accepted: true,
      status: "accepted-first-checkpoint",
      reason: "no-previous-weights-file",
      gains: ["Primeiro checkpoint: não existia arquivo de pesos anterior."],
      regressions,
      comparisons,
      tolerances: null
    };
  }

  if (baselineStatus === "valid" && !metricaValida(baseline)) {
    return {
      accepted: false,
      status: "rejected-invalid-baseline-metrics",
      reason: "baseline-metrics-invalid",
      gains,
      regressions: ["Os pesos anteriores existem, mas não foi possível gerar métricas válidas para a comparação. A publicação foi bloqueada."],
      comparisons,
      tolerances: null
    };
  }

  if (baselineStatus === "auto" && !metricaValida(baseline)) {
    return {
      accepted: true,
      status: "accepted-without-baseline",
      reason: "no-compatible-baseline",
      gains: ["Nenhuma métrica de baseline foi fornecida pelo chamador legado."],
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