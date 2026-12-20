#!/usr/bin/env python3
"""Aplica decisões humanas item a item; nunca aprova por padrão."""
from __future__ import annotations
import argparse, csv, hashlib, json
from pathlib import Path

REQUIRED = {"source_id","document_sha256","rights_status","reviewer","review_date","personal_data_status","third_party_status","notes"}
APPROVED = {"rights_status":"approved_public_domain","personal_data_status":"clear","third_party_status":"clear"}

def build_approved(manifest_path, decisions_path, output_dir):
    manifest=json.loads(Path(manifest_path).read_text(encoding="utf-8"))
    docs={d["source_id"]:d for d in manifest.get("documents",[])}
    if not docs: raise ValueError("Manifesto sem documentos.")
    with Path(decisions_path).open(encoding="utf-8-sig",newline="") as fh:
        reader=csv.DictReader(fh)
        if not reader.fieldnames or not REQUIRED.issubset(reader.fieldnames):
            raise ValueError("CSV de revisão incompleto.")
        decisions={row["source_id"]:row for row in reader}
    if set(decisions)!=set(docs): raise ValueError("É necessária uma decisão individual para cada documento, sem itens extras.")
    approved=[]
    for sid,doc in docs.items():
        row=decisions[sid]
        if row["document_sha256"].lower()!=doc["sha256"].lower(): raise ValueError(f"Hash divergente: {sid}")
        if not row["reviewer"].strip() or not row["review_date"].strip() or not row["notes"].strip():
            raise ValueError(f"Revisão sem responsável, data ou justificativa: {sid}")
        if any(row[k].strip()!=v for k,v in APPROVED.items()):
            raise ValueError(f"Item não aprovado ou com ressalva: {sid}")
        approved.append({"source_id":sid,"sha256":doc["sha256"],"reviewer":row["reviewer"].strip(),"review_date":row["review_date"].strip(),"notes":row["notes"].strip()})
    out=Path(output_dir); out.mkdir(parents=True,exist_ok=True)
    payload={"schema_version":1,"status":"approved_for_pretraining","training_permission":True,"commercial_use_allowed":True,"legal_reviewed":True,"decision_count":len(approved),"decisions":approved,"source_manifest_sha256":hashlib.sha256(Path(manifest_path).read_bytes()).hexdigest()}
    (out/"fontes.json").write_text(json.dumps(payload,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    return payload

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--manifest",required=True);p.add_argument("--decisions",required=True);p.add_argument("--out",required=True)
    a=p.parse_args();print(json.dumps(build_approved(a.manifest,a.decisions,a.out),ensure_ascii=False,indent=2))
if __name__=="__main__": main()
