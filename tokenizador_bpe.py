#!/usr/bin/env python3
"""Tokenizador BPE em bytes com EOS reservado e compatibilidade de leitura v1."""
from __future__ import annotations
import json
from collections import Counter
from pathlib import Path

class ByteBPETokenizer:
    TYPE = "byte-bpe-v2"
    LEGACY_TYPE = "byte-bpe-v1"
    BASE_SIZE = 256

    def __init__(self, tokens=None, merges=None, format_type=None):
        self.tokens = [bytes([i]) for i in range(256)] if tokens is None else [bytes(x) for x in tokens]
        self.merges = [] if merges is None else [tuple(map(int, pair)) for pair in merges]
        self.format_type = format_type or self.TYPE
        if len(self.tokens) < 256 or any(len(self.tokens[i]) != 1 or self.tokens[i][0] != i for i in range(256)):
            raise ValueError("Vocabulário BPE precisa começar com os 256 bytes na ordem correta.")
        self.ranks = {(a,b): rank for rank,(a,b) in enumerate(self.merges)}
        self.merge_ids = {(a,b): 256+rank for rank,(a,b) in enumerate(self.merges)}
        if len(self.tokens) != 256 + len(self.merges):
            raise ValueError("Vocabulário e lista de merges não combinam.")
        if self.format_type not in (self.TYPE, self.LEGACY_TYPE):
            raise ValueError("Formato de tokenizer desconhecido.")
        self.eos_token_id = 256 + len(self.merges) if self.format_type == self.TYPE else None

    @property
    def vocab_size(self):
        return len(self.tokens) + (1 if self.eos_token_id is not None else 0)

    @classmethod
    def train(cls, texts, vocab_size=1024, min_frequency=2):
        if vocab_size < 257:
            raise ValueError("vocab_size precisa reservar 256 bytes e um token EOS.")
        sequences = [list(str(text).encode("utf-8")) for text in texts if str(text)]
        tokens = [bytes([i]) for i in range(256)]
        merges = []
        target = int(vocab_size) - 1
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
            tokens.append(tokens[pair[0]] + tokens[pair[1]])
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
        return cls(tokens, merges, cls.TYPE)

    def encode(self, text, add_eos=False):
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
        if add_eos:
            if self.eos_token_id is None:
                raise ValueError("Tokenizer legado não possui token EOS; treine novamente com byte-bpe-v2.")
            ids.append(self.eos_token_id)
        return ids

    def decode_bytes(self, ids):
        return b"".join(self.tokens[int(i)] for i in ids if 0 <= int(i) < len(self.tokens))

    def decode(self, ids):
        return self.decode_bytes(ids).decode("utf-8", errors="replace")

    def save(self, path):
        if self.format_type != self.TYPE:
            raise ValueError("Não salve tokenizer legado como v2 sem retreinar o modelo.")
        payload={"type":self.TYPE,"vocab_size":self.vocab_size,"eos_token_id":self.eos_token_id,
                 "tokens":[list(token) for token in self.tokens],
                 "merges":[list(pair) for pair in self.merges]}
        Path(path).write_text(json.dumps(payload,separators=(",",":")),encoding="utf-8")

    @classmethod
    def load(cls, path):
        obj=json.loads(Path(path).read_text(encoding="utf-8"))
        kind=obj.get("type")
        if kind not in (cls.TYPE, cls.LEGACY_TYPE):
            raise ValueError("Formato de tokenizer não suportado.")
        tok=cls(obj["tokens"],obj["merges"],kind)
        if kind == cls.TYPE and (obj.get("eos_token_id") != tok.eos_token_id or obj.get("vocab_size") != tok.vocab_size):
            raise ValueError("Metadados EOS/vocabulário inconsistentes.")
        if kind == cls.LEGACY_TYPE and obj.get("vocab_size") != tok.vocab_size:
            raise ValueError("Metadados do tokenizer legado inconsistentes.")
        return tok
