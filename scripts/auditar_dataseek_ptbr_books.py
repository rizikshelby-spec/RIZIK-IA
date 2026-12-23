#!/usr/bin/env python3
"""Metadata-only audit of dataseek/ptbr-books-publicos; never authorizes training."""
from __future__ import annotations
import argparse, hashlib, json, re, unicodedata
from collections import Counter
from pathlib import Path
from typing import Any, Iterable

DATASET_ID = "dataseek/ptbr-books-publicos"
EXPECTED_ROWS = 28_245
EXPECTED_CHARS = 355_905_094
DECLARED_ESTIMATED_TOKENS = 79_090_000
REQUIRED_COLUMNS = {"id", "filename", "book_type", "text", "n_chars", "timestamp"}
PROVENANCE_COLUMNS = {"url", "source", "doc_id"}
RIGHTS_COLUMNS = {"author", "title", "edition", "license", "rights_evidence_url"}
EMAIL_RE = re.compile(r"(?i)(?<![\w.+-])[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}(?![\w.-])")
URL_RE = re.compile(r"(?i)\b(?:https?://|www\.)[^\s<>\"']+")
CPF_RE = re.compile(r"(?<!\d)\d{3}\.?\d{3}\.?\d{3}-?\d{2}(?!\d)")
CNPJ_RE = re.compile(r"(?<!\d)\d{2}\.?\d{3}\.?\d{3}/?\d{4}-?\d{2}(?!\d)")
PHONE_RE = re.compile(r"(?<!\d)(?:\+?55\s*)?(?:\(?\d{2}\)?\s*)?9?\d{4}[- .]?\d{4}(?!\d)")

