#!/usr/bin/env python3
"""Organiza materiais autorizados em coleções separadas; não baixa nem treina."""
from __future__ import annotations
import argparse, csv, hashlib, json, shutil
from pathlib import Path, PurePosixPath
from validar_corpus import read_manifest

KINDS = {
    "pretraining_text": {".txt"},
    "conversation": {".jsonl"},
    "factual_reference": {".txt", ".json", ".csv"},
    "code": {".py", ".js", ".ts", ".java", ".c", ".cpp", ".md", ".txt"},
    "structured_data": {".csv", ".json", ".jsonl"},
}

def safe_source(root: Path, relative: str) -> Path:
    rel = PurePosixPath(relative)
    if rel.is_absolute() or not rel.parts or ".." in rel.parts:
        raise ValueError(f"Caminho de origem inválido: {relative}")
    path = (root / Path(*rel.parts)).resolve()
    if root.resolve() not in path.parents or not path.is_file():
        raise ValueError(f"Arquivo ausente ou fora da pasta de entrada: {relative}")
    return path

def validate_item(path: Path, kind: str, source_id: str):
    if kind not in KINDS:
        raise ValueError(f"Tipo de coleção desconhecido: {kind}")
    if path.suffix.lower() not in KINDS[kind]:
        raise ValueError(f"Extensão {path.suffix} não permitida para {kind}: {path.name}")
    raw = path.read_bytes()
    if not raw:
        raise ValueError(f"Arquivo vazio: {path.name}")
    text = raw.decode("utf-8")
    if kind == "conversation":
        count = 0
        for line_no, line in enumerate(text.splitlines(), 1):
            if not line.strip(): continue
            row = json.loads(line)
            if row.get("source_id") != source_id:
                raise ValueError(f"{path.name}:{line_no}: source_id não corresponde à fonte declarada")
            if not str(row.get("user", "")).strip() or not str(row.get("assistant", "")).strip():
                raise ValueError(f"{path.name}:{line_no}: user/assistant obrigatórios")
            count += 1
        if count == 0: raise ValueError(f"Arquivo sem conversas: {path.name}")
    elif path.suffix.lower() == ".json":
        json.loads(text)
    elif path.suffix.lower() == ".jsonl":
        for line_no, line in enumerate(text.splitlines(), 1):
            if line.strip(): json.loads(line)
    elif path.suffix.lower() == ".csv":
        rows = list(csv.reader(text.splitlines()))
        if len(rows) < 2 or not any(cell.strip() for cell in rows[0]):
            raise ValueError(f"CSV precisa de cabeçalho e ao menos uma linha: {path.name}")
    return raw

def organize(input_dir, manifest_path, output_dir):
    input_root = Path(input_dir).resolve()
    manifest, sources = read_manifest(manifest_path)
    items = manifest.get("items")
    if not isinstance(items, list) or not items:
        raise ValueError("Manifesto precisa ter uma lista items não vazia.")
    out = Path(output_dir).resolve()
    if out == input_root or input_root in out.parents:
        raise ValueError("A saída não pode ficar dentro da pasta de entrada.")
    if out.exists() and any(out.iterdir()):
        raise ValueError("A pasta de saída já existe e não está vazia; use uma pasta nova.")
    seen_paths, seen_hashes, staged = set(), set(), []
    for item in items:
        rel = str(item.get("path", "")).strip()
        sid = str(item.get("source_id", "")).strip()
        kind = str(item.get("kind", "")).strip()
        topic = str(item.get("topic", "geral")).strip().lower().replace(" ", "-")
        if sid not in sources: raise ValueError(f"Fonte não autorizada ou não cadastrada: {sid}")
        if rel in seen_paths: raise ValueError(f"Arquivo listado mais de uma vez: {rel}")
        seen_paths.add(rel)
        source_path = safe_source(input_root, rel)
        raw = validate_item(source_path, kind, sid)
        digest = hashlib.sha256(raw).hexdigest()
        if digest in seen_hashes: raise ValueError(f"Conteúdo duplicado detectado: {rel}")
        seen_hashes.add(digest)
        if not topic or any(c not in "abcdefghijklmnopqrstuvwxyz0123456789-_" for c in topic):
            raise ValueError(f"Tópico inválido: {topic}")
        destination = out / kind / topic / source_path.name
        if destination.exists(): raise ValueError(f"Colisão de nome na coleção: {destination}")
        destination.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(source_path, destination)
        staged.append({"path": destination.relative_to(out).as_posix(),
                       "source_id": sid, "kind": kind, "topic": topic,
                       "bytes": len(raw), "sha256": digest})
    out.mkdir(parents=True, exist_ok=True)
    result = {"schema_version": 1, "sources": manifest["sources"], "items": staged}
    (out / "manifesto-organizado.json").write_text(
        json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    report = {"status": "staged_for_human_review", "items": len(staged),
              "collections": {k: sum(x["kind"] == k for x in staged) for k in KINDS},
              "total_bytes": sum(x["bytes"] for x in staged),
              "training_started": False,
              "notice": "Triagem técnica não comprova direitos, qualidade factual, privacidade ou adequação pedagógica."}
    (out / "relatorio-triagem.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    return report

def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--input-dir", required=True)
    ap.add_argument("--manifest", required=True)
    ap.add_argument("--out-dir", required=True)
    args = ap.parse_args()
    print(json.dumps(organize(args.input_dir, args.manifest, args.out_dir),
                     ensure_ascii=False, indent=2))

if __name__ == "__main__":
    main()
