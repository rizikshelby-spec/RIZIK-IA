#!/usr/bin/env python3
"""Auditoria fail-closed de diálogos originais contribuídos por humanos em pt-BR.

Este script só valida um lote candidato separado. Não cria arquivos de treino,
não altera o corpus OASST, não inicia SFT e não lê o benchmark independente.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import unicodedata
from collections import Counter
from pathlib import Path
from typing import Any

SOURCE_ID = "BACH-HUMAN-ORIGINAL-DIALOGUES-PTBR"
LICENSE = "CC-BY-4.0"
LICENSE_URL = "https://creativecommons.org/licenses/by/4.0/"
SPLITS = {"train", "validation", "test"}
ANON_REF = re.compile(r"^anon-[a-z0-9][a-z0-9-]{7,63}$")
HEX_SHA256 = re.compile(r"^[a-f0-9]{64}$")
EMAIL_RE = re.compile(r"(?i)\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b")
CPF_RE = re.compile(r"(?<!\d)\d{3}\.?\d{3}\.?\d{3}-?\d{2}(?!\d)")
CNPJ_RE = re.compile(r"(?<!\d)\d{2}\.?\d{3}\.?\d{3}/?\d{4}-?\d{2}(?!\d)")
PHONE_RE = re.compile(r"(?<!\d)(?:\+?55[\s.-]?)?(?:\(?[1-9]\d\)?[\s.-]?)?9?\d{4}[\s.-]?\d{4}(?!\d)")


class DialogueAuditError(ValueError):
    """Raised when the candidate fails a mandatory provenance or safety gate."""


def _sha256(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def _norm(text: str) -> str:
    value = unicodedata.normalize("NFKC", text).casefold()
    return " ".join(value.split())


def _has_obvious_pii(text: str) -> bool:
    return bool(
        EMAIL_RE.search(text)
        or CPF_RE.search(text)
        or CNPJ_RE.search(text)
        or PHONE_RE.search(text)
    )


def _is_iso_date(value: Any) -> bool:
    if not isinstance(value, str) or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", value):
        return False
    try:
        from datetime import date
        date.fromisoformat(value)
        return True
    except ValueError:
        return False


def _require(condition: bool, message: str) -> None:
    if not condition:
        raise DialogueAuditError(message)


def validate_records(records: list[dict[str, Any]]) -> dict[str, Any]:
    _require(bool(records), "Lote vazio.")
    seen_conversations: set[str] = set()
    seen_content_hashes: set[str] = set()
    seen_prompts: set[str] = set()
    family_split: dict[str, str] = {}
    contributor_split: dict[str, str] = {}
    split_counts: Counter[str] = Counter()
    all_contributors: set[str] = set()
    all_reviewers: set[str] = set()

    for index, row in enumerate(records, start=1):
        prefix = f"Registro {index}"
        _require(isinstance(row, dict), f"{prefix}: registro precisa ser objeto JSON.")
        conversation_id = str(row.get("conversation_id", "")).strip()
        family_id = str(row.get("family_id", "")).strip()
        split = row.get("split")
        _require(bool(conversation_id), f"{prefix}: conversation_id ausente.")
        _require(conversation_id not in seen_conversations, f"{prefix}: conversation_id duplicado.")
        seen_conversations.add(conversation_id)
        _require(bool(family_id), f"{prefix}: family_id ausente.")
        _require(split in SPLITS, f"{prefix}: split inválido.")
        _require(row.get("source_id") == SOURCE_ID, f"{prefix}: source_id não aprovado para esta trilha.")
        _require(row.get("language") == "pt-BR", f"{prefix}: somente pt-BR é aceito nesta trilha.")
        _require(row.get("generation_origin") == "human_original", f"{prefix}: origem não é human_original.")
        _require(row.get("human_authored") is True, f"{prefix}: autoria humana não confirmada.")
        _require(row.get("synthetic") is False, f"{prefix}: conteúdo sintético ou origem não comprovada.")
        _require(row.get("contains_benchmark_material") is False, f"{prefix}: material de benchmark é proibido.")
        _require(row.get("benchmark_case_ids") == [], f"{prefix}: IDs de benchmark precisam estar vazios.")

        messages = row.get("messages")
        _require(isinstance(messages, list) and 2 <= len(messages) <= 40, f"{prefix}: mensagens insuficientes ou excessivas.")
        _require(isinstance(messages[0], dict), f"{prefix}: primeira mensagem inválida.")
        _require(messages[0].get("role") == "user", f"{prefix}: o diálogo precisa começar com user.")
        body_parts: list[str] = []
        prompt = ""
        used_refs: set[str] = set()
        for message_index, message in enumerate(messages):
            _require(isinstance(message, dict), f"{prefix}: mensagem {message_index + 1} inválida.")
            expected_role = "user" if message_index % 2 == 0 else "assistant"
            _require(message.get("role") == expected_role, f"{prefix}: turnos precisam alternar user/assistant.")
            content = message.get("content")
            author_ref = str(message.get("author_ref", "")).strip()
            _require(isinstance(content, str) and len(content.strip()) >= 2, f"{prefix}: conteúdo vazio ou curto.")
            _require(ANON_REF.fullmatch(author_ref) is not None, f"{prefix}: author_ref precisa ser pseudônimo anônimo.")
            _require(not _has_obvious_pii(content), f"{prefix}: possível e-mail, documento fiscal ou telefone no texto.")
            body_parts.append(f"{expected_role}:{_norm(content)}")
            used_refs.add(author_ref)
            if message_index == 0:
                prompt = _norm(content)
        _require(len(used_refs) >= 2, f"{prefix}: diálogo precisa ter pelo menos dois autores humanos.")
        canonical = "\n".join(body_parts)
        fingerprint = _sha256(canonical)
        _require(fingerprint not in seen_content_hashes, f"{prefix}: diálogo duplicado por conteúdo.")
        seen_content_hashes.add(fingerprint)

        # Prompts longos repetidos são tratados como a mesma família de tarefa e não
        # podem reaparecer em partições diferentes. Saudações curtas não bloqueiam.
        if len(prompt.split()) >= 4:
            _require(prompt not in seen_prompts, f"{prefix}: prompt longo duplicado no lote.")
            seen_prompts.add(prompt)

        previous_family_split = family_split.get(family_id)
        _require(previous_family_split in (None, split), f"{prefix}: family_id cruza partições.")
        family_split[family_id] = split

        contributors = row.get("contributors")
        _require(isinstance(contributors, list) and len(contributors) >= 2, f"{prefix}: consentimento de dois autores é obrigatório.")
        contributor_map: dict[str, dict[str, Any]] = {}
        for contributor in contributors:
            _require(isinstance(contributor, dict), f"{prefix}: registro de contribuinte inválido.")
            ref = str(contributor.get("contributor_ref", "")).strip()
            _require(ANON_REF.fullmatch(ref) is not None, f"{prefix}: contributor_ref precisa ser pseudônimo anônimo.")
            _require(ref not in contributor_map, f"{prefix}: contributor_ref duplicado.")
            _require(contributor.get("age_18_or_over") is True, f"{prefix}: contribuições de menores de 18 anos estão fora desta primeira coleta.")
            _require(contributor.get("license") == LICENSE, f"{prefix}: licença individual precisa ser CC-BY-4.0.")
            _require(contributor.get("license_url") == LICENSE_URL, f"{prefix}: URL da licença divergente.")
            _require(bool(str(contributor.get("consent_reference", "")).strip()), f"{prefix}: referência privada do consentimento ausente.")
            _require(HEX_SHA256.fullmatch(str(contributor.get("consent_sha256", "")).lower()) is not None, f"{prefix}: hash do consentimento inválido.")
            _require(_is_iso_date(contributor.get("consented_at")), f"{prefix}: data do consentimento inválida.")
            scopes = contributor.get("scopes")
            _require(isinstance(scopes, dict), f"{prefix}: escopos do consentimento ausentes.")
            for scope in ("training", "commercial_use", "adaptation", "checkpoint_distribution"):
                _require(scopes.get(scope) is True, f"{prefix}: consentimento não cobre {scope}.")
            roles = contributor.get("roles")
            _require(isinstance(roles, list) and roles and set(roles) <= {"user", "assistant"}, f"{prefix}: papéis do autor inválidos.")
            contributor_map[ref] = contributor
            all_contributors.add(ref)
            previous_split = contributor_split.get(ref)
            _require(previous_split in (None, split), f"{prefix}: o mesmo autor aparece em mais de uma partição.")
            contributor_split[ref] = split

        _require(used_refs <= set(contributor_map), f"{prefix}: mensagem sem consentimento correspondente.")
        for message in messages:
            contributor = contributor_map[message["author_ref"]]
            _require(message["role"] in contributor["roles"], f"{prefix}: papel da mensagem não consta no consentimento do autor.")

        review = row.get("review")
        _require(isinstance(review, dict) and review.get("status") == "approved", f"{prefix}: revisão humana independente não aprovada.")
        reviewer_ref = str(review.get("reviewer_ref", "")).strip()
        _require(ANON_REF.fullmatch(reviewer_ref) is not None, f"{prefix}: reviewer_ref inválido.")
        _require(reviewer_ref not in contributor_map, f"{prefix}: revisor não pode ser autor do mesmo diálogo.")
        _require(_is_iso_date(review.get("reviewed_at")), f"{prefix}: data da revisão inválida.")
        for field in ("human_authorship_verified", "rights_reviewed", "privacy_reviewed", "third_party_material_absent"):
            _require(review.get(field) is True, f"{prefix}: revisão não confirmou {field}.")
        _require(row.get("personal_data_reviewed") is True, f"{prefix}: análise de dados pessoais ausente.")
        all_reviewers.add(reviewer_ref)
        split_counts[split] += 1

    _require(set(split_counts) == SPLITS, "Treino, validação e teste precisam estar presentes.")
    return {
        "status": "validated_candidate_only",
        "conversations": len(records),
        "split_counts": dict(sorted(split_counts.items())),
        "unique_contributors": len(all_contributors),
        "independent_reviewers": len(all_reviewers),
        "families": len(family_split),
        "duplicate_conversations": 0,
        "cross_split_family_leakage": False,
        "cross_split_contributor_leakage": False,
        "benchmark_material_included": False,
        "training_permission": False,
        "sft_started": False,
        "training_started": False,
        "active_corpus_modified": False,
        "checkpoints_modified": False,
    }


def load_jsonl(path: str | Path) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    for line_number, line in enumerate(Path(path).read_text(encoding="utf-8").splitlines(), start=1):
        if not line.strip():
            continue
        try:
            value = json.loads(line)
        except json.JSONDecodeError as exc:
            raise DialogueAuditError(f"Linha {line_number}: JSON inválido: {exc.msg}") from exc
        if not isinstance(value, dict):
            raise DialogueAuditError(f"Linha {line_number}: cada registro precisa ser objeto JSON.")
        rows.append(value)
    return rows


def audit_file(input_path: str | Path, report_path: str | Path) -> dict[str, Any]:
    source = Path(input_path)
    raw = source.read_bytes()
    records = load_jsonl(source)
    report = validate_records(records)
    report["input_sha256"] = hashlib.sha256(raw).hexdigest()
    report["source_file"] = source.name
    target = Path(report_path)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return report


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", required=True, help="JSONL isolado de contribuições humanas originais.")
    parser.add_argument("--report", required=True, help="Relatório de auditoria, sem copiar o conteúdo.")
    args = parser.parse_args()
    print(json.dumps(audit_file(args.input, args.report), ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
