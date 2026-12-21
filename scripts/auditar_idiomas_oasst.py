#!/usr/bin/env python3
"""Audita somente metadados de idioma das revisões fixadas OASST1/OASST2.

Não persiste texto, IDs de mensagens ou identificadores de usuário. O relatório
serve para distinguir pt-BR de variantes pt/pt-PT antes de qualquer ampliação.
"""
from __future__ import annotations

import argparse
import json
from collections import Counter
from pathlib import Path
from typing import Any, Callable
import sys

REPOSITORY_ROOT = Path(__file__).resolve().parents[1]
if str(REPOSITORY_ROOT) not in sys.path:
    sys.path.insert(0, str(REPOSITORY_ROOT))

from scripts.importar_oasst_ptbr import DATASETS, load_oasst_ready_messages


def normalize_language(value: Any) -> str:
    """Normaliza separador e caixa sem transformar 'pt' ou 'pt-PT' em pt-BR."""
    raw = str(value or "").strip()
    if not raw:
        return "<missing>"
    return raw.replace("_", "-").casefold()


def summarize_languages(rows: list[dict[str, Any]]) -> dict[str, Any]:
    raw_counts: Counter[str] = Counter()
    normalized_counts: Counter[str] = Counter()

    for row in rows:
        raw = str(row.get("lang") or "").strip() or "<missing>"
        raw_counts[raw] += 1
        normalized_counts[normalize_language(raw)] += 1

    portuguese = {
        code: count
        for code, count in sorted(normalized_counts.items())
        if code == "pt" or code.startswith("pt-")
    }
    brazilian_aliases = {
        raw: count
        for raw, count in sorted(raw_counts.items())
        if normalize_language(raw) == "pt-br" and raw != "pt-BR"
    }

    return {
        "records": len(rows),
        "distinct_raw_language_tags": len(raw_counts),
        "pt_br_exact_tag_records": raw_counts.get("pt-BR", 0),
        "pt_br_normalized_records": normalized_counts.get("pt-br", 0),
        "pt_br_noncanonical_aliases": brazilian_aliases,
        "generic_pt_records": normalized_counts.get("pt", 0),
        "pt_pt_records": normalized_counts.get("pt-pt", 0),
        "portuguese_language_tags": portuguese,
        "top_raw_language_tags": dict(raw_counts.most_common(20)),
    }


def build_report(
    datasets: tuple[dict[str, Any], ...] = DATASETS,
    loader: Callable[[dict[str, Any]], list[dict[str, Any]]] = load_oasst_ready_messages,
) -> dict[str, Any]:
    per_dataset: dict[str, Any] = {}
    total_rows = 0
    combined: list[dict[str, Any]] = []

    for dataset in datasets:
        rows = loader(dataset)
        summary = summarize_languages(rows)
        per_dataset[str(dataset["slug"])] = {
            "dataset_id": dataset["dataset_id"],
            "revision": dataset["revision"],
            "file_sha256": dataset["sha256"],
            **summary,
        }
        total_rows += len(rows)
        combined.extend(rows)

    return {
        "schema_version": 1,
        "status": "completed_metadata_only",
        "datasets": per_dataset,
        "total_records": total_rows,
        "combined_language_summary": summarize_languages(combined),
        "raw_text_saved": False,
        "message_ids_saved": False,
        "user_ids_saved": False,
        "training_started": False,
        "decision": (
            "Não altera filtros nem permissões. pt-BR é contado separadamente; "
            "pt genérico e pt-PT continuam exigindo revisão antes de qualquer inclusão."
        ),
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", default="artifacts/oasst-language-audit.json")
    args = parser.parse_args()
    report = build_report()
    target = Path(args.out)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(
        json.dumps(report, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(json.dumps({
        "status": report["status"],
        "total_records": report["total_records"],
        "combined_language_summary": report["combined_language_summary"],
        "report": str(target),
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
