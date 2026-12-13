#!/usr/bin/env python3
"""Valida e compacta índices RAG v3/v4 para publicação mobile."""
from __future__ import annotations
import argparse, base64, gzip, json, math
from collections import Counter
from pathlib import Path

def compact_index(source: Path, destination: Path, max_features: int = 160) -> dict:
    data=json.loads(source.read_text(encoding="utf-8"))
    schema=data.get("schema_version")
    if schema not in (3,4) or data.get("algorithm") not in ("bm25-neural-hash-hybrid-v1","bm25-neural-compact-v1"):
        raise ValueError("Entrada deve ser um índice neural RAG schema v3 ou v4.")
    model=data.get("embedding_model") or {}
    if model.get("algorithm") != "bach-skipgram-negative-sampling-v1":
        raise ValueError("Modelo neural de origem inválido.")
    dim=model.get("dimension")
    vocab=model.get("vocabulary")
    if not isinstance(dim,int) or not 1 <= dim <= 512:
        raise ValueError("Dimensão neural inválida.")
    if not isinstance(vocab,list) or len(vocab)<3 or len(set(vocab))!=len(vocab) or vocab[:2] != ["<pad>","<unk>"] or any(not isinstance(w,str) or not w for w in vocab):
        raise ValueError("Vocabulário neural inválido.")
    if schema==3:
        matrix=model.get("vectors")
        if not isinstance(matrix,list) or len(matrix)!=len(vocab) or any(not isinstance(row,list) or len(row)!=dim or any(not isinstance(v,(int,float)) or not math.isfinite(v) for v in row) for row in matrix):
            raise ValueError("Matriz neural inválida.")
        packed=bytearray()
        for row in matrix:
            for value in row:
                packed.append(max(-127,min(127,round(float(value)*127))) & 255)
        compact_model={"algorithm":model["algorithm"],"dimension":dim,"vocabulary":vocab,
            "encoding":"int8-base64","scale":127,"vectors_base64":base64.b64encode(packed).decode("ascii")}
    else:
        if model.get("encoding")!="int8-base64" or model.get("scale")!=127:
            raise ValueError("Codificação neural compacta inválida.")
        try: packed=base64.b64decode(model.get("vectors_base64",""),validate=True)
        except Exception as exc: raise ValueError("Base64 da matriz neural inválido.") from exc
        if len(packed)!=len(vocab)*dim:
            raise ValueError("Tamanho da matriz neural compacta incompatível.")
        compact_model=model
    docs=data.get("documents")
    if not isinstance(docs,list) or not docs:
        raise ValueError("Índice sem documentos.")
    vector_df=Counter()
    for doc in docs:
        vector=doc.get("vector") or {}
        if not isinstance(vector,dict) or any(not isinstance(k,str) or not isinstance(v,(int,float)) or not math.isfinite(v) for k,v in vector.items()):
            raise ValueError("Vetor lexical de documento inválido.")
        ranked=sorted(vector.items(),key=lambda item:abs(float(item[1])),reverse=True)[:max_features]
        norm=math.sqrt(sum(float(v)**2 for _,v in ranked))
        doc["vector"]={str(k):round(float(v)/norm,7) for k,v in ranked} if norm else {}
        vector_df.update(doc["vector"].keys())
        dense=doc.get("neural_vector") or []
        if not isinstance(dense,list) or (dense and len(dense)!=dim):
            raise ValueError("Vetor neural de documento incompatível.")
        if schema==3:
            if any(not isinstance(v,(int,float)) or not math.isfinite(v) for v in dense):
                raise ValueError("Vetor neural de documento inválido.")
            doc["neural_vector"]=[max(-127,min(127,round(float(v)*127))) for v in dense]
        elif any(not isinstance(v,int) or v < -127 or v > 127 for v in dense):
            raise ValueError("Vetor neural int8 inválido.")
    if not isinstance(data.get("vector_document_frequency"),dict):
        raise ValueError("Frequência documental dos vetores lexicais ausente.")
    data["schema_version"]=4
    data["algorithm"]="bm25-neural-compact-v1"
    data["embedding_model"]=compact_model
    data["vector_document_frequency"]=dict(vector_df)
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
