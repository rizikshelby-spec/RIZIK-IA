#!/usr/bin/env python3
"""Auditoria global fail-closed das coortes humanas PT-BR da BACH.

Este comando só audita metadados, conversas e consentimentos. Não prepara corpus,
não altera pesos e nunca libera treinamento. O modo de coleta parcial permite
registros pendentes; --require-approved e --strict-complete são gates adicionais.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any

from scripts.validar_consentimento_bach import ConsentValidationError, validate_record

PLAN_PATH = Path("corpus_conversas/contribuicoes_humanas/plano_coleta_v2.json")
EXPECTED_SPLITS = {"train": 24, "validation": 3, "test": 3}


def _read_json(path: str | Path, label: str) -> dict[str, Any]:
    try:
        data = json.loads(Path(path).read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        raise ValueError(f"{label} inválido: {exc}") from exc
    if not isinstance(data, dict):
        raise ValueError(f"{label} precisa ser objeto JSON.")
    return data


def _read_jsonl(path: str | Path, label: str) -> list[dict[str, Any]]:
    result = []
    try:
        lines = Path(path).read_text(encoding="utf-8").splitlines()
    except OSError as exc:
        raise ValueError(f"{label} ausente: {exc}") from exc
    for number, line in enumerate(lines, 1):
        if not line.strip():
            continue
        try:
            item = json.loads(line)
        except json.JSONDecodeError as exc:
            raise ValueError(f"{label}, linha {number}: JSON inválido: {exc}") from exc
        if not isinstance(item, dict):
            raise ValueError(f"{label}, linha {number}: registro precisa ser objeto.")
        result.append(item)
    return result


def _canonical_messages_hash(messages: list[dict[str, Any]]) -> str:
    payload = json.dumps(messages, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    return hashlib.sha256(payload).hexdigest()


def _normalize_message_for_duplicate_check(value: str) -> str:
    normalized = unicodedata.normalize("NFKC", value).casefold()
    return " ".join(normalized.split())


def _message_token_shingles(messages: list[dict[str, Any]], width: int = 3) -> set[tuple[str, ...]]:
    """Return role-aware token trigrams for lexical review, not semantic matching."""
    shingles: set[tuple[str, ...]] = set()
    for message in messages:
        role = message["role"]
        tokens = _normalize_message_for_duplicate_check(message["content"]).split()
        for index in range(max(0, len(tokens) - width + 1)):
            shingles.add((role, *tokens[index:index + width]))
    return shingles


def _lexical_similarity_candidates(
    conversations_by_id: dict[str, dict[str, Any]], threshold: float = 0.80
) -> list[dict[str, Any]]:
    """Find high-overlap conversation pairs for human review; never auto-block."""
    indexed = []
    for conversation_id, row in conversations_by_id.items():
        messages = row.get("messages")
        if not isinstance(messages, list) or _validate_messages(messages):
            continue
        shingles = _message_token_shingles(messages)
        if shingles:
            indexed.append((conversation_id, shingles))
    candidates = []
    for left_index, (left_id, left_set) in enumerate(indexed):
        for right_id, right_set in indexed[left_index + 1:]:
            union = left_set | right_set
            if not union:
                continue
            similarity = len(left_set & right_set) / len(union)
            if similarity >= threshold:
                candidates.append({
                    "conversation_id_a": left_id,
                    "conversation_id_b": right_id,
                    "trigram_jaccard": round(similarity, 4),
                    "review_required": True,
                    "interpretation": "lexical_overlap_candidate_not_semantic_duplicate",
                })
    return sorted(candidates, key=lambda item: (-item["trigram_jaccard"], item["conversation_id_a"], item["conversation_id_b"]))


def _structural_signature(row: dict[str, Any]) -> tuple[Any, ...] | None:
    """Coarse, content-light dialogue shape for human review; not a semantic label."""
    messages = row.get("messages")
    if not isinstance(messages, list) or _validate_messages(messages):
        return None
    shape = []
    for message in messages:
        raw_content = message["content"]
        normalized = _normalize_message_for_duplicate_check(raw_content)
        tokens = normalized.split()
        shape.append((
            message["role"],
            min(len(tokens) // 10, 20),
            min(raw_content.count("\\n") + 1, 10),
            "?" in normalized,
            any(mark in normalized for mark in ("def ", "function ", "const ", "SELECT ")),
            any(mark in normalized for mark in ("- ", "* ", "1. ", "• ")),
            any(character.isdigit() for character in normalized),
        ))
    return (str(row.get("category", "")), tuple(shape))


def _structural_similarity_candidates(
    conversations_by_id: dict[str, dict[str, Any]]
) -> list[dict[str, Any]]:
    """Group exact coarse dialogue-shape matches for human review; never auto-block."""
    grouped: dict[tuple[Any, ...], list[str]] = defaultdict(list)
    for conversation_id, row in conversations_by_id.items():
        signature = _structural_signature(row)
        if signature is not None:
            grouped[signature].append(conversation_id)
    candidates = []
    for signature, conversation_ids in grouped.items():
        if len(conversation_ids) < 2:
            continue
        ordered_ids = sorted(conversation_ids)
        for left_index, left_id in enumerate(ordered_ids):
            for right_id in ordered_ids[left_index + 1:]:
                candidates.append({
                    "conversation_id_a": left_id,
                    "conversation_id_b": right_id,
                    "category": signature[0],
                    "message_count": len(signature[1]),
                    "review_required": True,
                    "interpretation": "coarse_structure_match_not_semantic_duplicate",
                })
    return candidates


def _validate_messages(messages: Any) -> str | None:
    if not isinstance(messages, list) or len(messages) < 2 or len(messages) % 2:
        return "messages precisa conter pelo menos dois turnos completos e alternados."
    for index, item in enumerate(messages):
        expected_role = "user" if index % 2 == 0 else "assistant"
        if not isinstance(item, dict) or set(item) != {"role", "content"}:
            return f"messages[{index}] precisa conter somente role e content."
        if item.get("role") != expected_role:
            return f"messages[{index}] deveria ter role={expected_role}."
        if not isinstance(item.get("content"), str) or not item["content"].strip():
            return f"messages[{index}] tem conteúdo vazio ou inválido."
    return None


def audit_collection(
    conversations_path: str | Path,
    consents_path: str | Path,
    registry_path: str | Path,
    *,
    require_approved: bool = False,
    strict_complete: bool = False,
) -> dict[str, Any]:
    blockers: list[str] = []
    conversations = _read_jsonl(conversations_path, "JSONL de conversas")
    consent_records = _read_jsonl(consents_path, "JSONL de consentimentos")
    registry = _read_json(registry_path, "Registro de coortes")
    plan = _read_json(PLAN_PATH, "Plano de coleta v2")

    if registry.get("schema_version") != 1:
        blockers.append("Versão do registro de coortes não suportada.")
    if registry.get("plan_id") != plan.get("plan_id"):
        blockers.append("Registro de coortes não está vinculado ao plano v2 vigente.")
    if registry.get("status") != "reserved_before_collection_no_authors_assigned":
        # O status global muda quando a primeira coorte recebe autores.
        if registry.get("status") not in {"collection_started", "collection_in_progress", "collection_complete"}:
            blockers.append("Status global do registro de coortes inválido.")

    cohort_rows = registry.get("cohorts")
    if not isinstance(cohort_rows, list):
        raise ValueError("Registro de coortes precisa conter lista cohorts.")
    cohort_by_id: dict[str, dict[str, Any]] = {}
    split_counts = Counter()
    registry_participant_cohort: dict[str, str] = {}
    registry_participant_role: dict[str, str] = {}
    for entry in cohort_rows:
        if not isinstance(entry, dict):
            blockers.append("Registro contém coorte que não é objeto.")
            continue
        cohort_id = str(entry.get("cohort_id", "")).strip()
        split = str(entry.get("outer_split", "")).strip()
        if not cohort_id or cohort_id in cohort_by_id:
            blockers.append(f"ID de coorte ausente/duplicado: {cohort_id!r}.")
            continue
        if split not in EXPECTED_SPLITS:
            blockers.append(f"{cohort_id}: outer_split inválido.")
            continue
        if not re.fullmatch(rf"cohort-{split}-[0-9]{{3}}", cohort_id):
            blockers.append(f"{cohort_id}: ID da coorte não corresponde ao outer_split declarado.")
        if entry.get("split_reserved_before_collection") is not True:
            blockers.append(f"{cohort_id}: split precisa estar reservado antes da coleta.")
        cohort_status = entry.get("status")
        if cohort_status not in {"reserved_unassigned", "collecting", "complete"}:
            blockers.append(f"{cohort_id}: status de coorte inválido.")
        cohort_by_id[cohort_id] = entry
        split_counts[split] += 1
        if entry.get("expected_conversations") != 60:
            blockers.append(f"{cohort_id}: quota esperada deve ser 60 conversas.")
        if entry.get("expected_prompt_authors") != 3 or entry.get("expected_conversations_per_prompt_author") != 20:
            blockers.append(f"{cohort_id}: quotas de autores prompt inválidas.")
        assigned_prompt_list = entry.get("prompt_author_pseudonyms")
        if not isinstance(assigned_prompt_list, list) or len(set(assigned_prompt_list)) not in {0, 3} or len(assigned_prompt_list) != len(set(assigned_prompt_list)):
            blockers.append(f"{cohort_id}: registro deve reservar zero ou três pseudônimos prompt distintos.")
        assistant_assignment = entry.get("assistant_target_author_pseudonym")
        if entry.get("status") == "reserved_unassigned" and (assistant_assignment is not None or assigned_prompt_list not in ([], None)):
            blockers.append(f"{cohort_id}: coorte reservada ainda não pode ter autores atribuídos.")
        if entry.get("status") in {"collecting", "complete"}:
            if not assistant_assignment or not isinstance(assigned_prompt_list, list) or len(assigned_prompt_list) != 3:
                blockers.append(f"{cohort_id}: coorte ativa exige um autor assistant e três autores prompt registrados.")
            if assistant_assignment in (assigned_prompt_list or []):
                blockers.append(f"{cohort_id}: o autor assistant não pode ser autor prompt da mesma coorte.")
        assigned_people = []
        if isinstance(assistant_assignment, str) and assistant_assignment.strip():
            assigned_people.append((assistant_assignment.strip(), "assistant"))
        if isinstance(assigned_prompt_list, list):
            assigned_people.extend((str(x).strip(), "user") for x in assigned_prompt_list if isinstance(x, str) and x.strip())
        for pseudonym, role in assigned_people:
            previous_cohort = registry_participant_cohort.setdefault(pseudonym, cohort_id)
            previous_role = registry_participant_role.setdefault(pseudonym, role)
            if previous_cohort != cohort_id:
                blockers.append(f"Registro reserva participante em mais de uma coorte: {pseudonym}.")
            if previous_role != role:
                blockers.append(f"Registro reserva participante em papéis diferentes: {pseudonym}.")
        quotas = entry.get("category_quotas")
        expected_categories = set(plan.get("categories", []))
        if not isinstance(quotas, dict) or set(quotas) != expected_categories or any(quotas.get(x) != 6 for x in expected_categories):
            blockers.append(f"{cohort_id}: cotas de categoria devem ser seis por categoria prevista.")
    if len(cohort_by_id) != 30:
        blockers.append(f"Registro precisa reservar 30 coortes únicas; encontrou {len(cohort_by_id)}.")
    for split, expected in EXPECTED_SPLITS.items():
        if split_counts[split] != expected:
            blockers.append(f"Registro precisa reservar {expected} coortes {split}; encontrou {split_counts[split]}.")

    consent_by_id: dict[str, dict[str, Any]] = {}
    for record in consent_records:
        conversation_id = str(record.get("conversation_id", "")).strip()
        if not conversation_id or conversation_id in consent_by_id:
            blockers.append(f"conversation_id de consentimento ausente/duplicado: {conversation_id!r}.")
            continue
        consent_by_id[conversation_id] = record
        try:
            validate_record(record)
        except ConsentValidationError as exc:
            blockers.append(f"{conversation_id}: registro de consentimento inválido: {exc}")
        if require_approved and record.get("status") != "approved":
            blockers.append(f"{conversation_id}: consentimento/revisões/direitos ainda não aprovados.")

    conversation_by_id: dict[str, dict[str, Any]] = {}
    contributor_cohort: dict[str, str] = {}
    contributor_role: dict[str, str] = {}
    assistant_author_by_cohort: dict[str, str] = {}
    prompt_authors_by_cohort: dict[str, set[str]] = defaultdict(set)
    prompt_counts_by_cohort: dict[str, Counter[str]] = defaultdict(Counter)
    category_counts_by_cohort: dict[str, Counter[str]] = defaultdict(Counter)
    task_families_by_cohort: dict[str, set[str]] = defaultdict(set)
    structure_families_by_cohort: dict[str, set[str]] = defaultdict(set)
    task_family_category_counts: dict[tuple[str, str], Counter[str]] = defaultdict(Counter)
    structure_family_category_counts: dict[tuple[str, str], Counter[str]] = defaultdict(Counter)
    task_family_conversation_counts: Counter[tuple[str, str]] = Counter()
    structure_family_conversation_counts: Counter[tuple[str, str]] = Counter()
    conversation_counts_by_cohort: Counter[str] = Counter()
    pending_consents = 0
    approved_consents = 0

    category_set = set(plan.get("categories", []))
    seen_message_text: dict[tuple[str, str], tuple[str, str]] = {}
    seen_conversation_hashes: dict[str, tuple[str, str]] = {}
    for row in conversations:
        conversation_id = str(row.get("conversation_id", "")).strip()
        cohort_id = str(row.get("cohort_id", "")).strip()
        if not conversation_id or conversation_id in conversation_by_id:
            blockers.append(f"conversation_id ausente/duplicado no JSONL: {conversation_id!r}.")
            continue
        conversation_by_id[conversation_id] = row
        if cohort_id not in cohort_by_id:
            blockers.append(f"{conversation_id}: coorte não reservada no registro v2.")
            continue
        cohort = cohort_by_id[cohort_id]
        conversation_counts_by_cohort[cohort_id] += 1
        outer_split = cohort.get("outer_split")

        message_error = _validate_messages(row.get("messages"))
        if message_error:
            blockers.append(f"{conversation_id}: {message_error}")
            continue

        normalized_sequence = [
            {"role": message["role"], "content": _normalize_message_for_duplicate_check(message["content"])}
            for message in row["messages"]
        ]
        normalized_payload = json.dumps(normalized_sequence, ensure_ascii=False, separators=(",", ":"))
        normalized_hash = hashlib.sha256(normalized_payload.encode("utf-8")).hexdigest()
        previous_conversation = seen_conversation_hashes.setdefault(
            normalized_hash, (conversation_id, outer_split)
        )
        if previous_conversation[0] != conversation_id:
            blockers.append(
                f"{conversation_id}: conversa completa normalizada duplicada "
                f"({previous_conversation[0]} em {previous_conversation[1]} e "
                f"{conversation_id} em {outer_split}); quarentena e revisão humana obrigatórias."
            )

        for message in row["messages"]:
            role = message["role"]
            normalized = _normalize_message_for_duplicate_check(message["content"])
            if not normalized:
                continue
            key = (role, normalized)
            previous = seen_message_text.setdefault(key, (outer_split, conversation_id))
            if previous[0] != outer_split:
                blockers.append(
                    f"{conversation_id}: mensagem {role} normalizada duplicada entre "
                    f"splits ({previous[1]} em {previous[0]} e {conversation_id} em {outer_split}); "
                    "quarentena e revisão humana obrigatórias."
                )

        category = str(row.get("category", "")).strip()
        if category not in category_set:
            blockers.append(f"{conversation_id}: categoria não permitida no plano v2.")
        else:
            category_counts_by_cohort[cohort_id][category] += 1

        record = consent_by_id.get(conversation_id)
        if not isinstance(record, dict):
            blockers.append(f"{conversation_id}: falta registro de consentimento correspondente.")
            continue
        if record.get("cohort_id") != cohort_id:
            blockers.append(f"{conversation_id}: cohort_id diverge entre conversa e consentimento.")
        if record.get("source_id") != row.get("source_id"):
            blockers.append(f"{conversation_id}: source_id diverge entre conversa e consentimento.")
        if record.get("language") != "pt-BR":
            blockers.append(f"{conversation_id}: idioma diferente de pt-BR.")

        message_authorship = row.get("message_authorship")
        consent_authorship = record.get("message_authorship")
        if not isinstance(message_authorship, dict) or message_authorship != consent_authorship:
            blockers.append(f"{conversation_id}: autoria do JSONL diverge do consentimento.")
            continue
        prompt_author = str(message_authorship.get("user_prompt_author_pseudonym", "")).strip()
        assistant_author = str(message_authorship.get("assistant_target_author_pseudonym", "")).strip()
        if not prompt_author or not assistant_author or prompt_author == assistant_author:
            blockers.append(f"{conversation_id}: autores user/assistant ausentes ou iguais.")
            continue

        if record.get("status") == "approved":
            approved_consents += 1
        else:
            pending_consents += 1

        participants = record.get("participants", [])
        if not isinstance(participants, list) or len(participants) != 2:
            blockers.append(f"{conversation_id}: cada diálogo deve ter exatamente dois participantes consentidos.")
        participant_ids = {
            str(x.get("pseudonymous_id", "")).strip()
            for x in participants if isinstance(x, dict)
        }
        if participant_ids != {prompt_author, assistant_author}:
            blockers.append(f"{conversation_id}: participantes não correspondem aos autores das mensagens.")

        prior_assistant = assistant_author_by_cohort.setdefault(cohort_id, assistant_author)
        if prior_assistant != assistant_author:
            blockers.append(f"{cohort_id}: mais de um autor de respostas assistant na mesma coorte.")

        prompt_authors_by_cohort[cohort_id].add(prompt_author)
        prompt_counts_by_cohort[cohort_id][prompt_author] += 1

        for pseudonym, role in ((assistant_author, "assistant"), (prompt_author, "user")):
            previous_cohort = contributor_cohort.setdefault(pseudonym, cohort_id)
            previous_role = contributor_role.setdefault(pseudonym, role)
            if previous_cohort != cohort_id:
                blockers.append(f"Participante reutilizado entre coortes: {pseudonym}.")
            if previous_role != role:
                blockers.append(f"Participante mudou de função entre coortes: {pseudonym}.")

        families = row.get("families")
        if not isinstance(families, dict):
            blockers.append(f"{conversation_id}: families ausente.")
        else:
            if families.get("origin") != conversation_id:
                blockers.append(f"{conversation_id}: families.origin precisa ser único e igual a conversation_id.")
            if families.get("authorship") != assistant_author:
                blockers.append(f"{conversation_id}: families.authorship não corresponde ao autor assistant.")
            namespace = cohort.get("families_namespace")
            if not isinstance(namespace, dict):
                namespace = {}
                blockers.append(f"{conversation_id}: families_namespace ausente ou inválido no registro da coorte.")
            expected_namespace_suffixes = {
                "origin": ":conversation:",
                "authorship": ":assistant:",
                "task": ":task:",
                "structure": ":structure:",
            }
            for namespace_key, suffix in expected_namespace_suffixes.items():
                expected_prefix = f"{cohort_id}{suffix}"
                declared_prefix = namespace.get(namespace_key)
                if not isinstance(declared_prefix, str) or declared_prefix != expected_prefix:
                    blockers.append(
                        f"{conversation_id}: namespace {namespace_key} ausente, inválido "
                        f"ou não exclusivo da coorte {cohort_id}."
                    )
            task_prefix = namespace.get("task")
            structure_prefix = namespace.get("structure")
            task_prefix = task_prefix if isinstance(task_prefix, str) else ""
            structure_prefix = structure_prefix if isinstance(structure_prefix, str) else ""
            if (
                not isinstance(families.get("task"), str)
                or not task_prefix
                or not families["task"].startswith(task_prefix)
                or not families["task"][len(task_prefix):].strip()
            ):
                blockers.append(f"{conversation_id}: task family precisa ter ID não vazio no namespace exclusivo da coorte.")
            if (
                not isinstance(families.get("structure"), str)
                or not structure_prefix
                or not families["structure"].startswith(structure_prefix)
                or not families["structure"][len(structure_prefix):].strip()
            ):
                blockers.append(f"{conversation_id}: structure family precisa ter ID não vazio no namespace exclusivo da coorte.")
            else:
                structure_families_by_cohort[cohort_id].add(families["structure"])
                structure_family_category_counts[(cohort_id, families["structure"])][category] += 1
                structure_family_conversation_counts[(cohort_id, families["structure"])] += 1
            if (
                isinstance(families.get("task"), str)
                and task_prefix
                and families["task"].startswith(task_prefix)
                and families["task"][len(task_prefix):].strip()
            ):
                task_families_by_cohort[cohort_id].add(families["task"])
                task_family_category_counts[(cohort_id, families["task"])][category] += 1
                task_family_conversation_counts[(cohort_id, families["task"])] += 1

        expected_hash = str(record.get("content_sha256", "")).casefold()
        actual_hash = _canonical_messages_hash(row["messages"])
        if expected_hash != actual_hash:
            blockers.append(f"{conversation_id}: SHA-256 não corresponde ao JSON canônico das mensagens.")

    missing_consents = set(consent_by_id) - set(conversation_by_id)
    if missing_consents:
        blockers.append(f"Há {len(missing_consents)} consentimentos sem conversa JSONL correspondente.")
    for cohort_id, count in conversation_counts_by_cohort.items():
        if count > 60:
            blockers.append(f"{cohort_id}: ultrapassa 60 diálogos.")
        if len(prompt_authors_by_cohort[cohort_id]) > 3:
            blockers.append(f"{cohort_id}: ultrapassa três autores prompt.")
        if any(n > 20 for n in prompt_counts_by_cohort[cohort_id].values()):
            blockers.append(f"{cohort_id}: autor prompt ultrapassa 20 diálogos.")
        if any(n > 6 for n in category_counts_by_cohort[cohort_id].values()):
            blockers.append(f"{cohort_id}: uma categoria ultrapassa seis diálogos.")

    for cohort_id, cohort in cohort_by_id.items():
        count = conversation_counts_by_cohort[cohort_id]
        authors = prompt_authors_by_cohort[cohort_id]
        assigned_assistant = cohort.get("assistant_target_author_pseudonym")
        assigned_prompts = set(cohort.get("prompt_author_pseudonyms", []))
        if count and cohort.get("status") == "reserved_unassigned":
            blockers.append(f"{cohort_id}: coorte recebeu diálogos antes do registro de autores.")
        if count and (not assigned_assistant or assigned_assistant != assistant_author_by_cohort.get(cohort_id)):
            blockers.append(f"{cohort_id}: assistant author diverge do registro de coortes.")
        if count and (not assigned_prompts or not authors.issubset(assigned_prompts)):
            blockers.append(f"{cohort_id}: prompt authors não correspondem ao registro de coortes.")
        if not count and cohort.get("status") in {"collecting", "complete"}:
            blockers.append(f"{cohort_id}: status collecting/complete sem diálogos.")
        if strict_complete:
            if count != 60:
                blockers.append(f"{cohort_id}: coorte incompleta ({count}/60).")
            if len(authors) != 3:
                blockers.append(f"{cohort_id}: precisa de exatamente três autores prompt.")
            if authors != assigned_prompts:
                blockers.append(f"{cohort_id}: os três autores prompt efetivos precisam corresponder exatamente ao registro reservado.")
            if any(prompt_counts_by_cohort[cohort_id][author] != 20 for author in authors):
                blockers.append(f"{cohort_id}: cada autor prompt precisa ter exatamente 20 diálogos.")
            if any(category_counts_by_cohort[cohort_id][cat] != 6 for cat in category_set):
                blockers.append(f"{cohort_id}: precisa conter seis diálogos em cada categoria.")
            if cohort.get("status") != "complete":
                blockers.append(f"{cohort_id}: status precisa ser complete após revisão integral.")

    lexical_review_candidates = _lexical_similarity_candidates(conversation_by_id)
    structural_review_candidates = _structural_similarity_candidates(conversation_by_id)
    summary = {
        "reserved_cohorts": len(cohort_by_id),
        "reserved_train_cohorts": split_counts["train"],
        "reserved_validation_cohorts": split_counts["validation"],
        "reserved_test_cohorts": split_counts["test"],
        "conversations": len(conversation_by_id),
        "consent_records": len(consent_by_id),
        "pending_consent_records": pending_consents,
        "approved_consent_records": approved_consents,
        "assistant_author_cohorts_observed": len(assistant_author_by_cohort),
        "unique_assistant_authors_observed": len(set(assistant_author_by_cohort.values())),
        "unique_prompt_authors_observed": len({author for authors in prompt_authors_by_cohort.values() for author in authors}),
        "unique_contributors_observed": len(contributor_cohort),
        "categories_expected_per_cohort": len(category_set),
        # These are identifier counts, not proof of semantic diversity. Task-card
        # and dialogue-template content still requires independent human review.
        "unique_task_family_ids_observed": sum(len(values) for values in task_families_by_cohort.values()),
        "unique_structure_family_ids_observed": sum(len(values) for values in structure_families_by_cohort.values()),
        "cohorts_with_task_family_ids": sum(bool(values) for values in task_families_by_cohort.values()),
        "cohorts_with_structure_family_ids": sum(bool(values) for values in structure_families_by_cohort.values()),
        "task_family_id_counts_by_cohort": {key: len(value) for key, value in sorted(task_families_by_cohort.items())},
        "structure_family_id_counts_by_cohort": {key: len(value) for key, value in sorted(structure_families_by_cohort.items())},
        "task_family_max_conversations": max(task_family_conversation_counts.values(), default=0),
        "structure_family_max_conversations": max(structure_family_conversation_counts.values(), default=0),
        "task_family_category_spread": {
            f"{cohort_id}|{family_id}": len(category_counts)
            for (cohort_id, family_id), category_counts in sorted(task_family_category_counts.items())
        },
        "structure_family_category_spread": {
            f"{cohort_id}|{family_id}": len(category_counts)
            for (cohort_id, family_id), category_counts in sorted(structure_family_category_counts.items())
        },
        "strict_complete_requested": strict_complete,
        "all_consents_approved_required": require_approved,
    }
    return {
        "schema_version": 1,
        "status": "blocked" if blockers else ("collection_complete_audit_passed" if strict_complete else "collection_partial_audit_passed"),
        "blockers": blockers,
        "lexical_similarity_review_queue": lexical_review_candidates,
        "structural_similarity_review_queue": structural_review_candidates,
        "summary": summary,
        "training_eligible": False,
        "sft_started": False,
        "checkpoint_modified": False,
        "frozen_31_cases_used": False,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--conversations", required=True, help="JSONL de conversas humanas.")
    parser.add_argument("--consents", required=True, help="JSONL de consentimentos v2 pseudonimizados.")
    parser.add_argument("--cohorts", default="corpus_conversas/contribuicoes_humanas/registro_coortes_v2.json")
    parser.add_argument("--require-approved", action="store_true")
    parser.add_argument("--strict-complete", action="store_true")
    parser.add_argument("--report", default=None)
    args = parser.parse_args()
    try:
        report = audit_collection(
            args.conversations, args.consents, args.cohorts,
            require_approved=args.require_approved,
            strict_complete=args.strict_complete,
        )
    except (OSError, ValueError, json.JSONDecodeError) as exc:
        print(json.dumps({"status": "invalid", "error": str(exc)}, ensure_ascii=False, indent=2), file=sys.stderr)
        raise SystemExit(2) from exc
    rendered = json.dumps(report, ensure_ascii=False, indent=2)
    if args.report:
        Path(args.report).parent.mkdir(parents=True, exist_ok=True)
        Path(args.report).write_text(rendered + "\n", encoding="utf-8")
    print(rendered)
    raise SystemExit(0 if report["status"] != "blocked" else 1)


if __name__ == "__main__":
    main()
