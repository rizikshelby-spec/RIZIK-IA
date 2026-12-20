/**
 * Ponto de entrada dos módulos centrais — BACH / RIZIK-IA
 * Tudo interno, sem APIs externas.
 */
export { createWorldGraph } from "./causal/world_graph.js";
export { createSimulator } from "./causal/simulator.js";
export { createEpisodicMemory } from "./memory/episodic.js";
export { createSemanticMemory } from "./memory/semantic.js";
export { createMetacognition } from "./agency/metacognition.js";
export { createPlanner } from "./agency/planner.js";

export function createBACHCore() {
  const graph = createWorldGraph();
  const simulator = createSimulator(graph);
  const episodic = createEpisodicMemory();
  const semantic = createSemanticMemory();
  const metacognition = createMetacognition();
  const planner = createPlanner(metacognition, simulator);

  return {
    graph,
    simulator,
    episodic,
    semantic,
    metacognition,
    planner
  };
}
