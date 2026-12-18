/* BACH AI — Byte-Level BPE do runtime web (formato byte-bpe-v1). */
export function createByteBPETokenizer(obj) {
  if (obj?.type !== "byte-bpe-v1" || !Array.isArray(obj.tokens) ||
      obj.tokens.length < 256 || !Array.isArray(obj.merges)) {
    throw new Error("Vocabulário BPE inválido.");
  }
  if (obj.tokens.length !== 256 + obj.merges.length) {
    throw new Error("Vocabulário e lista de merges não combinam.");
  }
  for (let i = 0; i < 256; i++) {
    const token = obj.tokens[i];
    if (!Array.isArray(token) || token.length !== 1 || token[0] !== i) {
      throw new Error("Os 256 bytes-base estão ausentes ou fora de ordem.");
    }
  }

  const ranks = new Map();
  for (let rank = 0; rank < obj.merges.length; rank++) {
    const pair = obj.merges[rank];
    if (!Array.isArray(pair) || pair.length !== 2 ||
        !Number.isInteger(pair[0]) || !Number.isInteger(pair[1]) ||
        pair[0] < 0 || pair[1] < 0 || pair[0] >= 256 + rank || pair[1] >= 256 + rank) {
      throw new Error("Merge inválido no rank " + rank + ".");
    }
    const key = pair[0] + "," + pair[1];
    if (ranks.has(key)) throw new Error("Merge duplicado no rank " + rank + ".");
    ranks.set(key, rank);
    const a = obj.tokens[pair[0]], b = obj.tokens[pair[1]], merged = obj.tokens[256 + rank];
    if (!Array.isArray(merged) || merged.length !== a.length + b.length) {
      throw new Error("Token incompatível com o merge " + rank + ".");
    }
    for (let i = 0; i < a.length; i++) {
      if (merged[i] !== a[i]) throw new Error("Token incompatível com o merge " + rank + ".");
    }
    for (let i = 0; i < b.length; i++) {
      if (merged[a.length + i] !== b[i]) throw new Error("Token incompatível com o merge " + rank + ".");
    }
  }

  const less = (a, b) => a[0] < b[0] ||
    (a[0] === b[0] && (a[1] < b[1] || (a[1] === b[1] && a[2] < b[2])));
  const heapPush = (heap, item) => {
    let i = heap.length;
    heap.push(item);
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (!less(item, heap[parent])) break;
      heap[i] = heap[parent];
      i = parent;
    }
    heap[i] = item;
  };
  const heapPop = heap => {
    const first = heap[0];
    const last = heap.pop();
    if (heap.length) {
      let i = 0;
      while (true) {
        let child = i * 2 + 1;
        if (child >= heap.length) break;
        if (child + 1 < heap.length && less(heap[child + 1], heap[child])) child++;
        if (!less(heap[child], last)) break;
        heap[i] = heap[child];
        i = child;
      }
      heap[i] = last;
    }
    return first;
  };

  const encode = value => {
    const ids = Array.from(new TextEncoder().encode(String(value)));
    const size = ids.length;
    if (size < 2 || ranks.size === 0) return ids;

    const previous = new Int32Array(size);
    const following = new Int32Array(size);
    const alive = new Uint8Array(size);
    for (let i = 0; i < size; i++) {
      previous[i] = i - 1;
      following[i] = i + 1 < size ? i + 1 : -1;
      alive[i] = 1;
    }

    const heap = [];
    for (let left = 0; left < size - 1; left++) {
      const rank = ranks.get(ids[left] + "," + ids[left + 1]);
      if (rank !== undefined) heapPush(heap, [rank, left, left + 1]);
    }

    while (heap.length) {
      const item = heapPop(heap);
      const rank = item[0], left = item[1], right = item[2];
      if (!alive[left] || !alive[right] || following[left] !== right) continue;
      if (ranks.get(ids[left] + "," + ids[right]) !== rank) continue;

      const after = following[right];
      ids[left] = 256 + rank;
      following[left] = after;
      if (after >= 0) previous[after] = left;
      alive[right] = 0;
      previous[right] = -1;
      following[right] = -1;

      const before = previous[left];
      if (before >= 0) {
        const nextRank = ranks.get(ids[before] + "," + ids[left]);
        if (nextRank !== undefined) heapPush(heap, [nextRank, before, left]);
      }
      if (after >= 0) {
        const nextRank = ranks.get(ids[left] + "," + ids[after]);
        if (nextRank !== undefined) heapPush(heap, [nextRank, left, after]);
      }
    }

    const output = [];
    let cursor = 0;
    while (cursor >= 0) {
      output.push(ids[cursor]);
      cursor = following[cursor];
    }
    return output;
  };

  const decodeBytes = values => {
    let size = 0;
    for (const value of values) {
      if (!Number.isInteger(value) || value < 0 || value >= obj.tokens.length) {
        throw new Error("ID de token fora do vocabulário: " + value + ".");
      }
      size += obj.tokens[value].length;
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const value of values) {
      const token = obj.tokens[value];
      bytes.set(token, offset);
      offset += token.length;
    }
    return bytes;
  };

  return {
    type: obj.type,
    vocabSize: obj.tokens.length,
    encode,
    decode: values => new TextDecoder("utf-8", { ignoreBOM: true }).decode(decodeBytes(values)),
    decodeToken: (id, decoder) => decoder.decode(new Uint8Array(obj.tokens[id] || []), { stream: true }),
    flush: decoder => decoder.decode(),
  };
}
