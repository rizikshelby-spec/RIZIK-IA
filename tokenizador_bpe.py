#!/usr/bin/env python3
"""Tokenizador BPE próprio em nível de bytes, compatível com JavaScript."""
from __future__ import annotations
import json
from collections import Counter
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
        if vocab_size < 256:
            raise ValueError("vocab_size precisa ser pelo menos 256.")
        sequences = [list(str(text).encode("utf-8")) for text in texts if str(text)]
        tokens = [bytes([i]) for i in range(256)]
        merges = []
        target = int(vocab_size)
        while len(tokens) < target:
            counts = Counter()
            for seq in sequences:
                counts.update(zip(seq, seq[1:]))
            if not counts:
                break
            pair, frequency = min(counts.items(), key=lambda item: (-item[1], item[0]))
            if frequency < min_frequency:
                break
            new_id = len(tokens)
            merged = tokens[pair[0]] + tokens[pair[1]]
            tokens.append(merged)
            merges.append(pair)
            updated = []
            for seq in sequences:
                out=[]; i=0
                while i < len(seq):
                    if i+1 < len(seq) and (seq[i],seq[i+1]) == pair:
                        out.append(new_id); i += 2
                    else:
                        out.append(seq[i]); i += 1
                updated.append(out)
            sequences = updated
        return cls(tokens, merges)

    def encode(self, text):
        ids = list(str(text).encode("utf-8"))
        while len(ids) > 1:
            best_rank = None
            best_pair = None
            for a,b in zip(ids, ids[1:]):
                rank = self.ranks.get((a,b))
                if rank is not None and (best_rank is None or rank < best_rank):
                    best_rank, best_pair = rank, (a,b)
            if best_pair is None:
                break
            new_id = 256 + best_rank
            out=[]; i=0
            while i < len(ids):
                if i+1 < len(ids) and (ids[i],ids[i+1]) == best_pair:
                    out.append(new_id); i += 2
                else:
                    out.append(ids[i]); i += 1
            ids=out
        return ids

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
