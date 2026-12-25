"""Fail-closed, per-source solo data gate for the BACH Colab notebook.

No independent-review fields are required or inferred. The historical 44-document /
132-slot / zero-completed-reviewer record is preserved as metadata only.
"""
from __future__ import annotations

import hashlib
import re
from pathlib import Path
from typing import Any

FROZEN_MARKERS = (
    "31_casos", "31-casos", "casos_congelados", "casos-congelados",
    "avaliacao/casos.jsonl", "casos_frozen",
)
EVAL_MARKERS = ("avaliacao_200", "perguntas_200", "benchmark_200")
TRAINING_USES = {"pretraining", "sft", "pre_treino", "conversa_sft"}


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with Path(path).open("rb") as stream:
        for block in iter(lambda: stream.read(8 * 1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def _first(mapping: dict, *keys: str, default=None):
    for key in keys:
        if key in mapping and mapping[key] not in (None, ""):
            return mapping[key]
    return default


def _license_details(source: dict) -> tuple[str, str, bool, str]:
    raw = _first(source, "license", "licence", "licenca", "licença", default={})
    if isinstance(raw, dict):
        name = str(_first(raw, "name", "spdx", "id", "nome", default="")).strip()
        evidence_url = str(_first(raw, "evidence_url", "verification_url", "url", "evidencia_url", default="")).strip()
        verified = raw.get("verified") is True or raw.get("verificada") is True
        evidence_ref = str(_first(raw, "evidence_ref", "evidence", "referencia", default="")).strip()
    else:
        name = str(raw).strip()
        evidence_url = str(_first(source, "license_evidence_url", "licence_evidence_url", "evidencia_licenca_url", "license_url", "url_licenca", default="")).strip()
        verified = source.get("license_verified") is True or source.get("licenca_verificada") is True
        evidence_ref = str(_first(source, "license_evidence_ref", "evidencia_licenca", "evidence_ref", default="")).strip()
    if source.get("license_verified") is True or source.get("licenca_verificada") is True or source.get("legal_reviewed") is True:
        verified = True
    if source.get("license_evidence_verified") is True or source.get("evidencia_licenca_verificada") is True:
        verified = True
    return name, evidence_url, verified, evidence_ref


def _is_frozen(source: dict, relative_path: str) -> bool:
    haystack = " ".join([
        relative_path,
        str(_first(source, "id", "source_id", default="")),
        str(_first(source, "name", "title", "nome", default="")),
        str(_first(source, "category", "categoria", default="")),
    ]).casefold()
    return any(marker in haystack for marker in FROZEN_MARKERS)


def evaluate_source(source: dict, data_root: Path) -> tuple[bool, list[str], dict]:
    reasons: list[str] = []
    source_id = str(_first(source, "id", "source_id", "fonte_id", default="")).strip() or "(sem-id)"
    relative = str(_first(source, "path", "file", "arquivo", "relative_path", default="")).strip()
    if not relative:
        reasons.append("caminho do arquivo ausente")
        path = None
    else:
        rel = Path(relative)
        if rel.is_absolute() or ".." in rel.parts:
            reasons.append("caminho fora da raiz do corpus")
            path = None
        else:
            path = Path(data_root) / rel

    if _is_frozen(source, relative) or source.get("frozen_case") is True or source.get("caso_congelado") is True:
        reasons.append("caso congelado/31 casos: exclusão obrigatória")
    if any(marker in relative.casefold() for marker in EVAL_MARKERS):
        reasons.append("benchmark de 200 perguntas é somente medição; proibido no treino")

    status = str(_first(source, "status", "review_status", "estado", default="")).casefold()
    quarantine = source.get("quarantine") is True or source.get("quarentena") is True or status in {"quarantine", "quarantined", "quarentena", "pending", "pendente"}
    if quarantine:
        reasons.append("fonte em quarentena/pendente")
    quality = str(_first(source, "quality_status", "quality", "qualidade_status", default="")).casefold()
    rejected = source.get("rejected") is True or source.get("reprovada") is True or status in {"rejected", "reprovado", "reprovada"} or quality in {"rejected", "reprovado", "reprovada", "failed", "reprovada"}
    if rejected:
        reasons.append("material reprovado por qualidade")

    license_name, evidence_url, verified, evidence_ref = _license_details(source)
    if not license_name:
        reasons.append("licença ausente")
    if not verified or not (evidence_url.startswith("https://") or evidence_ref):
        reasons.append("licença apenas declarada ou sem comprovação verificável")
    obligations = _first(source, "obligations", "license_obligations", "attribution_obligations", "obligation", "obrigacao_licenca", "obrigacoes", "obrigação", "obrigacao", default=[])
    if isinstance(obligations, str):
        obligations = [obligations] if obligations.strip() else []
    if not isinstance(obligations, list) or not any(str(x).strip() for x in obligations):
        reasons.append("obrigações da licença ausentes")
    commercial = _first(source, "commercial_use_allowed", "commercial_use", "uso_comercial_permitido", "uso_comercial", default=None)
    if commercial is not True:
        reasons.append("uso comercial não autorizado ou não comprovado")
    if source.get("training_permission") is False or source.get("permissao_treinamento") is False:
        reasons.append("treinamento explicitamente não autorizado no manifesto")

    expected_hash = str(_first(source, "sha256", "hash_sha256", "hash", default="")).strip().lower()
    if not re.fullmatch(r"[0-9a-f]{64}", expected_hash):
        reasons.append("SHA-256 ausente/inválido no manifesto")
    actual_hash = None
    if path is not None and path.is_file():
        actual_hash = sha256_file(path)
        if expected_hash and actual_hash != expected_hash:
            reasons.append("SHA-256 divergente do manifesto")
    elif path is not None:
        reasons.append("arquivo não encontrado")

    uses = _first(source, "uses", "allowed_uses", "uso", "usos", default=[])
    if isinstance(uses, str):
        uses = [uses]
    if not isinstance(uses, list) or not any(str(x).casefold() in TRAINING_USES for x in uses):
        reasons.append("uso de pré-treino/SFT não autorizado no manifesto; conhecimento com fonte não é treino")

    report = {
        "source_id": source_id,
        "path": relative,
        "license": license_name,
        "license_evidence_url": evidence_url,
        "license_evidence_ref": evidence_ref,
        "obligations": obligations if isinstance(obligations, list) else [],
        "expected_sha256": expected_hash,
        "actual_sha256": actual_hash,
        "decision": "blocked" if reasons else "allowed",
        "reasons": reasons,
    }
    return not reasons, reasons, report


def filter_manifest(manifest: dict, data_root: Path) -> dict:
    if not isinstance(manifest, dict) or not isinstance(manifest.get("sources"), list):
        raise ValueError("Manifesto inválido: esperado objeto JSON com lista sources.")
    historical = manifest.get("historical_review_record", {
        "documents": 44,
        "review_slots": 132,
        "completed_opinions": 0,
        "independent_reviews_claimed": False,
        "record_origin": "owner-provided historical record; not an independent review",
    })
    if historical.get("documents") != 44 or historical.get("review_slots") != 132 or historical.get("completed_opinions") != 0:
        raise ValueError("O histórico 44 documentos/132 slots/0 pareceres deve ser preservado exatamente.")
    if historical.get("independent_reviews_claimed") is not False:
        raise ValueError("Não se pode declarar verificação solo como revisão independente.")
    allowed, blocked = [], []
    seen_ids = set()
    for source in manifest["sources"]:
        if not isinstance(source, dict):
            blocked.append({"source_id": "(registro inválido)", "decision": "blocked", "reasons": ["registro de fonte não é objeto JSON"]})
            continue
        sid = str(_first(source, "id", "source_id", "fonte_id", default="")).strip()
        if not sid or sid in seen_ids:
            blocked.append({"source_id": sid or "(sem-id)", "decision": "blocked", "reasons": ["ID ausente ou duplicado"]})
            continue
        seen_ids.add(sid)
        ok, reasons, report = evaluate_source(source, data_root)
        (allowed if ok else blocked).append(report)
    return {
        "policy": "solo_verified_license_per_source",
        "historical_review_record": historical,
        "allowed": allowed,
        "blocked": blocked,
        "allowed_count": len(allowed),
        "blocked_count": len(blocked),
        "training_may_proceed_with_allowed_sources": bool(allowed),
    }
