#!/usr/bin/env python3
"""Prepara cinco obras brasileiras de autores adicionais em quarentena BACH.

Este importador apenas baixa textos candidatos, calcula hashes e registra
proveniência. Nunca concede permissão de treino, uso comercial ou checkpoint.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import urllib.request
from pathlib import Path
from typing import Callable

try:
    from scripts.importar_gutenberg_ptbr_review import clean_payload
except ModuleNotFoundError:
    # Execução direta: scripts/ já é sys.path[0].
    from importar_gutenberg_ptbr_review import clean_payload

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_OUTPUT = ROOT / "corpus_candidatos" / "expansao_autores_ptbr_20261223"
GUTENBERG_BASE = "https://www.gutenberg.org"
ACCESS_DATE = "2026-12-23"

BASELINE_TRAIN_AUTHORS = {"Machado de Assis", "Lima Barreto"}

WORKS = [
    {
        "source_id": "PG-74854",
        "ebook_id": 74854,
        "title": "Cantos: Collecção de poesias",
        "author": "Gonçalves Dias",
        "author_death_year": 1864,
        "public_domain_start_year": 1935,
        "original_publication_year": 1860,
        "edition_evidence_status": "bibliographic_conflict_pending_review",
        "edition_note": (
            "Project Gutenberg identifies Leipzig: F. A. Brockhaus, 1860; "
            "the ABL biography mentions a Brockhaus edition of Cantos in 1857. "
            "Confirm the exact title-page/edition used before promotion."
        ),
        "genre": "poetry",
        "subject": "poesia brasileira e romantismo",
        "proposed_split": "train",
        "source_urls": [
            "https://www.gutenberg.org/ebooks/74854",
            "https://www.academia.org.br/academicos/goncalves-dias/biografia",
        ],
        "review_notes": (
            "Text-only candidate. Inspect the exact title page, poems, quotations, "
            "prefatory matter and any third-party material; preserve historical "
            "orthography in the raw copy and document any later normalization."
        ),
    },
    {
        "source_id": "PG-62525",
        "ebook_id": 62525,
        "title": "Historias Brazileiras",
        "author": "Visconde de Taunay",
        "author_death_year": 1899,
        "public_domain_start_year": 1970,
        "original_publication_year": 1874,
        "edition_evidence_status": "bibliography_confirmed_pending_file_review",
        "edition_note": (
            "Biblioteca Brasiliana USP records Rio de Janeiro: B. L. Garnier, 1874; "
            "ABL bibliography also lists Histórias brasileiras, 1874. The Gutenberg "
            "catalog does not expose the original-publication line on its metadata card."
        ),
        "genre": "short_stories",
        "subject": "contos brasileiros e narrativa regional",
        "proposed_split": "train",
        "source_urls": [
            "https://www.gutenberg.org/ebooks/62525",
            "https://brasiliana.usp.br/handle/bbm/4864",
            "https://www.academia.org.br/academicos/visconde-de-taunay/bibliografia",
            "https://www.academia.org.br/academicos/visconde-de-taunay/biografia",
        ],
        "review_notes": (
            "The Gutenberg plain-text body may contain publisher advertisements and "
            "paratext before the narrative. Inspect and isolate only the author's work; "
            "do not promote the entire extracted body without that review."
        ),
    },
    {
        "source_id": "PG-74475",
        "ebook_id": 74475,
        "title": "A Escrava Isaura",
        "author": "Bernardo Guimarães",
        "author_death_year": 1884,
        "public_domain_start_year": 1955,
        "original_publication_year": 1875,
        "edition_evidence_status": "catalog_abl_and_bndigital_bibliography_confirmed_pending_file_review",
        "edition_note": (
            "Project Gutenberg identifies Rio de Janeiro: B. L. Garnier, 1875; "
            "the ABL bibliography lists the work in 1875."
        ),
        "genre": "novel",
        "subject": "romance brasileiro, escravidão e abolicionismo",
        "proposed_split": "train",
        "source_urls": [
            "https://www.gutenberg.org/ebooks/74475",
            "https://www.academia.org.br/academicos/bernardo-guimaraes/biografia",
            "https://www.academia.org.br/academicos/bernardo-guimaraes/bibliografia",
            "https://bndigital.bn.gov.br/bernardo-guimaraes/",
        ],
        "review_notes": (
            "Review historical racial language, stereotypes and depictions of slavery; "
            "preserve the primary text without silently modernizing or sanitizing it. "
            "Exclude platform material and images; keep contextual human review in the "
            "source dossier before any training decision."
        ),
    },
    {
        "source_id": "PG-68541",
        "ebook_id": 68541,
        "title": "O Atheneu (chronica de saudades)",
        "author": "Raul Pompéia",
        "author_death_year": 1895,
        "public_domain_start_year": 1966,
        "original_publication_year": 1888,
        "edition_evidence_status": "catalog_and_abl_bibliography_confirmed_pending_file_review",
        "edition_note": (
            "Project Gutenberg identifies Livraria Francisco Alves, 1888; the ABL "
            "biography records first publication in folhetins in 1888 and book publication "
            "in the same year."
        ),
        "genre": "novel",
        "subject": "romance brasileiro, internato e formação",
        "proposed_split": "validation",
        "source_urls": [
            "https://www.gutenberg.org/ebooks/68541",
            "https://www.academia.org.br/academicos/raul-pompeia/biografia",
        ],
        "review_notes": (
            "The eBook metadata says the work is illustrated by the author. Use text only; "
            "exclude image files and inspect captions, image descriptions and any editorial "
            "material before accepting the transcript."
        ),
    },
    {
        "source_id": "PG-67831",
        "ebook_id": 67831,
        "title": "A Pata da Gazella: romance brasileiro",
        "author": "José de Alencar",
        "author_death_year": 1877,
        "public_domain_start_year": 1948,
        "original_publication_year": 1870,
        "edition_evidence_status": "catalog_and_original_publication_confirmed_pending_file_review",
        "edition_note": (
            "Project Gutenberg identifies the original publication as B. L. Garnier, "
            "Brazil, 1870. The author death year is recorded by the ABL."
        ),
        "genre": "novel",
        "subject": "romance brasileiro e sociedade urbana",
        "proposed_split": "test",
        "source_urls": [
            "https://www.gutenberg.org/ebooks/67831",
            "https://www.academia.org.br/academicos/jose-de-alencar/biografia",
        ],
        "review_notes": (
            "Text-only candidate. Exclude image credits and all platform boilerplate; "
            "compare a sample against the cited edition and inspect the text for "
            "third-party notes or editorial additions."
        ),
    },
]

def download_text(ebook_id: int) -> tuple[str, str, dict]:
    url = f"{GUTENBERG_BASE}/cache/epub/{ebook_id}/pg{ebook_id}.txt"
    request = urllib.request.Request(
        url,
        headers={"User-Agent": "BACH-Corpus-Review/1.0 (quarantine-only)"},
    )
    with urllib.request.urlopen(request, timeout=90) as response:
        if response.status != 200:
            raise RuntimeError(f"HTTP {response.status} ao baixar eBook {ebook_id}")
        raw = response.read(25 * 1024 * 1024 + 1)
    if len(raw) > 25 * 1024 * 1024:
        raise ValueError(f"eBook {ebook_id} excedeu 25 MiB")
    body, stats = clean_payload(raw, str(ebook_id), "utf-8")
    return body, url, stats


def prepare(
    output_dir: str | Path = DEFAULT_OUTPUT,
    downloader: Callable[[int], tuple[str, str]] = download_text,
) -> dict:
    output = Path(output_dir)
    prepared = []
    seen_hashes = {}
    for work in WORKS:
        downloaded = downloader(int(work["ebook_id"]))
        if not isinstance(downloaded, tuple) or len(downloaded) not in {2, 3}:
            raise ValueError("downloader precisa retornar (texto, URL) ou (texto, URL, metadados).")
        body, retrieval_url = downloaded[:2]
        source_stats = downloaded[2] if len(downloaded) == 3 else {}
        payload = body.encode("utf-8")
        digest = hashlib.sha256(payload).hexdigest()
        if source_stats.get("clean_sha256") and source_stats["clean_sha256"] != digest:
            raise ValueError(f"Hash limpo divergente para eBook {work['ebook_id']}")
        if digest in seen_hashes:
            raise ValueError(
                f"Conteúdo duplicado entre {work['source_id']} e {seen_hashes[digest]}"
            )
        seen_hashes[digest] = work["source_id"]
        prepared.append((work, body, retrieval_url, digest, payload))

    output.mkdir(parents=True, exist_ok=True)
    sources = []
    documents = []
    report_rows = []
    for work, body, retrieval_url, digest, payload in prepared:
        relative_path = f"textos/{work['ebook_id']}-candidate.txt"
        path = output / relative_path
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(payload)

        source = {
            **work,
            "license": "Public-Domain-Candidate",
            "retrieval_url": retrieval_url,
            "access_date": ACCESS_DATE,
            "sha256": digest,
            "clean_sha256": digest,
            "source_sha256": source_stats.get("source_sha256"),
            "raw_bytes": source_stats.get("raw_bytes"),
            "figure_markers_removed": source_stats.get("figure_markers_removed", 0),
            "characters": len(body),
            "bytes": len(payload),
            "copyright_basis": "Lei 9.610/1998, art. 41 — triagem do prazo da obra original",
            "training_permission": False,
            "commercial_use_allowed": False,
            "checkpoint_distribution_permission": False,
            "legal_reviewed": False,
            "review_status": "pending_human_legal_and_exact_file_review",
            "review_note": (
                "CANDIDATO EM QUARENTENA. O prazo geral da obra original parece "
                "expirado pela regra brasileira indicada; isso não aprova automaticamente "
                "a transcrição, edição, material editorial, imagens, citações ou terceiros. "
                + work["review_notes"]
            ),
            "families": {
                "origin": f"project-gutenberg:{work['ebook_id']}",
                "authorship": work["author"],
                "task": "monolingual-pretraining",
                "structure": f"whole-work:{work['genre']}",
            },
        }
        sources.append(source)
        documents.append({
            "path": relative_path,
            "source_id": work["source_id"],
            "sha256": digest,
            "genre": work["genre"],
            "author": work["author"],
            "proposed_split": work["proposed_split"],
            "families": source["families"],
        })
        report_rows.append({
            "source_id": work["source_id"],
            "title": work["title"],
            "author": work["author"],
            "genre": work["genre"],
            "proposed_split": work["proposed_split"],
            "characters": len(body),
            "bytes": len(payload),
            "sha256": digest,
        })

    train_authors = BASELINE_TRAIN_AUTHORS | {
        work["author"] for work in WORKS if work["proposed_split"] == "train"
    }
    validation_authors = {work["author"] for work in WORKS if work["proposed_split"] == "validation"}
    test_authors = {work["author"] for work in WORKS if work["proposed_split"] == "test"}
    manifest = {
        "schema_version": 1,
        "batch": "bach-author-diversity-candidates-2026-12-23",
        "created_at": ACCESS_DATE,
        "status": "quarantined_pending_human_review",
        "corpus_type": "monolingual_pretraining_text",
        "baseline_train_authors": sorted(BASELINE_TRAIN_AUTHORS),
        "proposed_train_authors_after_merge": sorted(train_authors),
        "proposed_validation_authors_unseen_in_train": sorted(validation_authors - train_authors),
        "proposed_test_authors_unseen_in_train": sorted(test_authors - train_authors),
        "proposed_split_is_approved": False,
        "sources": sources,
        "documents": documents,
        "training_permission": False,
        "training_started": False,
        "active_corpus_modified": False,
        "checkpoint_modified": False,
        "note": (
            "Quatro arquivos candidatos, não um manifesto aprovado para o treinador. "
            "As divisões propostas precisam ser revisadas e refeitas no manifesto final "
            "de obras inteiras; todos os direitos e permissões permanecem falsos."
        ),
    }
    if not (validation_authors - train_authors):
        raise ValueError("A proposta não contém autoria inédita na validação.")
    if not (test_authors - train_authors):
        raise ValueError("A proposta não contém autoria inédita no teste.")
    if len(train_authors) < 4:
        raise ValueError("A proposta não alcança quatro autorias no treino após a combinação.")
    (output / "fontes.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    report = {
        "schema_version": 1,
        "status": "quarantined_pending_human_review",
        "documents_total": len(report_rows),
        "total_characters": sum(item["characters"] for item in report_rows),
        "unique_sha256": len({item["sha256"] for item in report_rows}),
        "proposed_train_authors": sorted(train_authors),
        "proposed_validation_unseen_authors": sorted(validation_authors - train_authors),
        "proposed_test_unseen_authors": sorted(test_authors - train_authors),
        "training_permission": False,
        "training_started": False,
        "active_corpus_modified": False,
        "checkpoint_modified": False,
        "documents": report_rows,
    }
    (output / "relatorio.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    return report

def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--output-dir", type=Path, default=DEFAULT_OUTPUT)
    args = parser.parse_args()
    print(json.dumps(prepare(args.output_dir), ensure_ascii=False, indent=2))

if __name__ == "__main__":
    main()
