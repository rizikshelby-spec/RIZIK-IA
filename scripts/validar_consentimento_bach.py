#!/usr/bin/env python3
"""Valida consentimento humano e revisões independentes da BACH.

O validador confere estrutura, pseudônimos, escopo de permissões, separação
dos revisores e, opcionalmente, o SHA-256 do arquivo da conversa. Ele não
atesta autenticidade jurídica de assinaturas nem substitui revisão humana.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
from datetime import date
from pathlib import Path
from typing import Any

TOP_LEVEL = {
    "schema_version", "conversation_id", "cohort_id", "source_id", "content_sha256",
    "language", "origin", "participants", "message_authorship", "reviewers", "status",
    "training_permission", "commercial_use_allowed",
    "checkpoint_distribution_permission", "withdrawal_policy_ref",
    "attribution_policy_ref",
}
ORIGIN_FIELDS = {
    "originally_human_authored", "ai_generated", "machine_translated",
    "private_or_third_party_export", "collected_with_all_participants_permission",
}
PERMISSION_FIELDS = {
    "transcription_and_storage", "generative_model_training", "sft_finetuning",
    "commercial_operation", "adaptation", "derived_checkpoint_distribution",
}
REVIEW_ROLES = {
    "content_quality", "rights_and_license",
    "commercial_and_checkpoint_scope", "privacy_and_pii",
}
PARTICIPANT_FIELDS = {
    "pseudonymous_id", "adult_attested", "consent_granted", "consent_date",
    "consent_version", "private_evidence_ref", "permissions",
    "contribution_rights", "withdrawal_limit_acknowledged",
}
CONTRIBUTION_RIGHTS_FIELDS = {
    "grant_version", "private_grant_ref", "grant_signed",
    "text_reproduction_and_storage", "text_adaptation_and_formatting",
    "generative_model_training", "sft_finetuning",
    "commercial_model_operation", "derived_checkpoint_distribution",
}
REQUIRED_CONTRIBUTION_RIGHTS = (
    "grant_signed", "text_reproduction_and_storage",
    "text_adaptation_and_formatting", "generative_model_training",
    "sft_finetuning", "commercial_model_operation",
    "derived_checkpoint_distribution",
)
REVIEWER_FIELDS = {
    "reviewer_pseudonym", "role", "decision", "review_date",
    "rationale_ref", "independent_from_contributors", "independent_from_project_owner",
 }
MESSAGE_AUTHORSHIP_FIELDS = {
    "user_prompt_author_pseudonym",
    "assistant_target_author_pseudonym",
    "assistant_target_human_authored",
    "assistant_target_not_ai_generated",
}
PSEUDONYM_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{2,79}$")
COHORT_ID_RE = re.compile(r"^cohort-(train|validation|test)-[0-9]{3}$")
SHA256_RE = re.compile(r"^[a-fA-F0-9]{64}$")
OPAQUE_REF_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._:-]{2,127}$")


class ConsentValidationError(ValueError):
    """A consent record failed a fail-closed validation rule."""


def _fail(message: str) -> None:
    raise ConsentValidationError(message)


def _exact_keys(value: dict[str, Any], expected: set[str], label: str) -> None:
    if not isinstance(value, dict):
        _fail(f"{label} precisa ser um objeto.")
    missing = expected - set(value)
    extra = set(value) - expected
    if missing:
        _fail(f"{label}: campos obrigatórios ausentes: {sorted(missing)}")
    if extra:
        _fail(f"{label}: campos não permitidos: {sorted(extra)}")


def _iso_date(value: Any, label: str, *, allow_null: bool = False) -> None:
    if value is None and allow_null:
        return
    if not isinstance(value, str):
        _fail(f"{label} precisa ser uma data ISO YYYY-MM-DD.")
    try:
        date.fromisoformat(value)
    except ValueError:
        _fail(f"{label} precisa ser uma data ISO YYYY-MM-DD.")


def _opaque_ref(value: Any, label: str) -> None:
    if not isinstance(value, str) or not OPAQUE_REF_RE.fullmatch(value):
        _fail(f"{label} precisa ser um identificador opaco, não uma URL ou dado pessoal.")


def validate_record(record: dict[str, Any], content_file: str | Path | None = None) -> dict[str, Any]:
    """Validate one record. Returns a compact, non-sensitive validation summary."""
    _exact_keys(record, TOP_LEVEL, "registro")
    if record["schema_version"] != 2:
        _fail("schema_version não suportada; use consent-review.schema.json v2.")
    if not isinstance(record["conversation_id"], str) or not PSEUDONYM_RE.fullmatch(record["conversation_id"]):
        _fail("conversation_id inválido.")
    if not isinstance(record["cohort_id"], str) or not COHORT_ID_RE.fullmatch(record["cohort_id"]):
        _fail("cohort_id inválido ou não reservado no plano v2.")
    if not isinstance(record["source_id"], str) or len(record["source_id"].strip()) < 3:
        _fail("source_id ausente ou inválido.")
    if not isinstance(record["content_sha256"], str) or not SHA256_RE.fullmatch(record["content_sha256"]):
        _fail("content_sha256 inválido.")
    if record["language"] != "pt-BR":
        _fail("Somente pt-BR é aceito neste intake.")

    _exact_keys(record["origin"], ORIGIN_FIELDS, "origin")
    if record["origin"] != {
        "originally_human_authored": True,
        "ai_generated": False,
        "machine_translated": False,
        "private_or_third_party_export": False,
        "collected_with_all_participants_permission": True,
    }:
        _fail("Origem precisa ser humana, original, não traduzida e consentida por todos.")

    participants = record["participants"]
    if not isinstance(participants, list) or len(participants) < 2:
        _fail("São necessários pelo menos dois participantes.")
    participant_ids: set[str] = set()
    for index, participant in enumerate(participants, 1):
        label = f"participants[{index}]"
        _exact_keys(participant, PARTICIPANT_FIELDS, label)
        pid = participant["pseudonymous_id"]
        if not isinstance(pid, str) or not PSEUDONYM_RE.fullmatch(pid):
            _fail(f"{label}: pseudônimo inválido.")
        if pid in participant_ids:
            _fail("Pseudônimos de participantes precisam ser únicos.")
        participant_ids.add(pid)
        if participant["adult_attested"] is not True:
            _fail(f"{label}: somente participantes adultos podem entrar neste fluxo.")
        if participant["consent_granted"] is not True:
            _fail(f"{label}: todo participante precisa consentir antes de registrar a conversa.")
        _iso_date(participant["consent_date"], f"{label}.consent_date")
        if not isinstance(participant["consent_version"], str) or not participant["consent_version"].strip():
            _fail(f"{label}: consent_version ausente.")
        _opaque_ref(participant["private_evidence_ref"], f"{label}.private_evidence_ref")
        if participant["withdrawal_limit_acknowledged"] is not True:
            _fail(f"{label}: falta confirmação sobre limites de retirada após treinamento.")
        permissions = participant["permissions"]
        _exact_keys(permissions, PERMISSION_FIELDS, f"{label}.permissions")
        if any(not isinstance(v, bool) for v in permissions.values()):
            _fail(f"{label}.permissions precisa conter somente booleanos.")
        contribution_rights = participant["contribution_rights"]
        _exact_keys(contribution_rights, CONTRIBUTION_RIGHTS_FIELDS, f"{label}.contribution_rights")
        if not isinstance(contribution_rights["grant_version"], str) or not contribution_rights["grant_version"].strip():
            _fail(f"{label}.contribution_rights.grant_version ausente.")
        _opaque_ref(contribution_rights["private_grant_ref"], f"{label}.contribution_rights.private_grant_ref")
        for field in REQUIRED_CONTRIBUTION_RIGHTS:
            if not isinstance(contribution_rights[field], bool):
                _fail(f"{label}.contribution_rights.{field} precisa ser booleano.")

    message_authorship = record["message_authorship"]
    _exact_keys(message_authorship, MESSAGE_AUTHORSHIP_FIELDS, "message_authorship")
    user_author = message_authorship["user_prompt_author_pseudonym"]
    assistant_author = message_authorship["assistant_target_author_pseudonym"]
    for field, pseudonym in (
        ("user_prompt_author_pseudonym", user_author),
        ("assistant_target_author_pseudonym", assistant_author),
    ):
        if not isinstance(pseudonym, str) or not PSEUDONYM_RE.fullmatch(pseudonym):
            _fail(f"message_authorship.{field}: pseudônimo inválido.")
        if pseudonym not in participant_ids:
            _fail(f"message_authorship.{field}: o autor precisa ser um participante consentido.")
    if user_author == assistant_author:
        _fail("Os autores humanos de user e assistant precisam ser participantes distintos.")
    if message_authorship["assistant_target_human_authored"] is not True:
        _fail("O alvo assistant precisa ter sido escrito originalmente por uma pessoa.")
    if message_authorship["assistant_target_not_ai_generated"] is not True:
        _fail("Resposta assistant gerada por IA não pode entrar no SFT humano.")

    reviewers = record["reviewers"]
    if not isinstance(reviewers, list) or len(reviewers) < 4:
        _fail("São necessárias quatro revisões independentes.")
    reviewer_ids: set[str] = set()
    roles: set[str] = set()
    for index, reviewer in enumerate(reviewers, 1):
        label = f"reviewers[{index}]"
        _exact_keys(reviewer, REVIEWER_FIELDS, label)
        rid = reviewer["reviewer_pseudonym"]
        if not isinstance(rid, str) or not PSEUDONYM_RE.fullmatch(rid):
            _fail(f"{label}: pseudônimo de revisor inválido.")
        if rid in reviewer_ids:
            _fail("Revisores precisam ser pessoas distintas; pseudônimo repetido.")
        if rid in participant_ids:
            _fail("Revisor não pode ser participante/contribuidor da conversa.")
        reviewer_ids.add(rid)
        role = reviewer["role"]
        if role not in REVIEW_ROLES:
            _fail(f"{label}: papel de revisão inválido.")
        if role in roles:
            _fail(f"Papel de revisão duplicado: {role}.")
        roles.add(role)
        if reviewer["decision"] not in {"pending", "approved", "rejected"}:
            _fail(f"{label}: decisão inválida.")
        _iso_date(reviewer["review_date"], f"{label}.review_date", allow_null=reviewer["decision"] == "pending")
        _opaque_ref(reviewer["rationale_ref"], f"{label}.rationale_ref")
        if reviewer["independent_from_contributors"] is not True:
            _fail(f"{label}: revisão deve ser independente dos participantes.")
        if reviewer["independent_from_project_owner"] is not True:
            _fail(f"{label}: revisão deve ser independente do proprietário do projeto.")

    if roles != REVIEW_ROLES:
        _fail(f"Papéis obrigatórios de revisão ausentes: {sorted(REVIEW_ROLES - roles)}.")

    for field in ("training_permission", "commercial_use_allowed", "checkpoint_distribution_permission"):
        if not isinstance(record[field], bool):
            _fail(f"{field} precisa ser booleano.")
    _opaque_ref(record["withdrawal_policy_ref"], "withdrawal_policy_ref")
    _opaque_ref(record["attribution_policy_ref"], "attribution_policy_ref")

    status = record["status"]
    if status not in {"pending", "approved", "rejected"}:
        _fail("status precisa ser pending, approved ou rejected.")
    global_permissions = (
        record["training_permission"],
        record["commercial_use_allowed"],
        record["checkpoint_distribution_permission"],
    )
    if status != "approved":
        if any(global_permissions):
            _fail("Registros pending/rejected devem manter todas as permissões globais false.")
    else:
        if not all(global_permissions):
            _fail("Aprovação exige treino, uso comercial e distribuição de checkpoint explicitamente autorizados.")
        if not all(p["consent_granted"] for p in participants):
            _fail("Aprovação exige consentimento explícito de todos os participantes.")
        if not all(all(p["permissions"].values()) for p in participants):
            _fail("Aprovação exige todos os escopos autorizados por cada participante.")
        if not all(all(p["contribution_rights"][field] is True for field in REQUIRED_CONTRIBUTION_RIGHTS) for p in participants):
            _fail("Aprovação exige concessão autoral assinada com todos os escopos de reprodução, adaptação, treino, uso comercial e checkpoint por participante.")
        if not all(r["decision"] == "approved" and r["review_date"] for r in reviewers):
            _fail("Aprovação exige decisão e data aprovadas para todas as revisões independentes.")

    if content_file is not None:
        path = Path(content_file)
        if not path.is_file():
            _fail("Arquivo da conversa não encontrado para conferência do hash.")
        actual = hashlib.sha256(path.read_bytes()).hexdigest()
        if actual.casefold() != record["content_sha256"].casefold():
            _fail("SHA-256 do conteúdo diverge do registro de consentimento.")

    return {
        "valid": True,
        "conversation_id": record["conversation_id"],
        "status": status,
        "participant_count": len(participants),
        "reviewer_count": len(reviewers),
        "all_required_review_roles_present": True,
        "all_authors_have_signed_rights_grants": all(
            all(p["contribution_rights"][field] is True for field in REQUIRED_CONTRIBUTION_RIGHTS)
            for p in participants
        ),
        "training_permission": record["training_permission"],
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--record", required=True, help="JSON do registro de consentimento pseudonimizado.")
    parser.add_argument("--content-file", help="Arquivo exato da conversa para verificar SHA-256.")
    args = parser.parse_args()
    try:
        record = json.loads(Path(args.record).read_text(encoding="utf-8"))
        print(json.dumps(validate_record(record, args.content_file), ensure_ascii=False, indent=2))
    except (OSError, json.JSONDecodeError, ConsentValidationError) as exc:
        print(f"VALIDATION_FAILED: {exc}", file=sys.stderr)
        raise SystemExit(1) from exc


if __name__ == "__main__":
    main()
