#!/usr/bin/env python3
"""Audita um tokenizer BPE em diálogos PT-BR reservados, sem treinar ou adaptar o tokenizer."""
from __future__ import annotations

import argparse
import json
import re
import statistics
import sys
from pathlib import Path
from typing import Any

REPOSITORY_ROOT = Path(__file__).resolve().parents[1]
if str(REPOSITORY_ROOT) not in sys.path:
    sys.path.insert(0, str(REPOSITORY_ROOT))

from tokenizador_bpe import ByteBPETokenizer

WORD_PATTERN = re.compile(r"[^\W\d_]+(?:['’][^\W\d_]+)*", re.UNICODE)


def audit_tokenizer_holdout(
    tokenizer_path: str | Path,
    data_path: str | Path,
    split_name: str,
) -> dict[str, Any]:
    tokenizer = ByteBPETokenizer.load(tokenizer_path)
    if tokenizer.format_type != "byte-bpe-v2":
        raise ValueError("A auditoria exige Byte-BPE v2.")
    rows = []
    for line_number, line in enumerate(Path(data_path).read_text(encoding="utf-8").splitlines(), 1):
        if not line.strip():
            continue
        try:
            row = json.loads(line)
        except json.JSONDecodeError as exc:
            raise ValueError(f"Linha {line_number}: JSON inválido: {exc}") from exc
        if not isinstance(row, dict):
            raise ValueError(f"Linha {line_number}: cada conversa precisa ser objeto JSON.")
        rows.append(row)
    if not rows:
        raise ValueError("O holdout não contém conversas.")

    message_count = 0
    total_bytes = 0
    total_characters = 0
    total_tokens = 0
    round_trip_failures = 0
    word_piece_counts: list[int] = []
    accented_piece_counts: list[int] = []

    for row in rows:
        messages = row.get("messages")
        if not isinstance(messages, list):
            messages = [
                {"role": "user", "content": row.get("user", "")},
                {"role": "assistant", "content": row.get("assistant", "")},
            ]
        for message in messages:
            if not isinstance(message, dict):
                continue
            role = str(message.get("role", ""))
            if role not in {"user", "assistant"}:
                continue
            text = str(message.get("content", ""))
            if not text:
                continue
            message_count += 1
            raw_bytes = len(text.encode("utf-8"))
            ids = tokenizer.encode(text)
            total_bytes += raw_bytes
            total_characters += len(text)
            total_tokens += len(ids)
            if tokenizer.decode(ids) != text:
                round_trip_failures += 1
            for word in WORD_PATTERN.findall(text):
                pieces = len(tokenizer.encode(word))
                word_piece_counts.append(pieces)
                if any(ord(char) > 127 for char in word):
                    accented_piece_counts.append(pieces)

    if message_count == 0 or not word_piece_counts:
        raise ValueError("Não há mensagens ou palavras válidas no holdout.")

    one_piece_words = sum(count == 1 for count in word_piece_counts)
    one_piece_accented = sum(count == 1 for count in accented_piece_counts)
    return {
        "schema_version": 1,
        "status": "tokenizer_holdout_audited",
        "split": str(split_name),
        "conversations": len(rows),
        "messages": message_count,
        "tokenizer_type": tokenizer.format_type,
        "tokenizer_vocab_size": tokenizer.vocab_size,
        "utf8_bytes": total_bytes,
        "characters": total_characters,
        "tokens": total_tokens,
        "bytes_per_token": round(total_bytes / max(1, total_tokens), 6),
        "tokens_per_byte": round(total_tokens / max(1, total_bytes), 6),
        "words": len(word_piece_counts),
        "mean_tokens_per_word": round(statistics.mean(word_piece_counts), 6),
        "median_tokens_per_word": round(statistics.median(word_piece_counts), 6),
        "single_token_word_share": round(one_piece_words / len(word_piece_counts), 6),
        "accented_words": len(accented_piece_counts),
        "accented_word_mean_tokens": round(statistics.mean(accented_piece_counts), 6) if accented_piece_counts else None,
        "accented_word_single_token_share": round(one_piece_accented / len(accented_piece_counts), 6) if accented_piece_counts else None,
        "round_trip_failures": round_trip_failures,
        "round_trip_passed": round_trip_failures == 0,
        "used_for_training": False,
        "tokenizer_modified": False,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--tokenizer", required=True)
    parser.add_argument("--data", required=True)
    parser.add_argument("--split-name", required=True)
    parser.add_argument("--output", required=True)
    args = parser.parse_args()
    report = audit_tokenizer_holdout(args.tokenizer, args.data, args.split_name)
    output = Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
