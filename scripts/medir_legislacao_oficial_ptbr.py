#!/usr/bin/env python3
"""Measure exact BPE tokens for the isolated official-legislation corpus.

The tokenizer is trained only on the train split. Documents are encoded
independently with one EOS each, exactly like motor_generativo.py.
This is a read-only measurement and never starts model training.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import math
from pathlib import Path
from typing import Any
import sys

REPOSITORY_ROOT = Path(__file__).resolve().parents[1]
if str(REPOSITORY_ROOT) not in sys.path:
    sys.path.insert(0, str(REPOSITORY_ROOT))

from tokenizador_bpe import ByteBPETokenizer
from validar_corpus import validate_text_corpus
from scripts.medir_orcamento_tokens_bach import count_bpe_tokens_fast


def sha256_bytes(payload: bytes) -> str:
    return hashlib.sha256(payload).hexdigest()


def measure_corpus(
    data_dir: str | Path,
    manifest_path: str | Path,
    *,
    parameter_count: int = 2_215_296,
    vocab_size: int = 2048,
    reference_tokens_per_parameter: float = 20.0,
    output_path: str | Path | None = None,
) -> dict[str, Any]:
    root = Path(data_dir)
    manifest_file = Path(manifest_path)
    validation = validate_text_corpus(root, manifest_file)
    manifest_bytes = manifest_file.read_bytes()
    manifest = json.loads(manifest_bytes.decode("utf-8"))
    documents = manifest.get("documents")
    if not isinstance(documents, list) or not documents:
        raise ValueError("Manifesto oficial sem documentos.")

    parameter_count = int(parameter_count)
    if parameter_count <= 0:
        raise ValueError("parameter_count precisa ser positivo.")
    reference = float(reference_tokens_per_parameter)
    if not math.isfinite(reference) or reference <= 0:
        raise ValueError("reference_tokens_per_parameter precisa ser finito e positivo.")

    splits: dict[str, list[tuple[dict, str, bytes]]] = {
        "train": [], "validation": [], "test": []
    }
    for item in documents:
        split = str(item.get("split", ""))
        if split not in splits:
            raise ValueError(f"Split inválido em documento: {split!r}")
        path = root / str(item.get("path", ""))
        raw = path.read_bytes()
        text = raw.decode("utf-8", errors="strict").strip()
        if sha256_bytes(raw) != str(item.get("sha256", "")).lower():
            raise ValueError(f"Hash mudou durante medição: {path.name}")
        if len(text) < 500:
            raise ValueError(f"Documento curto demais: {path.name}")
        splits[split].append((item, text, raw))

    counts = {key: len(value) for key, value in splits.items()}
    if counts["train"] < 3 or counts["validation"] < 1 or counts["test"] < 1:
        raise ValueError(f"Splits oficiais insuficientes para medição: {counts}")

    # No validation/test content is used to learn BPE merges.
    tokenizer = ByteBPETokenizer.train(
        [text for _, text, _ in splits["train"]],
        vocab_size=vocab_size,
    )
    if tokenizer.format_type != "byte-bpe-v2" or tokenizer.eos_token_id is None:
        raise ValueError("A medição exige Byte-BPE v2 com EOS.")

    split_metrics = {}
    document_metrics = []
    for split, rows in splits.items():
        token_total = 0
        byte_total = 0
        char_total = 0
        for item, text, raw in rows:
            tokens = count_bpe_tokens_fast(text, tokenizer)
            token_total += tokens
            byte_total += len(text.encode("utf-8"))
            char_total += len(text)
            document_metrics.append({
                "document_id": item["source_id"],
                "path": item["path"],
                "act_split": split,
                "characters": len(text),
                "training_bytes": len(text.encode("utf-8")),
                "source_file_bytes": len(raw),
                "tokens_including_eos": tokens,
                "sha256": sha256_bytes(raw),
            })
        split_metrics[split] = {
            "documents": len(rows),
            "characters": char_total,
            "bytes": byte_total,
            "tokens_including_eos": token_total,
        }

    train_tokens = split_metrics["train"]["tokens_including_eos"]
    required = math.ceil(parameter_count * reference)
    report = {
        "schema_version": 1,
        "status": "measured_pretraining_text_candidate",
        "corpus_id": manifest.get("corpus_id", manifest.get("corpus")),
        "source_manifest_sha256": sha256_bytes(manifest_bytes),
        "source_validation": validation,
        "tokenizer": {
            "type": tokenizer.format_type,
            "vocab_size": tokenizer.vocab_size,
            "eos_token_id": tokenizer.eos_token_id,
            "merges": len(tokenizer.merges),
        },
        "parameter_count_reference": parameter_count,
        "splits": split_metrics,
        "train_tokens_per_parameter": round(train_tokens / parameter_count, 8),
        "reference_tokens_per_parameter": reference,
        "reference_train_tokens": required,
        "train_corpus_fraction_of_reference": round(train_tokens / required, 8),
        "meets_reference": train_tokens >= required,
        "documents": document_metrics,
        "excluded_acts": manifest.get("excluded_acts", []),
        "training_started": False,
        "active_corpus_modified": False,
        "checkpoint_modified": False,
        "note": (
            "Contagem exata BPE v2 com merges aprendidos apenas no split train, "
            "cada documento codificado separadamente e um EOS por documento. "
            "O corpus reúne fontes longas autorizadas; esse valor não mede qualidade conversacional."
        ),
    }
    if output_path is not None:
        target = Path(output_path)
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(
            json.dumps(report, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )
    return report


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data-dir", required=True)
    parser.add_argument("--manifest", required=True)
    parser.add_argument("--parameters", type=int, default=2_215_296)
    parser.add_argument("--vocab-size", type=int, default=2048)
    parser.add_argument("--output", default="artifacts/legislacao-oficial/token-budget.json")
    args = parser.parse_args()
    report = measure_corpus(
        args.data_dir,
        args.manifest,
        parameter_count=args.parameters,
        vocab_size=args.vocab_size,
        output_path=args.output,
    )
    print(json.dumps({
        key: report[key] for key in (
            "status", "tokenizer", "splits", "train_tokens_per_parameter",
            "reference_train_tokens", "train_corpus_fraction_of_reference",
            "meets_reference", "training_started", "active_corpus_modified",
            "checkpoint_modified", "excluded_acts",
        )
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
