#!/usr/bin/env python3
"""Audita candidatos de conversa sem promovê-los automaticamente ao treino."""
import json, unicodedata
from collections import Counter
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
CANDIDATES=ROOT/"corpus_conversas"/"candidatos-revisao.jsonl"
ACTIVE=ROOT/"corpus_conversas"/"conversas.jsonl"

def normalize(value):
    return " ".join(unicodedata.normalize("NFKC",str(value)).casefold().split())

def load(path):
    return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]

def audit():
    rows=load(CANDIDATES)
    active=load(ACTIVE)
    if len(rows)<25:
        raise AssertionError("A fila de revisão precisa manter pelo menos 25 exemplos.")
    ids=[row.get("id") for row in rows]
    prompts=[normalize(row.get("user","")) for row in rows]
    if len(ids)!=len(set(ids)) or any(not x for x in ids):
        raise AssertionError("IDs ausentes ou duplicados nos candidatos.")
    if len(prompts)!=len(set(prompts)) or any(not x for x in prompts):
        raise AssertionError("Perguntas vazias ou duplicadas entre candidatos.")
    active_prompts={normalize(row.get("user","")) for row in active}
    overlap=active_prompts.intersection(prompts)
    if overlap:
        raise AssertionError("Candidatos repetem perguntas já ativas: "+repr(sorted(overlap)))
    counts=Counter(row.get("category") for row in rows)
    required={"ciencias","portugues","logica","matematica","programacao","pesquisa"}
    if not required.issubset(counts) or any(counts[x]<2 for x in required):
        raise AssertionError("Cobertura insuficiente por categoria: "+repr(dict(counts)))
    for row in rows:
        if not row.get("user","").strip() or not row.get("assistant","").strip():
            raise AssertionError("Pergunta/resposta vazia: "+str(row.get("id")))
        if row.get("source_id")!="BACH-ORIGINAL-001":
            raise AssertionError("Fonte não reconhecida: "+str(row.get("id")))
        if row.get("review_status")!="pending_human" or row.get("reviewer") or row.get("review_notes"):
            raise AssertionError("Candidato não pode ser tratado como revisado: "+str(row.get("id")))
    return {"candidates":len(rows),"categories":dict(counts),"active_prompts_overlap":0,"training_eligible":False}

if __name__=="__main__":
    print(json.dumps(audit(),ensure_ascii=False,indent=2))
