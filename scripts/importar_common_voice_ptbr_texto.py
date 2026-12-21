#!/usr/bin/env python3
"""Importa texto CC0 pt-BR do Common Voice 26.0, mantendo splits separados.

Entrada: train.tsv, dev.tsv e test.tsv da edição oficial "Common Voice Scripted
Speech 26.0 - Brazilian Portuguese" no Mozilla Data Collective. Somente o texto
de frases validadas é persistido. IDs, caminhos de áudio, áudios e demografia
são descartados. Apenas train.txt pode entrar no pré-treinamento; dev/test ficam
isolados como holdouts textuais. Nunca é elegível para SFT conversacional.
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

DATASET_ID = "cmruxo9ew00d3md07veethj6k"
DATASET_TITLE = "Common Voice Scripted Speech 26.0 - Brazilian Portuguese"
RELEASE_DATE = "2026-07-21"
LICENSE = "CC0-1.0"
DATASET_URL = "https://mozilladatacollective.com/datasets/cmruxo9ew00d3md07veethj6k"
DOCS_URL = "https://common-voice.github.io/common-voice-docs/en/datasets/"
SENTENCE_GUIDELINES_URL = "https://common-voice.github.io/common-voice-docs/en/contribute/guidelines/sentences/"
MAX_WORDS_EXCLUSIVE = 15
ALLOWED_CHARS = re.compile(
    r"^[A-Za-zÀ-ÖØ-öø-ÿ\s.,;:?!'’\"“”()\-\u2013\u2014]+$",
    re.UNICODE,
)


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


def read_validated_split(path: Path, expected_sha256: str) -> tuple[list[str], Counter, Counter]:
    if not path.is_file():
        raise FileNotFoundError(path)
    expected = str(expected_sha256 or "").strip().lower()
    if not re.fullmatch(r"[0-9a-f]{64}", expected):
        raise ValueError(f"Hash SHA-256 ausente ou inválido para {path.name}.")
    actual = sha256_file(path)
    if actual != expected:
        raise ValueError(
            f"SHA-256 divergente em {path.name}: esperado={expected}, recebido={actual}"
        )

    counts: Counter[str] = Counter()
    domains: Counter[str] = Counter()
    selected: list[str] = []

    with path.open("r", encoding="utf-8-sig", newline="") as stream:
        reader = csv.DictReader(stream, delimiter="\t")
        fields = set(reader.fieldnames or [])
        required = {"sentence", "variant", "up_votes", "down_votes"}
        missing = required - fields
        if missing:
            raise ValueError(
                f"{path.name}: faltam colunas para validar variante/aceitação: "
                + ", ".join(sorted(missing))
            )

        for row in reader:
            variant = str(row.get("variant") or "").strip().casefold().replace("_", "-")
            if variant != "pt-br":
                counts["not_pt_br_variant"] += 1
                continue

            try:
                up_votes = int(row.get("up_votes") or 0)
                down_votes = int(row.get("down_votes") or 0)
            except (TypeError, ValueError):
                counts["invalid_vote_count"] += 1
                continue
            if up_votes < 1 or down_votes != 0:
                counts["not_validated_by_vote_rule"] += 1
                continue

            sentence = normalize_sentence(row.get("sentence", ""))
            reason = sentence_rejection_reason(sentence)
            if reason:
                counts[reason] += 1
                continue

            domain = str(row.get("sentence_domain") or "").strip()
            domains[domain or "<unspecified>"] += 1
            selected.append(sentence)

    return selected, counts, domains


def import_common_voice(
    train_tsv: str | Path,
    dev_tsv: str | Path,
    test_tsv: str | Path,
    output_dir: str | Path,
    expected_sha256: dict[str, str],
) -> dict[str, Any]:
    paths = {
        "train": Path(train_tsv),
        "dev": Path(dev_tsv),
        "test": Path(test_tsv),
    }
    if set(expected_sha256) != set(paths):
        raise ValueError("Hashes esperados precisam conter exatamente train, dev e test.")

    raw_splits: dict[str, list[str]] = {}
    rejection_counts: dict[str, Counter] = {}
    domain_counts: dict[str, Counter] = {}
    input_hashes: dict[str, str] = {}

    for split, path in paths.items():
        input_hashes[split] = sha256_file(path) if path.is_file() else ""
        sentences, rejected, domains = read_validated_split(
            path, expected_sha256[split]
        )
        raw_splits[split] = sentences
        rejection_counts[split] = rejected
        domain_counts[split] = domains

    # Prioriza train e remove duplicatas cruzadas para impedir vazamento para
    # dev/test. Os arquivos originais nunca são alterados.
    seen: set[str] = set()
    final_splits: dict[str, list[str]] = {}
    cross_split_duplicates: dict[str, int] = {}

    for split in ("train", "dev", "test"):
        kept: list[str] = []
        duplicates = 0
        for sentence in raw_splits[split]:
            key = dedupe_key(sentence)
            if key in seen:
                duplicates += 1
                continue
            seen.add(key)
            kept.append(sentence)
        kept.sort(key=dedupe_key)
        final_splits[split] = kept
        cross_split_duplicates[split] = duplicates

    minimums = {"train": 100, "dev": 10, "test": 10}
    for split, minimum in minimums.items():
        if len(final_splits[split]) < minimum:
            raise ValueError(
                f"Somente {len(final_splits[split])} frases pt-BR válidas no split "
                f"{split}; mínimo operacional {minimum}. Não relaxe os filtros."
            )

    output = Path(output_dir)
    output.mkdir(parents=True, exist_ok=True)
    output_hashes: dict[str, str] = {}
    filenames = {
        "train": "common_voice_ptbr_26_train.txt",
        "dev": "common_voice_ptbr_26_validation.txt",
        "test": "common_voice_ptbr_26_test.txt",
    }
    for split, filename in filenames.items():
        payload = "".join(item + "\n" for item in final_splits[split]).encode("utf-8")
        (output / filename).write_bytes(payload)
        output_hashes[split] = hashlib.sha256(payload).hexdigest()

    manifest = {
        "schema_version": 1,
        "status": "cc0_ptbr_text_supplement_prepared_not_yet_merged",
        "dataset_id": DATASET_ID,
        "dataset_title": DATASET_TITLE,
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
        "input_tsv_sha256": input_hashes,
        "text_sha256": output_hashes,
        "input_rows_by_split": {
            split: len(raw_splits[split]) + sum(rejection_counts[split].values())
            for split in paths
        },
        "ptbr_unique_sentences_by_split": {
            split: len(final_splits[split]) for split in final_splits
        },
        "cross_split_duplicates_removed": cross_split_duplicates,
        "rejections_by_split": {
            split: dict(sorted(rejection_counts[split].items()))
            for split in rejection_counts
        },
        "sentence_domains_by_split": {
            split: dict(sorted(domain_counts[split].items()))
            for split in domain_counts
        },
        "persisted_fields": ["sentence"],
        "audio_exported": False,
        "speaker_ids_exported": False,
        "client_ids_exported": False,
        "demographic_metadata_exported": False,
        "speaker_identity_inference": False,
        "rehost_or_reshare_dataset": False,
        "pretraining_files": ["common_voice_ptbr_26_train.txt"],
        "validation_file": "common_voice_ptbr_26_validation.txt",
        "test_file": "common_voice_ptbr_26_test.txt",
        "sft_eligible": False,
        "note": (
            "O dataset é fala lida, não diálogo livre. Somente train pode ser usado "
            "no pré-treinamento. Dev e test permanecem arquivos separados; frases "
            "repetidas entre partições são removidas na ordem train > dev > test. "
            "Áudio, caminhos, IDs e metadados demográficos nunca são exportados."
        ),
    }
    (output / "fontes.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    return manifest


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--train-tsv", required=True, type=Path)
    parser.add_argument("--dev-tsv", required=True, type=Path)
    parser.add_argument("--test-tsv", required=True, type=Path)
    parser.add_argument("--output-dir", required=True, type=Path)
    parser.add_argument("--train-sha256", required=True)
    parser.add_argument("--dev-sha256", required=True)
    parser.add_argument("--test-sha256", required=True)
    args = parser.parse_args()

    report = import_common_voice(
        args.train_tsv,
        args.dev_tsv,
        args.test_tsv,
        args.output_dir,
        {
            "train": args.train_sha256,
            "dev": args.dev_sha256,
            "test": args.test_sha256,
        },
    )
    print(json.dumps({
        "status": report["status"],
        "dataset_id": report["dataset_id"],
        "license": report["license"],
        "ptbr_unique_sentences_by_split": report["ptbr_unique_sentences_by_split"],
        "cross_split_duplicates_removed": report["cross_split_duplicates_removed"],
        "text_sha256": report["text_sha256"],
        "audio_exported": report["audio_exported"],
        "speaker_ids_exported": report["speaker_ids_exported"],
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
