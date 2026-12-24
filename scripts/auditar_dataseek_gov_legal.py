#!/usr/bin/env python3
"""Auditoria streaming, somente metadados, do candidato Dataseek PT-BR gov/legal.

O texto é lido em memória exclusivamente para contar caracteres, calcular hashes
não reversíveis, deduplicação exata e sinalizadores simples de PII. Nenhum texto,
trecho, URL completa, ID de registro ou valor de meta_json é exportado.
Nenhum registro recebe permissão de treinamento neste auditor.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

DATASET_ID = "dataseek/ptbr-gov-legal"
PINNED_REVISION = "fff8be02adc3826fcd016f2140d184442146d2cd"
LICENSE_CARD = "CC0-1.0 no cartão agregado; LegalPT_dedup carrega CC BY-SA e obrigações herdadas onde aplicável"
LEGALPT_SOURCE_TAGS = {
    "acordaos_tcu",
    "datastf",
    "iudicium_textum",
    "mlp_pt_BRCAD-5",
}
EMAIL_RE = re.compile(r"(?<![\w.+-])[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}(?![\w.-])")
CPF_RE = re.compile(r"(?<!\d)\d{3}[.]?\d{3}[.]?\d{3}[- ]?\d{2}(?!\d)")
CNPJ_RE = re.compile(r"(?<!\d)\d{2}[.]?\d{3}[.]?\d{3}[/ ]?\d{4}[- ]?\d{2}(?!\d)")
PHONE_RE = re.compile(r"(?<!\d)(?:\+55\s?)?\(?\d{2}\)?\s?9?\d{4}[- ]?\d{4}(?!\d)")


def classify_source(source: Any) -> str:
    value = str(source or "").strip().casefold()
    if value.startswith("legalpt:") or value in LEGALPT_SOURCE_TAGS:
        return "blocked_legalpt_cc_by_sa_inherited"
    if value == "kaggle:legal-proceedings":
        return "blocked_kaggle_upstream_rights_and_privacy_unverified"
    return "blocked_unknown_or_missing_source"


def pii_flags(text: str) -> list[str]:
    result = []
    if EMAIL_RE.search(text):
        result.append("possible_email")
    if CPF_RE.search(text):
        result.append("possible_cpf")
    if CNPJ_RE.search(text):
        result.append("possible_cnpj")
    if PHONE_RE.search(text):
        result.append("possible_phone")
    return result


def _metadata_keys(value: Any, prefix: str = ""):
    """Yield metadata key paths only; never yield field values."""
    if isinstance(value, dict):
        for key, child in value.items():
            key_text = str(key)
            path = f"{prefix}.{key_text}" if prefix else key_text
            yield path
            yield from _metadata_keys(child, path)
    elif isinstance(value, list):
        for child in value:
            yield from _metadata_keys(child, prefix)


def _url_domains(value: Any, key: str = ""):
    if isinstance(value, dict):
        for child_key, child_value in value.items():
            yield from _url_domains(child_value, str(child_key))
    elif isinstance(value, list):
        for child in value:
            yield from _url_domains(child, key)
    elif isinstance(value, str) and any(part in key.casefold() for part in ("url", "link", "uri")):
        parsed = urlparse(value.strip())
        host = (parsed.hostname or "").casefold()
        if host:
            yield host


def audit_rows(rows, *, revision: str, max_rows: int = 0) -> dict[str, Any]:
    source_stats: dict[str, dict[str, Any]] = defaultdict(
        lambda: {
            "rows": 0,
            "characters_actual": 0,
            "words_declared": 0,
            "possible_pii_records": 0,
        }
    )
    source_status_counts = Counter()
    pii_counts = Counter()
    metadata_key_counts = Counter()
    url_domain_counts = Counter()
    source_tag_counts = Counter()
    rejected_or_unclassified = Counter()
    seen_text_hashes: set[str] = set()
    duplicate_exact_text_rows = 0
    rows_read = 0
    characters_declared = 0
    characters_observed = 0
    n_chars_mismatches = 0
    empty_text_rows = 0
    metadata_parse_errors = 0
    missing_source_rows = 0
    content_fingerprint = hashlib.sha256()

    for row in rows:
        if max_rows > 0 and rows_read >= max_rows:
            break
        rows_read += 1
        if not isinstance(row, dict):
            rejected_or_unclassified["non_object_row"] += 1
            continue

        source = str(row.get("source", "") or "").strip()
        if not source:
            missing_source_rows += 1
            source = "<missing>"
        source_tag_counts[source] += 1
        status = classify_source(source)
        source_status_counts[status] += 1

        text = row.get("text")
        text = text if isinstance(text, str) else ""
        observed = len(text)
        declared_raw = row.get("n_chars")
        try:
            declared = int(declared_raw)
        except (TypeError, ValueError):
            declared = -1
        if declared >= 0:
            characters_declared += declared
            if declared != observed:
                n_chars_mismatches += 1
        else:
            rejected_or_unclassified["invalid_n_chars"] += 1
        characters_observed += observed
        if not text.strip():
            empty_text_rows += 1

        text_digest = hashlib.sha256(text.encode("utf-8")).hexdigest()
        content_fingerprint.update(text_digest.encode("ascii"))
        if text_digest in seen_text_hashes:
            duplicate_exact_text_rows += 1
        else:
            seen_text_hashes.add(text_digest)

        flags = pii_flags(text)
        pii_counts.update(flags)
        record = source_stats[source]
        record["rows"] += 1
        record["characters_actual"] += observed
        try:
            record["words_declared"] += max(0, int(row.get("n_words") or 0))
        except (TypeError, ValueError):
            pass
        if flags:
            record["possible_pii_records"] += 1

        raw_meta = row.get("meta_json")
        if isinstance(raw_meta, str):
            try:
                metadata = json.loads(raw_meta) if raw_meta.strip() else {}
            except json.JSONDecodeError:
                metadata_parse_errors += 1
                metadata = {}
        elif isinstance(raw_meta, dict):
            metadata = raw_meta
        else:
            metadata = {}
            metadata_parse_errors += 1
        if isinstance(metadata, dict):
            metadata_key_counts.update(_metadata_keys(metadata))
            url_domain_counts.update(_url_domains(metadata))
        else:
            metadata_parse_errors += 1

    # Nenhum dos dois grupos pode ser promovido automaticamente: a fonte LegalPT
    # declara CC-BY-SA, enquanto a trilha Kaggle não vem com prova suficiente por
    # documento no cartão agregado. CC0 só se aplica depois de demonstrar que o
    # item é efetivamente obra/ato oficial do Estado e não contém material de
    # terceiros ou dados pessoais.
    report = {
        "schema_version": 1,
        "status": "metadata_audit_completed_pending_rights_and_privacy_review",
        "dataset_id": DATASET_ID,
        "dataset_revision": revision,
        "pinned_revision": PINNED_REVISION,
        "license_declared_by_aggregate_card": LICENSE_CARD,
        "rows_read": rows_read,
        "characters_declared_total": characters_declared,
        "characters_observed_total": characters_observed,
        "n_chars_mismatch_rows": n_chars_mismatches,
        "empty_text_rows": empty_text_rows,
        "missing_source_rows": missing_source_rows,
        "metadata_parse_errors": metadata_parse_errors,
        "source_tag_counts": dict(sorted(source_tag_counts.items())),
        "rights_status_by_source_tag": {
            key: classify_source(key)
            for key in sorted(source_tag_counts)
        },
        "source_upstream_mapping": {
            key: (
                "eduagarcia/LegalPT_dedup; licença CC BY-SA herdada no agregado; "
                "revisão item a item ainda obrigatória"
                if classify_source(key) == "blocked_legalpt_cc_by_sa_inherited"
                else "origem não identificada; bloqueada"
            )
            for key in sorted(source_tag_counts)
        },
        "kaggle_legal_proceedings_rows_observed": source_tag_counts.get("kaggle:legal-proceedings", 0),
        "rights_status_counts": dict(sorted(source_status_counts.items())),
        "source_aggregates": {
            key: source_stats[key] for key in sorted(source_stats)
        },
        "metadata_key_counts": dict(sorted(metadata_key_counts.items())),
        "source_url_host_counts": dict(sorted(url_domain_counts.items())),
        "possible_pii_record_flags": dict(sorted(pii_counts.items())),
        "duplicate_exact_text_rows": duplicate_exact_text_rows,
        "content_fingerprint_sha256": content_fingerprint.hexdigest(),
        "pii_scrubbed_by_upstream": False,
        "training_permission": False,
        "commercial_use_allowed": False,
        "legal_reviewed": False,
        "training_started": False,
        "active_corpus_modified": False,
        "checkpoint_modified": False,
        "full_text_persisted": False,
        "individual_record_values_persisted": False,
        "approved_rows": 0,
        "next_required_action": (
            "Revisar individualmente a cadeia de direitos e a proveniência. "
            "Manter LegalPT em quarentena por CC-BY-SA herdada; manter Kaggle "
            "bloqueado até obter licença e origem por processo/documento. "
            "Só classificar como CC0 quando a evidência do próprio item comprovar "
            "que é ato oficial do Estado e excluir PII/material de terceiros."
        ),
    }
    return report


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--revision", default=PINNED_REVISION)
    parser.add_argument("--max-rows", type=int, default=0, help="0 = dataset inteiro")
    parser.add_argument("--output", required=True, type=Path)
    args = parser.parse_args()
    if args.revision != PINNED_REVISION:
        raise SystemExit("A revisão precisa corresponder ao commit imutável revisado.")
    try:
        from datasets import load_dataset
        from huggingface_hub import HfApi
    except ImportError as exc:
        raise SystemExit("Instale requirements-dataseek.txt.") from exc

    info = HfApi().dataset_info(DATASET_ID, revision=args.revision, files_metadata=True)
    resolved = str(info.sha)
    if resolved != PINNED_REVISION:
        raise SystemExit(f"Revisão resolvida divergiu: {resolved}")
    files = []
    for sibling in info.siblings or []:
        name = str(getattr(sibling, "rfilename", ""))
        if not name.endswith(".parquet"):
            continue
        lfs = getattr(sibling, "lfs", None)
        if isinstance(lfs, dict):
            digest = str(lfs.get("sha256", "") or "")
            size = lfs.get("size")
        elif lfs is not None:
            digest = str(getattr(lfs, "sha256", "") or "")
            size = getattr(lfs, "size", None)
        else:
            digest, size = "", None
        files.append({"name": name, "sha256": digest, "size_bytes": size})
    if not files:
        raise SystemExit("Nenhum arquivo Parquet encontrado na revisão pinada.")

    dataset = load_dataset(
        DATASET_ID, split="train", streaming=True, revision=PINNED_REVISION
    )
    report = audit_rows(dataset, revision=resolved, max_rows=args.max_rows)
    report["parquet_files"] = files
    report["parquet_file_count"] = len(files)
    report["max_rows_requested"] = args.max_rows
    report["full_dataset_scan"] = args.max_rows == 0
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(
        json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    print(json.dumps({
        "status": report["status"],
        "rows_read": report["rows_read"],
        "source_tag_counts": report["source_tag_counts"],
        "rights_status_counts": report["rights_status_counts"],
        "characters_observed_total": report["characters_observed_total"],
        "possible_pii_record_flags": report["possible_pii_record_flags"],
        "full_text_persisted": False,
        "training_started": False,
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
