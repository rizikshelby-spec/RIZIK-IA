#!/usr/bin/env python3
"""Combine independently validated pretraining corpora without changing permissions.

The script preserves every source and whole-document split, copies text byte-for-byte,
and refuses duplicate IDs, duplicate paths, missing files, mismatched hashes, or
documents whose split is not explicit. It does not train or publish a model.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import shutil
import tempfile
from collections import Counter
from pathlib import Path
from typing import Any
import sys

# Make "python scripts/combinar_corpus_pretraining.py" work from the repo root
# and from workflow runners where scripts/ is placed first on sys.path.
REPOSITORY_ROOT = Path(__file__).resolve().parents[1]
if str(REPOSITORY_ROOT) not in sys.path:
    sys.path.insert(0, str(REPOSITORY_ROOT))

from validar_corpus import validate_text_corpus


def sha256(payload: bytes) -> str:
    return hashlib.sha256(payload).hexdigest()


def _load_validated_corpus(root: Path) -> tuple[dict[str, Any], list[dict[str, Any]]]:
    manifest_path = root / "fontes.json"
    validation = validate_text_corpus(root, manifest_path)
    manifest_bytes = manifest_path.read_bytes()
    manifest = json.loads(manifest_bytes.decode("utf-8"))
    if manifest.get("schema_version") != 1:
        raise ValueError(f"{root}: schema_version precisa ser 1.")
    docs = manifest.get("documents")
    sources = manifest.get("sources")
    if not isinstance(docs, list) or not isinstance(sources, list):
        raise ValueError(f"{root}: manifesto precisa ter sources e documents como listas.")
    return {
        "root": root,
        "manifest": manifest,
        "manifest_bytes": manifest_bytes,
        "manifest_sha256": sha256(manifest_bytes),
        "validation": validation,
        "sources": sources,
        "documents": docs,
    }, docs


def combine_corpora(
    gutenberg_dir: str | Path,
    legislation_dir: str | Path,
    output_dir: str | Path,
) -> dict[str, Any]:
    gutenberg_root = Path(gutenberg_dir).resolve()
    legislation_root = Path(legislation_dir).resolve()
    output = Path(output_dir).resolve()

    if gutenberg_root == legislation_root or output in {gutenberg_root, legislation_root}:
        raise ValueError("Os diretórios de entrada e saída precisam ser distintos.")
    if output.exists() and any(output.iterdir()):
        raise FileExistsError(f"Diretório de saída não está vazio: {output}")

    inputs = [
        _load_validated_corpus(gutenberg_root)[0],
        _load_validated_corpus(legislation_root)[0],
    ]

    all_sources: list[dict[str, Any]] = []
    all_documents: list[dict[str, Any]] = []
    seen_sources: set[str] = set()
    seen_paths: set[str] = set()
    split_counts: Counter = Counter()
    split_chars: Counter = Counter()
    source_counts: Counter = Counter()

    output.mkdir(parents=True, exist_ok=True)
    temporary = Path(tempfile.mkdtemp(prefix=".bach-combined-", dir=str(output.parent)))
    try:
        for corpus in inputs:
            root = corpus["root"]
            manifest = corpus["manifest"]
            prefix = (
                "gutenberg"
                if "gutenberg" in str(manifest.get("corpus_id", manifest.get("corpus", ""))).casefold()
                else "legislacao"
            )
            input_sources = {
                str(source.get("id", "")).strip(): source
                for source in corpus["sources"]
            }
            if len(input_sources) != len(corpus["sources"]) or "" in input_sources:
                raise ValueError(f"{root}: IDs de fonte ausentes ou duplicados.")

            for source_id, source in input_sources.items():
                if source_id in seen_sources:
                    raise ValueError(f"ID de fonte duplicado entre corpora: {source_id}")
                if source.get("training_permission") is not True:
                    raise PermissionError(f"Fonte sem treinamento autorizado: {source_id}")
                if source.get("commercial_use_allowed") is not True:
                    raise PermissionError(f"Fonte sem uso comercial autorizado: {source_id}")
                if source.get("legal_reviewed") is not True:
                    raise PermissionError(f"Fonte sem revisão documentada: {source_id}")
                seen_sources.add(source_id)
                all_sources.append(source)
                source_counts[prefix] += 1

            for item in corpus["documents"]:
                original_path = str(item.get("path", "")).strip()
                source_id = str(item.get("source_id", "")).strip()
                split = str(item.get("split", "")).strip()
                if split not in {"train", "validation", "test"}:
                    raise ValueError(f"{root}: split explícito ausente ou inválido em {original_path}.")
                if source_id not in input_sources:
                    raise ValueError(f"{root}: source_id não existe: {source_id}")
                source = input_sources[source_id]
                if source.get("training_permission") is not True:
                    raise PermissionError(f"Documento sem permissão de treino: {source_id}")

                source_path = (root / original_path).resolve()
                if root not in source_path.parents or not source_path.is_file():
                    raise ValueError(f"Caminho de documento inválido ou ausente: {original_path}")
                raw = source_path.read_bytes()
                actual_sha = sha256(raw)
                if actual_sha != str(item.get("sha256", "")).lower():
                    raise ValueError(f"Hash divergente na entrada: {original_path}")
                raw.decode("utf-8", errors="strict")

                safe_name = Path(original_path).name
                relative = f"{prefix}/{safe_name}"
                if relative in seen_paths:
                    raise ValueError(f"Nome de documento duplicado após prefixo: {relative}")
                seen_paths.add(relative)

                destination = temporary / relative
                destination.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(source_path, destination)
                if sha256(destination.read_bytes()) != actual_sha:
                    raise AssertionError(f"Cópia não preservou bytes: {relative}")

                copied = dict(item)
                copied["path"] = relative
                copied["sha256"] = actual_sha
                copied["split"] = split
                # Preserve explicit genre metadata; classify the two pinned
                # source families without guessing from document titles.
                if prefix == "gutenberg":
                    copied["content_family"] = item.get("content_family") or source.get("content_family") or "literature"
                    copied["genre"] = item.get("genre") or source.get("genre") or "unclassified"
                elif prefix == "legislacao":
                    copied["content_family"] = item.get("content_family") or "official_legal_text"
                    copied["genre"] = item.get("genre") or "official_law"
                else:
                    copied["content_family"] = item.get("content_family") or source.get("content_family") or ""
                    copied["genre"] = item.get("genre") or source.get("genre") or ""
                copied["families"] = item.get("families") or {
                    "origin": f"{source_id}",
                    "authorship": f"{source.get('author', 'unknown')}:{source_id}",
                    "task": f"{prefix}-long-form-text",
                    "structure": f"whole-document:{source_id}",
                }
                copied["combined_from"] = prefix
                all_documents.append(copied)
                split_counts[split] += 1
                split_chars[split] += len(raw.decode("utf-8").strip())

        if split_counts["train"] < 3 or not split_counts["validation"] or not split_counts["test"]:
            raise ValueError(f"Splits combinados insuficientes: {dict(split_counts)}")

        excluded = []
        for corpus in inputs:
            for item in corpus["manifest"].get("excluded_acts", []):
                if item not in excluded:
                    excluded.append(item)

        combined_manifest = {
            "schema_version": 1,
            "corpus_id": "bach-approved-gutenberg-plus-official-legislation-ptbr-2026-12-21",
            "corpus": "BACH authorized long-form pretraining text — Gutenberg + official federal acts",
            "sources": all_sources,
            "documents": all_documents,
            "input_corpora": [
                {
                    "root_corpus": corpus["manifest"].get("corpus_id", corpus["manifest"].get("corpus")),
                    "manifest_sha256": corpus["manifest_sha256"],
                    "documents": len(corpus["documents"]),
                    "sources": len(corpus["sources"]),
                    "validation": corpus["validation"],
                }
                for corpus in inputs
            ],
            "excluded_acts": excluded,
            "whole_document_splits_preserved": True,
            "all_source_permissions_checked": True,
            "training_started": False,
            "active_corpus_modified": False,
            "checkpoint_modified": False,
        }
        (temporary / "fontes.json").write_text(
            json.dumps(combined_manifest, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )

        report = {
            "schema_version": 1,
            "status": "combined_authorized_pretraining_candidate",
            "source_counts": dict(sorted(source_counts.items())),
            "document_counts": dict(sorted(split_counts.items())),
            "characters_by_split": dict(sorted(split_chars.items())),
            "total_documents": len(all_documents),
            "total_sources": len(all_sources),
            "total_characters": sum(split_chars.values()),
            "input_manifest_sha256": {
                "gutenberg": inputs[0]["manifest_sha256"],
                "legislation": inputs[1]["manifest_sha256"],
            },
            "excluded_acts": excluded,
            "whole_document_splits_preserved": True,
            "all_text_hashes_verified": True,
            "training_started": False,
            "active_corpus_modified": False,
            "checkpoint_modified": False,
        }
        (temporary / "preparation-report.json").write_text(
            json.dumps(report, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )
        temporary.rename(output)
    except Exception:
        if temporary.exists():
            shutil.rmtree(temporary, ignore_errors=True)
        raise

    validation = validate_text_corpus(output, output / "fontes.json")
    report["combined_validation"] = validation
    (output / "preparation-report.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    return report


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--gutenberg-dir", required=True)
    parser.add_argument("--legislation-dir", required=True)
    parser.add_argument("--output-dir", default="/tmp/bach-combined-pretraining")
    args = parser.parse_args()
    report = combine_corpora(args.gutenberg_dir, args.legislation_dir, args.output_dir)
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
