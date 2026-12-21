#!/usr/bin/env python3
"""Audita o conjunto SFT da BACH: volume, diversidade, splits e máscara assistant-only."""
from __future__ import annotations

import argparse
import hashlib
import json
import statistics
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any

from treinar_conversas import (
    build_training_provenance,
    encode_conversation,
    load_conversations,
    split_conversations,
)
from tokenizador_bpe import ByteBPETokenizer
from validar_corpus import validate_conversation_corpus


FAMILY_FIELDS = ("origin", "authorship", "task", "structure")


def _normal(value: str) -> str:
    import unicodedata
    return " ".join(unicodedata.normalize("NFKC", str(value)).casefold().split())


def _percentiles(values: list[int]) -> dict[str, float | int | None]:
    if not values:
        return {"min": None, "median": None, "mean": None, "p90": None, "max": None}
    ordered = sorted(values)
    return {
        "min": ordered[0],
        "median": statistics.median(ordered),
        "mean": round(statistics.mean(ordered), 3),
        "p90": ordered[min(len(ordered) - 1, int(0.9 * (len(ordered) - 1)))],
        "max": ordered[-1],
    }


def _partition_summary(rows: list[dict[str, Any]], tokenizer=None, context: int = 220) -> dict[str, Any]:
    assistant_messages = [
        message["content"]
        for row in rows
        for message in row["messages"]
        if message["role"] == "assistant"
    ]
    user_messages = [
        message["content"]
        for row in rows
        for message in row["messages"]
        if message["role"] == "user"
    ]
    role_shapes = Counter(
        "→".join(message["role"] for message in row["messages"])
        for row in rows
    )
    category_counts = Counter(row["category"] for row in rows)
    source_counts = Counter(row["source_id"] for row in rows)
    family_counts = {
        field: len({_normal(row["families"][field]) for row in rows})
        for field in FAMILY_FIELDS
    }
    unique_questions = {
        _normal("\n".join(m["content"] for m in row["messages"] if m["role"] == "user"))
        for row in rows
    }
    unique_transcripts = {
        tuple((m["role"], _normal(m["content"])) for m in row["messages"])
        for row in rows
    }
    result: dict[str, Any] = {
        "conversations": len(rows),
        "messages": sum(len(row["messages"]) for row in rows),
        "user_turns": len(user_messages),
        "assistant_turns": len(assistant_messages),
        "empty_user_turns": sum(not value.strip() for value in user_messages),
        "empty_assistant_turns": sum(not value.strip() for value in assistant_messages),
        "unique_user_prompts": len(unique_questions),
        "duplicate_user_prompt_rows": len(rows) - len(unique_questions),
        "unique_transcripts": len(unique_transcripts),
        "duplicate_transcript_rows": len(rows) - len(unique_transcripts),
        "source_counts": dict(sorted(source_counts.items())),
        "category_counts": dict(sorted(category_counts.items())),
        "unique_families": family_counts,
        "message_role_shapes": dict(sorted(role_shapes.items())),
        "user_words": _percentiles([len(value.split()) for value in user_messages]),
        "assistant_words": _percentiles([len(value.split()) for value in assistant_messages]),
        "assistant_characters": _percentiles([len(value) for value in assistant_messages]),
    }
    if tokenizer is not None:
        expected_assistant_targets = 0
        actual_masked_targets = 0
        eos_targets = 0
        token_lengths: list[int] = []
        for row in rows:
            expected = 0
            for message in row["messages"]:
                if message["role"] == "assistant":
                    expected += len(tokenizer.encode(message["content"] + "\n"))
                    if tokenizer.eos_token_id is not None:
                        expected += 1
            windows = encode_conversation(row, tokenizer, context)
            actual = sum(sum(mask) for _, _, mask in windows)
            eos_count = sum(
                1
                for _, targets, mask in windows
                for token_id, enabled in zip(targets, mask)
                if enabled and tokenizer.eos_token_id is not None
                and int(token_id) == int(tokenizer.eos_token_id)
            )
            if actual != expected:
                raise ValueError(
                    "Máscara SFT não cobre exatamente todos os tokens assistant: "
                    f"esperado={expected}, mask={actual}, source_id={row['source_id']}."
                )
            expected_assistant_targets += expected
            actual_masked_targets += actual
            eos_targets += eos_count
            token_lengths.append(expected)
        if expected_assistant_targets != actual_masked_targets:
            raise AssertionError("Contagem global da máscara diverge dos alvos assistant esperados.")
        result["assistant_target_tokens"] = expected_assistant_targets
        result["assistant_target_tokens_masked"] = actual_masked_targets
        result["assistant_eos_targets"] = eos_targets
        result["assistant_target_tokens_per_conversation"] = _percentiles(token_lengths)
        result["assistant_mask_coverage"] = (
            actual_masked_targets / expected_assistant_targets
            if expected_assistant_targets else 0.0
        )
    return result


