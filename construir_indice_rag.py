#!/usr/bin/env python3
"""Cria índice híbrido BM25 + vetores esparsos locais, preservando proveniência."""
from __future__ import annotations
import argparse, base64, hashlib, json, math, re, unicodedata
from collections import Counter
from pathlib import Path
from validar_corpus import read_manifest, validate_text_corpus
from vetorizador_local import build_vector_data
TOKEN_RE = re.compile(r"[\wÀ-ÿ]+", re.UNICODE)
def tokenize(text):
    return TOKEN_RE.findall(unicodedata.normalize("NFKC", text).casefold())
def metadata_text(document, source, key, limit=160):
    value = document.get(key) or source.get(key, "")
    return value.strip()[:limit] if isinstance(value, str) else ""
def metadata_tags(document, source):
    value = document.get("tags") or source.get("tags", [])
    items = re.split(r"[,;]", value) if isinstance(value, str) else value
    if not isinstance(items, list):
        return []
    return [str(item).strip()[:64] for item in items if str(item).strip()][:12]
def chunks(text, size=900, overlap=140):
    if size < 100 or overlap < 0 or overlap >= size:
        raise ValueError("Parâmetros de chunk inválidos.")

    normalized = str(text or "").replace("\r\n", "\n").replace("\r", "\n")
    paragraphs = []
    heading = ""
    buffer = []

    def flush():
        body = " ".join(line.strip() for line in buffer if line.strip()).strip()
        if body:
            paragraphs.append((heading, body))
        buffer.clear()

    for line in normalized.splitlines():
        stripped = line.strip()
        if re.match(r"^#{1,6}\s+.+?\s*#*\s*$", stripped):
            flush()
            heading = stripped
        elif not stripped:
            flush()
        else:
            buffer.append(stripped)
    flush()

    if not paragraphs:
        plain = re.sub(r"\s+", " ", normalized).strip()
        if plain:
            paragraphs.append(("", plain))

    result = []
    current = ""

    for section, body in paragraphs:
        prefix = (section[:max(0, size // 3)].rstrip() + "\n") if section else ""
        body_size = max(1, size - len(prefix))
        pieces = []
        start = 0
        while start < len(body):
            end = min(len(body), start + body_size)
            if end < len(body):
                floor = start + body_size // 2
                cut = max(
                    body.rfind(". ", floor, end),
                    body.rfind("? ", floor, end),
                    body.rfind("! ", floor, end),
                    body.rfind("; ", floor, end),
                    body.rfind(" ", floor, end),
                )
                if cut > start:
                    end = cut + 1
            piece = body[start:end].strip()
            if piece:
                pieces.append(prefix + piece)
            if end >= len(body):
                break
            start = max(start + 1, end - overlap)

        for piece in pieces:
            if not current:
                current = piece
                continue
            if len(current) + 2 + len(piece) <= size:
                current += "\n\n" + piece
                continue

            result.append(current)
            carry = current[-overlap:].strip() if overlap else ""
            candidate = (carry + "\n\n" + piece).strip() if carry else piece
            current = candidate if len(candidate) <= size else piece

    if current:
        result.append(current)
    return [part for part in result if part.strip()]
def build(data_dir, manifest_path, output, size=900, overlap=140, embeddings_path=None):
    embedding_model = None
    neural_matrix = None
    if embeddings_path:
        model = json.loads(Path(embeddings_path).read_text(encoding="utf-8"))
        if model.get("algorithm") != "bach-skipgram-negative-sampling-v1" or model.get("trained_from_scratch") is not True:
            raise ValueError("Modelo neural não reconhecido ou sem prova de treino próprio.")
        vocab, matrix, dim = model.get("vocabulary"), model.get("vectors"), int(model.get("dimension") or 0)
        if not isinstance(vocab, list) or not isinstance(matrix, list) or len(vocab) != len(matrix) or dim < 1 or dim > 512:
            raise ValueError("Matriz/vocabulário de embeddings inválidos.")
        if len(vocab) < 3 or any(not isinstance(word, str) or not word for word in vocab) or len(set(vocab)) != len(vocab):
            raise ValueError("Vocabulário vazio, inválido ou com tokens duplicados.")
        if vocab[:2] != ["<pad>", "<unk>"]:
            raise ValueError("Os tokens reservados <pad> e <unk> devem ocupar os índices 0 e 1.")
        if any(not isinstance(row, list) or len(row) != dim or any(not isinstance(value, (int, float)) or not math.isfinite(value) for value in row) for row in matrix):
            raise ValueError("Dimensão inconsistente ou valor não finito nos embeddings.")
        neural_matrix = matrix
        packed=bytes((int(round(max(-1.0,min(1.0,float(value)))*127)) & 0xff) for row in matrix for value in row)
        embedding_model = {"algorithm": model["algorithm"], "dimension": dim, "vocabulary": vocab,
            "encoding": "int8-base64", "scale": 127,
            "vectors_base64": base64.b64encode(packed).decode("ascii")}
    validate_text_corpus(data_dir, manifest_path)
    root=Path(data_dir).resolve();manifest,sources=read_manifest(manifest_path);docs=manifest.get("documents")
    if not isinstance(docs,list) or not docs: raise ValueError("Manifesto sem documentos.")
    records=[]
    for doc in docs:
        rel=str(doc.get("path","")).strip();sid=str(doc.get("source_id","")).strip();p=(root/rel).resolve()
        if root not in p.parents or not p.is_file() or sid not in sources: raise ValueError(f"Documento/fonte inválido: {rel}")
        body=p.read_text(encoding="utf-8")
        source = sources[sid]
        for index, part in enumerate(chunks(body, size, overlap)):
            terms = tokenize(part)
            if not terms:
                continue
            heading = ""
            for line in part.splitlines():
                match = re.match(r"^\s*#{1,6}\s+(.+?)\s*#*\s*$", line.strip())
                if match:
                    heading = match.group(1).strip()[:160]
                    break
            records.append({
                "id": f"{sid}:{Path(rel).stem}:{index}", "text": part, "source_id": sid,
                "source_title": source["title"], "source_author": source["author"],
                "source_license": source["license"], "source_url": source.get("url", ""),
                "source_license_url": source.get("license_url", ""), "path": rel, "chunk": index,
                "section": heading, "project": metadata_text(doc, source, "project"),
                "status": metadata_text(doc, source, "status"), "tags": metadata_tags(doc, source),
                "published_at": metadata_text(doc, source, "published_at"),
                "updated_at": metadata_text(doc, source, "updated_at"),
                "access_date": metadata_text(doc, source, "access_date"),
                "terms": terms, "length": len(terms)
            })
    if not records: raise ValueError("Nenhum trecho indexável.")
    df=Counter()
    for row in records: df.update(set(row["terms"]))
    avg=sum(x["length"] for x in records)/len(records)
    vectors,vector_df=build_vector_data([row["text"] for row in records],max_features=160)
    for row,vector in zip(records,vectors): row["vector"]=vector
    schema_version=2; algorithm="bm25-hash-vector-v1"
    if embedding_model:
        stoi={word:i for i,word in enumerate(embedding_model["vocabulary"])}
        matrix=neural_matrix; dim=embedding_model["dimension"]
        for row in records:
            ids=[stoi[t] for t in row["terms"] if t in stoi and stoi[t]>=2]
            dense=[sum(matrix[i][j] for i in ids)/len(ids) for j in range(dim)] if ids else []
            norm=sum(v*v for v in dense)**0.5
            row["neural_vector"]=[int(round(max(-1.0,min(1.0,v/norm))*127)) for v in dense] if norm else []
        schema_version=4; algorithm="bm25-neural-compact-v1"
    payload={"schema_version":schema_version,"algorithm":algorithm,"vectorizer":"word-char-ngram-fnv1a-tfidf-v1",
        "k1":1.5,"b":0.75,"document_count":len(records),"average_length":avg,
        "document_frequency":dict(df),"vector_document_frequency":vector_df,"documents":records,
        "embedding_model":embedding_model,
        "notice":"Busca local: BM25 + vetores lexicais compactos" + (" + embeddings neurais Skip-Gram quantizados int8, treinados do zero." if embedding_model else ". Sem embeddings neurais neste índice.") + " Confira as fontes."}
    out=Path(output);out.parent.mkdir(parents=True,exist_ok=True)
    out.write_text(json.dumps(payload,ensure_ascii=False,separators=(",",":")),encoding="utf-8")
    digest=hashlib.sha256(out.read_bytes()).hexdigest()
    print(json.dumps({"status":"index_built","chunks":len(records),"sources":len(sources),"sha256":digest,"output":str(out)},ensure_ascii=False))
def main():
    ap=argparse.ArgumentParser();ap.add_argument("--data",required=True);ap.add_argument("--manifest",required=True)
    ap.add_argument("--out",default="rag/index.json");ap.add_argument("--chunk-size",type=int,default=900);ap.add_argument("--overlap",type=int,default=140);ap.add_argument("--embeddings",default=None)
    a=ap.parse_args();build(a.data,a.manifest,a.out,a.chunk_size,a.overlap,a.embeddings)
if __name__=="__main__":main()
