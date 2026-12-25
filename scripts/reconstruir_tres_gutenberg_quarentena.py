#!/usr/bin/env python3
"""Rebuild three missing Gutenberg texts in quarantine and preserve historical hashes."""
# Trigger a fresh push-based quarantine snapshot run after removing PGDP credit lines.
from __future__ import annotations
import argparse, hashlib, json, tempfile, urllib.request
from pathlib import Path
from importar_gutenberg_ptbr_review import clean_payload

BOOKS = {
 "68541": {"title":"O Atheneu (chronica de saudades)","author":"Raul Pompéia","death_year":1895,
           "old_raw":"6823430573966358842c539f23d951dbc55c26eba9c484a6f6713c8dadf5efe1",
           "old_clean":"9e8c1f95a7736ddd2bb47590c348e19d09366cc8753366ee787e55689096cd51"},
 "68635": {"title":"Innocencia","author":"Visconde de Taunay","death_year":1899,
           "old_raw":"56e2179bc78ad6d6102148720c0b69ac4382a333ac7618eb476fe52bacd6a675",
           "old_clean":"4f663ce46e0d0ca1c8ac84bbbf8dfa38c049cac2bc7ac7ac3450215550dc7ed3"},
 "38496": {"title":"Ubirajara: Lenda Tupi","author":"José Martiniano de Alencar","death_year":1877,
           "old_raw":"89f3f49b1803bf1ee4761bfaa86a5c24ad92c4843b84fde403eb97478acd31bb", 
           "old_clean":"c850a9839a208451070d007292e4384a8bc7b19dd5db953f8f684825adc949a5"},
}
BASE_URL="https://www.gutenberg.org/cache/epub/{id}/pg{id}.txt"

def sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()

def rebuild(output_dir: Path) -> dict:
    output_dir.mkdir(parents=True, exist_ok=True)
    rows=[]
    for ebook_id, meta in BOOKS.items():
        req=urllib.request.Request(BASE_URL.format(id=ebook_id), headers={"User-Agent":"BACH-Gutenberg-reconstruction/1.0"})
        with urllib.request.urlopen(req, timeout=60) as response:
            raw=response.read(20*1024*1024+1)
        if len(raw)>20*1024*1024:
            raise ValueError(f"PG-{ebook_id}: fonte excede 20 MiB")
        raw_hash=sha256(raw)
        cleaned, stats=clean_payload(raw, ebook_id, "utf-8", False)
        if ebook_id == "38496":
            # Exclude the Project Gutenberg proofreader-credit block, which is not part of Alencar's work.
            lines = cleaned.splitlines()
            while lines and (
                not lines[0].strip()
                or lines[0].startswith("Produced by ")
                or lines[0].startswith("Rory OConor")
                or lines[0].startswith("at https://www.pgdp.net")
            ):
                lines.pop(0)
            cleaned = "\n".join(lines).strip() + "\n"
            stats["clean_characters"] = len(cleaned)
            stats["letter_characters"] = sum(ch.isalpha() for ch in cleaned)
        clean_bytes=cleaned.encode("utf-8")
        clean_hash=sha256(clean_bytes)
        (output_dir/f"PG-{ebook_id}-clean.txt").write_bytes(clean_bytes)
        rows.append({
            "source_id":f"PG-{ebook_id}", "title":meta["title"], "author":meta["author"],
            "author_death_year_metadata":meta["death_year"],
            "source_url":f"https://www.gutenberg.org/ebooks/{ebook_id}",
            "download_url":BASE_URL.format(id=ebook_id),
            "historical_raw_sha256":meta["old_raw"] or None,
            "current_raw_sha256":raw_hash,
            "historical_clean_sha256":meta["old_clean"],
            "current_clean_sha256":clean_hash,
            "raw_hash_matches_historical": bool(meta["old_raw"]) and raw_hash==meta["old_raw"],
            "clean_hash_matches_historical":clean_hash==meta["old_clean"],
            "raw_bytes":len(raw), "clean_characters":len(cleaned),
            "figure_markers_removed":stats["figure_markers_removed"],
            "gutenberg_end_credit_lines_removed":stats["gutenberg_end_credit_lines_removed"],
            "status":"exact_reconstruction" if clean_hash==meta["old_clean"] else "new_snapshot_required",
            "training_permission":False, "commercial_use_allowed":False,
            "checkpoint_distribution_permission":False, "imported":False, "split":None
        })
    report={
      "schema_version":1,"status":"completed_quarantine_reconstruction",
      "records_count":len(rows),"records":rows,
      "historical_hashes_preserved":True,
      "new_snapshots_are_quarantined":True,
      "active_corpus_modified":False,"training_started":False,"checkpoint_modified":False
    }
    (output_dir/"reconstruction-report.json").write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    return report

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--output-dir",type=Path,required=True)
    args=p.parse_args()
    report=rebuild(args.output_dir)
    print(json.dumps({"status":report["status"],"records_count":report["records_count"],
      "matches":[r["source_id"] for r in report["records"] if r["status"]=="exact_reconstruction"],
      "new_snapshots":[r["source_id"] for r in report["records"] if r["status"]=="new_snapshot_required"],
      "training_started":False,"checkpoint_modified":False},ensure_ascii=False,indent=2))
if __name__=="__main__": main()
