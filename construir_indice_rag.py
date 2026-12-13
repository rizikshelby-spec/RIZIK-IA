#!/usr/bin/env python3
"""Cria índice lexical BM25 para RAG local, preservando proveniência."""
from __future__ import annotations
import argparse, hashlib, json, math, re, unicodedata
from collections import Counter
from pathlib import Path
from validar_corpus import read_manifest

TOKEN_RE = re.compile(r"[\wÀ-ÿ]+", re.UNICODE)
def tokenize(text):
    text=unicodedata.normalize("NFKC", text).casefold()
    return TOKEN_RE.findall(text)

def chunks(text, size=900, overlap=140):
    text=re.sub(r"\s+"," ",text).strip()
    if size<100 or overlap<0 or overlap>=size: raise ValueError("Parâmetros de chunk inválidos.")
    result=[]; start=0
    while start<len(text):
        end=min(len(text),start+size)
        if end<len(text):
            cut=text.rfind(". ",start+size//2,end)
            if cut>start: end=cut+1
        part=text[start:end].strip()
        if len(part)>=80: result.append(part)
        if end>=len(text): break
        start=max(start+1,end-overlap)
    return result

def build(data_dir, manifest_path, output, size=900, overlap=140):
    root=Path(data_dir).resolve()
    manifest,sources=read_manifest(manifest_path)
    docs=manifest.get("documents")
    if not isinstance(docs,list) or not docs: raise ValueError("Manifesto sem documentos.")
    records=[]
    for doc in docs:
        rel=str(doc.get("path","")).strip(); sid=str(doc.get("source_id","")).strip()
        p=(root/rel).resolve()
        if root not in p.parents or not p.is_file() or sid not in sources:
            raise ValueError(f"Documento/fonte inválido: {rel}")
        body=p.read_text(encoding="utf-8")
        for index,part in enumerate(chunks(body,size,overlap)):
            terms=tokenize(part)
            if not terms: continue
            records.append({"id":f"{sid}:{Path(rel).stem}:{index}",
                "text":part,"source_id":sid,"source_title":sources[sid]["title"],
                "source_author":sources[sid]["author"],"source_license":sources[sid]["license"],
                "path":rel,"chunk":index,"terms":terms,"length":len(terms)})
    if not records: raise ValueError("Nenhum trecho indexável.")
    df=Counter()
    for row in records: df.update(set(row["terms"]))
    avg=sum(x["length"] for x in records)/len(records)
    payload={"schema_version":1,"algorithm":"bm25-local-v1","k1":1.5,"b":0.75,
        "document_count":len(records),"average_length":avg,
        "document_frequency":dict(df),"documents":records,
        "notice":"Índice lexical local. Resultados exigem conferência na fonte; não é prova de verdade nem treinamento do modelo."}
    out=Path(output);out.parent.mkdir(parents=True,exist_ok=True)
    out.write_text(json.dumps(payload,ensure_ascii=False,separators=(",",":")),encoding="utf-8")
    digest=hashlib.sha256(out.read_bytes()).hexdigest()
    print(json.dumps({"status":"index_built","chunks":len(records),"sources":len(sources),
        "sha256":digest,"output":str(out)},ensure_ascii=False))

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--data",required=True);ap.add_argument("--manifest",required=True)
    ap.add_argument("--out",default="rag/index.json")
    ap.add_argument("--chunk-size",type=int,default=900);ap.add_argument("--overlap",type=int,default=140)
    a=ap.parse_args();build(a.data,a.manifest,a.out,a.chunk_size,a.overlap)
if __name__=="__main__":main()
