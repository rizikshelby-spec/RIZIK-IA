#!/usr/bin/env python3
"""Run the diversity/scale audit against the pinned combined BACH corpus artifact.

A metadata-only overlay restores explicit, curated genre/family fields that were
added after the historical artifact was created. Text bytes are never changed.
The report is read-only and intentionally records a blocked corpus as a successful
audit result; training commands must call the fail-closed gate directly.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import shutil
import tempfile
from pathlib import Path
from typing import Any
import sys

# Support direct execution via `python scripts/...py` in CI and locally.
REPOSITORY_ROOT = Path(__file__).resolve().parents[1]
if str(REPOSITORY_ROOT) not in sys.path:
    sys.path.insert(0, str(REPOSITORY_ROOT))

from scripts.auditar_diversidade_pretraining import audit_pretraining_corpus

GUTENBERG_GENRES = {
    "55752": "novel",
    "55682": "novel",
    "67535": "novel",
    "67162": "novel",
    "53101": "novel",
    "67780": "novel",
    "56737": "novel",
    "57001": "short_story_collection",
    "33056": "short_story_collection",
    "61653": "poetry",
    "55797": "novel",
    "67935": "short_story_collection",
}

OFFICIAL_LAW_IDS = {
    "act-constituicao-1988",
    "act-lei-10406-2002",
    "act-lei-8078-1990",
    "act-lei-9610-1998",
    "act-lei-9784-1999",
    "act-lei-8112-1990",
    "act-lei-8987-1995",
    "act-lei-8742-1993",
    "act-lei-12527-2011",
    "act-lei-12965-2014",
    "act-lei-13709-2018",
}

OVERLAY_VERSION = "bach-approved-pretraining-taxonomy-v1"


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def annotate_manifest(manifest: dict[str, Any]) -> dict[str, Any]:
    """Return a metadata-enriched copy; unknown sources fail closed."""
    result = json.loads(json.dumps(manifest, ensure_ascii=False))
    sources = result.get("sources")
    documents = result.get("documents")
    if not isinstance(sources, list) or not isinstance(documents, list):
        raise ValueError("Manifesto combinado precisa conter sources e documents.")
    source_by_id: dict[str, dict[str, Any]] = {}
    for source in sources:
        sid = str(source.get("id", "")).strip()
        if not sid or sid in source_by_id:
            raise ValueError("Fonte sem ID ou com ID duplicado.")
        if sid.startswith("gutenberg-"):
            ebook_id = sid.split("-", 1)[1]
            if ebook_id not in GUTENBERG_GENRES:
                raise ValueError(f"Obra Gutenberg sem gênero curado: {sid}")
            source["content_family"] = "literature"
            source["genre"] = GUTENBERG_GENRES[ebook_id]
        elif sid in OFFICIAL_LAW_IDS:
            source["content_family"] = "official_legal_text"
            source["genre"] = "official_law"
        else:
            raise ValueError(f"Fonte fora da taxonomia aprovada: {sid}")
        source_by_id[sid] = source

    expected_sources = {f"gutenberg-{ebook_id}" for ebook_id in GUTENBERG_GENRES} | OFFICIAL_LAW_IDS
    if set(source_by_id) != expected_sources:
        raise ValueError(
            "IDs do pacote combinado diferem da allowlist curada; "
            f"missing={sorted(expected_sources - set(source_by_id))}; "
            f"unexpected={sorted(set(source_by_id) - expected_sources)}"
        )

    seen_document_paths: set[str] = set()
    for document in documents:
        path = str(document.get("path", "")).strip()
        sid = str(document.get("source_id", "")).strip()
        source = source_by_id.get(sid)
        if not path or path in seen_document_paths:
            raise ValueError(f"Caminho documental ausente/duplicado: {path!r}")
        if source is None:
            raise ValueError(f"Documento referencia fonte ausente: {sid}")
        seen_document_paths.add(path)
        document["content_family"] = source["content_family"]
        document["genre"] = source["genre"]
        if source["content_family"] == "literature":
            document["author"] = str(source.get("author", "")).strip()
            if not document["author"]:
                raise ValueError(f"Autoria literária ausente: {sid}")

    if len(documents) != 23 or len(sources) != 23:
        raise ValueError("O pacote histórico deve conter exatamente 23 documentos/fontes.")
    return result


def audit_combined_bundle(
    data_dir: str | Path,
    output_path: str | Path,
    *,
    large_parameters: int = 2_215_296,
    compact_parameters: int = 68_928,
) -> dict[str, Any]:
    root = Path(data_dir).resolve()
    manifest_path = root / "fontes.json"
    budget_path = root / "token-budget.json"
    preparation_path = root / "preparation-report.json"
    for path in (manifest_path, budget_path, preparation_path):
        if not path.is_file():
            raise FileNotFoundError(f"Arquivo obrigatório ausente: {path}")

    original_manifest_hash = sha256_file(manifest_path)
    budget_hash = sha256_file(budget_path)
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    budget = json.loads(budget_path.read_text(encoding="utf-8"))
    preparation = json.loads(preparation_path.read_text(encoding="utf-8"))

    if budget.get("source_manifest_sha256") != original_manifest_hash:
        raise ValueError("token-budget.json não corresponde ao manifesto original do artefato.")
    if preparation.get("status") != "combined_authorized_pretraining_candidate":
        raise ValueError("O artefato não está marcado como candidato combinado validado.")
    if preparation.get("training_started") is not False:
        raise ValueError("O artefato histórico não comprova ausência de treinamento.")
    if preparation.get("active_corpus_modified") is not False:
        raise ValueError("O artefato indica alteração do corpus ativo.")
    if preparation.get("checkpoint_modified") is not False:
        raise ValueError("O artefato indica alteração de checkpoint.")
    if "Lei 11.340/2006" not in preparation.get("excluded_acts", []):
        raise ValueError("A exclusão expressa da Lei 11.340/2006 não foi preservada.")

    annotated = annotate_manifest(manifest)
    with tempfile.TemporaryDirectory(prefix="bach-real-pretraining-audit-") as temp:
        audit_root = Path(temp) / "corpus"
        shutil.copytree(root, audit_root)
        (audit_root / "fontes.json").write_text(
            json.dumps(annotated, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )

        large = audit_pretraining_corpus(
            audit_root, audit_root / "token-budget.json",
            target_parameters=large_parameters,
        )
        compact = audit_pretraining_corpus(
            audit_root, audit_root / "token-budget.json",
            target_parameters=compact_parameters,
        )

    report = {
        "schema_version": 1,
        "audit_id": "BACH-REAL-COMBINED-CORPUS-AUDIT-2026-12-23",
        "status": "completed_with_blockers",
        "source_artifact": {
            "run_id": 50955381869,
            "artifact_id": 17503648068,
            "artifact_name": "bach-approved-pretraining-corpus-candidate",
            "artifact_archive_sha256": "866ce9733b97e4f00cce4be680e84012b600f47f653d403db43f027d4f0520d8",
            "original_manifest_sha256": original_manifest_hash,
            "token_budget_sha256": budget_hash,
        },
        "metadata_overlay": OVERLAY_VERSION,
        "tokenizer": budget.get("tokenizer"),
        "preparation": {
            "document_counts": preparation.get("document_counts"),
            "source_counts": preparation.get("source_counts"),
            "characters_by_split": preparation.get("characters_by_split"),
            "excluded_acts": preparation.get("excluded_acts"),
        },
        "large_model": large,
        "compact_model": compact,
        "summary": {
            "large_model_passed": large["status"] == "passed",
            "compact_model_passed": compact["status"] == "passed",
            "no_duplicate_text_files": not large["duplicate_content"],
            "training_started": False,
            "sft_started": False,
            "weights_modified": False,
            "checkpoints_modified": False,
            "publication_approved": False,
        },
        "decision": (
            "BLOCKED: expand authorized Portuguese data and author diversity, preserve "
            "unseen authors in validation/test, and rerun this audit before any new "
            "pretraining or SFT."
        ),
    }

    output = Path(output_path)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(
        json.dumps(report, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    return report


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data-dir", required=True)
    parser.add_argument("--output", required=True)
    args = parser.parse_args()
    report = audit_combined_bundle(args.data_dir, args.output)
    print(json.dumps({
        "status": report["status"],
        "large_model": report["large_model"]["status"],
        "large_tokens_per_parameter": report["large_model"]["train_tokens_per_parameter"],
        "large_author_dominance": report["large_model"]["dominant_literary_author_share"],
        "compact_model": report["compact_model"]["status"],
        "compact_tokens_per_parameter": report["compact_model"]["train_tokens_per_parameter"],
        "training_started": report["summary"]["training_started"],
        "report": str(args.output),
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
