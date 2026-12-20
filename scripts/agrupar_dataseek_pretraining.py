#!/usr/bin/env python3
"""Agrupa trechos Dataseek por obra/matéria em documentos .txt candidatos.

Não aprova licença/privacidade, não altera corpus ativo e nunca inicia treinamento.
Todo documento é ligado à fonte e às famílias de origem para separação sem vazamento.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any


def _safe_stem(value: str) -> str:
    return re.sub(r"[^A-Za-z0-9_.-]+", "_", value).strip("._-")[:100] or "document"


def _clean_text(value: Any) -> str:
    if not isinstance(value, str):
        return ""
    text = unicodedata.normalize("NFC", value).replace("\x00", " ")
    text = re.sub(r"[ \t\r\f\v]+", " ", text)
    text = re.sub(r"\n[ \t]+", "\n", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def _chunk_sort_key(dataset_key: str, row: dict[str, Any]):
    metadata = row.get("metadata") or {}
    if dataset_key == "books":
        raw_id = str(metadata.get("row_id", ""))
    else:
        raw_id = str(metadata.get("article_id", ""))
    match = re.search(r"\d+", raw_id)
    return (int(match.group()) if match else 0, raw_id, row.get("content_sha256", ""))


def _family(dataset_key: str, metadata: dict[str, Any]) -> tuple[str, str]:
    if dataset_key == "books":
        filename = str(metadata.get("filename", "")).strip()
        if not filename or not filename.lower().endswith(".pdf"):
            raise ValueError("missing_book_filename_for_grouping")
        family = f"books:file:{filename}"
        return family, filename
    if dataset_key == "dou":
        matter_id = str(metadata.get("id_materia", "")).strip()
        if not matter_id:
            raise ValueError("missing_dou_matter_id_for_grouping")
        family = f"dou:materia:{matter_id}"
        return family, matter_id
    raise ValueError(f"unknown_dataset:{dataset_key}")


def build_grouped_corpus(input_dir: str | Path, output_dir: str | Path) -> dict[str, Any]:
    source_root = Path(input_dir)
    output_root = Path(output_dir)

    if not source_root.is_dir():
        raise FileNotFoundError(f"Diretório candidato ausente: {source_root}")
    if output_root.exists() and any(output_root.iterdir()):
        raise FileExistsError(
            f"{output_root} já contém arquivos. Use um diretório vazio para novo candidato."
        )

    input_manifest_path = source_root / "fontes.json"
    if not input_manifest_path.is_file():
        raise FileNotFoundError("Manifesto de fontes Dataseek ausente.")
    input_manifest = json.loads(input_manifest_path.read_text(encoding="utf-8"))
    sources = input_manifest.get("sources")
    if not isinstance(sources, list) or not sources:
        raise ValueError("O manifesto precisa conter uma lista de fontes.")
    source_by_id = {
        str(source.get("id", "")).strip(): source
        for source in sources if isinstance(source, dict)
    }
    if not source_by_id or "" in source_by_id:
        raise ValueError("O manifesto contém fonte sem ID.")

    grouped: dict[tuple[str, str], list[dict[str, Any]]] = defaultdict(list)
    rows_read = Counter()
    rejected = Counter()
    seen_record_ids = set()

    for dataset_key in ("books", "dou"):
        path = source_root / f"{dataset_key}.jsonl"
        if not path.is_file():
            raise FileNotFoundError(f"Arquivo candidato ausente: {path}")
        with path.open("r", encoding="utf-8") as handle:
            for line_number, line in enumerate(handle, 1):
                if not line.strip():
                    continue
                try:
                    row = json.loads(line)
                except json.JSONDecodeError as exc:
                    raise ValueError(f"{path}:{line_number}: JSON inválido: {exc}") from exc
                rows_read[dataset_key] += 1
                if not isinstance(row, dict):
                    rejected["invalid_row"] += 1
                    continue

                source_id = str(row.get("source_id", "")).strip()
                if source_id not in source_by_id:
                    raise ValueError(
                        f"{path}:{line_number}: source_id ausente ou não registrado no manifesto."
                    )
                expected_id = (
                    "DATASEEK-PTBR-BOOKS-PUBLICOS"
                    if dataset_key == "books"
                    else "DATASEEK-PTBR-DOU"
                )
                if source_id != expected_id:
                    raise ValueError(
                        f"{path}:{line_number}: fonte {source_id} não corresponde a {dataset_key}."
                    )

                metadata = row.get("metadata")
                if not isinstance(metadata, dict):
                    rejected["missing_metadata"] += 1
                    continue
                document_id = str(row.get("document_id", "")).strip()
                content = _clean_text(row.get("text"))
                content_hash = hashlib.sha256(content.encode("utf-8")).hexdigest()
                if not content or content_hash != str(row.get("content_sha256", "")).lower():
                    raise ValueError(
                        f"{path}:{line_number}: hash do trecho não corresponde ao conteúdo."
                    )
                if document_id in seen_record_ids:
                    rejected["duplicate_record_id"] += 1
                    continue
                seen_record_ids.add(document_id)

                family, family_value = _family(dataset_key, metadata)
                grouped[(dataset_key, family)].append({
                    "text": content,
                    "sha256": content_hash,
                    "document_id": document_id,
                    "metadata": metadata,
                    "source_id": source_id,
                    "family": family,
                    "family_value": family_value,
                })

    output_root.mkdir(parents=True, exist_ok=True)
    documents = []
    seen_global_chunks = set()
    accepted_chunks = Counter()
    duplicate_chunks = Counter()
    total_text_bytes = 0
    index = 0

    for (dataset_key, family), chunks in sorted(grouped.items()):
        chunks.sort(key=lambda item: _chunk_sort_key(dataset_key, {
            "metadata": item["metadata"],
            "content_sha256": item["sha256"],
        }))
        unique_texts = []
        for chunk in chunks:
            digest = chunk["sha256"]
            if digest in seen_global_chunks:
                duplicate_chunks[dataset_key] += 1
                continue
            seen_global_chunks.add(digest)
            unique_texts.append(chunk)

        if not unique_texts:
            rejected["empty_after_dedup"] += 1
            continue

        body = "\n\n".join(item["text"] for item in unique_texts).strip()
        if len(body) < 500:
            rejected["grouped_document_too_short"] += 1
            continue

        source_id = unique_texts[0]["source_id"]
        family_value = unique_texts[0]["family_value"]
        family_hash = hashlib.sha256(family.encode("utf-8")).hexdigest()[:20]
        folder = "books" if dataset_key == "books" else "dou"
        relative_path = Path("textos") / folder / f"{_safe_stem(family_value)}-{family_hash}.txt"
        full_path = output_root / relative_path
        full_path.parent.mkdir(parents=True, exist_ok=True)
        payload = (body + "\n").encode("utf-8")
        full_path.write_bytes(payload)
        digest = hashlib.sha256(payload).hexdigest()
        total_text_bytes += len(payload)
        index += 1
        accepted_chunks[dataset_key] += len(unique_texts)

        metadata_samples = [item["metadata"] for item in unique_texts]
        if dataset_key == "books":
            book_type = str(metadata_samples[0].get("book_type", ""))
            original = str(metadata_samples[0].get("upstream_archive", ""))
            title = f"Livro do acervo Domínio Público — {family_value}"
            family_key = f"book:{family_value}"
        else:
            publication = str(metadata_samples[0].get("pub_name", ""))
            pub_date = str(metadata_samples[0].get("pub_date", ""))
            original = str(metadata_samples[0].get("upstream_archive", ""))
            title = f"Matéria DOU {family_value} — {pub_date} — {publication}"
            family_key = f"matter:{family_value}"

        documents.append({
            "path": relative_path.as_posix(),
            "source_id": source_id,
            "sha256": digest,
            "document_id": f"{dataset_key}:{family_hash}",
            "title": title,
            "original_family": family_key,
            "chunk_count": len(unique_texts),
            "source_record_ids": [item["document_id"] for item in unique_texts],
            "source_record_ids_sha256": hashlib.sha256(
                "\n".join(item["document_id"] for item in unique_texts).encode("utf-8")
            ).hexdigest(),
            "category": (
                "pretraining-ptbr-livros-publicos"
                if dataset_key == "books"
                else "pretraining-ptbr-diario-oficial"
            ),
            "families": {
                "origin": f"dataseek:{dataset_key}:{family_hash}",
                "authorship": f"dataseek:{dataset_key}:collection:{source_id}",
                "task": f"dataseek:{dataset_key}:monolingual-pretraining",
                "structure": f"dataseek:{dataset_key}:group:{family_hash}",
            },
            "source_dataset": source_by_id[source_id].get("source_dataset"),
            "source_revision": source_by_id[source_id].get("source_dataset_revision"),
            "upstream_source": original,
            "source_metadata": [
                {
                    key: value
                    for key, value in item["metadata"].items()
                    if key in {
                        "row_id", "filename", "book_type", "upstream_archive",
                        "id_materia", "article_id", "pub_name", "pub_date",
                        "art_type", "art_category", "art_class", "edition_number",
                        "page_number", "pdf_url", "identifica", "titulo", "ementa",
                    }
                }
                for item in unique_texts
            ],
            "book_type": book_type if dataset_key == "books" else None,
            "publication": publication if dataset_key == "dou" else None,
            "publication_date": pub_date if dataset_key == "dou" else None,
        })

    # Copia os manifestos de origem, mas mantém todas as permissões explicitamente negadas.
    quarantined_sources = []
    for source in sources:
        copy = dict(source)
        copy["training_permission"] = False
        copy["commercial_use_allowed"] = False
        copy["legal_reviewed"] = False
        quarantined_sources.append(copy)

    manifest = {
        "schema_version": 1,
        "status": "quarantined_pending_human_review",
        "corpus_type": "monolingual_pretraining_text",
        "sources": quarantined_sources,
        "documents": documents,
        "training_permission": False,
        "training_started": False,
        "grouping_policy": {
            "books": "todos os trechos do mesmo filename PDF agrupados num único documento",
            "dou": "todas as linhas da mesma id_materia agrupadas num único documento",
            "split_policy": "documentos agrupados por obra/matéria; não separar páginas/trechos do mesmo grupo",
        },
    }
    (output_root / "fontes.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    report = {
        "schema_version": 1,
        "status": "quarantined_pending_human_review",
        "input_rows": dict(sorted(rows_read.items())),
        "grouped_documents": {
            "books": sum(1 for doc in documents if doc["source_id"] == "DATASEEK-PTBR-BOOKS-PUBLICOS"),
            "dou": sum(1 for doc in documents if doc["source_id"] == "DATASEEK-PTBR-DOU"),
        },
        "accepted_text_chunks": dict(sorted(accepted_chunks.items())),
        "duplicate_chunks_removed": dict(sorted(duplicate_chunks.items())),
        "rejected_groups_or_rows": dict(sorted(rejected.items())),
        "documents_total": len(documents),
        "text_bytes_total": total_text_bytes,
        "manifest_document_count": len(manifest["documents"]),
        "training_permission": False,
        "training_started": False,
        "next_required_action": (
            "Amostragem humana de direitos, atribuição, qualidade, nomes e dados pessoais; "
            "só então qualquer fonte poderá receber permissão de treinamento no manifesto."
        ),
    }
    (output_root / "relatorio_agrupamento.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    return report


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--input-dir", default="corpus_candidatos/dataseek_ptbr")
    parser.add_argument("--output-dir", default="corpus_candidatos/dataseek_ptbr/pretraining_text")
    args = parser.parse_args()
    result = build_grouped_corpus(args.input_dir, args.output_dir)
    print(json.dumps(result, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
