#!/usr/bin/env python3
"""Measure the exact BPE token budget of an already-trained BACH checkpoint.

This is a read-only diagnostic: it never changes weights, tokenizer, corpus, or approval state.
It reconstructs the pinned source corpus, verifies every document hash, and counts each
document exactly as motor_generativo.py did (encode document independently and append EOS).
"""
from __future__ import annotations

import argparse
import hashlib
import json
import math
import sys
from pathlib import Path
from typing import Any

import numpy as np

REPOSITORY_ROOT = Path(__file__).resolve().parents[1]
if str(REPOSITORY_ROOT) not in sys.path:
    sys.path.insert(0, str(REPOSITORY_ROOT))

from tokenizador_bpe import ByteBPETokenizer


def sha256_bytes(payload: bytes) -> str:
    return hashlib.sha256(payload).hexdigest()


def sha256_file(path: Path) -> str:
    return sha256_bytes(path.read_bytes())


def count_bpe_tokens_fast(text: str, tokenizer: ByteBPETokenizer) -> int:
    """Count exact BPE tokens using vectorized rank-ordered merges.

    This follows the tokenizer's left-to-right overlap rule but avoids its
    Python-level repeated pair scan on multi-million-byte documents.
    """
    ids = np.frombuffer(str(text).encode("utf-8"), dtype=np.uint8).astype(np.int32)
    if not len(ids):
        return 1 if tokenizer.eos_token_id is not None else 0

    for rank, (a, b) in enumerate(tokenizer.merges):
        if len(ids) < 2:
            break
        positions = np.flatnonzero((ids[:-1] == a) & (ids[1:] == b))
        if not len(positions):
            continue
        if a == b and len(positions) > 1:
            run_starts = np.r_[0, np.flatnonzero(np.diff(positions) > 1) + 1]
            run_ends = np.r_[run_starts[1:], len(positions)]
            positions = np.concatenate([
                positions[start:end:2]
                for start, end in zip(run_starts, run_ends)
            ])
        remove = np.zeros(len(ids), dtype=bool)
        remove[positions + 1] = True
        merged = ids[~remove].copy()
        merged[positions - np.arange(len(positions))] = 256 + rank
        ids = merged

    return int(len(ids)) + (1 if tokenizer.eos_token_id is not None else 0)


