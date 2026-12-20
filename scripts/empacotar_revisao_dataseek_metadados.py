#!/usr/bin/env python3
"""Empacota somente metadados para revisão; não publica textos brutos candidatos."""
from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any


SOURCE_FIELDS = (
    "id", "title", "author", "url", "license", "license_url", "access_date",
    "source_dataset", "source_dataset_revision", "upstream_source",
    "upstream_source_url", "citation", "training_permission",
    "commercial_use_allowed", "legal_reviewed", "review_note",
    "permission_reference", "pii_scrubbed", "pii_review_required",
)
DOCUMENT_FIELDS = (
    "source_id", "document_id", "title", "category", "sha256",
    "original_family", "families", "chunk_count", "source_dataset",
    "source_revision", "upstream_source", "book_type", "publication",
    "publication_date",
)


def package_metadata_only(
    corpus_dir: str | Path,
    output_dir: str | Path,
) -> dict[str, Any]:
    root = Path(corpus_dir)
    output = Path(output_dir)
    if output.exists() and any(output.iterdir()):
        raise FileExistsError(f"{output} já contém arquivos.")
    pretraining_root = root / "pretraining_text"
    manifest_path = pretraining_root / "fontes.json"
    if not manifest_path.is_file():
        raise FileNotFoundError(f"Manifesto ausente: {manifest_path}")
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    if manifest.get("status") != "quarantined_pending_human_review":
        raise ValueError("O corpus precisa permanecer em quarentena.")
    if manifest.get("training_permission") is not False:
        raise ValueError("Permissão de treinamento precisa permanecer false.")

    safe_sources = []
    for source in manifest.get("sources", []):
        safe_sources.append({
            key: source.get(key)
            for key in SOURCE_FIELDS
            if key in source
        })

    safe_documents = []
    for document in manifest.get("documents", []):
        safe_documents.append({
            key: document.get(key)
            for key in DOCUMENT_FIELDS
            if key in document
        })

    queue_path = root / "fila_revisao.jsonl"
    queue_rows = []
    if queue_path.is_file():
        for line_number, line in enumerate(queue_path.read_text(encoding="utf-8").splitlines(), 1):
            if not line.strip():
                continue
            row = json.loads(line)
            if "sample_text" in row or row.get("sample_text_included") is True:
                raise ValueError(
                    f"Fila de revisão ainda contém texto bruto na linha {line_number}."
                )
            queue_rows.append(row)

    output.mkdir(parents=True, exist_ok=True)
    (output / "fontes.json").write_text(
        json.dumps({
            "schema_version": 1,
            "status": "quarantined_pending_human_review",
            "corpus_type": "metadata_only_review_bundle",
            "sources": safe_sources,
            "documents": safe_documents,
            "human_review_attestation": {
                "status": "user_reports_reviewed",
                "item_level_decisions_recorded": False,
                "training_permission_granted": False,
                "note": (
                    "O usuário informou que revisou os materiais, mas não registrou "
                    "decisões por item. A revisão declarada não equivale a autorização "
                    "de treinamento nem a aprovação automática de direitos/PII."
                ),
            },
            "training_permission": False,
            "training_started": False,
            "raw_text_included": False,
        }, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    with (output / "fila_revisao.jsonl").open("w", encoding="utf-8", newline="\n") as handle:
        for row in queue_rows:
            handle.write(json.dumps(row, ensure_ascii=False, sort_keys=True) + "\n")

    report_sources = {}
    import_report_path = root / "relatorio_importacao.json"
    if import_report_path.is_file():
        raw_import_report = json.loads(import_report_path.read_text(encoding="utf-8"))
        safe_datasets = {}
        for dataset_key, dataset_report in raw_import_report.get("datasets", {}).items():
            safe_datasets[dataset_key] = {
                key: dataset_report.get(key)
                for key in (
                    "repo_id", "resolved_commit", "source_files", "rows_read",
                    "documents_accepted", "documents_rejected_by_reason",
                    "candidate_file", "training_permission", "training_started",
                )
                if key in dataset_report
            }
        report_sources["relatorio_importacao.json"] = {
            "schema_version": raw_import_report.get("schema_version"),
            "status": raw_import_report.get("status"),
            "datasets": safe_datasets,
            "rows_read_total": raw_import_report.get("rows_read_total"),
            "documents_accepted_total": raw_import_report.get("documents_accepted_total"),
            "documents_rejected_by_reason_total": raw_import_report.get("documents_rejected_by_reason_total"),
            "training_permission": raw_import_report.get("training_permission"),
            "training_started": raw_import_report.get("training_started"),
        }
    grouped_report_path = pretraining_root / "relatorio_agrupamento.json"
    if grouped_report_path.is_file():
        report_sources["relatorio_agrupamento.json"] = json.loads(
            grouped_report_path.read_text(encoding="utf-8")
        )
    queue_report_path = root / "fila_revisao.report.json"
    if queue_report_path.is_file():
        report_sources["fila_revisao.report.json"] = json.loads(
            queue_report_path.read_text(encoding="utf-8")
        )

    # Keep reports aggregate-only: no document body or sample text fields.
    (output / "relatorios.json").write_text(
        json.dumps(report_sources, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    readme = (
        "Pacote público de revisão Dataseek — somente metadados.\n\n"
        "Este pacote não contém corpus_candidatos/*.jsonl, arquivos .txt, "
        "amostras de texto nem conteúdo integral. Contém identificadores, "
        "proveniência, licenças declaradas, hashes e campos de decisão humana.\n"
        "A inspeção de conteúdo deve ser reproduzida em ambiente local controlado "
        "a partir da fonte pública fixada e dos IDs indicados. Nenhum item foi "
        "aprovado e nenhuma permissão de treinamento foi concedida.\n"
    )
    (output / "LEIA-ME.txt").write_text(readme, encoding="utf-8")

    return {
        "status": "metadata_only_quarantine_bundle",
        "sources": len(safe_sources),
        "documents": len(safe_documents),
        "review_queue_items": len(queue_rows),
        "raw_text_included": False,
        "training_permission": False,
        "training_started": False,
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--corpus-dir", default="corpus_candidatos/dataseek_ptbr")
    parser.add_argument("--output-dir", default="corpus_candidatos/review_bundle")
    args = parser.parse_args()
    print(json.dumps(package_metadata_only(args.corpus_dir, args.output_dir), ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
