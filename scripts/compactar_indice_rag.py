#!/usr/bin/env python3
"""Compacta o índice neural RAG v3 em schema v4, pronto para mobile."""
from __future__ import annotations
import argparse, base64, gzip, json
from collections import Counter
from pathlib import Path

def compact_index(source: Path, destination: Path, max_features: int = 160) -> dict:
    data=json.loads(source.read_text(encoding="utf-8"))
    if data.get("schema_version") != 3 or data.get("algorithm") != "bm25-neural-hash-hybrid-v1":
        raise ValueError("Entrada deve ser um índice neural RAG schema v3.")
    model=data.get("embedding_model") or {}
    vocab=model.get("vocabulary"); matrix=model.get("vectors"); dim=model.get("dimension")
    if model.get("algorithm") != "bach-skipgram-negative-sampling-v1" or not isinstance(dim,int) or not 1 <= dim <= 512:
        raise ValueError("Modelo neural de origem inválido.")
    if not isinstance(vocab,list) or len(vocab)<3 or len(set(vocab))!=len(vocab) or vocab[:2] != ["<pad>","<unk>"]:
        raise ValueError("Vocabulário neural inválido.")
    if not isinstance(matrix,list) or len(matrix)!=len(vocab) or any(not isinstance(row,list) or len(row)!=dim or any(not isinstance(v,(int,float)) or not __import__("math").isfinite(v) for v in row) for row in matrix):
        raise ValueError("Matriz neural inválida.")
    packed=bytearray()
    for row in matrix:
        for value in row:
            packed.append(max(-127,min(127,round(float(value)*127))) & 255)
    compact_model={"algorithm":model["algorithm"],"dimension":dim,"vocabulary":vocab,
        "encoding":"int8-base64","scale":127,"vectors_base64":base64.b64encode(packed).decode("ascii")}
    docs=data.get("documents")
    if not isinstance(docs,list) or not docs:
        raise ValueError("Índice sem documentos.")
    vector_df=Counter()
    for doc in docs:
        vector=doc.get("vector") or {}
        if not isinstance(vector,dict):
            raise ValueError("Vetor lexical de documento inválido.")
        ranked=sorted(vector.items(),key=lambda item:abs(float(item[1])),reverse=True)[:max_features]
        doc["vector"]={str(k):float(v) for k,v in ranked}
        vector_df.update(doc["vector"].keys())
        dense=doc.get("neural_vector") or []
        if dense and (not isinstance(dense,list) or len(dense)!=dim):
            raise ValueError("Vetor neural de documento incompatível.")
        doc["neural_vector"]=[max(-127,min(127,round(float(v)*127))) for v in dense] if dense else []
    data["schema_version"]=4
    data["algorithm"]="bm25-neural-compact-v1"
    data["vector_document_frequency"]=dict(vector_df)
    data["embedding_model"]=compact_model
    data["notice"]="Busca local: BM25 + vetores lexicais compactados + embeddings neurais Skip-Gram quantizados int8, treinados do zero. Confira as fontes."
    destination.parent.mkdir(parents=True,exist_ok=True)
    raw=json.dumps(data,ensure_ascii=False,separators=(",",":")).encode("utf-8")
    with destination.open("wb") as output:
        with gzip.GzipFile(fileobj=output,mode="wb",compresslevel=9,mtime=0) as gz:
            gz.write(raw)
    return {"schema_version":4,"documents":len(docs),"vocabulary":len(vocab),"dimension":dim,
        "lexical_features":sum(len(doc["vector"]) for doc in docs),"json_bytes":len(raw),
        "gzip_bytes":destination.stat().st_size}

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--input",required=True);parser.add_argument("--output",required=True)
    parser.add_argument("--max-features",type=int,default=160)
    args=parser.parse_args()
    if args.max_features<16: raise SystemExit("--max-features deve ser pelo menos 16.")
    print(json.dumps(compact_index(Path(args.input),Path(args.output),args.max_features),ensure_ascii=False))
if __name__=="__main__": main()
