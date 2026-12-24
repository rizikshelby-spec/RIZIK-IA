#!/usr/bin/env python3
"""Prepara somente texto PT-BR do Common Voice 26.0; nunca extrai nem persiste áudio.

O arquivo do Mozilla Data Collective é CC0-1.0, mas a saída fica em quarentena
até revisão de privacidade/qualidade. client_id, path, age, gender, accents,
variant, locale, áudio e qualquer identificador de locutor nunca são exportados.
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import io
import json
import re
import tarfile
import unicodedata
from collections import Counter
from datetime import date
from pathlib import Path
from typing import Any

DATASET_ID = "cmruxo9ew00d3md07veethj6k"
DATASET_TITLE = "Common Voice Scripted Speech 26.0 - Brazilian Portuguese"
DATASET_URL = "https://mozilladatacollective.com/datasets/" + DATASET_ID
DATASET_RELEASE = "26.0"
ARCHIVE_NAME = "common-voice-scripted-speech-26-0-brazil-2e99282f.tar.gz"
LICENSE = "CC0-1.0"
LICENSE_URL = "https://creativecommons.org/publicdomain/zero/1.0/"
SPLIT_FILES = {"train.tsv": "train", "dev.tsv": "validation", "test.tsv": "test"}
EMAIL_RE = re.compile(r"(?i)\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b")
CPF_RE = re.compile(r"(?<!\d)\d{3}\.?\d{3}\.?\d{3}-?\d{2}(?!\d)")
CNPJ_RE = re.compile(r"(?<!\d)\d{2}\.?\d{3}\.?\d{3}/?\d{4}-?\d{2}(?!\d)")
PHONE_RE = re.compile(r"(?<![\d.])(?:\+?55[\s.-]?)?(?:\(?[1-9]\d\)?[\s.-]?)?9?\d{4}[\s.-]?\d{4}(?!\d|\.\d)")
SPLIT_PRIORITY = {"train": 0, "validation": 1, "test": 2}


def normalize(value: str) -> str:
    text = unicodedata.normalize("NFKC", str(value or "")).casefold()
    return " ".join(text.split())


def sha256_file(path: str | Path) -> str:
    digest = hashlib.sha256()
    with Path(path).open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def _contains_pii(text: str) -> bool:
    return any(pattern.search(text) for pattern in (EMAIL_RE, CPF_RE, CNPJ_RE, PHONE_RE))


def read_archive(path: str | Path) -> tuple[list[dict[str, Any]], Counter[str]]:
    """Read TSV members in-place. No audio or other archive member is extracted."""
    rows: list[dict[str, Any]] = []
    rejected: Counter[str] = Counter()
    speakers_by_split: dict[str, set[str]] = {split: set() for split in SPLIT_FILES.values()}
    with tarfile.open(path, "r:gz") as archive:
        members_by_split = {}
        for member in archive.getmembers():
            name = Path(member.name).name
            if name in SPLIT_FILES:
                if name in members_by_split:
                    raise ValueError(f"Arquivo de split duplicado no pacote: {name}")
                if not member.isfile():
                    raise ValueError(f"Entrada TSV não é arquivo regular: {member.name}")
                members_by_split[name] = member
        missing = sorted(set(SPLIT_FILES) - set(members_by_split))
        if missing:
            raise ValueError("Pacote Common Voice sem TSVs obrigatórios: " + ", ".join(missing))

        for filename, split in SPLIT_FILES.items():
            handle = archive.extractfile(members_by_split[filename])
            if handle is None:
                raise ValueError(f"Não foi possível ler {filename}.")
            text_handle = io.TextIOWrapper(handle, encoding="utf-8", newline="")
            reader = csv.DictReader(text_handle, delimiter="\t")
            required = {"client_id", "sentence_id", "sentence", "up_votes", "down_votes"}
            if not reader.fieldnames or not required.issubset(set(reader.fieldnames)):
                raise ValueError(f"{filename}: colunas obrigatórias ausentes.")
            for line_number, raw in enumerate(reader, 2):
                sentence_id = str(raw.get("sentence_id") or "").strip()
                sentence = str(raw.get("sentence") or "").strip()
                try:
                    up_votes = int(raw.get("up_votes") or 0)
                    down_votes = int(raw.get("down_votes") or 0)
                except (TypeError, ValueError):
                    rejected["invalid_vote_count"] += 1
                    continue
                # Este pacote MDC PT-BR foi criado com up_votes > 0 e down_votes == 0.
                # Aplicar outro critério descartaria indevidamente clipes aceitos na origem.
                if up_votes < 1 or down_votes != 0:
                    rejected["not_validated_by_source_votes"] += 1
                    continue
                if not sentence_id or not sentence:
                    rejected["missing_id_or_sentence"] += 1
                    continue
                if len(sentence) < 10 or len(sentence) > 2000:
                    rejected["sentence_outside_length_bounds"] += 1
                    continue
                if _contains_pii(sentence):
                    rejected["possible_pii"] += 1
                    continue
                # client_id is used only in memory to verify the published split
                # boundary. It is never exported, hashed, or stored in an artifact.
                client_id = str(raw.get("client_id") or "").strip()
                if not client_id:
                    rejected["missing_client_id_for_split_audit"] += 1
                    continue
                speakers_by_split[split].add(client_id)
                # Do not read or write path, age, gender, accents, variant,
                # audio filenames, or any speaker metadata.
                rows.append({
                    "sentence_id": sentence_id,
                    "sentence": sentence,
                    "split": split,
                    "source_line": line_number,
                })
            text_handle.close()

    split_names = list(speakers_by_split)
    overlaps = []
    for index, left in enumerate(split_names):
        for right in split_names[index + 1:]:
            if speakers_by_split[left] & speakers_by_split[right]:
                overlaps.append((left, right))
    if overlaps:
        # Fail closed: do not persist a corpus whose speaker families cross splits.
        raise ValueError("IDs de locutor aparecem em mais de uma partição oficial.")

    rejected["speaker_audit_unique_speakers"] = sum(len(values) for values in speakers_by_split.values())
    return rows, rejected


def deduplicate_preserving_official_splits(rows: list[dict[str, Any]], rejected: Counter[str]) -> list[dict[str, Any]]:
    """When text repeats across splits, prefer test, then validation, then train."""
    by_text: dict[str, dict[str, Any]] = {}
    seen_ids: dict[str, str] = {}
    for row in rows:
        key = normalize(row["sentence"])
        sid = row["sentence_id"]
        old_text = seen_ids.get(sid)
        if old_text is not None and old_text != key:
            rejected["sentence_id_conflict"] += 1
            continue
        seen_ids[sid] = key
        existing = by_text.get(key)
        if existing is None:
            by_text[key] = row
            continue
        rejected["duplicate_sentence_removed"] += 1
        if SPLIT_PRIORITY[row["split"]] > SPLIT_PRIORITY[existing["split"]]:
            by_text[key] = row
    return sorted(by_text.values(), key=lambda row: (SPLIT_PRIORITY[row["split"]], row["sentence_id"]))


def prepare_archive(archive_path: str | Path, output_dir: str | Path, *, expected_sha256: str) -> dict[str, Any]:
    archive_path = Path(archive_path)
    if not archive_path.is_file():
        raise ValueError(f"Arquivo Common Voice não encontrado: {archive_path}")
    publisher_sha256 = str(expected_sha256 or "").strip().casefold()
    if publisher_sha256.startswith("sha256:"):
        publisher_sha256 = publisher_sha256.removeprefix("sha256:")
    if len(publisher_sha256) != 64 or any(ch not in "0123456789abcdef" for ch in publisher_sha256):
        raise ValueError("Informe o SHA-256 oficial de 64 caracteres obtido no Mozilla Data Collective.")
    archive_sha = sha256_file(archive_path)
    if archive_sha.casefold() != publisher_sha256:
        raise ValueError("SHA-256 calculado do arquivo diverge do checksum oficial do Mozilla Data Collective.")
    rows, rejected = read_archive(archive_path)
    speaker_count_audited = rejected.pop("speaker_audit_unique_speakers", 0)
    rows = deduplicate_preserving_official_splits(rows, rejected)

    by_split = {
        split: [row for row in rows if row["split"] == split]
        for split in ("train", "validation", "test")
    }
    if any(not by_split[split] for split in by_split):
        raise ValueError("Após filtros/deduplicação, todos os três splits oficiais precisam manter texto.")
    output = Path(output_dir)
    texts_dir = output / "textos"
    texts_dir.mkdir(parents=True, exist_ok=True)
    documents = []
    for split, split_rows in by_split.items():
        body = "\n".join(row["sentence"] for row in split_rows).strip() + "\n"
        if len(body.strip()) < 500:
            raise ValueError(f"Split {split} tem menos de 500 caracteres após filtros.")
        payload = body.encode("utf-8")
        relative = Path("textos") / f"common-voice-ptbr-26-{split}.txt"
        target = output / relative
        target.write_bytes(payload)
        digest = hashlib.sha256(payload).hexdigest()
        documents.append({
            "path": relative.as_posix(),
            "source_id": "COMMON-VOICE-PTBR-26-CC0",
            "sha256": digest,
            "document_id": f"common-voice-ptbr-26-{split}",
            "title": f"Common Voice PT-BR 26.0 — sentenças validadas — {split}",
            "split": split,
            "sentence_count": len(split_rows),
            "source_record_ids": [row["sentence_id"] for row in split_rows],
            "content_family": "language-sentences",
            "genre": "validated-read-sentences",
            "families": {
                "origin": f"common-voice:pt-BR:v26:{split}",
                # The official guide says train/dev/test are split so a speaker
                # never appears in more than one partition. No speaker ID is retained.
                "authorship": f"common-voice:pt-BR:v26:speaker-disjoint-{split}",
                "task": "common-voice:validated-read-sentences",
                "structure": f"common-voice:pt-BR:v26:{split}:sentence-collection",
            },
        })

    source = {
        "id": "COMMON-VOICE-PTBR-26-CC0",
        "title": DATASET_TITLE,
        "author": "Mozilla Common Voice contributors (speaker identities not retained)",
        "url": DATASET_URL,
        "license": LICENSE,
        "license_url": LICENSE_URL,
        "content_family": "language-sentences",
        "genre": "validated-read-sentences",
        "dataset_id": DATASET_ID,
        "release": DATASET_RELEASE,
        "archive_filename": ARCHIVE_NAME,
        "archive_sha256": archive_sha,
        "publisher_sha256": publisher_sha256,
        "checksum_match": True,
        "access_date": date.today().isoformat(),
        "training_permission": False,
        "commercial_use_allowed": False,
        "legal_reviewed": False,
        "review_status": "quarantined_pending_text_privacy_and_quality_review",
        "review_note": (
            "CC0-1.0 foi confirmada na página do Mozilla Data Collective. O importador "
            "retém apenas sentence_id e sentence, preserva train/dev/test e remove metadados "
            "de locutor, demographics, caminhos e áudio. Padrões de PII são apenas uma triagem; "
            "revisão humana de amostras ainda é obrigatória."
        ),
        "permission_reference": "Mozilla Data Collective dataset cmruxo9ew00d3md07veethj6k; CC0-1.0; exact archive SHA-256 recorded.",
    }
    manifest = {
        "schema_version": 1,
        "status": "quarantined_pending_text_privacy_and_quality_review",
        "corpus_type": "monolingual_ptbr_pretraining_text",
        "sources": [source],
        "documents": documents,
        "source_split_policy": "Preserve upstream Common Voice train/dev/test; remove exact sentence duplicates across splits, preferring test, then validation, then train.",
        "fields_retained": ["sentence_id", "sentence", "upstream_split"],
        "fields_never_exported": [
            "client_id", "path", "age", "gender", "accents", "variant",
            "locale", "segment", "audio files",
        ],
        "training_permission": False,
        "training_started": False,
    }
    report = {
        "schema_version": 1,
        "status": "quarantined_pending_text_privacy_and_quality_review",
        "dataset_id": DATASET_ID,
        "release": DATASET_RELEASE,
        "archive_sha256": archive_sha,
        "publisher_sha256": publisher_sha256,
        "publisher_checksum_verified": True,
        "input_rows_after_validation_vote_filter": len(rows) + rejected["duplicate_sentence_removed"],
        "accepted_sentences_by_split": {split: len(value) for split, value in by_split.items()},
        "accepted_sentences_total": len(rows),
        "rejected_or_removed": dict(sorted(rejected.items())),
        "speaker_identifiers_exported": False,
        "speaker_id_values_persisted": False,
        "speaker_splits_verified_disjoint": True,
        "speaker_count_audited": speaker_count_audited,
        "audio_extracted_or_exported": False,
        "training_permission": False,
        "training_started": False,
        "pii_scan_limitation": "Regex filters only; clean scan does not prove absence of personal or sensitive content.",
    }
    (output / "fontes.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    (output / "relatorio_importacao.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return report


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--archive", required=True, help="Arquivo .tar.gz baixado manualmente do Mozilla Data Collective.")
    parser.add_argument("--output-dir", default="corpus_candidatos/common_voice_ptbr_26")
    parser.add_argument("--expected-sha256", required=True, help="SHA-256 oficial obtido autenticadamente no Mozilla Data Collective após aceitar os termos.")
    args = parser.parse_args()
    report = prepare_archive(args.archive, args.output_dir, expected_sha256=args.expected_sha256)
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
