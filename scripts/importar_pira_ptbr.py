#!/usr/bin/env python3
"""Prepara Pirá PT-BR como candidato em quarentena; nunca treina nem aprova dados.

Usa somente pergunta original em português e resposta validada por participante.
Não persiste abstracts, textos de apoio, traduções de apoio ou paráfrases.
A licença CC BY 4.0 do dataset não resolve automaticamente os direitos dos textos
de apoio Scopus/ONU nem identifica os autores individuais dos pares.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import unicodedata
from collections import Counter, defaultdict
from datetime import date
from pathlib import Path
from typing import Any

DATASET_ID = "paulopirozelli/pira"
DATASET_REVISION = "756f73c8a52e2b0fbdc8f42569e1e8c6f3865a49"
SOURCE_ID = "PIRA-PTBR-HUMAN-QA-CCBY4"
LICENSE = "CC-BY-4.0"
LICENSE_URL = "https://creativecommons.org/licenses/by/4.0/"
FILES = {
    "train": "data/train-00000-of-00001-7cb516c53d508ffa.parquet",
    "validation": "data/validation-00000-of-00001-ce5e7ad4b67feb65.parquet",
    "test": "data/test-00000-of-00001-41cee92681c49a98.parquet",
}
EMAIL_RE = re.compile(r"(?i)\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b")
CPF_RE = re.compile(r"(?<!\d)\d{3}\.?\d{3}\.?\d{3}-?\d{2}(?!\d)")
CNPJ_RE = re.compile(r"(?<!\d)\d{2}\.?\d{3}\.?\d{3}/?\d{4}-?\d{2}(?!\d)")
PHONE_RE = re.compile(r"(?<![\d.])(?:\+?55[\s.-]?)?(?:\(?[1-9]\d\)?[\s.-]?)?9?\d{4}[\s.-]?\d{4}(?!\d|\.\d)")


def normalize(value: Any) -> str:
    text = unicodedata.normalize("NFKC", str(value or "")).casefold()
    return " ".join(text.split())


def sha256_text(value: str) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


def _has_pii(text: str) -> bool:
    return any(pattern.search(text) for pattern in (EMAIL_RE, CPF_RE, CNPJ_RE, PHONE_RE))


def _source_family(row: dict[str, Any]) -> str | None:
    """Use source identifiers only; never load or copy supporting-text fields."""
    corpus = str(row.get("corpus", "")).strip()
    if corpus in {"1", "1.0"}:
        eid = str(row.get("eid_article_scopus") or "").strip()
        if eid:
            return "pira:scopus-article:" + eid
    if corpus in {"2", "2.0"}:
        # The published schema does not expose a stable UN report ID for every row.
        # Put all such records in one shared family instead of claiming false independence.
        return "pira:un-reports:shared-unresolved-source"
    return None


def _numeric_score(value: Any) -> float | None:
    try:
        if value is None or isinstance(value, bool):
            return None
        score = float(value)
        return score if score == score else None
    except (TypeError, ValueError):
        return None


def _binary_flag(value: Any) -> float | None:
    """Read Parquet's float 0/1 booleans without accepting missing or ambiguous flags."""
    if isinstance(value, bool):
        return 1.0 if value else 0.0
    score = _numeric_score(value)
    return score if score in (0.0, 1.0) else None


