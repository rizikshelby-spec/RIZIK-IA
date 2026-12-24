#!/usr/bin/env python3
"""Tokenizador BPE próprio em nível de bytes, compatível com JavaScript."""
from __future__ import annotations
import json
import operator
import numpy as np
from pathlib import Path

class ByteBPETokenizer:
    """BPE determinístico: 256 bytes-base + merges aprendidos no corpus de treino."""
    TYPE = "byte-bpe-v2"
    LEGACY_TYPE = "byte-bpe-v1"
    BASE_SIZE = 256

    def __init__(self, tokens=None, merges=None, format_type=None):
        self.tokens = [bytes([i]) for i in range(256)] if tokens is None else [bytes(x) for x in tokens]
        self.merges = [] if merges is None else [tuple(map(int, pair)) for pair in merges]
        self.format_type = format_type or self.TYPE
        if self.format_type not in (self.TYPE, self.LEGACY_TYPE):
            raise ValueError("Formato de tokenizer desconhecido.")
        if len(self.tokens) < 256 or any(len(self.tokens[i]) != 1 or self.tokens[i][0] != i for i in range(256)):
            raise ValueError("Vocabulário BPE precisa começar com os 256 bytes na ordem correta.")
        if len(self.tokens) != 256 + len(self.merges):
            raise ValueError("Vocabulário e lista de merges não combinam.")
        for rank, (a, b) in enumerate(self.merges):
            new_id = self.BASE_SIZE + rank
            if not (0 <= a < new_id and 0 <= b < new_id):
                raise ValueError(f"Merge BPE {rank} referencia token futuro ou inválido.")
            if self.tokens[new_id] != self.tokens[a] + self.tokens[b]:
                raise ValueError(f"Bytes do token BPE {new_id} não correspondem ao merge declarado.")
        if len(set(self.merges)) != len(self.merges):
            raise ValueError("Tokenizer BPE contém merges duplicados.")
        self.ranks = {(a,b): rank for rank,(a,b) in enumerate(self.merges)}
        self.merge_ids = {(a,b): 256+rank for rank,(a,b) in enumerate(self.merges)}
        self.eos_token_id = len(self.tokens) if self.format_type == self.TYPE else None

    @property
    def vocab_size(self):
        return len(self.tokens) + (1 if self.eos_token_id is not None else 0)

    @classmethod
    def train(cls, texts, vocab_size=2048, min_frequency=2):
        if vocab_size < 257:
            raise ValueError("vocab_size precisa reservar 256 bytes-base e um token EOS.")
        sequences = [
            np.frombuffer(str(text).encode("utf-8"), dtype=np.uint8).astype(np.int32)
            for text in texts if str(text)
        ]
        tokens = [bytes([i]) for i in range(256)]
        merges = []
        target = int(vocab_size) - 1

        while len(tokens) < target:
            current_size = len(tokens)
            pair_counts = np.zeros(current_size * current_size, dtype=np.int64)
            for seq in sequences:
                if len(seq) > 1:
                    pair_ids = seq[:-1] * current_size + seq[1:]
                    pair_counts += np.bincount(pair_ids, minlength=pair_counts.size)

            if pair_counts.size == 0:
                break
            frequency = int(pair_counts.max())
            if frequency < min_frequency:
                break

            # argmax escolhe o menor código em caso de empate; o código
            # a * current_size + b preserva a ordem lexicográfica (a, b).
            pair_code = int(pair_counts.argmax())
            pair = (pair_code // current_size, pair_code % current_size)
            a, b = pair
            new_id = len(tokens)
            tokens.append(tokens[a] + tokens[b])
            merges.append(pair)

            updated = []
            for seq in sequences:
                if len(seq) < 2:
                    updated.append(seq)
                    continue
                positions = np.flatnonzero((seq[:-1] == a) & (seq[1:] == b))
                if not len(positions):
                    updated.append(seq)
                    continue

                # Somente pares (a, a) podem se sobrepor. Reproduz a regra
                # anterior: selecionar ocorrências da esquerda para a direita.
                if a == b and len(positions) > 1:
                    run_starts = np.r_[0, np.flatnonzero(np.diff(positions) > 1) + 1]
                    run_ends = np.r_[run_starts[1:], len(positions)]
                    positions = np.concatenate([
                        positions[start:end:2]
                        for start, end in zip(run_starts, run_ends)
                    ])

                remove = np.zeros(len(seq), dtype=bool)
                remove[positions + 1] = True
                merged = seq[~remove].copy()
                merged[positions - np.arange(len(positions))] = new_id
                updated.append(merged)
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
                raise ValueError("Tokenizer legado não possui EOS; gere um novo modelo-base com byte-bpe-v2.")
            ids.append(self.eos_token_id)
        return ids

    def decode_bytes(self, ids):
        """Decode token IDs to bytes, stopping at EOS and rejecting invalid IDs.

        Silent ID filtering can hide corrupted checkpoints or generation bugs.
        The byte fallback remains lossless; UTF-8 validity is checked by decode().
        """
        output = bytearray()
        for raw_id in ids:
            if isinstance(raw_id, (bool, np.bool_)):
                raise ValueError("ID de token precisa ser um inteiro do vocabulário.")
            try:
                token_id = operator.index(raw_id)
            except TypeError as exc:
                raise ValueError("ID de token precisa ser um inteiro do vocabulário.") from exc

            if self.eos_token_id is not None and token_id == self.eos_token_id:
                break
            if token_id < 0 or token_id >= len(self.tokens):
                raise ValueError(f"ID de token fora do vocabulário: {token_id}.")
            output.extend(self.tokens[token_id])
        return bytes(output)

    def decode(self, ids):
        """Decode a complete UTF-8 sequence without silently replacing bytes."""
        return self.decode_bytes(ids).decode("utf-8", errors="strict")

    def save(self, path):
        payload={"type":self.format_type,"vocab_size":self.vocab_size,
                 "tokens":[list(token) for token in self.tokens],
                 "merges":[list(pair) for pair in self.merges]}
        if self.eos_token_id is not None:
            payload["eos_token_id"]=self.eos_token_id
        Path(path).write_text(json.dumps(payload,separators=(",",":")),encoding="utf-8")

    @classmethod
    def load(cls, path):
        obj=json.loads(Path(path).read_text(encoding="utf-8"))
        kind=obj.get("type")
        if kind not in (cls.TYPE,cls.LEGACY_TYPE):
            raise ValueError("Formato de tokenizer não suportado.")
        tok=cls(obj["tokens"],obj["merges"],kind)
        if kind==cls.TYPE:
            if obj.get("eos_token_id")!=tok.eos_token_id or obj.get("vocab_size")!=tok.vocab_size:
                raise ValueError("Metadados EOS/vocabulário inconsistentes.")
        elif obj.get("vocab_size")!=tok.vocab_size:
            raise ValueError("Metadados do tokenizer legado inconsistentes.")
        return tok
