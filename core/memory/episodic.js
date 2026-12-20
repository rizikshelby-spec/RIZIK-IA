/**
 * Memória episódica — registros de interações específicas.
 * Não altera pesos. Requer aprovação para consolidação.
 */
const MAX_ENTRIES = 500;

export function createEpisodicMemory(storageKey = "bach_episodic_v1") {
  function load() {
    try {
      const raw = globalThis.localStorage?.getItem(storageKey);
      return raw ? JSON.parse(raw) : [];
    } catch { return []; }
  }

  function save(entries) {
    try {
      globalThis.localStorage?.setItem(storageKey, JSON.stringify(entries.slice(-MAX_ENTRIES)));
    } catch {}
  }

  function record(event) {
    const entries = load();
    const entry = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
      timestamp: Date.now(),
      type: event.type || "interaction",
      content: String(event.content || "").slice(0, 2000),
      participants: event.participants || [],
      outcome: event.outcome || null,
      approvedForConsolidation: false
    };
    entries.push(entry);
    save(entries);
    return entry;
  }

  function list(limit = 50) {
    return load().slice(-limit);
  }

  function approveForConsolidation(id) {
    const entries = load();
    const e = entries.find(x => x.id === id);
    if (e) { e.approvedForConsolidation = true; save(entries); }
    return !!e;
  }

  return { record, list, approveForConsolidation };
}
