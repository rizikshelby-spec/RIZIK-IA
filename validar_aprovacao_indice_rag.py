#!/usr/bin/env python3
"""Valida a autorização item a item antes de publicar um índice RAG público."""
from __future__ import annotations
import argparse
import hashlib
import json
import re
from pathlib import Path

ALGORITHMS={
    (1,"bm25-local-v1"),
    (2,"bm25-hash-vector-v1"),
    (3,"bm25-neural-hash-hybrid-v1"),
    (4,"bm25-neural-compact-v1"),
}

def load_json(path: Path):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception as exc:
        raise ValueError(f"JSON inválido ou ausente: {path}") from exc

def validate(artifact_root: Path):
    rag=artifact_root/"rag"
    index=load_json(rag/"index.json")
    approval=load_json(rag/"approval.json")

    if (index.get("schema_version"),index.get("algorithm")) not in ALGORITHMS:
        raise ValueError("Formato/algoritmo do índice RAG não aprovado.")
    docs=index.get("documents")
    if not isinstance(docs,list) or not docs:
        raise ValueError("Índice RAG vazio ou sem documentos.")

    if approval.get("schema_version")!=1 or approval.get("status")!="approved" or approval.get("scope")!="public_rag":
        raise ValueError("O manifesto não declara aprovação humana específica para RAG público.")
    entries=approval.get("sources")
    if not isinstance(entries,list) or not entries:
        raise ValueError("Manifesto de aprovação sem fontes individuais.")

    approved={}
    for source in entries:
        sid=str(source.get("source_id") or "").strip()
        if not sid or sid in approved:
            raise ValueError("source_id vazio ou duplicado no manifesto.")
        if source.get("review_status")!="approved" or source.get("legal_reviewed") is not True:
            raise ValueError(f"Fonte {sid} sem revisão jurídica/item concluída.")
        if source.get("redistribution_allowed") is not True:
            raise ValueError(f"Fonte {sid} não tem permissão explícita de redistribuição pública.")
        if not str(source.get("title") or "").strip() or not str(source.get("license") or "").strip():
            raise ValueError(f"Fonte {sid} sem título/licença identificáveis.")
        url=str(source.get("item_url") or "")
        if not url.startswith("https://"):
            raise ValueError(f"Fonte {sid} sem URL HTTPS rastreável.")
        digest=str(source.get("sha256") or "").lower()
        if not re.fullmatch(r"[a-f0-9]{64}",digest):
            raise ValueError(f"Fonte {sid} sem SHA-256 válido.")
        approved[sid]=source

    indexed=set()
    for doc in docs:
        if not isinstance(doc,dict) or not isinstance(doc.get("text"),str) or not doc["text"].strip():
            raise ValueError("Documento vazio/inválido no índice.")
        sid=str(doc.get("source_id") or "").strip()
        if sid not in approved:
            raise ValueError(f"Documento referencia fonte não aprovada: {sid or '(vazio)'}.")
        indexed.add(sid)
    if not indexed:
        raise ValueError("Nenhuma fonte aprovada foi realmente usada no índice.")

    return {"documents":len(docs),"sources":len(indexed),"status":"approved_for_public_rag"}

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--artifact-root",default="artifacts/download")
    args=parser.parse_args()
    result=validate(Path(args.artifact_root))
    print(json.dumps(result,ensure_ascii=False))

if __name__=="__main__":
    main()
