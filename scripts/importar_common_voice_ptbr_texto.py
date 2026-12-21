#!/usr/bin/env python3
"""Importa apenas frases textuais pt-BR do Common Voice 27.0 (CC0).

O arquivo precisa vir do pacote oficial Mozilla Data Collective. O hash SHA-256
é obrigatório para fixar a entrada. Nenhum áudio, caminho, client_id ou dado
demográfico é persistido. Este material é suplemento de pré-treinamento, nunca SFT.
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

DATASET_ID = "cmu5wui2w00e8nq07idithpm6"
DATASET_TITLE = "Common Voice Scripted Speech 27.0 - Portuguese"
RELEASE = "cv-corpus-27.0-2026-09-11"
RELEASE_DATE = "2026-09-17"
LICENSE = "CC0-1.0"
DATASET_URL = "https://mozilladatacollective.com/datasets/cmu5wui2w00e8nq07idithpm6"
DOCS_URL = "https://common-voice.github.io/common-voice-docs/en/datasets/"
SENTENCE_GUIDELINES_URL = "https://common-voice.github.io/common-voice-docs/en/contribute/guidelines/sentences/"
MAX_WORDS_EXCLUSIVE = 15
ALLOWED_CHARS = re.compile(r"^[A-Za-zÀ-ÖØ-öø-ÿ\s.,;:?!'’\"“”()\-–—]+$", re.UNICODE)


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def normalize_sentence(text: str) -> str:
    text = unicodedata.normalize("NFC", str(text or ""))
    return re.sub(r"\s+", " ", text).strip()


def dedupe_key(text: str) -> str:
    return unicodedata.normalize("NFKC", normalize_sentence(text)).casefold()


def sentence_rejection_reason(sentence: str) -> str | None:
    normalized = normalize_sentence(sentence)
    if not normalized:
        return "empty"
    if len(normalized) > 500:
        return "too_long"
    if re.search(r"\d", normalized):
        return "contains_digit"
    if not ALLOWED_CHARS.fullmatch(normalized):
        return "contains_disallowed_character"
    words = re.findall(r"[^\W_]+", normalized, flags=re.UNICODE)
    if not words:
        return "no_words"
    if len(words) >= MAX_WORDS_EXCLUSIVE:
        return "15_words_or_more"
    if len(words) == 1 and len(normalized) < 12:
        return "too_short_for_language_model"
    return None


def import_common_voice(
    tsv_path: str | Path,
    output_dir: str | Path,
    expected_sha256: str,
) -> dict[str, Any]:
    source = Path(tsv_path)
    if not source.is_file():
        raise FileNotFoundError(source)
    expected = str(expected_sha256 or "").strip().lower()
    if not re.fullmatch(r"[0-9a-f]{64}", expected):
        raise ValueError("--expected-sha256 precisa conter exatamente 64 caracteres hexadecimais.")
    actual = sha256_file(source)
    if actual != expected:
        raise ValueError(f"SHA-256 divergente: esperado={expected}, recebido={actual}")

    counts: Counter[str] = Counter()
    selected: list[str] = []
    seen: set[str] = set()
    rows_read = 0
    variants_seen: Counter[str] = Counter()
    locales_seen: Counter[str] = Counter()

    with source.open("r", encoding="utf-8-sig", newline="") as stream:
        reader = csv.DictReader(stream, delimiter="\t")
        fields = set(reader.fieldnames or [])
        required = {"sentence", "variant", "locale"}
        missing = required - fields
        if missing:
            raise ValueError(
                "TSV não permite verificar idioma/variante; faltam colunas: "
                + ", ".join(sorted(missing))
            )
        for row in reader:
            rows_read += 1
            variant = str(row.get("variant") or "").strip()
            locale = str(row.get("locale") or "").strip()
            variants_seen[variant or "<missing>"] += 1
            locales_seen[locale or "<missing>"] += 1

            if variant.casefold().replace("_", "-") != "pt-br":
                counts["not_pt_br_variant"] += 1
                continue
            if locale.casefold().replace("_", "-") not in {"pt", "pt-br"}:
                counts["unexpected_locale"] += 1
                continue

            sentence = normalize_sentence(row.get("sentence", ""))
            reason = sentence_rejection_reason(sentence)
            if reason:
                counts[reason] += 1
                continue
            key = dedupe_key(sentence)
            if key in seen:
                counts["duplicate"] += 1
                continue
            seen.add(key)
            selected.append(sentence)

    if len(selected) < 100:
        raise ValueError(
            f"Apenas {len(selected)} frases pt-BR válidas; mínimo operacional: 100. "
            "Não relaxe o filtro para forçar entrada."
        )

    selected.sort(key=dedupe_key)
    output = Path(output_dir)
    output.mkdir(parents=True, exist_ok=True)
    text_path = output / "common_voice_ptbr_27.0.txt"
    payload = "".join(sentence + "\n" for sentence in selected).encode("utf-8")
    text_path.write_bytes(payload)
    text_hash = hashlib.sha256(payload).hexdigest()

    manifest = {
        "schema_version": 1,
        "status": "cc0_ptbr_text_supplement_prepared_not_yet_merged",
        "dataset_id": DATASET_ID,
        "dataset_title": DATASET_TITLE,
        "release": RELEASE,
        "release_date": RELEASE_DATE,
        "license": LICENSE,
        "license_verified": True,
        "training_permission": True,
        "commercial_use_allowed": True,
        "checkpoint_distribution_permission": True,
        "legal_reviewed": True,
        "independent_legal_opinion": False,
        "dataset_url": DATASET_URL,
        "documentation_url": DOCS_URL,
        "sentence_guidelines_url": SENTENCE_GUIDELINES_URL,
        "input_tsv_sha256": actual,
        "text_sha256": text_hash,
        "rows_read": rows_read,
        "ptbr_sentences_written": len(selected),
        "accepted_unique_sentences": len(seen),
        "rejections": dict(sorted(counts.items())),
        "variant_counts": dict(sorted(variants_seen.items())),
        "locale_counts": dict(sorted(locales_seen.items())),
        "persisted_fields": ["sentence"],
        "audio_exported": False,
        "speaker_ids_exported": False,
        "client_ids_exported": False,
        "demographic_metadata_exported": False,
        "rehost_or_reshare_dataset": False,
        "usage_scope": "text-only short-sentence supplement for Portuguese language pretraining",
        "sft_eligible": False,
        "note": (
            "Somente frases textuais CC0 marcadas explicitamente como pt-BR foram "
            "extraídas. A coleção não é um corpus de diálogos. O áudio e todos os "
            "identificadores/metadados de participantes foram descartados. A saída "
            "é um suplemento isolado; ainda precisa ser revisada quanto à qualidade "
            "e integrada em um manifesto de treino por fonte."
        ),
    }
    manifest_path = output / "fontes.json"
    manifest_path.write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    return manifest


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--tsv", required=True, type=Path)
    parser.add_argument("--output-dir", required=True, type=Path)
    parser.add_argument("--expected-sha256", required=True)
    args = parser.parse_args()
    report = import_common_voice(args.tsv, args.output_dir, args.expected_sha256)
    print(json.dumps({
        "status": report["status"],
        "release": report["release"],
        "license": report["license"],
        "ptbr_sentences_written": report["ptbr_sentences_written"],
        "input_tsv_sha256": report["input_tsv_sha256"],
        "text_sha256": report["text_sha256"],
        "audio_exported": report["audio_exported"],
        "speaker_ids_exported": report["speaker_ids_exported"],
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
