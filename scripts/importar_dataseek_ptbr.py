#!/usr/bin/env python3
"""Importa textos PT-BR de fontes CC0 em quarentena para pré-treinamento.

Os conjuntos books-publicos e DOU são texto monolíngue, não diálogos. O importador
fixa o commit de cada dataset, preserva IDs/metadados, deduplica por conteúdo e
filtra identificadores pessoais óbvios. Não promete anonimização completa: nomes
de pessoas e outros dados podem permanecer e exigem amostragem humana.

Nenhum resultado altera corpus ativo ou inicia treinamento.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import unicodedata
from collections import Counter
from pathlib import Path
from typing import Any, Iterable
from urllib.parse import urlsplit

ACCESS_DATE = "2026-12-20"
LICENSE = "CC0-1.0"
LICENSE_URL = "https://creativecommons.org/publicdomain/zero/1.0/"
PORTUGUESE_STOPWORDS = {
    "a", "à", "ao", "aos", "as", "com", "como", "da", "das", "de", "do",
    "dos", "e", "é", "em", "essa", "esse", "esta", "este", "foi", "há",
    "isso", "mais", "mas", "na", "nas", "no", "nos", "não", "o", "os",
    "ou", "para", "pela", "pelas", "pelo", "pelos", "por", "que", "se",
    "sem", "ser", "sua", "suas", "seu", "seus", "um", "uma", "umas",
    "uns", "já", "também", "ter", "tem", "foi", "são",
}
EMAIL_RE = re.compile(r"(?<![\w.+-])[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}(?![\w.-])")
CPF_RE = re.compile(r"(?<!\d)\d{3}[.]?\d{3}[.]?\d{3}[- ]?\d{2}(?!\d)")
CNPJ_RE = re.compile(r"(?<!\d)\d{2}[.]?\d{3}[.]?\d{3}[/ ]?\d{4}[- ]?\d{2}(?!\d)")
PHONE_RE = re.compile(r"(?<!\d)(?:\+55\s?)?\(?\d{2}\)?\s?9?\d{4}[- ]?\d{4}(?!\d)")

DATASETS = {
    "books": {
        "repo_id": "dataseek/ptbr-books-publicos",
        "source_id": "DATASEEK-PTBR-BOOKS-PUBLICOS",
        "title": "PT-BR Public-Domain Books",
        "upstream": "Domínio Público — arquivo de livros do Ministério da Educação",
        "upstream_url": "http://www.dominiopublico.gov.br/",
        "url": "https://huggingface.co/datasets/dataseek/ptbr-books-publicos",
        "citation": (
            "Frasson, Ricardo; Dataseek Team (2026). MagTina350m pretrain corpus — "
            "PT-BR Public-Domain Books. Hugging Face. "
            "https://huggingface.co/datasets/dataseek/ptbr-books-publicos"
        ),
        "min_chars": 1000,
        "max_chars": 250_000,
    },
    "dou": {
        "repo_id": "dataseek/ptbr-dou",
        "source_id": "DATASEEK-PTBR-DOU",
        "title": "Diário Oficial da União 2025–2026 (DO1 + DO1E)",
        "upstream": "INLABS / Imprensa Nacional — Diário Oficial da União",
        "upstream_url": "https://inlabs.in.gov.br/",
        "url": "https://huggingface.co/datasets/dataseek/ptbr-dou",
        "citation": (
            "Frasson, Ricardo; Dataseek Team (2026). MagTina350m pretrain corpus — "
            "Diário Oficial da União 2025–2026 (DO1 + DO1E). Hugging Face. "
            "https://huggingface.co/datasets/dataseek/ptbr-dou"
        ),
        "min_chars": 250,
        "max_chars": 150_000,
    },
}


def _clean_text(value: Any) -> str:
    if not isinstance(value, str):
        return ""
    text = unicodedata.normalize("NFC", value)
    text = text.replace("\x00", " ")
    text = re.sub(r"[\u200b-\u200f\uFEFF]", "", text)
    text = re.sub(r"[ \t\r\f\v]+", " ", text)
    text = re.sub(r"\n[ \t]+", "\n", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def _alpha_ratio(text: str) -> float:
    if not text:
        return 0.0
    return sum(ch.isalpha() for ch in text) / len(text)


def _portuguese_signal(text: str) -> bool:
    words = set(re.findall(r"[a-zà-ÿ]+", text.casefold()))
    return len(words & PORTUGUESE_STOPWORDS) >= 5


def _pii_reason(text: str) -> str | None:
    if EMAIL_RE.search(text):
        return "possible_email"
    if CPF_RE.search(text):
        return "possible_cpf"
    if CNPJ_RE.search(text):
        return "possible_cnpj"
    if PHONE_RE.search(text):
        return "possible_phone"
    return None


def normalize_official_dou_url(value: Any) -> tuple[str, bool]:
    """Normaliza somente links http(s) de in.gov.br; não aceita host de terceiros."""
    raw = str(value or "").strip()
    if not raw:
        return "", True
    candidate = raw
    if candidate.startswith("//"):
        candidate = "https:" + candidate
    elif candidate.casefold().startswith(("in.gov.br/", "www.in.gov.br/", "pesquisa.in.gov.br/")):
        candidate = "https://" + candidate
    parsed = urlsplit(candidate)
    host = (parsed.hostname or "").casefold()
    valid = (
        parsed.scheme.casefold() in {"http", "https"}
        and (host == "in.gov.br" or host.endswith(".in.gov.br"))
    )
    return (candidate if valid else raw), valid


def _row_metadata(dataset_key: str, row: dict[str, Any]) -> tuple[str, dict[str, Any]]:
    if dataset_key == "books":
        filename = str(row.get("filename", "")).strip()
        record_id = str(row.get("id", "")).strip()
        book_type = str(row.get("book_type", "")).strip()
        if not filename or not filename.lower().endswith(".pdf"):
            raise ValueError("missing_or_invalid_book_filename")
        if not record_id or not book_type:
            raise ValueError("missing_book_provenance")
        metadata = {
            "row_id": record_id,
            "filename": filename,
            "book_type": book_type,
            "upstream_archive": "Domínio Público / Ministério da Educação",
        }
        return f"books:{filename}:{record_id}", metadata

    if dataset_key == "dou":
        record_id = str(row.get("id_materia", "")).strip()
        article_id = str(row.get("article_id", "")).strip()
        publication = str(row.get("pub_name", "")).strip()
        pdf_url, valid_pdf_url = normalize_official_dou_url(row.get("pdf_url"))
        if not record_id or not article_id:
            raise ValueError("missing_dou_record_id")
        if publication not in {"DO1", "DO1E"}:
            raise ValueError("not_official_gazette_section")
        if not valid_pdf_url:
            raise ValueError("invalid_official_pdf_url")
        metadata = {
            "id_materia": record_id,
            "article_id": article_id,
            "pub_name": publication,
            "pub_date": str(row.get("pub_date", "")),
            "art_type": str(row.get("art_type", "")),
            "art_category": str(row.get("art_category", "")),
            "art_class": str(row.get("art_class", "")),
            "edition_number": str(row.get("edition_number", "")),
            "page_number": str(row.get("page_number", "")),
            "pdf_url": pdf_url,
            "identifica": str(row.get("identifica", "")),
            "titulo": str(row.get("titulo", "")),
            "ementa": str(row.get("ementa", "")),
            "upstream_archive": "INLABS / Imprensa Nacional",
        }
        return f"dou:{record_id}:{article_id}", metadata

    raise ValueError(f"unknown_dataset_key:{dataset_key}")


def normalize_row(
    dataset_key: str,
    row: dict[str, Any],
) -> tuple[dict[str, Any] | None, str | None]:
    """Valida uma linha e retorna registro candidato ou motivo de rejeição."""
    if dataset_key not in DATASETS:
        return None, "unknown_dataset"
    config = DATASETS[dataset_key]

    text = _clean_text(row.get("text"))
    if len(text) < config["min_chars"]:
        return None, "text_too_short"
    if len(text) > config["max_chars"]:
        return None, "text_too_long"
    if _alpha_ratio(text) < 0.65:
        return None, "low_alpha_ratio"
    if not _portuguese_signal(text):
        return None, "weak_portuguese_signal"

    pii = _pii_reason(text)
    if pii:
        return None, pii

    try:
        document_id, metadata = _row_metadata(dataset_key, row)
    except ValueError as exc:
        return None, str(exc)

    content_sha = hashlib.sha256(text.encode("utf-8")).hexdigest()
    return {
        "text": text,
        "source_id": config["source_id"],
        "document_id": document_id,
        "content_sha256": content_sha,
        "metadata": metadata,
        "category": (
            "pretraining-ptbr-livros-publicos"
            if dataset_key == "books"
            else "pretraining-ptbr-diario-oficial"
        ),
        "families": {
            "origin": (
                f"books:file:{metadata['filename']}"
                if dataset_key == "books"
                else f"dou:materia:{metadata['id_materia']}"
            ),
            "authorship": (
                f"books:file:{metadata['filename']}"
                if dataset_key == "books"
                else f"dou:materia:{metadata['id_materia']}"
            ),
            "task": f"{dataset_key}:monolingual-pretraining",
            "structure": (
                f"books:file:{metadata['filename']}"
                if dataset_key == "books"
                else f"dou:materia:{metadata['id_materia']}"
            ),
        },
    }, None


def _source_manifest(dataset_key: str, revision: str) -> dict[str, Any]:
    config = DATASETS[dataset_key]
    return {
        "id": config["source_id"],
        "title": config["title"],
        "author": "Dataseek Team; " + config["upstream"],
        "url": config["url"],
        "license": LICENSE,
        "license_url": LICENSE_URL,
        "access_date": ACCESS_DATE,
        "source_dataset": config["repo_id"],
        "source_dataset_revision": revision,
        "upstream_source": config["upstream"],
        "upstream_source_url": config["upstream_url"],
        "citation": config["citation"],
        "training_permission": False,
        "commercial_use_allowed": False,
        "legal_reviewed": False,
        "review_note": (
            "CANDIDATO EM QUARENTENA. O cartão do dataset declara CC0-1.0 e "
            "identifica a origem upstream. A equipe ainda precisa revisar a "
            "licença da coleção, os direitos subjacentes, a atribuição, amostras "
            "e dados pessoais antes de autorizar qualquer treinamento."
        ),
        "permission_reference": config["url"],
        "pii_scrubbed": False,
        "pii_review_required": True,
    }


def import_dataseek(
    output_dir: str | Path,
    max_rows_per_dataset: int = 5000,
    datasets_to_import: tuple[str, ...] = ("books", "dou"),
) -> dict[str, Any]:
    try:
        from datasets import load_dataset
        from huggingface_hub import HfApi
    except ImportError as exc:
        raise RuntimeError(
            "Dependências ausentes. Instale requirements-corpus.txt "
            "(datasets e huggingface-hub)."
        ) from exc

    unknown = set(datasets_to_import) - set(DATASETS)
    if unknown:
        raise ValueError("Datasets desconhecidos: " + ", ".join(sorted(unknown)))

    target = Path(output_dir)
    if target.exists() and any(target.iterdir()):
        raise FileExistsError(
            f"{target} já contém arquivos. Use outro diretório para um novo candidato."
        )
    target.mkdir(parents=True, exist_ok=True)

    manifest_sources = []
    dataset_reports = {}
    total_rows = 0
    total_accepted = 0
    total_rejected = Counter()

    for dataset_key in datasets_to_import:
        config = DATASETS[dataset_key]
        api = HfApi()
        info = api.dataset_info(
            config["repo_id"],
            revision="main",
            files_metadata=True,
        )
        resolved_commit = str(info.sha)
        source_files = []
        for sibling in info.siblings or []:
            filename = str(getattr(sibling, "rfilename", ""))
            if not filename.endswith(".parquet"):
                continue
            lfs = getattr(sibling, "lfs", None)
            if isinstance(lfs, dict):
                source_sha = str(lfs.get("sha256", "")).lower()
                source_size = lfs.get("size")
            elif lfs is not None:
                source_sha = str(getattr(lfs, "sha256", "")).lower()
                source_size = getattr(lfs, "size", None)
            else:
                source_sha = ""
                source_size = None
            source_files.append({
                "filename": filename,
                "sha256": source_sha,
                "size": source_size,
            })
        if not source_files:
            raise ValueError(
                f"Nenhum arquivo Parquet foi encontrado no commit fixado de {config['repo_id']}."
            )
        dataset = load_dataset(
            config["repo_id"],
            split="train",
            streaming=True,
            revision=resolved_commit,
        )

        accepted = 0
        rows_read = 0
        rejected: Counter = Counter()
        seen_hashes: set[str] = set()
        samples = []
        output_path = target / f"{dataset_key}.jsonl"

        with output_path.open("w", encoding="utf-8", newline="\n") as handle:
            for row in dataset:
                if max_rows_per_dataset > 0 and rows_read >= max_rows_per_dataset:
                    break
                rows_read += 1
                candidate, reason = normalize_row(dataset_key, dict(row))
                if reason:
                    rejected[reason] += 1
                    continue
                assert candidate is not None
                content_sha = candidate["content_sha256"]
                if content_sha in seen_hashes:
                    rejected["duplicate_content"] += 1
                    continue
                seen_hashes.add(content_sha)
                handle.write(
                    json.dumps(candidate, ensure_ascii=False, sort_keys=True) + "\n"
                )
                accepted += 1
                if len(samples) < 30:
                    metadata = candidate["metadata"]
                    samples.append({
                        "document_id": candidate["document_id"],
                        "title_or_filename": metadata.get("titulo") or metadata.get("filename"),
                        "book_type": metadata.get("book_type"),
                        "pub_date": metadata.get("pub_date"),
                        "pub_name": metadata.get("pub_name"),
                        "art_type": metadata.get("art_type"),
                        "source_url": metadata.get("pdf_url"),
                        "content_sha256": content_sha,
                    })

        manifest_sources.append(
            _source_manifest(dataset_key, resolved_commit)
        )
        total_rows += rows_read
        total_accepted += accepted
        total_rejected.update(rejected)
        dataset_reports[dataset_key] = {
            "repo_id": config["repo_id"],
            "resolved_commit": resolved_commit,
            "source_files": source_files,
            "rows_read": rows_read,
            "documents_accepted": accepted,
            "documents_rejected_by_reason": dict(sorted(rejected.items())),
            "accepted_metadata_review_sample": samples,
            "candidate_file": output_path.name,
            "training_permission": False,
            "training_started": False,
        }

    manifest = {
        "schema_version": 1,
        "status": "quarantined_pending_human_review",
        "datasets": dataset_reports,
        "sources": manifest_sources,
        "training_permission": False,
        "training_started": False,
        "warning": (
            "As fontes declararam CC0, mas os cartões informam que os textos não "
            "foram submetidos a NER/remoção completa de PII. Os filtros de padrões "
            "óbvios não substituem inspeção humana nem garantem anonimização."
        ),
    }
    (target / "fontes.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    report = {
        "schema_version": 1,
        "status": "quarantined_pending_human_review",
        "datasets": dataset_reports,
        "rows_read_total": total_rows,
        "documents_accepted_total": total_accepted,
        "documents_rejected_by_reason_total": dict(sorted(total_rejected.items())),
        "training_permission": False,
        "training_started": False,
        "next_required_action": (
            "Revisar direitos subjacentes, atribuição, amostras de conteúdo e "
            "dados pessoais; só então aprovar fontes e criar corpus de treinamento."
        ),
    }
    (target / "relatorio_importacao.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    return report


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--output-dir",
        default="corpus_candidatos/dataseek_ptbr",
    )
    parser.add_argument(
        "--max-rows-per-dataset",
        type=int,
        default=5000,
        help="Máximo de linhas de cada dataset; 0 lê tudo.",
    )
    parser.add_argument(
        "--datasets",
        nargs="+",
        choices=tuple(DATASETS),
        default=["books", "dou"],
    )
    args = parser.parse_args()
    report = import_dataseek(
        args.output_dir,
        max_rows_per_dataset=args.max_rows_per_dataset,
        datasets_to_import=tuple(args.datasets),
    )
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
