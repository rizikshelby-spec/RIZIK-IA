#!/usr/bin/env python3
"""Measure a candidate corpus with the same BPE recipe used by motor_generativo.py.

The tokenizer is learned from train documents only. Each document is encoded
independently with one EOS token, exactly as the pretraining motor does.
This script is read-only with respect to source texts and model checkpoints.
"""
from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path
from typing import Any

from tokenizador_bpe import ByteBPETokenizer


def sha256_bytes(value: bytes) -> str:
    return hashlib.sha256(value).hexdigest()


def measure_candidate(
    data_dir: str | Path,
    *,
    vocab_size: int,
    target_parameters: int,
    output_path: str | Path | None = None,
) -> dict[str, Any]:
    root = Path(data_dir).resolve()
    manifest_path = root / "fontes.json"
    if not manifest_path.is_file():
        raise FileNotFoundError(f"Manifesto ausente: {manifest_path}")
    manifest_raw = manifest_path.read_bytes()
    manifest = json.loads(manifest_raw.decode("utf-8"))
    documents = manifest.get("documents")
    if not isinstance(documents, list) or not documents:
        raise ValueError("Manifesto precisa conter documentos.")

    if vocab_size < 257:
        raise ValueError("vocab_size precisa comportar os bytes e o token EOS.")
    if target_parameters <= 0:
        raise ValueError("target_parameters precisa ser positivo.")

    splits: dict[str, list[tuple[dict[str, Any], str, bytes]]] = {
        "train": [], "validation": [], "test": []
    }
    seen_paths: set[str] = set()
    seen_ids: set[str] = set()

    for item in documents:
        if not isinstance(item, dict):
            raise ValueError("Cada documento precisa ser um objeto.")
        path_value = str(item.get("path", "")).strip()
        source_id = str(item.get("source_id", "")).strip()
        split = str(item.get("split", "")).strip()
        if not path_value or path_value in seen_paths:
            raise ValueError(f"Caminho ausente ou duplicado: {path_value!r}")
        if not source_id or source_id in seen_ids:
            raise ValueError(f"source_id ausente ou duplicado: {source_id!r}")
        if split not in splits:
            raise ValueError(f"Split inválido: {split!r}")
        path = (root / path_value).resolve()
        if root not in path.parents or not path.is_file():
            raise FileNotFoundError(f"Documento ausente ou fora do corpus: {path_value}")
        raw = path.read_bytes()
        text = raw.decode("utf-8", errors="strict").strip()
        actual_hash = sha256_bytes(raw)
        if actual_hash != str(item.get("sha256", "")).lower():
            raise ValueError(f"SHA-256 divergente: {path_value}")
        seen_paths.add(path_value)
        seen_ids.add(source_id)
        splits[split].append((item, text, raw))

    if any(not splits[name] for name in splits):
        raise ValueError("Train, validation e test precisam conter documentos.")

    actual_texts = {str(path.relative_to(root)) for path in root.rglob("*.txt")}
    if actual_texts != seen_paths:
        raise ValueError(
            "Manifesto/arquivos divergem: "
            f"sem origem={sorted(actual_texts - seen_paths)}, "
            f"ausentes={sorted(seen_paths - actual_texts)}"
        )

    # Identical to motor_generativo.py: tokenizer learns only from joined train text.
    train_text = "\n\n".join(text for _, text, _ in splits["train"])
    tokenizer = ByteBPETokenizer.train([train_text], vocab_size=vocab_size)
    if tokenizer.format_type != "byte-bpe-v2" or tokenizer.eos_token_id is None:
        raise ValueError("A medição exige Byte-BPE v2 com EOS explícito.")
    if tokenizer.vocab_size != vocab_size:
        raise ValueError(
            f"Tokenizer produziu vocabulário {tokenizer.vocab_size}; esperado {vocab_size}."
        )

    split_metrics: dict[str, dict[str, Any]] = {}
    for split, rows in splits.items():
        token_count = sum(
            len(tokenizer.encode(text, add_eos=True))
            for _, text, _ in rows
        )
        split_metrics[split] = {
            "documents": len(rows),
            "characters": sum(len(text) for _, text, _ in rows),
            "bytes": sum(len(text.encode("utf-8")) for _, text, _ in rows),
            "tokens_including_eos": token_count,
            "document_ids": [str(item["source_id"]) for item, _, _ in rows],
        }

    train_tokens = int(split_metrics["train"]["tokens_including_eos"])
    ratio = train_tokens / target_parameters
    report = {
        "schema_version": 1,
        "status": "measured_pretraining_candidate",
        "source_manifest_sha256": sha256_bytes(manifest_raw),
        "tokenizer": {
            "type": tokenizer.format_type,
            "vocab_size": tokenizer.vocab_size,
            "eos_token_id": tokenizer.eos_token_id,
            "merges": len(tokenizer.merges),
        },
        "target_parameters": target_parameters,
        "splits": split_metrics,
        "train_tokens_per_parameter": round(ratio, 8),
        "weights_modified": False,
        "training_started": False,
        "sft_started": False,
        "checkpoints_modified": False,
        "method": (
            "Same recipe as motor_generativo.py: split is explicit, tokenizer learns "
            "only from train documents joined with two newlines, each document is "
            "encoded independently after strip(), and one EOS is appended per document."
        ),
    }
    if output_path is not None:
        output = Path(output_path)
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text(
            json.dumps(report, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )
    return report


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data-dir", required=True)
    parser.add_argument("--vocab-size", type=int, default=2048)
    parser.add_argument("--target-parameters", type=int, required=True)
    parser.add_argument("--output", required=True)
    args = parser.parse_args()
    report = measure_candidate(
        args.data_dir,
        vocab_size=args.vocab_size,
        target_parameters=args.target_parameters,
        output_path=args.output,
    )
    print(json.dumps({
        "status": report["status"],
        "target_parameters": report["target_parameters"],
        "train_tokens": report["splits"]["train"]["tokens_including_eos"],
        "train_tokens_per_parameter": report["train_tokens_per_parameter"],
        "training_started": report["training_started"],
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
