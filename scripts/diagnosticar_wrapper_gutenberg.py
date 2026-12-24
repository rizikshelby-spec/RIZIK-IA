#!/usr/bin/env python3
"""Locate Gutenberg wrapper-token false positives without retaining source texts."""
from __future__ import annotations
import argparse
import hashlib
import json
import re
from pathlib import Path
from typing import Any

try:
    from auditar_candidatos_gutenberg_hashes import extract_metadata_and_body
    from importar_gutenberg_ptbr_review import BOOKS, fetch_text
except ModuleNotFoundError:
    from scripts.auditar_candidatos_gutenberg_hashes import extract_metadata_and_body
    from scripts.importar_gutenberg_ptbr_review import BOOKS, fetch_text


def find_wrapper_hits(body: str, max_preview_chars: int = 120) -> list[dict[str, Any]]:
    hits=[]
    for line_number,line in enumerate(body.splitlines(),1):
        folded=line.casefold()
        if "project gutenberg" not in folded and "www.gutenberg.org" not in folded:
            continue
        trimmed=line.strip()
        preview=trimmed if len(trimmed)<=max_preview_chars else trimmed[:max_preview_chars-1]+"…"
        hits.append({
            "line_number":line_number,
            "line_length":len(trimmed),
            "line_sha256":hashlib.sha256(trimmed.encode("utf-8")).hexdigest(),
            "preview":preview,
            "matched_terms":[term for term in ("project gutenberg","www.gutenberg.org") if term in folded],
        })
    return hits


def build_report(records: list[dict[str, Any]]) -> dict[str, Any]:
    return {
        "schema_version":1,
        "status":"diagnostic_only_wrapper_occurrences_located",
        "records_count":len(records),
        "records":records,
        "notes":[
            "Previews are capped at 120 characters per matched line; complete source texts are not retained.",
            "A phrase match does not by itself prove that the line is license boilerplate; reviewers must inspect context.",
            "No cleaner rule was changed and no source was approved."
        ],
        "side_effects":{
            "source_text_committed":False,"source_text_uploaded":False,"corpus_imported":False,
            "training_started":False,"sft_started":False,"checkpoint_modified":False
        }
    }


def main() -> int:
    parser=argparse.ArgumentParser()
    parser.add_argument("--candidate-manifest",type=Path,required=True)
    parser.add_argument("--output",type=Path,required=True)
    args=parser.parse_args()
    manifest=json.loads(args.candidate_manifest.read_text(encoding="utf-8"))
    candidates={x["source_id"].split("-",1)[1]:x for x in manifest["additional_discoveries_quarantined"]}
    selected=[x for x in BOOKS if str(x["ebook_id"]) in candidates]
    if len(selected)!=5:
        raise ValueError("A lista de importação não contém exatamente os cinco candidatos.")
    rows=[]
    for book in selected:
        payload,url=fetch_text(book)
        raw_hash=hashlib.sha256(payload).hexdigest()
        candidate=candidates[str(book["ebook_id"])]
        if raw_hash!=candidate["source_sha256"]:
            raise ValueError(f"PG-{book['ebook_id']}: hash bruto divergente.")
        title,author,body=extract_metadata_and_body(payload,str(book["ebook_id"]))
        rows.append({
            "source_id":candidate["source_id"],"title":title,"author":author,
            "source_raw_sha256":raw_hash,
            "source_body_sha256":hashlib.sha256(body.encode("utf-8")).hexdigest(),
            "wrapper_hits":find_wrapper_hits(body),
            "wrapper_hit_count":len(find_wrapper_hits(body)),
        })
    args.output.parent.mkdir(parents=True,exist_ok=True)
    report=build_report(rows)
    args.output.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print(json.dumps({"status":report["status"],"records_count":len(rows),"total_wrapper_hits":sum(x["wrapper_hit_count"] for x in rows),"output":str(args.output)},ensure_ascii=False,indent=2))
    return 0

if __name__=="__main__":
    raise SystemExit(main())
