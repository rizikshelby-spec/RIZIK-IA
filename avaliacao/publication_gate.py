#!/usr/bin/env python3
"""Gate de publicação vinculado ao hash ONNX, corpus e permissões de origem."""
from __future__ import annotations

import hashlib
import json
from pathlib import Path


def _sha256(path: Path) -> str:
    digest=hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda:handle.read(1024*1024),b""):
            digest.update(chunk)
    return digest.hexdigest()


def evaluate_publication_candidate(
    approval: dict,
    report: dict,
    manifest: dict,
    model_path: str | Path,
    tokenizer_path: str | Path,
    corpus_path: str | Path,
    sources_path: str | Path,
) -> dict:
    """Retorna aprovação apenas quando o candidato corresponde aos dados autorizados atuais."""
    problems=[]
    model_path=Path(model_path)
    tokenizer_path=Path(tokenizer_path)
    corpus_path=Path(corpus_path)
    sources_path=Path(sources_path)

    for label,path in (
        ("ONNX",model_path),
        ("tokenizer",tokenizer_path),
        ("corpus",corpus_path),
        ("manifesto de fontes",sources_path),
    ):
        if not path.is_file():
            problems.append(f"{label} ausente: {path}")
    if problems:
        return {"passed":False,"reasons":problems,"model_sha256":None}

    model_digest=_sha256(model_path)
    corpus_digest=_sha256(corpus_path)
    source_manifest_digest=_sha256(sources_path)

    if report.get("status")!="completed":
        problems.append("benchmark não foi concluído com respostas reais.")
    gate=report.get("quality_gate") or {}
    if gate.get("passed") is not True:
        problems.append("gate automático de qualidade não passou.")
    if report.get("model_onnx_sha256")!=model_digest:
        problems.append("hash ONNX não corresponde ao modelo avaliado.")
    if approval.get("approved") is not True:
        problems.append("revisão humana não aprovou este candidato.")
    if approval.get("approved_model_sha256")!=model_digest:
        problems.append("hash aprovado não corresponde exatamente ao ONNX.")
    if not all(str(approval.get(key,"")).strip() for key in ("reviewer","reviewed_at_utc","notes")):
        problems.append("revisão humana sem revisor, data UTC ou notas.")
    allowed_objectives = {
        "assistant-only next-token loss",
        "assistant-only next-token loss with explicit EOS target",
    }
    if manifest.get("initialized_from_pretrained") is not True or manifest.get("training_objective") not in allowed_objectives:
        problems.append("manifesto não identifica um ajuste conversacional BACH válido.")
    if manifest.get("export_verified") is not True or manifest.get("export_verification",{}).get("status")!="passed":
        problems.append("exportação ONNX não foi verificada.")
    if manifest.get("onnx_sha256") not in (None,"",model_digest):
        problems.append("manifesto contém hash ONNX divergente.")

    if manifest.get("dataset_sha256")!=corpus_digest:
        problems.append("o candidato foi treinado com um corpus diferente do corpus atualmente versionado.")
    if manifest.get("source_manifest_sha256")!=source_manifest_digest:
        problems.append("o manifesto de permissões mudou desde o treinamento ou não foi registrado no candidato.")

    try:
        current_sources=json.loads(sources_path.read_text(encoding="utf-8"))
        if not isinstance(current_sources.get("sources"),list):
            raise ValueError("manifesto sem lista sources")
        source_by_id={}
        for source in current_sources["sources"]:
            source_id=str(source.get("id","")).strip()
            if not source_id or source_id in source_by_id:
                raise ValueError("id de fonte vazio ou duplicado")
            source_by_id[source_id]=source

        used_ids=set()
        for number,line in enumerate(corpus_path.read_text(encoding="utf-8").splitlines(),1):
            if not line.strip():
                continue
            row=json.loads(line)
            source_id=str(row.get("source_id","")).strip()
            if not source_id or source_id not in source_by_id:
                raise ValueError(f"linha {number}: source_id ausente ou sem cadastro")
            used_ids.add(source_id)
        if not used_ids:
            raise ValueError("corpus sem source_id")
        revoked=sorted(source_id for source_id in used_ids if source_by_id[source_id].get("training_permission") is not True)
        if revoked:
            problems.append("permissão de treinamento ausente/revogada para: "+", ".join(revoked))
        candidate_ids=manifest.get("training_source_ids")
        if not isinstance(candidate_ids,list) or sorted(set(map(str,candidate_ids)))!=sorted(used_ids):
            problems.append("ids das fontes do candidato não correspondem às fontes do corpus atual.")
    except (OSError,UnicodeDecodeError,json.JSONDecodeError,ValueError,AttributeError) as exc:
        problems.append("não foi possível validar a proveniência atual: "+str(exc))

    return {
        "passed":not problems,
        "reasons":problems,
        "model_sha256":model_digest,
        "dataset_sha256":corpus_digest,
        "source_manifest_sha256":source_manifest_digest,
    }
