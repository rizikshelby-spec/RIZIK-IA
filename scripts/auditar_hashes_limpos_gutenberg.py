#!/usr/bin/env python3
"""Calculate the production-clean text SHA-256 for five Gutenberg sources in quarantine.

Downloads and cleans using scripts.importar_gutenberg_ptbr_review.clean_payload.
The cleaned texts live only in a temporary directory; only hashes and statistics are emitted.
"""
from __future__ import annotations

import argparse
import json
import re
import tempfile
from pathlib import Path
from typing import Any

try:
    from importar_gutenberg_ptbr_review import import_candidates
except ModuleNotFoundError:
    from scripts.importar_gutenberg_ptbr_review import import_candidates

EXPECTED_IDS = ("30341", "28691", "29161", "63606", "34750")


def build_clean_hash_report(
    candidate_manifest: dict[str, Any],
    clean_manifest: dict[str, Any],
    import_report: dict[str, Any],
) -> dict[str, Any]:
    candidates = candidate_manifest.get("additional_discoveries_quarantined")
    if not isinstance(candidates, list):
        raise ValueError("Manifesto não contém additional_discoveries_quarantined.")
    by_id = {str(x["source_id"]).split("-", 1)[1]: x for x in candidates}
    if set(by_id) != set(EXPECTED_IDS):
        raise ValueError("IDs do manifesto candidato não correspondem aos cinco itens suplementares.")
    if import_report.get("works_requested") != len(EXPECTED_IDS):
        raise ValueError("O importador não recebeu exatamente cinco obras.")
    if import_report.get("works_processed", 0) + import_report.get("works_rejected", 0) != len(EXPECTED_IDS):
        raise ValueError("Contagem processada/rejeitada não reconcilia com os cinco IDs.")
    if import_report.get("training_started") is not False:
        raise ValueError("Sinalização inesperada de treinamento.")
    if import_report.get("active_corpus_modified") is not False or import_report.get("checkpoint_modified") is not False:
        raise ValueError("A importação candidata declarou alteração de corpus ativo/checkpoint.")

    sources = clean_manifest.get("sources")
    documents = clean_manifest.get("documents")
    if not isinstance(sources, list) or not isinstance(documents, list):
        raise ValueError("Manifesto de limpeza sem fontes/documentos.")
    source_by_id = {str(x["source_ebook_id"]): x for x in sources}
    document_by_source = {str(x["source_id"]).split("-")[-1]: x for x in documents}
    rejected_by_id = {str(x["ebook_id"]): x for x in import_report.get("rejected_books", [])}
    processed_ids = set(source_by_id)
    if processed_ids != set(document_by_source):
        raise ValueError("Fontes e documentos limpos não correspondem.")
    if processed_ids & set(rejected_by_id):
        raise ValueError("Um mesmo ID está marcado como processado e rejeitado.")
    if processed_ids | set(rejected_by_id) != set(EXPECTED_IDS):
        raise ValueError("IDs processados/rejeitados não cobrem exatamente as cinco obras.")
    if len(processed_ids) != import_report.get("works_processed"):
        raise ValueError("Contagem de manifest sources não corresponde ao import report.")

    result_rows = []
    for ebook_id in EXPECTED_IDS:
        candidate = by_id[ebook_id]
        if ebook_id in rejected_by_id:
            reject = rejected_by_id[ebook_id]
            reason = str(reject.get("reason", "")).strip()
            if not reason:
                raise ValueError(f"PG-{ebook_id}: rejeição sem motivo explícito.")
            result_rows.append({
                "source_id": candidate["source_id"],
                "ebook_id": ebook_id,
                "title": candidate["title"],
                "author": candidate["author"],
                "source_url": candidate["ebook_url"],
                "source_raw_sha256": candidate["source_sha256"],
                "source_body_sha256": candidate["body_sha256"],
                "clean_text_sha256": None,
                "review_hash_binding": "not_ready_clean_text_hash_missing",
                "review_ready": False,
                "cleaning_status": "blocked_by_official_cleaner",
                "cleaning_block_reason": reason,
                "training_permission": False,
                "commercial_use_allowed": False,
                "checkpoint_distribution_permission": False,
                "independent_reviews_complete": False,
                "imported_to_active_corpus": False,
                "split": None,
            })
            continue

        clean_source = source_by_id[ebook_id]
        document = document_by_source[ebook_id]
        raw_hash = str(clean_source.get("source_sha256", "")).lower()
        clean_hash = str(clean_source.get("clean_sha256", "")).lower()
        if raw_hash != str(candidate.get("source_sha256", "")).lower():
            raise ValueError(f"PG-{ebook_id}: hash bruto mudou desde a auditoria anterior.")
        if not re.fullmatch(r"[0-9a-f]{64}", clean_hash):
            raise ValueError(f"PG-{ebook_id}: clean_sha256 ausente/inválido.")
        if document.get("sha256") != clean_hash:
            raise ValueError(f"PG-{ebook_id}: hash do documento diverge do manifesto limpo.")
        if clean_source.get("training_permission") is not False:
            raise ValueError(f"PG-{ebook_id}: permissão de treinamento inesperadamente positiva.")
        if clean_source.get("commercial_use_allowed") is not False:
            raise ValueError(f"PG-{ebook_id}: permissão comercial inesperadamente positiva.")
        if clean_source.get("checkpoint_distribution_permission") is not False:
            raise ValueError(f"PG-{ebook_id}: permissão de checkpoint inesperadamente positiva.")
        if clean_source.get("legal_reviewed") is not False:
            raise ValueError(f"PG-{ebook_id}: revisão jurídica inesperadamente aprovada.")
        if document.get("split") != "unassigned_quarantine":
            raise ValueError(f"PG-{ebook_id}: split inesperado.")

        result_rows.append({
            "source_id": candidate["source_id"],
            "ebook_id": ebook_id,
            "title": candidate["title"],
            "author": candidate["author"],
            "source_url": candidate["ebook_url"],
            "plain_text_url": clean_source["download_url"],
            "source_raw_sha256": raw_hash,
            "source_body_sha256": candidate["body_sha256"],
            "clean_text_sha256": clean_hash,
            "raw_bytes": clean_source["raw_bytes"],
            "clean_characters": clean_source["clean_characters"],
            "letter_characters": clean_source["letter_characters"],
            "figure_markers_removed": clean_source["figure_markers_removed"],
            "gutenberg_end_credit_lines_removed": clean_source["gutenberg_end_credit_lines_removed"],
            "family": document.get("family"),
            "review_hash_binding": "clean_text_sha256",
            "review_ready": True,
            "cleaning_status": "passed_official_cleaner",
            "training_permission": False,
            "commercial_use_allowed": False,
            "checkpoint_distribution_permission": False,
            "independent_reviews_complete": False,
            "imported_to_active_corpus": False,
            "split": None,
        })

    rejected_ids = sorted(set(rejected_by_id))
    return {
        "schema_version": 1,
        "status": "blocked_cleaning_rejections" if rejected_ids else "clean_hashes_pinned_pending_human_review",
        "records_count": len(result_rows),
        "review_ready_count": len(processed_ids),
        "blocked_count": len(rejected_ids),
        "review_ready_ids": [x["ebook_id"] for x in result_rows if x["review_ready"]],
        "blocked_ids": rejected_ids,
        "records": result_rows,
        "cleaner": "scripts/importar_gutenberg_ptbr_review.py::clean_payload",
        "review_hash_binding": "Only review_ready records can be reviewed for approval, and reviewers must examine the exact NFC-normalized cleaned text identified by clean_text_sha256. Raw/body hashes are provenance links only.",
        "limitations": [
            "Clean hashes identify exact bytes emitted by the current production quarantine cleaner, not legal permissions.",
            "Clean text files are held only in temporary runner storage and are not uploaded or committed.",
            "Items rejected by the official cleaner remain blocked; no filter was relaxed to force hashes.",
            "A code or cleaner change that alters output bytes requires new hashes and fresh reviews.",
            "The three João Marques works remain one author family even if some are blocked from clean-text review.",
        ],
        "side_effects": {
            "source_text_committed": False,
            "source_text_artifact_uploaded": False,
            "active_corpus_modified": False,
            "rag_or_embeddings_updated": False,
            "splits_assigned": False,
            "training_started": False,
            "sft_started": False,
            "checkpoint_modified": False,
        },
        "next_gate": "Obtain three distinct human reviews bound to clean_text_sha256 for review-ready sources; resolve wrapper rejection for blocked sources without weakening the cleaner; then run Brazil rights, diversity and strict corpus preflight.",
    }


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--candidate-manifest", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    candidate_manifest = json.loads(args.candidate_manifest.read_text(encoding="utf-8"))
    with tempfile.TemporaryDirectory(prefix="bach-gutenberg-clean-review-") as temp:
        output_dir = Path(temp) / "candidate"
        import_report = import_candidates(output_dir, list(EXPECTED_IDS))
        clean_manifest = json.loads((output_dir / "fontes.json").read_text(encoding="utf-8"))
        report = build_clean_hash_report(candidate_manifest, clean_manifest, import_report)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({
        "status": report["status"],
        "records_count": report["records_count"],
        "review_hash_binding": report["review_hash_binding"],
        "training_started": report["side_effects"]["training_started"],
        "checkpoint_modified": report["side_effects"]["checkpoint_modified"],
        "output": str(args.output),
    }, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
