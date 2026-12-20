/**
 * Memória semântica — fatos validados, separados da episódica.
 * Atualização somente via revisão explícita.
 */
export function createSemanticMemory() {
  const facts = new Map();

  function addFact(key, value, source = "internal", approved = false) {
    facts.set(key, { key, value, source, approved, updatedAt: Date.now() });
  }

  function approveFact(key) {
    const f = facts.get(key);
    if (f) f.approved = true;
  }

  function getFact(key) {
    const f = facts.get(key);
    return f && f.approved ? f : null;
  }

  function listApproved() {
    return [...facts.values()].filter(f => f.approved);
  }

  return { addFact, approveFact, getFact, listApproved };
}