def prepare_rows(rows_by_split: dict[str, list[dict[str, Any]]]) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    accepted: list[dict[str, Any]] = []
    rejected: Counter[str] = Counter()
    candidates: list[dict[str, Any]] = []
    by_question: dict[str, set[str]] = defaultdict(set)
    split_priority = {"train": 0, "validation": 1, "test": 2}

    # Validate every candidate without changing the official split.
    for split in ("train", "validation", "test"):
        for row in rows_by_split.get(split, []):
            if not isinstance(row, dict):
                rejected["invalid_row"] += 1
                continue
            qa_id = str(row.get("id_qa") or "").strip()
            question = str(row.get("question_pt_origin") or "").strip()
            answer = str(row.get("answer_pt_validate") or "").strip()
            if not qa_id or not question or not answer:
                rejected["missing_original_question_or_human_validated_answer"] += 1
                continue
            if len(question) > 2000 or len(answer) > 4000:
                rejected["text_too_long"] += 1
                continue
            if _has_pii(question) or _has_pii(answer):
                rejected["possible_pii"] += 1
                continue
            meaningful = _numeric_score(row.get("question_meaningful"))
            equivalent = _numeric_score(row.get("answer_equivalent"))
            if meaningful is None or meaningful < 4:
                rejected["human_question_quality_below_4"] += 1
                continue
            if equivalent is None or equivalent < 4:
                rejected["human_answer_equivalence_below_4"] += 1
                continue
            generic_flag = _binary_flag(row.get("question_generic"))
            if generic_flag is None:
                rejected["missing_or_invalid_generic_question_flag"] += 1
                continue
            if generic_flag == 1.0:
                rejected["generic_question"] += 1
                continue
            answer_in_text = _binary_flag(row.get("answer_in_text"))
            if answer_in_text != 1.0:
                rejected["answer_not_verified_in_supporting_text"] += 1
                continue
            family = _source_family(row)
            if not family:
                rejected["missing_supporting_source_family"] += 1
                continue

            qkey = normalize(question)
            akey = normalize(answer)
            if not qkey or not akey:
                rejected["empty_after_normalization"] += 1
                continue
            by_question[qkey].add(akey)
            candidates.append({
                "id": qa_id,
                "split": split,
                "question": question,
                "answer": answer,
                "source_family": family,
                "question_key": qkey,
                "answer_key": akey,
                "scores": {"question_meaningful": meaningful, "answer_equivalent": equivalent},
            })

    # Conflicting validated answers for the same question are not resolved by
    # guessing. Every occurrence stays out until a human resolves the conflict.
    conflicting_questions = {
        question for question, answers in by_question.items() if len(answers) > 1
    }
    conflict_free = []
    for item in candidates:
        if item["question_key"] in conflicting_questions:
            rejected["same_question_conflicting_validated_answers"] += 1
        else:
            conflict_free.append(item)

    # One source family (e.g. one Scopus article) cannot cross partitions.
    # If upstream splits overlap, keep the family only in test > validation > train.
    family_priority: dict[str, int] = {}
    for item in conflict_free:
        family = item["source_family"]
        family_priority[family] = max(family_priority.get(family, -1), split_priority[item["split"]])
    family_clean = []
    for item in conflict_free:
        if split_priority[item["split"]] != family_priority[item["source_family"]]:
            rejected["source_family_split_overlap_dropped"] += 1
        else:
            family_clean.append(item)

    # Normalized questions likewise cannot leak between official splits.
    question_priority: dict[str, int] = {}
    for item in family_clean:
        key = item["question_key"]
        question_priority[key] = max(question_priority.get(key, -1), split_priority[item["split"]])

    seen_pairs: set[tuple[str, str]] = set()
    for item in family_clean:
        if split_priority[item["split"]] != question_priority[item["question_key"]]:
            rejected["question_split_overlap_dropped"] += 1
            continue
        pair = (item["question_key"], item["answer_key"])
        if pair in seen_pairs:
            rejected["duplicate_question_answer"] += 1
            continue
        seen_pairs.add(pair)
        messages = [
            {"role": "user", "content": item["question"]},
            {"role": "assistant", "content": item["answer"]},
        ]
        accepted.append({
            "messages": messages,
            "source_id": SOURCE_ID,
            "source_record_ids": [f"pira:{item['split']}:{item['id']}"],
            "category": "ciencias_marinhas",
            "upstream_split": item["split"],
            "families": {
                "origin": item["source_family"],
                # No stable contributor IDs are exposed by the published schema.
                # A shared family prevents claiming independent authorship for SFT.
                "authorship": "pira:human-contributors-anonymized-no-per-author-id",
                "task": "pira:human-authored-reading-comprehension-qa",
                "structure": f"pira:qa:{item['id']}",
            },
            "quality_review": item["scores"],
        })

    report = {
        "schema_version": 1,
        "status": "quarantined_pending_source_rights_and_authorship_review",
        "dataset_id": DATASET_ID,
        "dataset_revision": DATASET_REVISION,
        "input_rows": {split: len(rows_by_split.get(split, [])) for split in ("train", "validation", "test")},
        "accepted_candidates": len(accepted),
        "accepted_by_upstream_split": dict(Counter(row["upstream_split"] for row in accepted)),
        "rejected": dict(sorted(rejected.items())),
        "human_written_fields_used": ["question_pt_origin", "answer_pt_validate"],
        "excluded_fields": [
            "abstract", "abstract_translated_pt", "text_excerpts_un_reports",
            "question_pt_paraphase", "question_en_paraphase",
            "answer_pt_origin", "answer_en_origin", "automatic_paraphrases",
            "all English and supporting-text fields",
        ],
        "supporting_text_fields_read": False,
        "supporting_text_fields_exported": False,
        "split_overlap_policy": "Source families and normalized questions cannot cross splits; collisions keep test over validation over train.",
        "un_report_family_policy": "All UN report-derived QA records share one family because the published schema does not provide a stable report identifier.",
        "individual_contributor_ids_available": False,
        "sft_eligible": False,
        "training_permission": False,
        "commercial_use_allowed": False,
        "legal_reviewed": False,
        "training_started": False,
        "next_required_actions": [
            "Confirm the CC BY 4.0 grant covers the original QA fields independently of the Scopus/UN supporting texts.",
            "Obtain per-contributor pseudonymous family identifiers or an owner-approved privacy-preserving split policy.",
            "Human-review the accepted question/answer pairs and attribution requirements.",
            "Keep all supporting abstracts and excerpts out of the BACH corpus.",
        ],
    }
    return accepted, report


