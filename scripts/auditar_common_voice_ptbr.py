#!/usr/bin/env python3
"""Audita e prepara somente texto PT-BR do Common Voice Scripted Speech v28.

O script NÃO baixa dados, não processa áudio, não exporta identificadores de falantes
e não autoriza treinamento. A saída é um candidato local em quarentena; não deve
ser enviado ao GitHub, publicado ou compartilhado como espelho do Common Voice.
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import json
import re
import unicodedata
from collections import Counter
from pathlib import Path
from typing import Any

RELEASE = "cv-corpus-28.0-2026-12-04"
SOURCE_ID = "COMMON-VOICE-SCRIPTED-28-PT-BR"
LOCALE = "pt"
VARIANT = "pt-BR"
SPLIT_FILES = {"train": "train.tsv", "validation": "dev.tsv", "test": "test.tsv"}
CLIP_FIELDS = {"sentence_id", "sentence", "variant", "locale", "up_votes", "down_votes"}
TEXT_FIELDS = {"sentence_id", "sentence", "variant", "source", "sentence_domain"}

EMAIL_RE = re.compile(r"(?<![\w.+-])[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}(?![\w.-])")
CPF_RE = re.compile(r"(?<!\d)\d{3}[.]?\d{3}[.]?\d{3}[- ]?\d{2}(?!\d)")
CNPJ_RE = re.compile(r"(?<!\d)\d{2}[.]?\d{3}[.]?\d{3}[/ ]?\d{4}[- ]?\d{2}(?!\d)")
PHONE_RE = re.compile(r"(?<!\d)(?:\+55\s?)?\(?\d{2}\)?\s?9?\d{4}[- ]\d{4}(?!\d)")


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def normalize_text(value: str) -> str:
    return " ".join(unicodedata.normalize("NFKC", value).casefold().split())


def personal_data_flags(value: str) -> list[str]:
    flags = []
    for label, pattern in (
        ("possible_email", EMAIL_RE),
        ("possible_cpf", CPF_RE),
        ("possible_cnpj", CNPJ_RE),
        ("possible_phone", PHONE_RE),
    ):
        if pattern.search(value):
            flags.append(label)
    return flags


def read_tsv(path: Path, required_fields: set[str]):
    if not path.is_file():
        raise FileNotFoundError(f"Arquivo obrigatório ausente: {path.name}")
    with path.open("r", encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle, delimiter="\t")
        actual = set(reader.fieldnames or [])
        missing = sorted(required_fields - actual)
        if missing:
            raise ValueError(f"{path.name}: colunas obrigatórias ausentes: {missing}")
        for row_number, row in enumerate(reader, start=2):
            yield row_number, row


def prepare_candidate(
    input_dir: str | Path,
    output_dir: str | Path,
    *,
    dataset_card_url: str,
) -> dict[str, Any]:
    root = Path(input_dir).resolve()
    output = Path(output_dir).resolve()
    from urllib.parse import urlparse
    card = urlparse(dataset_card_url)
    if (
        card.scheme != "https"
        or card.hostname != "mozilladatacollective.com"
        or not card.path.startswith("/datasets/")
    ):
        raise ValueError("Informe a URL HTTPS do cartão exato em mozilladatacollective.com/datasets/...")
    if not root.is_dir():
        raise FileNotFoundError(f"Diretório de entrada ausente: {root}")
    if root == output or root in output.parents or output in root.parents:
        raise ValueError("A saída precisa ficar fora do diretório original do Common Voice.")
    if output.exists() and any(output.iterdir()):
        raise FileExistsError(f"{output} já contém arquivos; use um novo diretório.")
    if not (root / "reported.tsv").is_file():
        raise FileNotFoundError("reported.tsv é obrigatório para excluir sentenças sinalizadas.")

    stats: dict[str, Any] = {
        "release": RELEASE,
        "locale": LOCALE,
        "target_variant": VARIANT,
        "clip_rows_seen": {},
        "target_variant_clip_rows": {},
        "reported_sentence_ids": 0,
        "validated_text_rows_seen": 0,
        "accepted_unique_sentences": {},
        "input_file_sha256": {},
        "rejected_by_reason": Counter(),
        "duplicate_text_removed": Counter(),
        "source_missing": Counter(),
        "input_file_sha256": {},
    }

    reported_ids = set()
    for _, row in read_tsv(root / "reported.tsv", {"sentence_id"}):
        sid = str(row.get("sentence_id", "")).strip()
        if sid:
            reported_ids.add(sid)
    stats["reported_sentence_ids"] = len(reported_ids)

    split_by_sentence: dict[str, str] = {}
    split_clip_rows = Counter()
    split_target_rows = Counter()
    split_file_hashes = {}
    seen_clip_sentence_ids: dict[str, str] = {}
    for split, filename in SPLIT_FILES.items():
        path = root / filename
        split_file_hashes[filename] = sha256_file(path)
        for line_number, row in read_tsv(path, CLIP_FIELDS):
            split_clip_rows[split] += 1
            if str(row.get("locale", "")).strip() != LOCALE:
                continue
            if str(row.get("variant", "")).strip() != VARIANT:
                continue
            split_target_rows[split] += 1
            sid = str(row.get("sentence_id", "")).strip()
            if not sid:
                stats["rejected_by_reason"]["missing_sentence_id"] += 1
                continue
            previous_split = seen_clip_sentence_ids.get(sid)
            if previous_split is not None:
                raise ValueError(
                    f"sentence_id duplicado em mais de um split nos TSVs de clip: "
                    f"{sid!r} ({previous_split}, {split})."
                )
            seen_clip_sentence_ids[sid] = split
            try:
                up_votes = int(row.get("up_votes", "0") or 0)
                down_votes = int(row.get("down_votes", "0") or 0)
            except ValueError:
                stats["rejected_by_reason"]["invalid_vote_count"] += 1
                continue
            if up_votes < 2 or up_votes <= down_votes:
                stats["rejected_by_reason"]["not_validated_by_vote_threshold"] += 1
                continue
            if sid in reported_ids:
                stats["rejected_by_reason"]["reported_sentence"] += 1
                continue
            previous = split_by_sentence.get(sid)
            if previous is not None and previous != split:
                raise ValueError(
                    f"sentence_id aparece em mais de um split ({previous}, {split}); "
                    "não é seguro formar holdouts."
                )
            split_by_sentence[sid] = split

    stats["clip_rows_seen"] = dict(split_clip_rows)
    stats["target_variant_clip_rows"] = dict(split_target_rows)
    stats["input_file_sha256"].update(split_file_hashes)
    stats["input_file_sha256"]["reported.tsv"] = sha256_file(root / "reported.tsv")

    rows_by_split: dict[str, list[dict[str, Any]]] = {
        "train": [], "validation": [], "test": []
    }
    seen_text: dict[str, str] = {}
    validated_path = root / "validated_sentences.tsv"
    stats["input_file_sha256"]["validated_sentences.tsv"] = sha256_file(validated_path)

    # Read the compact validated text table, then apply deterministic train >
    # validation > test precedence if normalized text is duplicated across splits.
    validated_rows: dict[str, list[tuple[int, dict[str, str]]]] = {
        "train": [], "validation": [], "test": []
    }
    seen_validated_sentence_ids: set[str] = set()
    for line_number, row in read_tsv(validated_path, TEXT_FIELDS):
        stats["validated_text_rows_seen"] += 1
        if str(row.get("variant", "")).strip() != VARIANT:
            continue
        sid = str(row.get("sentence_id", "")).strip()
        split = split_by_sentence.get(sid)
        if not sid or split is None:
            stats["rejected_by_reason"]["not_in_validated_official_split"] += 1
            continue
        if sid in seen_validated_sentence_ids:
            raise ValueError(f"sentence_id duplicado em validated_sentences.tsv: {sid!r}.")
        seen_validated_sentence_ids.add(sid)
        validated_rows[split].append((line_number, row))

    for split in ("train", "validation", "test"):
        for line_number, row in validated_rows[split]:
            sid = str(row.get("sentence_id", "")).strip()
            if sid in reported_ids:
                stats["rejected_by_reason"]["reported_sentence"] += 1
                continue
            text = unicodedata.normalize("NFC", str(row.get("sentence", "")).strip())
            if len(text) < 5 or len(text) > 2000:
                stats["rejected_by_reason"]["invalid_text_length"] += 1
                continue
            letters = sum(ch.isalpha() for ch in text)
            if letters < 4 or letters / max(1, len(text)) < 0.30:
                stats["rejected_by_reason"]["low_alphabetic_content"] += 1
                continue
            flags = personal_data_flags(text)
            if flags:
                stats["rejected_by_reason"]["possible_personal_data"] += 1
                for flag in flags:
                    stats["rejected_by_reason"][flag] += 1
                continue
            normalized = normalize_text(text)
            if normalized in seen_text:
                stats["duplicate_text_removed"][split] += 1
                stats["rejected_by_reason"]["duplicate_across_or_within_splits"] += 1
                continue
            seen_text[normalized] = split
            source = str(row.get("source", "")).strip()
            if not source:
                stats["source_missing"][split] += 1
                stats["rejected_by_reason"]["missing_sentence_source"] += 1
                seen_text.pop(normalized, None)
                continue
            sentence_domain = str(row.get("sentence_domain", "")).strip()
            rows_by_split[split].append({
                "sentence_id": sid,
                "text": text,
                "sentence_domain": sentence_domain,
                "source": source,
                "text_sha256": hashlib.sha256(text.encode("utf-8")).hexdigest(),
                "source_id": SOURCE_ID,
                "source_release": RELEASE,
            })

    stats["accepted_unique_sentences"] = {
        split: len(rows) for split, rows in rows_by_split.items()
    }

    # A official sentence split can still leak an underlying source/work across
    # partitions. Keep source names out of the report; use stable hashes for
    # diagnostics and require a human review before treating the partitions as
    # independent pretraining/holdout families.
    source_splits: dict[str, set[str]] = {}
    source_counts_by_split: dict[str, int] = {}
    for split, rows in rows_by_split.items():
        source_ids = set()
        for row in rows:
            source_key = normalize_text(str(row.get("source", "")))
            if not source_key:
                continue
            source_hash = hashlib.sha256(source_key.encode("utf-8")).hexdigest()
            source_ids.add(source_hash)
            source_splits.setdefault(source_hash, set()).add(split)
        source_counts_by_split[split] = len(source_ids)
    overlapping_sources = {
        source_hash: sorted(splits)
        for source_hash, splits in sorted(source_splits.items())
        if len(splits) > 1
    }
    stats["source_family_counts_by_split"] = source_counts_by_split
    stats["cross_split_source_family_count"] = len(overlapping_sources)
    stats["cross_split_source_family_hashes"] = overlapping_sources
    stats["source_split_independence_passed"] = not overlapping_sources

    stats["rejected_by_reason"] = dict(sorted(stats["rejected_by_reason"].items()))
    stats["duplicate_text_removed"] = dict(sorted(stats["duplicate_text_removed"].items()))
    stats["source_missing"] = dict(sorted(stats["source_missing"].items()))

    output.mkdir(parents=True, exist_ok=False)
    output_hashes = {}
    for split, filename in (
        ("train", "train.jsonl"),
        ("validation", "validation.jsonl"),
        ("test", "test.jsonl"),
    ):
        target = output / filename
        payload = "".join(
            json.dumps(row, ensure_ascii=False, sort_keys=True) + "\n"
            for row in rows_by_split[split]
        )
        target.write_text(payload, encoding="utf-8")
        output_hashes[filename] = sha256_file(target)

    manifest = {
        "schema_version": 1,
        "source_id": SOURCE_ID,
        "source_name": "Mozilla Common Voice Scripted Speech 28.0 Portuguese, filtered to variant pt-BR",
        "source_release": RELEASE,
        "source_locale": LOCALE,
        "source_variant_filter": VARIANT,
        "dataset_card_url": dataset_card_url,
        "license_claim": "CC0-1.0 per Mozilla Common Voice language-dataset documentation; exact MDC card must be reviewed",
        "training_permission": False,
        "commercial_use_allowed": False,
        "legal_reviewed": False,
        "status": "candidate_pending_human_review",
        "split_policy": "Use only official train/dev/test memberships; no split mixing; normalized duplicate text is removed with train > validation > test precedence; source-family intersections are measured and require human review.",
        "source_family_counts_by_split": source_counts_by_split,
        "cross_split_source_family_count": len(overlapping_sources),
        "cross_split_source_family_hashes": overlapping_sources,
        "source_split_independence_passed": not overlapping_sources,
        "privacy_controls": {
            "audio_imported": False,
            "speaker_identifiers_exported": False,
            "demographic_fields_exported": False,
            "reported_sentences_excluded": True,
            "possible_personal_data_excluded": True,
        },
        "source_metadata_sha256": stats["input_file_sha256"],
        "output_files_sha256": output_hashes,
        "training_started": False,
        "sft_started": False,
        "checkpoints_modified": False,
    }
    (output / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    report = {
        "schema_version": 1,
        "status": "candidate_prepared_pending_human_review",
        "source_release": RELEASE,
        "dataset_card_url": dataset_card_url,
        "statistics": stats,
        "output_files_sha256": output_hashes,
        "manifest_sha256": sha256_file(output / "manifest.json"),
        "training_permission": False,
        "commercial_use_allowed": False,
        "legal_reviewed": False,
        "training_started": False,
        "sft_started": False,
        "checkpoints_modified": False,
        "published": False,
        "warning": (
            "Local-only candidate. Do not commit, publish, or share the extracted "
            "dataset. Confirm exact MDC card/CC0 terms and human-review privacy/source "
            "provenance before moving any text into the active corpus."
        ),
    }
    (output / "report.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    return report


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input-dir", required=True, type=Path)
    parser.add_argument("--output-dir", required=True, type=Path)
    parser.add_argument("--dataset-card-url", required=True)
    args = parser.parse_args()
    report = prepare_candidate(
        args.input_dir, args.output_dir, dataset_card_url=args.dataset_card_url
    )
    print(json.dumps({
        "status": report["status"],
        "source_release": report["source_release"],
        "accepted_unique_sentences": report["statistics"]["accepted_unique_sentences"],
        "rejected_by_reason": report["statistics"]["rejected_by_reason"],
        "training_started": report["training_started"],
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
