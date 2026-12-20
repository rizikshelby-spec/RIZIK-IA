/**
 * Grafo causal explícito — BACH / RIZIK-IA
 * Relações causa-efeito editáveis, sem embeddings opacos.
 * Atualizações exigem aprovação explícita.
 */

export function createWorldGraph(initial = {}) {
  const nodes = new Map();
  const edges = []; // { from, to, relation, confidence, approved }

  function addNode(id, props = {}) {
    nodes.set(String(id), { id: String(id), ...props, createdAt: Date.now() });
  }

  function addEdge(from, to, relation, confidence = 0.5, approved = false) {
    if (!nodes.has(from) || !nodes.has(to)) return false;
    edges.push({ from, to, relation, confidence: Math.max(0, Math.min(1, confidence)), approved, createdAt: Date.now() });
    return true;
  }

  function approveEdge(index) {
    if (edges[index]) edges[index].approved = true;
  }

  function queryEffects(causeId, maxDepth = 3) {
    const results = [];
    const visited = new Set();
    function walk(id, depth) {
      if (depth > maxDepth || visited.has(id)) return;
      visited.add(id);
      for (const e of edges) {
        if (e.from === id && e.approved) {
          results.push({ ...e, depth });
          walk(e.to, depth + 1);
        }
      }
    }
    walk(causeId, 0);
    return results;
  }

  function getApprovedEdges() {
    return edges.filter(e => e.approved);
  }

  return { addNode, addEdge, approveEdge, queryEffects, getApprovedEdges, nodes: () => [...nodes.values()], edges: () => [...edges] };
}
