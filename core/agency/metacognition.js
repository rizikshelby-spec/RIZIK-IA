/**
 * Metacognição — avalia confiança antes de responder ou agir.
 * Se abaixo do limiar, declara lacuna explicitamente.
 */
export function createMetacognition(threshold = 0.65) {
  function evaluate(claim, evidenceStrength = 0, internalConsistency = 1) {
    const score = (evidenceStrength * 0.6) + (internalConsistency * 0.4);
    const confident = score >= threshold;
    return {
      score,
      confident,
      threshold,
      recommendation: confident
        ? "proceed"
        : "declare_uncertainty",
      message: confident
        ? null
        : "Confiança abaixo do limiar. Preciso de mais dados, verificação ou revisão antes de afirmar."
    };
  }

  return { evaluate };
}
