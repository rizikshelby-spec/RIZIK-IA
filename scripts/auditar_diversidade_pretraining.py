#!/usr/bin/env python3
"""Fail-closed diversity and scale gate for BACH base-language pretraining."""
from __future__ import annotations
import argparse, hashlib, json
from collections import Counter
from pathlib import Path
from typing import Any

def _read_json(path: Path) -> dict[str, Any]:
    data=json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(data,dict): raise ValueError(f"{path}: esperado objeto JSON.")
    return data

def _norm(value: Any) -> str:
    return " ".join(str(value or "").casefold().split())

def audit_pretraining_corpus(data_dir, token_budget_path, *, target_parameters,
    minimum_tokens_per_parameter=20.0, minimum_train_literary_authors=4,
    maximum_dominant_author_share=0.50, minimum_train_genres=3):
    root=Path(data_dir).resolve()
    manifest=_read_json(root/"fontes.json")
    budget=_read_json(Path(token_budget_path))
    if target_parameters<=0: raise ValueError("target_parameters precisa ser positivo.")
    if minimum_tokens_per_parameter<=0: raise ValueError("minimum_tokens_per_parameter precisa ser positivo.")
    if not 0<maximum_dominant_author_share<=1: raise ValueError("maximum_dominant_author_share precisa estar entre 0 e 1.")
    source_rows=manifest.get("sources"); document_rows=manifest.get("documents")
    if not isinstance(source_rows,list) or not isinstance(document_rows,list):
        raise ValueError("Manifesto precisa conter sources e documents como listas.")
    sources={}
    for source in source_rows:
        if not isinstance(source,dict): raise ValueError("Cada fonte precisa ser um objeto.")
        sid=str(source.get("id","")).strip()
        if not sid or sid in sources: raise ValueError("Fonte sem ID ou com ID duplicado.")
        for field in ("training_permission","commercial_use_allowed","legal_reviewed"):
            if source.get(field) is not True: raise PermissionError(f"Fonte {sid}: {field} não está autorizado.")
        sources[sid]=source
    splits=("train","validation","test")
    authors={s:Counter() for s in splits}
    genres={s:Counter() for s in splits}
    families={s:Counter() for s in splits}
    docs=Counter(); chars=Counter(); seen_paths=set(); seen_hashes={}; duplicates=[]; blockers=[]
    for index,doc in enumerate(document_rows,1):
        if not isinstance(doc,dict): raise ValueError(f"Documento {index}: esperado objeto.")
        rel=str(doc.get("path","")).strip(); sid=str(doc.get("source_id","")).strip(); split=str(doc.get("split","")).strip()
        if not rel or rel in seen_paths: raise ValueError(f"Documento {index}: caminho ausente ou duplicado: {rel}")
        if split not in splits: raise ValueError(f"Documento {rel}: split inválido: {split}")
        if sid not in sources: raise ValueError(f"Documento {rel}: source_id não existe: {sid}")
        path=(root/rel).resolve()
        if root not in path.parents or not path.is_file(): raise ValueError(f"Documento ausente ou fora do corpus: {rel}")
        raw=path.read_bytes(); digest=hashlib.sha256(raw).hexdigest()
        if digest!=str(doc.get("sha256","")).lower(): raise ValueError(f"Documento {rel}: SHA-256 divergente.")
        if digest in seen_hashes: duplicates.append({"path":rel,"same_as":seen_hashes[digest]})
        else: seen_hashes[digest]=rel
        text=raw.decode("utf-8",errors="strict")
        seen_paths.add(rel); docs[split]+=1; chars[split]+=len(text)
        source=sources[sid]
        family=_norm(doc.get("content_family") or source.get("content_family"))
        genre=_norm(doc.get("genre") or source.get("genre"))
        if not family or not genre: blockers.append(f"Metadados content_family/genre ausentes: {rel}")
        else: families[split][family]+=len(text); genres[split][genre]+=len(text)
        if family=="literature":
            author=_norm(doc.get("author") or source.get("author"))
            if not author: blockers.append(f"Autoria literária ausente: {rel}")
            else: authors[split][author]+=len(text)
    actual_txt={str(p.relative_to(root)) for p in root.rglob("*.txt")}
    if actual_txt!=seen_paths:
        raise ValueError(f"Manifesto/arquivos divergem; sem origem={sorted(actual_txt-seen_paths)}; ausentes={sorted(seen_paths-actual_txt)}.")
    if any(docs[s]==0 for s in splits): blockers.append("Um ou mais splits train/validation/test estão vazios.")
    if duplicates: blockers.append("Há documentos com conteúdo idêntico em mais de um registro.")
    train_authors=authors["train"]; author_chars=sum(train_authors.values())
    dominant=None; dominant_share=0.0
    if train_authors:
        dominant, amount=train_authors.most_common(1)[0]; dominant_share=amount/max(1,author_chars)
    unseen_val=sorted(set(authors["validation"])-set(train_authors))
    unseen_test=sorted(set(authors["test"])-set(train_authors))
    train_tokens=int(budget.get("splits",{}).get("train",{}).get("tokens_including_eos",0))
    if train_tokens<=0: raise ValueError("token-budget.json não informa splits.train.tokens_including_eos.")
    ratio=train_tokens/target_parameters; required=int(target_parameters*minimum_tokens_per_parameter)
    if len(train_authors)<minimum_train_literary_authors:
        blockers.append(f"Autores literários distintos no treino: {len(train_authors)}; mínimo operacional: {minimum_train_literary_authors}.")
    if dominant_share>maximum_dominant_author_share:
        blockers.append(f"Concentração do autor dominante: {dominant_share:.3f}; máximo operacional: {maximum_dominant_author_share:.3f}.")
    if len(genres["train"])<minimum_train_genres:
        blockers.append(f"Gêneros explícitos no treino: {len(genres['train'])}; mínimo operacional: {minimum_train_genres}.")
    if not unseen_val: blockers.append("Validation não contém autoria literária inédita em relação ao treino.")
    if not unseen_test: blockers.append("Test não contém autoria literária inédita em relação ao treino.")
    if ratio<minimum_tokens_per_parameter:
        blockers.append(f"Escala insuficiente: {train_tokens} tokens / {target_parameters} parâmetros = {ratio:.3f}; mínimo operacional: {minimum_tokens_per_parameter:.3f}.")
    return {
        "schema_version":1,"status":"passed" if not blockers else "blocked",
        "target_parameters":target_parameters,"minimum_tokens_per_parameter":minimum_tokens_per_parameter,
        "required_train_tokens":required,"train_tokens":train_tokens,"train_tokens_per_parameter":round(ratio,6),
        "split_document_counts":dict(sorted(docs.items())),"split_characters":dict(sorted(chars.items())),
        "train_literary_authors":dict(train_authors.most_common()),"train_literary_author_count":len(train_authors),
        "dominant_literary_author":dominant,"dominant_literary_author_share":round(dominant_share,6),
        "validation_unseen_literary_authors":unseen_val,"test_unseen_literary_authors":unseen_test,
        "train_genre_characters":dict(genres["train"].most_common()),
        "train_content_family_characters":dict(families["train"].most_common()),
        "duplicate_content":duplicates,"blockers":blockers,
        "weights_modified":False,"training_started":False,"sft_started":False,"checkpoints_modified":False}

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--data-dir",required=True,type=Path); p.add_argument("--token-budget",required=True,type=Path)
    p.add_argument("--target-parameters",required=True,type=int); p.add_argument("--minimum-tokens-per-parameter",type=float,default=20.0)
    p.add_argument("--minimum-train-literary-authors",type=int,default=4); p.add_argument("--maximum-dominant-author-share",type=float,default=0.50)
    p.add_argument("--minimum-train-genres",type=int,default=3); p.add_argument("--output",type=Path)
    a=p.parse_args()
    report=audit_pretraining_corpus(a.data_dir,a.token_budget,target_parameters=a.target_parameters,
      minimum_tokens_per_parameter=a.minimum_tokens_per_parameter,minimum_train_literary_authors=a.minimum_train_literary_authors,
      maximum_dominant_author_share=a.maximum_dominant_author_share,minimum_train_genres=a.minimum_train_genres)
    rendered=json.dumps(report,ensure_ascii=False,indent=2)
    if a.output: a.output.parent.mkdir(parents=True,exist_ok=True); a.output.write_text(rendered+"\\n",encoding="utf-8")
    print(rendered)
    if report["status"]!="passed": raise SystemExit(1)

if __name__=="__main__": main()
