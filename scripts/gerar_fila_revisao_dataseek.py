#!/usr/bin/env python3
"""Gera fila determinística de amostragem humana do corpus Dataseek em quarentena.

A fila não aprova fonte, licença, PII nem treinamento. Não altera os manifestos.
"""
from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path
from typing import Any


REVIEW_FIELDS = {
    "rights_status": "",
    "rights_reviewer": "",
    "rights_review_date": "",
    "attribution_status": "",
    "personal_data_status": "",
    "quality_status": "",
    "decision_notes": "",
    "approved_for_training": False,
}


def _rank(source_id: str, document_id: str) -> str:
    return hashlib.sha256(f"bach-review-v1:{source_id}:{document_id}".encode()).hexdigest()


def generate_review_queue(
    corpus_dir: str | Path,
    output_path: str | Path,
    per_source: int = 100,
    excerpt_chars: int = 1600,
) -> dict[str, Any]:
    root = Path(corpus_dir)
    manifest_path = root / "pretraining_text" / "fontes.json"
    if not manifest_path.is_file():
        raise FileNotFoundError(f"Manifesto agrupado ausente: {manifest_path}")
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    if manifest.get("status") != "quarantined_pending_human_review":
        raise ValueError("A fila só pode ser gerada para corpus em quarentena.")
    if manifest.get("training_permission") is not False:
        raise ValueError("O corpus não está explicitamente bloqueado para treinamento.")

    by_source: dict[str, list[dict[str, Any]]] = {}
    for doc in manifest.get("documents", []):
        source_id = str(doc.get("source_id", "")).strip()
        if not source_id:
            raise ValueError("Documento sem source_id.")
        by_source.setdefault(source_id, []).append(doc)

    output = Path(output_path)
    output.parent.mkdir(parents=True, exist_ok=True)
    selected = []
    summary = {}
    for source_id, documents in sorted(by_source.items()):
        ranked = sorted(
            documents,
            key=lambda doc: _rank(source_id, str(doc.get("document_id", ""))),
        )
        chosen = ranked[:per_source]
        summary[source_id] = {
            "documents_available": len(documents),
            "documents_sampled": len(chosen),
        }
        for doc in chosen:
            relative = str(doc.get("path", ""))
            file_path = (root / "pretraining_text" / relative).resolve()
            expected_root = (root / "pretraining_text").resolve()
            if expected_root not in file_path.parents or not file_path.is_file():
                raise ValueError(f"Caminho de documento inválido: {relative}")
            raw = file_path.read_bytes()
            actual = hashlib.sha256(raw).hexdigest()
            if actual != str(doc.get("sha256", "")).lower():
                raise ValueError(f"SHA-256 divergente: {relative}")
            text = raw.decode("utf-8")
            excerpt = text[:excerpt_chars]
            entry = {
                "review_id": f"review:{source_id}:{doc['document_id']}",
                "source_id": source_id,
                "document_id": doc["document_id"],
                "document_path": relative,
                "title": doc.get("title", ""),
                "category": doc.get("category", ""),
                "source_dataset": doc.get("source_dataset", ""),
                "source_revision": doc.get("source_revision", ""),
                "upstream_source": doc.get("upstream_source", ""),
                "original_family": doc.get("original_family", ""),
                "families": doc.get("families", {}),
                "document_sha256": actual,
                "chunk_count": doc.get("chunk_count", 0),
                # Do not publish raw excerpts from documents that have not passed
                # full PII review. A reviewer can reproduce the sample locally.
                "sample_text_included": False,
                "sample_text_chars": len(excerpt),
                "sample_text_sha256": hashlib.sha256(excerpt.encode("utf-8")).hexdigest(),
                "review": dict(REVIEW_FIELDS),
            }
            selected.append(entry)

    with output.open("w", encoding="utf-8", newline="\n") as handle:
        for entry in selected:
            handle.write(json.dumps(entry, ensure_ascii=False, sort_keys=True) + "\n")

    report = {
        "schema_version": 1,
        "status": "review_queue_pending_human_decisions",
        "sampling": "deterministic_sha256_stratified_by_source",
        "per_source_limit": per_source,
        "excerpt_chars": excerpt_chars,
        "sources": summary,
        "review_items": len(selected),
        "training_permission": False,
        "training_started": False,
        "warning": (
            "Amostragem não substitui revisão integral de direitos e inspeção de PII. "
            "Nenhum item é aprovado automaticamente. Trechos de texto não são incluídos "
            "no artefato público; a inspeção do conteúdo deve ser reproduzida localmente."
        ),
        "raw_text_included": False,
    }
    report_path = output.with_suffix(".report.json")
    report_path.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return report


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--corpus-dir", default="corpus_candidatos/dataseek_ptbr")
    parser.add_argument("--output", default="corpus_candidatos/dataseek_ptbr/fila_revisao.jsonl")
    parser.add_argument("--per-source", type=int, default=100)
    parser.add_argument("--excerpt-chars", type=int, default=1600)
    args = parser.parse_args()
    if args.per_source < 1 or args.excerpt_chars < 100:
        parser.error("--per-source deve ser positivo e --excerpt-chars >= 100.")
    print(json.dumps(generate_review_queue(
        args.corpus_dir, args.output, args.per_source, args.excerpt_chars
    ), ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