def download_rows() -> tuple[dict[str, list[dict[str, Any]]], dict[str, str]]:
    try:
        from huggingface_hub import hf_hub_download
        import pyarrow.parquet as pq
    except ImportError as exc:
        raise RuntimeError("Instale huggingface-hub e pyarrow para preparar Pirá.") from exc

    rows_by_split: dict[str, list[dict[str, Any]]] = {}
    file_hashes: dict[str, str] = {}
    for split, filename in FILES.items():
        path = hf_hub_download(
            repo_id=DATASET_ID,
            filename=filename,
            repo_type="dataset",
            revision=DATASET_REVISION,
        )
        digest = hashlib.sha256(Path(path).read_bytes()).hexdigest()
        file_hashes[split] = digest
        # Lê somente QA original, avaliação humana e identificador de origem.
        # Abstracts, excertos, paráfrases, traduções e áudio/texto de apoio não são carregados.
        table = pq.read_table(path, columns=[
            "id_qa", "corpus", "question_pt_origin", "answer_pt_validate",
            "question_meaningful", "answer_equivalent", "question_generic",
            "answer_in_text", "eid_article_scopus",
        ])
        rows_by_split[split] = table.to_pylist()
    return rows_by_split, file_hashes


def write_candidate(output_dir: str | Path, rows_by_split: dict[str, list[dict[str, Any]]], file_hashes: dict[str, str] | None = None) -> dict[str, Any]:
    output = Path(output_dir)
    output.mkdir(parents=True, exist_ok=True)
    records, report = prepare_rows(rows_by_split)
    manifest = {
        "schema_version": 1,
        "status": "quarantined_pending_source_rights_and_authorship_review",
        "corpus_type": "human-authored-ptbr-qa-candidate",
        "sources": [{
            "id": SOURCE_ID,
            "title": "Pirá 2.0 — perguntas originais em português e respostas humanas validadas",
            "author": "C4AI-USP/Pirá research team and volunteer contributors (individual contributors not identified in the published schema)",
            "url": "https://huggingface.co/datasets/paulopirozelli/pira",
            "license": LICENSE,
            "license_url": LICENSE_URL,
            "dataset_revision": DATASET_REVISION,
            "file_sha256": file_hashes or {},
            "access_date": date.today().isoformat(),
            "training_permission": False,
            "commercial_use_allowed": False,
            "legal_reviewed": False,
            "review_note": (
                "Quarentena: o cartão declara CC BY 4.0 para o dataset, mas a metodologia usa "
                "3.891 abstracts Scopus e 189 excertos de relatórios da ONU como textos-base. "
                "O pacote usa apenas question_pt_origin e answer_pt_validate, mas a cobertura "
                "da licença sobre esses campos e a proveniência por colaborador precisam ser "
                "confirmadas antes de treino comercial."
            ),
            "permission_reference": "Pirá dataset card CC BY 4.0; pending item/source and authorship review.",
        }],
        "documents": [],
        "candidate_jsonl": "conversas.jsonl",
        "individual_authorship_identifiers_available": False,
        "training_started": False,
    }
    manifest["documents"] = [
        {
            "document_id": row["source_record_ids"][0],
            "split": row["upstream_split"],
            "source_id": SOURCE_ID,
            "families": row["families"],
            "quality_review": row["quality_review"],
            "content_sha256": sha256_text(
                row["messages"][0]["content"] + "\n" + row["messages"][1]["content"]
            ),
        }
        for row in records
    ]
    with (output / "conversas.jsonl").open("w", encoding="utf-8") as handle:
        for row in records:
            handle.write(json.dumps(row, ensure_ascii=False) + "\n")
    (output / "fontes.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    (output / "relatorio_importacao.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    return report


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output-dir", default="corpus_conversas/candidatos/pira_ptbr")
    args = parser.parse_args()
    rows_by_split, hashes = download_rows()
    report = write_candidate(args.output_dir, rows_by_split, hashes)
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
