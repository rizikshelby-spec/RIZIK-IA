#!/usr/bin/env python3
"""Tokenizador BPE próprio em nível de bytes, compatível com JavaScript."""
from __future__ import annotations
import heapq
import json
from array import array
from pathlib import Path

class ByteBPETokenizer:
    """BPE determinístico: 256 bytes-base + merges aprendidos no corpus de treino."""
    TYPE = "byte-bpe-v1"
    BASE_SIZE = 256

    def __init__(self, tokens=None, merges=None):
        self.tokens = [bytes([i]) for i in range(256)] if tokens is None else [bytes(x) for x in tokens]
        self.merges = [] if merges is None else [tuple(map(int, pair)) for pair in merges]
        if len(self.tokens) < 256 or any(len(self.tokens[i]) != 1 or self.tokens[i][0] != i for i in range(256)):
            raise ValueError("Vocabulário BPE precisa começar com os 256 bytes na ordem correta.")
        self.ranks = {(a,b): rank for rank,(a,b) in enumerate(self.merges)}
        self.merge_ids = {(a,b): 256+rank for rank,(a,b) in enumerate(self.merges)}
        if len(self.tokens) != 256 + len(self.merges):
            raise ValueError("Vocabulário e lista de merges não combinam.")

    @property
    def vocab_size(self):
        return len(self.tokens)

    @classmethod
    def train(cls, texts, vocab_size=1024, min_frequency=2):
        """Treina com contagens incrementais; mantém a ordem exata dos merges antigos."""
        vocab_size = int(vocab_size)
        min_frequency = int(min_frequency)
        if vocab_size < 256:
            raise ValueError("vocab_size precisa ser pelo menos 256.")
        if min_frequency < 1:
            raise ValueError("min_frequency precisa ser pelo menos 1.")

        # Cada byte é um nó de uma lista duplamente ligada. array('i') evita
        # o enorme overhead de listas Python de inteiros em corpora extensos.
        token_ids, previous, following = array("i"), array("i"), array("i")
        alive = bytearray()
        positions, counts = {}, {}

        for text in texts:
            raw = str(text).encode("utf-8")
            if not raw:
                continue
            start, size = len(token_ids), len(raw)
            token_ids.extend(raw)
            previous.append(-1)
            previous.extend(range(start, start + size - 1))
            following.extend(range(start + 1, start + size))
            following.append(-1)
            alive.extend(b"\x01" * size)
            for offset in range(size - 1):
                left = start + offset
                pair = (raw[offset], raw[offset + 1])
                positions.setdefault(pair, array("I")).append(left)
                counts[pair] = counts.get(pair, 0) + 1

        tokens = [bytes([i]) for i in range(256)]
        merges, versions = [], {}
        if not counts or vocab_size == 256:
            return cls(tokens, merges)

        heap = [(-freq, pair[0], pair[1], 0) for pair, freq in counts.items()]
        heapq.heapify(heap)

        def remove_edge(left, right, delta):
            # Postings compactos (array uint32) são lazy: a aresta sai da
            # contagem ativa; sua posição é validada quando o par for escolhido.
            pair = (token_ids[left], token_ids[right])
            delta[pair] = delta.get(pair, 0) - 1

        def add_edge(left, right, delta):
            pair = (token_ids[left], token_ids[right])
            positions.setdefault(pair, array("I")).append(left)
            delta[pair] = delta.get(pair, 0) + 1

        while len(tokens) < vocab_size:
            selected = None
            while heap:
                neg_freq, a, b, version = heapq.heappop(heap)
                pair = (a, b)
                if counts.get(pair, 0) == -neg_freq and versions.get(pair, 0) == version:
                    selected = (pair, -neg_freq)
                    break
            if selected is None:
                break
            pair, frequency = selected
            if frequency < min_frequency:
                break

            postings = positions.get(pair, ())
            occurrences = sorted(
                left for left in postings
                if alive[left] and following[left] >= 0
                and alive[following[left]]
                and token_ids[left] == pair[0]
                and token_ids[following[left]] == pair[1]
            )
            if len(occurrences) != frequency:
                raise RuntimeError(
                    f"Índice incremental divergente para {pair}: "
                    f"contagem={frequency}, posições_ativas={len(occurrences)}."
                )
            new_id = len(tokens)
            tokens.append(tokens[pair[0]] + tokens[pair[1]])
            merges.append(pair)
            deltas, merged_count = {}, 0

            # A ordenação dos nós reproduz a substituição não sobreposta,
            # da esquerda para a direita, da implementação anterior.
            for left in occurrences:
                if not alive[left]:
                    continue
                right = following[left]
                if right < 0 or not alive[right]:
                    continue
                if token_ids[left] != pair[0] or token_ids[right] != pair[1]:
                    continue

                before, after = previous[left], following[right]
                if before >= 0:
                    remove_edge(before, left, deltas)
                remove_edge(left, right, deltas)
                if after >= 0:
                    remove_edge(right, after, deltas)

                token_ids[left] = new_id
                following[left] = after
                if after >= 0:
                    previous[after] = left
                alive[right] = 0
                previous[right] = following[right] = -1

                if before >= 0:
                    add_edge(before, left, deltas)
                if after >= 0:
                    add_edge(left, after, deltas)
                merged_count += 1

            if not merged_count:
                raise RuntimeError("Merge não substituiu nenhuma ocorrência.")

            for changed_pair, change in deltas.items():
                new_freq = counts.get(changed_pair, 0) + change
                version = versions.get(changed_pair, 0) + 1
                versions[changed_pair] = version
                if new_freq > 0:
                    counts[changed_pair] = new_freq
                    heapq.heappush(heap, (-new_freq, changed_pair[0], changed_pair[1], version))
                else:
                    counts.pop(changed_pair, None)
                    positions.pop(changed_pair, None)

            # Reconstrói a heap quando entradas obsoletas começam a dominá-la.
            if len(heap) > max(4096, len(counts) * 4):
                heap = [(-freq, p[0], p[1], versions.get(p, 0)) for p, freq in counts.items()]
                heapq.heapify(heap)

        return cls(tokens, merges)

    def encode(self, text):
        """Aplica merges por rank com heap e atualiza somente os vizinhos alterados."""
        ids = list(str(text).encode("utf-8"))
        size = len(ids)
        if size < 2 or not self.ranks:
            return ids

        previous = list(range(-1, size - 1))
        following = list(range(1, size + 1))
        following[-1] = -1
        alive = bytearray(b"\x01" * size)
        heap = []

        for left in range(size - 1):
            rank = self.ranks.get((ids[left], ids[left + 1]))
            if rank is not None:
                heapq.heappush(heap, (rank, left, left + 1))

        while heap:
            rank, left, right = heapq.heappop(heap)
            if not alive[left] or not alive[right] or following[left] != right:
                continue
            if self.ranks.get((ids[left], ids[right])) != rank:
                continue

            after = following[right]
            ids[left] = 256 + rank
            following[left] = after
            if after >= 0:
                previous[after] = left
            alive[right] = 0
            previous[right] = following[right] = -1

            before = previous[left]
            if before >= 0:
                next_rank = self.ranks.get((ids[before], ids[left]))
                if next_rank is not None:
                    heapq.heappush(heap, (next_rank, before, left))
            if after >= 0:
                next_rank = self.ranks.get((ids[left], ids[after]))
                if next_rank is not None:
                    heapq.heappush(heap, (next_rank, left, after))

        output, cursor = [], 0
        while cursor >= 0:
            output.append(ids[cursor])
            cursor = following[cursor]
        return output

    def decode_bytes(self, ids):
        return b"".join(self.tokens[int(i)] for i in ids if 0 <= int(i) < len(self.tokens))

    def decode(self, ids):
        return self.decode_bytes(ids).decode("utf-8", errors="replace")

    def save(self, path):
        payload={"type":self.TYPE,"vocab_size":self.vocab_size,
                 "tokens":[list(token) for token in self.tokens],
                 "merges":[list(pair) for pair in self.merges]}
        Path(path).write_text(json.dumps(payload,separators=(",",":")),encoding="utf-8")

    @classmethod
    def load(cls, path):
        obj=json.loads(Path(path).read_text(encoding="utf-8"))
        if obj.get("type") != cls.TYPE:
            raise ValueError("Formato de tokenizer não é byte-bpe-v1.")
        return cls(obj["tokens"],obj["merges"])