def measure_token_budget(
    data_dir: str | Path,
    tokenizer_path: str | Path,
    base_manifest_path: str | Path,
    output_path: str | Path,
    *,
    pretraining_run_id: int,
    optimizer_steps: int,
    batch_size: int,
    context: int,
    reference_tokens_per_parameter: float = 20.0,
) -> dict[str, Any]:
    root = Path(data_dir)
    tokenizer_file = Path(tokenizer_path)
    base_file = Path(base_manifest_path)
    provenance_file = root / "fontes.json"

    if not provenance_file.is_file() or not tokenizer_file.is_file() or not base_file.is_file():
        raise FileNotFoundError("Corpus, tokenizer ou manifesto-base ausente.")
    if min(pretraining_run_id, optimizer_steps, batch_size, context) <= 0:
        raise ValueError("Run ID, passos, batch e contexto precisam ser positivos.")
    reference = float(reference_tokens_per_parameter)
    if not math.isfinite(reference) or reference <= 0:
        raise ValueError("A referência tokens/parâmetro precisa ser positiva e finita.")

    base = json.loads(base_file.read_text(encoding="utf-8"))
    source_manifest_raw = provenance_file.read_bytes()
    source_manifest = json.loads(source_manifest_raw.decode("utf-8"))
    source_sha = sha256_bytes(source_manifest_raw)
    if base.get("split_manifest_sha256") != source_sha:
        raise ValueError("O manifesto reconstruído não corresponde ao manifesto usado pelo checkpoint.")
    tokenizer_sha = sha256_file(tokenizer_file)
    if base.get("tokenizer_sha256") and base["tokenizer_sha256"] != tokenizer_sha:
        raise ValueError("O tokenizer reconstruído não corresponde ao hash preservado no checkpoint.")

    tokenizer = ByteBPETokenizer.load(tokenizer_file)
    if tokenizer.format_type != "byte-bpe-v2" or tokenizer.eos_token_id is None:
        raise ValueError("A medição exige Byte-BPE v2 com token EOS.")
    if tokenizer.vocab_size != int(base["vocab_size"]):
        raise ValueError("Vocabulário do tokenizer não corresponde ao checkpoint.")
    if int(base["context"]) != int(context):
        raise ValueError("Contexto de medição não corresponde ao contexto do checkpoint.")

    documents = source_manifest.get("documents")
    if not isinstance(documents, list) or not documents:
        raise ValueError("Manifesto de fontes sem documentos.")
    token_counts = {"train": 0, "validation": 0, "test": 0}
    source_file_byte_counts = {"train": 0, "validation": 0, "test": 0}
    char_counts = {"train": 0, "validation": 0, "test": 0}
    split_texts = {"train": [], "validation": [], "test": []}
    split_counts = {"train": 0, "validation": 0, "test": 0}
    document_report = []

    for item in documents:
        if not isinstance(item, dict):
            raise ValueError("Manifesto contém registro de documento inválido.")
        split = str(item.get("split", ""))
        if split not in token_counts:
            raise ValueError(f"Documento com split inválido: {split!r}.")
        path = root / str(item.get("path", ""))
        if not path.is_file():
            raise FileNotFoundError(f"Documento do manifesto ausente: {path}")
        raw = path.read_bytes()
        if sha256_bytes(raw) != str(item.get("sha256", "")).lower():
            raise ValueError(f"SHA-256 divergente no documento: {path.name}")
        # motor_generativo.py load_docs(...).read_text(...).strip() before
        # encoding each work independently and appending its EOS token.
        text = raw.decode("utf-8", errors="strict").strip()
        token_count = count_bpe_tokens_fast(text, tokenizer)
        token_counts[split] += token_count
        source_file_byte_counts[split] += len(raw)
        split_texts[split].append(text)
        char_counts[split] += len(text)
        split_counts[split] += 1
        document_report.append({
            "path": str(item["path"]),
            "source_id": item.get("source_id"),
            "split": split,
            "source_file_bytes": len(raw),
            "training_text_bytes": len(text.encode("utf-8")),
            "training_text_characters": len(text),
            "tokens_including_eos": token_count,
            "sha256": sha256_bytes(raw),
        })

    expected_splits = {
        "train": int(base["train_documents"]),
        "validation": int(base["validation_documents"]),
        "test": int(base["test_documents"]),
    }
    if split_counts != expected_splits:
        raise ValueError(f"Divisão de documentos mudou: expected={expected_splits}, received={split_counts}.")
    for split in token_counts:
        manifest_key = f"{split}_document_paths"
        expected_names = {Path(path).name for path in base.get(manifest_key, [])}
        actual_names = {
            Path(str(item["path"])).name for item in documents if item.get("split") == split
        }
        if expected_names and expected_names != actual_names:
            raise ValueError(f"Os documentos do split {split} diferem do checkpoint.")

    # motor_generativo.py computes byte/character totals from the joined
    # stripped documents, with exactly two newline characters between works.
    byte_counts = {
        split: len("\\n\\n".join(split_texts[split]).encode("utf-8"))
        for split in split_texts
    }
    joined_char_counts = {
        split: len("\\n\\n".join(split_texts[split]))
        for split in split_texts
    }
    for split in token_counts:
        if byte_counts[split] != int(base[f"{split}_bytes"]):
            raise ValueError(
                f"Bytes do fluxo de treinamento divergem para {split}: "
                f"expected={base[f'{split}_bytes']}, received={byte_counts[split]}."
            )

    parameters = int(base["parameters"])
    unique_train_tokens = token_counts["train"]
    reference_train_tokens = math.ceil(parameters * reference)
    nominal_exposures = optimizer_steps * batch_size * context
    report = {
        "schema_version": 1,
        "status": "measured_exact_existing_checkpoint",
        "pretraining_run_id": int(pretraining_run_id),
        "checkpoint_parameters": parameters,
        "architecture": base.get("architecture"),
        "tokenizer_type": tokenizer.format_type,
        "tokenizer_vocab_size": tokenizer.vocab_size,
        "tokenizer_eos_id": tokenizer.eos_token_id,
        "tokenizer_sha256": tokenizer_sha,
        "source_manifest_sha256": source_sha,
        "document_count": len(documents),
        "split_document_counts": split_counts,
        "split_bytes": byte_counts,
        "source_file_bytes": source_file_byte_counts,
        "split_characters": joined_char_counts,
        "sum_of_stripped_document_characters": char_counts,
        "split_tokens_including_eos": token_counts,
        "train_tokens_per_parameter": round(unique_train_tokens / parameters, 8),
        "reference_tokens_per_parameter": reference,
        "reference_train_tokens": reference_train_tokens,
        "train_corpus_fraction_of_reference": round(unique_train_tokens / reference_train_tokens, 8),
        "reference_is_diagnostic_only": True,
        "optimizer_steps_from_original_run": int(optimizer_steps),
        "batch_size_from_original_run": int(batch_size),
        "context": int(context),
        "nominal_training_token_exposures": nominal_exposures,
        "nominal_exposures_per_parameter": round(nominal_exposures / parameters, 8),
        "nominal_exposures_divided_by_unique_train_tokens": round(
            nominal_exposures / max(1, unique_train_tokens), 8
        ),
        "tokenization_method": "Mirror motor_generativo.py exactly: read each document as UTF-8, strip outer whitespace, encode each work independently and append one EOS; joined-stream byte counts include two newline separators between works.",
        "scaling_note": (
            "20 tokens/parameter is a Chinchilla-inspired diagnostic reference from much larger models, "
            "not a universal quality threshold or approval gate for this small BACH model."
        ),
        "documents": document_report,
        "weights_modified": False,
        "training_started": False,
    }
    target = Path(output_path)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return report


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data-dir", required=True)
    parser.add_argument("--tokenizer", required=True)
    parser.add_argument("--base-manifest", required=True)
    parser.add_argument("--output", default="artifacts/token-budget.json")
    parser.add_argument("--pretraining-run-id", type=int, required=True)
    parser.add_argument("--optimizer-steps", type=int, required=True)
    parser.add_argument("--batch-size", type=int, required=True)
    parser.add_argument("--context", type=int, required=True)
    args = parser.parse_args()
    report = measure_token_budget(
        args.data_dir, args.tokenizer, args.base_manifest, args.output,
        pretraining_run_id=args.pretraining_run_id,
        optimizer_steps=args.optimizer_steps,
        batch_size=args.batch_size,
        context=args.context,
    )
    print(json.dumps({
        key: report[key] for key in (
            "status", "pretraining_run_id", "checkpoint_parameters",
            "split_document_counts", "split_bytes", "split_tokens_including_eos",
            "train_tokens_per_parameter", "reference_train_tokens",
            "train_corpus_fraction_of_reference", "nominal_training_token_exposures",
            "nominal_exposures_divided_by_unique_train_tokens",
            "weights_modified", "training_started",
        )
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