def sha256_text(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()

def pii_flags(text: str) -> list[str]:
    flags=[]
    for name, pattern in (("possible_email",EMAIL_RE),("possible_url",URL_RE),
                          ("possible_cpf",CPF_RE),("possible_cnpj",CNPJ_RE),
                          ("possible_phone",PHONE_RE)):
        if pattern.search(text):
            flags.append(name)
    return flags

def audit_rows(rows: Iterable[dict[str, Any]], *, columns: Iterable[str], revision: str) -> dict[str, Any]:
    column_set={str(x) for x in columns}
    missing=sorted(REQUIRED_COLUMNS-column_set)
    if missing:
        raise ValueError(f"Schema ausente: {missing}")
    files: dict[str, dict[str, Any]]={}
    row_ids=set()
    row_hash_counts=Counter()
    book_type_rows=Counter()
    book_type_files: dict[str,set[str]]={}
    flags_by_type=Counter()
    total_rows=0
    total_chars_declared=0
    total_chars_observed=0
    n_chars_mismatches=0
    missing_filename_rows=0
    mixed_type_files=[]
    duplicate_row_hashes=[]
    for row in rows:
        total_rows+=1
        rid=row.get("id")
        if rid is not None:
            if rid in row_ids:
                raise ValueError(f"ID de linha duplicado: {rid}")
            row_ids.add(rid)
        filename=str(row.get("filename") or "").strip()
        if not filename:
            missing_filename_rows+=1
            filename=f"__MISSING_FILENAME_ROW_{total_rows}"
        book_type=str(row.get("book_type") or "").strip()
        text=str(row.get("text") or "")
        declared=int(row.get("n_chars") or 0)
        observed=len(text)
        total_chars_declared+=declared
        total_chars_observed+=observed
        n_chars_mismatches += int(declared != observed)
        book_type_rows[book_type or "__MISSING__"]+=1
        book_type_files.setdefault(book_type or "__MISSING__",set()).add(filename)
        digest=sha256_text(text)
        row_hash_counts[digest]+=1
        flags=pii_flags(text)
        for flag in flags: flags_by_type[flag]+=1
        entry=files.setdefault(filename,{
            "filename":filename,"rows":0,"characters_declared":0,
            "characters_observed":0,"row_hashes":[],
            "book_types":set(),"pii_flag_rows":0,
            "email_flag_rows":0,"url_flag_rows":0,
            "cpf_flag_rows":0,"cnpj_flag_rows":0,"phone_flag_rows":0,
        })
        entry["rows"]+=1
        entry["characters_declared"]+=declared
        entry["characters_observed"]+=observed
        entry["book_types"].add(book_type)
        entry["row_hashes"].append(digest)
        entry["pii_flag_rows"]+=int(bool(flags))
        for flag in flags:
            entry[flag.replace("possible_","")+"_flag_rows"]+=1

    if total_rows==0:
        raise ValueError("Dataset retornou zero linhas.")
    for filename,entry in files.items():
        if len(entry["book_types"])>1:
            mixed_type_files.append(filename)
        entry["book_types"]=sorted(entry["book_types"])
        entry["text_sha256_ordered_chunks"]=hashlib.sha256(
            "".join(entry.pop("row_hashes")).encode("ascii")
        ).hexdigest()
    duplicate_row_hashes=sorted(
        [{"sha256":digest,"occurrences":count}
         for digest,count in row_hash_counts.items() if count>1],
        key=lambda x:(-x["occurrences"],x["sha256"])
    )
    public_schema_missing_provenance=sorted(PROVENANCE_COLUMNS-column_set)
    public_schema_missing_rights=sorted(RIGHTS_COLUMNS-column_set)
    return {
        "schema_version":1,
        "status":"completed_with_blockers",
        "dataset_id":DATASET_ID,
        "dataset_revision":revision,
        "audit_scope":"full streaming pass; row/file metadata and SHA-256 only; no text persisted",
        "expected_card_statistics":{"rows":EXPECTED_ROWS,"characters":EXPECTED_CHARS,
                                    "estimated_tokens":DECLARED_ESTIMATED_TOKENS},
        "observed_statistics":{
            "rows":total_rows,"unique_filenames":len(files),
            "characters_declared":total_chars_declared,
            "characters_observed":total_chars_observed,
            "estimated_tokens_chars_div_4_5":round(total_chars_observed/4.5),
            "n_chars_mismatch_rows":n_chars_mismatches,
            "missing_filename_rows":missing_filename_rows,
            "unique_row_ids":len(row_ids),
        },
        "schema":{
            "columns":sorted(column_set),
            "required_columns_missing":missing,
            "provenance_columns_missing":public_schema_missing_provenance,
            "item_rights_columns_missing":public_schema_missing_rights,
            "filename_is_item_level_rights_evidence":False,
        },
        "book_type_distribution_rows":dict(sorted(book_type_rows.items())),
        "book_type_distribution_unique_files":{
            key:len(value) for key,value in sorted(book_type_files.items())
        },
        "pii_pattern_scan":{
            "scope":"regex triage only, not proof of absence",
            "flagged_rows_by_type":dict(sorted(flags_by_type.items())),
            "flagged_files":sum(1 for x in files.values() if x["pii_flag_rows"]),
            "ner_or_sensitive_context_review_performed":False,
        },
        "duplicate_exact_chunk_hashes":{
            "distinct_hashes_with_repeats":len(duplicate_row_hashes),
            "repeated_hashes":duplicate_row_hashes[:100],
            "truncated":len(duplicate_row_hashes)>100,
        },
        "mixed_book_type_filenames":sorted(mixed_type_files),
        "file_inventory":[
            {**entry,
             "rights_status":"unverified_item_level_provenance_and_rights",
             "training_permission":False,
             "commercial_use_allowed":False,
             "legal_reviewed":False}
            for _,entry in sorted(files.items())
        ],
        "rights_decision":{
            "dataset_card_license_claim":"CC0-1.0",
            "upstream_claim":"Domínio Público (MEC) and similar public-domain archives",
            "per_item_public_domain_verified":False,
            "author_and_death_date_verified":False,
            "edition_translation_preface_notes_verified":False,
            "source_pdf_or_catalog_url_mapped_per_filename":False,
            "attribution_and_third_party_contributions_reviewed":False,
            "decision":"QUARANTINE: Dataset-level CC0 claim and filename-only provenance are insufficient for BACH's item-level review gate.",
        },
        "safety_state":{
            "full_text_persisted":False,
            "text_added_to_active_corpus":False,
            "training_permission":False,
            "commercial_use_allowed":False,
            "legal_reviewed":False,
            "training_started":False,
            "sft_started":False,
            "weights_modified":False,
            "checkpoints_modified":False,
            "publication_approved":False,
        },
        "candidate_files":files,
        "duplicate_row_hash_details":duplicate_row_hashes,
    }

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output",required=True)
    parser.add_argument("--sample-limit",type=int,default=0,
                        help="0 = full dataset; positive value is metadata triage only")
    args=parser.parse_args()
    if args.sample_limit<0: raise SystemExit("--sample-limit não pode ser negativo")
    from datasets import load_dataset
    from huggingface_hub import HfApi
    revision=str(HfApi().dataset_info(DATASET_ID,revision="main").sha)
    dataset=load_dataset(DATASET_ID,split="train",streaming=True,revision=revision)
    columns=list(dataset.features.keys())
    stream=dataset
    if args.sample_limit:
        stream=dataset.take(args.sample_limit)
    report=audit_rows(stream,columns=columns,revision=revision)
    report["sample_limit"]=args.sample_limit
    report["full_dataset_audited"]=args.sample_limit==0
    target=Path(args.output)
    target.parent.mkdir(parents=True,exist_ok=True)
    target.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    summary={key:report[key] for key in ("status","dataset_id","dataset_revision",
        "observed_statistics","schema","book_type_distribution_rows","book_type_distribution_unique_files",
        "pii_pattern_scan","duplicate_exact_chunk_hashes","rights_decision","safety_state")}
    summary["file_inventory_count"]=len(report["file_inventory"])
    print(json.dumps(summary,ensure_ascii=False,indent=2))

if __name__=="__main__":
    main()
