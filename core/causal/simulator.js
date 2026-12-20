/**
 * Simulador causal leve — propaga efeitos no grafo antes de ações.
 */
import { createWorldGraph } from "./world_graph.js";

export function createSimulator(graph) {
  function simulate(action, context = {}) {
    const effects = graph.queryEffects(action.cause || action, 4);
    const contradictions = [];
    // Verificação simples de invariantes
    for (const e of effects) {
      if (e.relation === "destroys" && context.mustPreserve?.includes(e.to)) {
        contradictions.push({ type: "preservation_violation", edge: e });
      }
    }
    return {
      predictedEffects: effects,
      contradictions,
      consistent: contradictions.length === 0,
      confidence: effects.reduce((s, e) => s + e.confidence, 0) / (effects.length || 1)
    };
  }

  return { simulate };
}
