/**
 * Planejador hierárquico — decompõe meta abstrata em sub-metas.
 * Usa metacognição e simulação causal antes de executar.
 */
export function createPlanner(metacognition, simulator) {
  function decompose(goal) {
    // Decomposição simples por palavras-chave / regras internas
    const text = String(goal || "").toLowerCase();
    const steps = [];
    if (/desenvolv|cri|implement/.test(text)) {
      steps.push({ id: "analyze", description: "Analisar requisitos e restrições" });
      steps.push({ id: "design", description: "Projetar solução interna" });
      steps.push({ id: "implement", description: "Implementar com módulos próprios" });
      steps.push({ id: "validate", description: "Validar consistência e aprovação" });
    } else {
      steps.push({ id: "clarify", description: "Esclarecer meta e limites" });
      steps.push({ id: "execute", description: "Executar ação direta se aprovada" });
    }
    return steps;
  }

  function plan(goal, context = {}) {
    const meta = metacognition.evaluate(goal, context.evidenceStrength || 0.5, 0.9);
    if (!meta.confident) {
      return { ok: false, reason: "low_confidence", message: meta.message, steps: [] };
    }

    const steps = decompose(goal);
    const simulations = steps.map(s => simulator ? simulator.simulate(s, context) : { consistent: true });

    return {
      ok: true,
      goal,
      steps,
      simulations,
      allConsistent: simulations.every(s => s.consistent !== false)
    };
  }

  return { plan, decompose };
}