def audit_rows(
    rows: list[dict[str, Any]],
    *,
    tokenizer=None,
    context: int = 220,
    seed: int = 20261221,
    raw_row_count: int | None = None,
) -> dict[str, Any]:
    if not rows:
        raise ValueError("O conjunto conversacional está vazio.")
    if context < 2:
        raise ValueError("context precisa ser pelo menos 2.")
    outer_train, outer_validation, outer_test = split_conversations(rows, seed)
    inner_train, inner_validation, inner_test = split_conversations(outer_train, seed)

    def overlap(a, b, field):
        left = {_normal(row["families"][field]) for row in a}
        right = {_normal(row["families"][field]) for row in b}
        return sorted(left.intersection(right))

    outer_overlaps = {
        field: {
            "train_validation": overlap(outer_train, outer_validation, field),
            "train_test": overlap(outer_train, outer_test, field),
            "validation_test": overlap(outer_validation, outer_test, field),
        }
        for field in FAMILY_FIELDS
    }
    inner_overlaps = {
        field: {
            "train_validation": overlap(inner_train, inner_validation, field),
            "train_test": overlap(inner_train, inner_test, field),
            "validation_test": overlap(inner_validation, inner_test, field),
        }
        for field in FAMILY_FIELDS
    }
    all_overlaps = [
        values
        for group in (outer_overlaps, inner_overlaps)
        for by_pair in group.values()
        for values in by_pair.values()
    ]
    role_errors = []
    for index, row in enumerate(rows):
        roles = [message["role"] for message in row["messages"]]
        expected = ["user" if position % 2 == 0 else "assistant" for position in range(len(roles))]
        if roles != expected:
            role_errors.append({"row": index, "roles": roles})

    raw_count = len(rows) if raw_row_count is None else int(raw_row_count)
    summary = {
        "schema_version": 1,
        "status": "verified_sft_dataset_audit",
        "seed": seed,
        "context": context,
        "input_conversations_after_dedup": len(rows),
        "raw_jsonl_rows": raw_count,
        "exact_rows_removed_by_loader": max(0, raw_count - len(rows)),
        "whole_conversation_role_sequence_errors": role_errors,
        "overall": _partition_summary(rows, tokenizer, context),
        "outer_split": {
            "train_for_sft": _partition_summary(outer_train, tokenizer, context),
            "external_validation_holdout": _partition_summary(outer_validation, tokenizer, context),
            "external_test_holdout": _partition_summary(outer_test, tokenizer, context),
            "family_overlap": outer_overlaps,
        },
        "actual_sft_split": {
            "train": _partition_summary(inner_train, tokenizer, context),
            "validation": _partition_summary(inner_validation, tokenizer, context),
            "test": _partition_summary(inner_test, tokenizer, context),
            "family_overlap": inner_overlaps,
        },
        "training_started": False,
        "weights_modified": False,
        "publication_approved": False,
    }
    summary["checks"] = {
        "no_empty_assistant_turns": summary["overall"]["empty_assistant_turns"] == 0,
        "valid_alternating_user_assistant_turns": not role_errors,
        "whole_work_family_isolation": not any(all_overlaps),
        "assistant_only_mask_covers_all_targets": (
            tokenizer is None
            or summary["actual_sft_split"]["train"]["assistant_mask_coverage"] == 1.0
        ),
        "at_least_three_categories_in_sft_train": (
            len(summary["actual_sft_split"]["train"]["category_counts"]) >= 3
        ),
    }
    summary["checks"]["passed"] = all(summary["checks"].values())
    return summary


def audit_dataset(
    data_path: str | Path,
    tokenizer_path: str | Path | None = None,
    *,
    seed: int = 20261221,
    context: int = 220,
) -> dict[str, Any]:
    data = Path(data_path)
    manifest = data.parent / "fontes.json"
    if not data.is_file() or not manifest.is_file():
        raise FileNotFoundError("Conjunto SFT exige conversas.jsonl e fontes.json na mesma pasta.")
    validation = validate_conversation_corpus(data, manifest)
    provenance = build_training_provenance(data)
    raw_rows = [line for line in data.read_text(encoding="utf-8").splitlines() if line.strip()]
    rows = load_conversations(data)
    tokenizer = ByteBPETokenizer.load(tokenizer_path) if tokenizer_path else None
    report = audit_rows(
        rows,
        tokenizer=tokenizer,
        context=context,
        seed=seed,
        raw_row_count=len(raw_rows),
    )
    report["dataset_sha256"] = provenance["dataset_sha256"]
    report["source_manifest_sha256"] = provenance["source_manifest_sha256"]
    report["training_source_ids"] = provenance["training_source_ids"]
    report["source_validation"] = {
        "status": "passed",
        "records": validation.get("records") if isinstance(validation, dict) else None,
    }
    if tokenizer_path:
        report["tokenizer_sha256"] = hashlib.sha256(Path(tokenizer_path).read_bytes()).hexdigest()
        report["tokenizer_type"] = tokenizer.format_type
        report["vocab_size"] = tokenizer.vocab_size
    return report


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data", required=True, help="Caminho para conversas.jsonl.")
    parser.add_argument("--tokenizer", default=None, help="Tokenizer BPE v2 da base SFT.")
    parser.add_argument("--context", type=int, default=220)
    parser.add_argument("--seed", type=int, default=20261221)
    parser.add_argument("--output", default=None, help="JSON de auditoria; se omitido, imprime no stdout.")
    args = parser.parse_args()
    report = audit_dataset(args.data, args.tokenizer, seed=args.seed, context=args.context)
    payload = json.dumps(report, ensure_ascii=False, indent=2) + "\n"
    if args.output:
        target = Path(args.output)
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(payload, encoding="utf-8")
    print(payload, end="")


if __name__ == "__main__":
    main()
