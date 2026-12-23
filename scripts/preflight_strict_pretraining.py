#!/usr/bin/env python3
"""Fail-closed preflight for BACH's approved pretraining corpus.

Checks immutable source rights reviews, exact file hashes, whole-document
partitions, exact BPE-v2 token budget, author diversity and unseen-author
validation/test holdouts. This script never trains or modifies checkpoints.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import math
import re
import sys
from collections import Counter, defaultdict
from datetime import date
from pathlib import Path
from typing import Any

REQUIRED_REVIEW_ROLES = (
    ("content_review", "content_quality"),
    ("independent_rights_review", "rights_and_license"),
    ("commercial_review", "commercial_and_checkpoint_scope"),
)
REVIEW_FIELDS = {
    "reviewer_pseudonym", "decision", "review_date", "evidence_ref",
    "independent_from_project_owner", "document_sha256",
}
RIGHTS_SCOPE_FIELDS = (
    "jurisdiction_brazil", "rights_verified", "training_permitted",
    "adaptation_permitted",
)
CONTENT_SCOPE_FIELDS = (
    "edition_integrity_verified", "third_party_materials_reviewed",
    "privacy_reviewed",
)
COMMERCIAL_SCOPE_FIELDS = (
    "model_training_permitted", "commercial_use_permitted",
    "checkpoint_distribution_permitted",
)
SHA256_RE = re.compile(r"^[a-fA-F0-9]{64}$")
OPAQUE_REF_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._:-]{2,127}$")


def _load_json(path: Path, label: str) -> dict[str, Any]:
    if not path.is_file():
        raise ValueError(f"{label} ausente: {path}")
    try:
        value = json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        raise ValueError(f"{label} JSON inválido: {exc}") from exc
    if not isinstance(value, dict):
        raise ValueError(f"{label} precisa ser um objeto JSON.")
    return value


def _valid_date(value: Any) -> bool:
    try:
        date.fromisoformat(str(value))
        return True
    except (TypeError, ValueError):
        return False


def _source_review_blockers(source: dict[str, Any], source_id: str) -> list[str]:
    blockers: list[str] = []
    reviewer_ids: list[str] = []
    for field, role in REQUIRED_REVIEW_ROLES:
        review = source.get(field)
        if not isinstance(review, dict):
            blockers.append(f"{source_id}: falta {field} independente ({role}).")
            continue
        missing = sorted(REVIEW_FIELDS - set(review))
        if missing:
            blockers.append(f"{source_id}: {field} sem campos: {', '.join(missing)}.")
            continue
        reviewer = str(review.get("reviewer_pseudonym", "")).strip()
        if not reviewer:
            blockers.append(f"{source_id}: {field}.reviewer_pseudonym ausente.")
        else:
            reviewer_ids.append(reviewer.casefold())
        if review.get("decision") != "approved":
            blockers.append(f"{source_id}: {field} não está aprovado.")
        if not _valid_date(review.get("review_date")):
            blockers.append(f"{source_id}: {field}.review_date inválida.")
        if not OPAQUE_REF_RE.fullmatch(str(review.get("evidence_ref", ""))):
            blockers.append(f"{source_id}: {field}.evidence_ref ausente/inválida.")
        if review.get("independent_from_project_owner") is not True:
            blockers.append(f"{source_id}: {field} não confirma independência do proprietário.")
    reviewed_hash = str(source.get("reviewed_document_sha256", "")).lower()
    if not SHA256_RE.fullmatch(reviewed_hash):
        blockers.append(f"{source_id}: reviewed_document_sha256 ausente/inválido.")
    for field, _role in REQUIRED_REVIEW_ROLES:
        review = source.get(field)
        if isinstance(review, dict) and str(review.get("document_sha256", "")).lower() != reviewed_hash:
            blockers.append(f"{source_id}: {field}.document_sha256 não corresponde ao texto revisado.")
    if len(reviewer_ids) == len(REQUIRED_REVIEW_ROLES) and len(set(reviewer_ids)) != len(REQUIRED_REVIEW_ROLES):
        blockers.append(f"{source_id}: revisores de conteúdo, direitos e comercial não são três pessoas distintas.")

    rights = source.get("independent_rights_review")
    if isinstance(rights, dict) and any(rights.get(key) is not True for key in RIGHTS_SCOPE_FIELDS):
        blockers.append(f"{source_id}: revisão de direitos não confirma jurisdição brasileira, treino e adaptação.")
    content = source.get("content_review")
    if isinstance(content, dict) and any(content.get(key) is not True for key in CONTENT_SCOPE_FIELDS):
        blockers.append(f"{source_id}: revisão de conteúdo não confirma edição, terceiros e privacidade.")
    commercial = source.get("commercial_review")
    if isinstance(commercial, dict) and any(commercial.get(key) is not True for key in COMMERCIAL_SCOPE_FIELDS):
        blockers.append(f"{source_id}: revisão comercial não cobre treino, uso comercial e distribuição de checkpoint.")

    for flag in ("training_permission", "commercial_use_allowed", "legal_reviewed"):
        if source.get(flag) is not True:
            blockers.append(f"{source_id}: {flag} não está true.")
    return blockers


def audit_source_readiness(
    data_dir: str | Path,
    document_splits: dict[str, list[tuple[str, str]]],
    *,
    min_train_authors: int = 4,
    max_dominant_author_share: float = 0.50,
    min_train_genres: int = 3,
) -> dict[str, Any]:
    """Fail-closed source/rights gate that runs before any tokenizer is trained."""
    data_root = Path(data_dir).resolve()
    manifest_path = data_root / "fontes.json"
    manifest = _load_json(manifest_path, "Manifesto")
    blockers: list[str] = []

    sources = manifest.get("sources")
    documents = manifest.get("documents")
    if not isinstance(sources, list) or not isinstance(documents, list):
        raise ValueError("Manifesto precisa conter listas sources e documents.")

    source_by_id: dict[str, dict[str, Any]] = {}
    for source in sources:
        if not isinstance(source, dict):
            blockers.append("Manifesto contém fonte que não é objeto.")
            continue
        source_id = str(source.get("id", "")).strip()
        if not source_id or source_id in source_by_id:
            blockers.append(f"ID de fonte ausente/duplicado: {source_id!r}.")
            continue
        source_by_id[source_id] = source
        blockers.extend(_source_review_blockers(source, source_id))

    if manifest.get("whole_document_splits_preserved") is not True:
        blockers.append("Manifesto não confirma separação por documento inteiro.")
    if manifest.get("training_started") is True or manifest.get("checkpoint_modified") is True:
        blockers.append("Manifesto declara treino/checkpoint já modificado; exige investigação.")
    excluded = {
        str(item).replace(".", "").replace("/", "")
        for item in manifest.get("excluded_acts", [])
    }
    if "Lei 11.340/2006".replace(".", "").replace("/", "") not in excluded:
        blockers.append("A Lei 11.340/2006 não está explicitamente registrada como excluída.")

    split_names = {"train", "validation", "test"}
    loaded: dict[Path, tuple[str, str]] = {}
    for split, rows in document_splits.items():
        if split not in split_names:
            blockers.append(f"Split de entrada inválido: {split!r}.")
            continue
        for source_path, text_value in rows:
            resolved = Path(source_path).resolve()
            if resolved in loaded:
                blockers.append(f"Documento carregado mais de uma vez: {resolved}.")
            loaded[resolved] = (split, text_value)

    seen_paths: set[str] = set()
    seen_hashes: dict[str, str] = {}
    referenced_sources: set[str] = set()
    family_splits: dict[str, set[str]] = defaultdict(set)
    by_split: dict[str, list[dict[str, Any]]] = {name: [] for name in split_names}
    train_authors: set[str] = set()
    validation_authors: set[str] = set()
    test_authors: set[str] = set()
    train_genres: Counter[str] = Counter()
    literary_chars: Counter[str] = Counter()
    literary_total = 0

    for index, document in enumerate(documents, 1):
        if not isinstance(document, dict):
            blockers.append(f"Documento {index} não é objeto.")
            continue
        relative_text = str(document.get("path", "")).strip()
        source_id = str(document.get("source_id", "")).strip()
        split = str(document.get("split", "")).strip()
        if not relative_text or relative_text in seen_paths:
            blockers.append(f"Documento {index}: caminho ausente/duplicado.")
            continue
        seen_paths.add(relative_text)
        if split not in split_names:
            blockers.append(f"{relative_text}: split inválido ({split!r}).")
            continue
        if source_id not in source_by_id:
            blockers.append(f"{relative_text}: source_id ausente do manifesto ({source_id}).")
            continue
        referenced_sources.add(source_id)

        relative = Path(relative_text)
        if relative.is_absolute() or ".." in relative.parts:
            blockers.append(f"{relative_text}: caminho fora da raiz do corpus.")
            continue
        file_path = (data_root / relative).resolve()
        try:
            file_path.relative_to(data_root)
        except ValueError:
            blockers.append(f"{relative_text}: caminho fora da raiz do corpus.")
            continue
        if not file_path.is_file():
            blockers.append(f"{relative_text}: arquivo não encontrado.")
            continue

        expected_hash = str(document.get("sha256", "")).lower()
        if not SHA256_RE.fullmatch(expected_hash):
            blockers.append(f"{relative_text}: SHA-256 inválido no manifesto.")
            continue
        actual_hash = hashlib.sha256(file_path.read_bytes()).hexdigest()
        if actual_hash != expected_hash:
            blockers.append(f"{relative_text}: SHA-256 real diverge do manifesto.")
        source_hash = str(source_by_id[source_id].get("reviewed_document_sha256", "")).lower()
        if source_hash != expected_hash:
            blockers.append(f"{relative_text}: hash do documento não corresponde ao hash vinculado às revisões humanas.")
        if actual_hash in seen_hashes:
            blockers.append(f"{relative_text}: conteúdo duplicado com {seen_hashes[actual_hash]}.")
        else:
            seen_hashes[actual_hash] = relative_text

        if file_path not in loaded:
            blockers.append(f"{relative_text}: documento não foi carregado pelo motor.")
        else:
            loaded_split, loaded_text = loaded[file_path]
            if loaded_split != split:
                blockers.append(f"{relative_text}: split carregado diverge do manifesto.")
            try:
                on_disk_text = file_path.read_text(encoding="utf-8")
            except UnicodeDecodeError:
                blockers.append(f"{relative_text}: texto no disco não é UTF-8 válido.")
            else:
                if loaded_text != on_disk_text:
                    blockers.append(f"{relative_text}: texto carregado pelo motor diverge dos bytes revisados.")
        by_split[split].append(document)

        source = source_by_id[source_id]
        if source_id.startswith("gutenberg-"):
            author = str(document.get("author", "")).strip()
            source_author = str(source.get("author", "")).strip()
            if not author or author != source_author:
                blockers.append(f"{relative_text}: autoria diverge da fonte.")
        families = document.get("families")
        if not isinstance(families, dict):
            blockers.append(f"{relative_text}: metadados de famílias ausentes.")
        else:
            for family_key in ("origin", "authorship", "structure"):
                family_value = str(families.get(family_key, "")).strip()
                if not family_value:
                    blockers.append(f"{relative_text}: família {family_key} ausente.")
                else:
                    family_splits[f"{family_key}:{family_value}"].add(split)
            if not str(families.get("task", "")).strip():
                blockers.append(f"{relative_text}: família task ausente.")

        if str(document.get("content_family", "")) == "literature":
            author = str(document.get("author", "")).strip()
            genre = str(document.get("genre", "")).strip().casefold()
            characters = document.get("characters")
            if not author:
                blockers.append(f"{relative_text}: autoria literária ausente.")
            if not genre:
                blockers.append(f"{relative_text}: gênero literário ausente.")
            if not isinstance(characters, int) or characters <= 0:
                blockers.append(f"{relative_text}: caracteres literários inválidos.")
            if author:
                if split == "train":
                    train_authors.add(author)
                    if isinstance(characters, int) and characters > 0:
                        literary_chars[author] += characters
                        literary_total += characters
                elif split == "validation":
                    validation_authors.add(author)
                elif split == "test":
                    test_authors.add(author)
            if genre and split == "train" and isinstance(characters, int) and characters > 0:
                train_genres[genre] += characters

    if set(loaded) != {
        (data_root / Path(path)).resolve()
        for path in seen_paths
        if not Path(path).is_absolute() and ".." not in Path(path).parts
    }:
        blockers.append("Arquivos carregados pelo motor não correspondem exatamente aos documentos do manifesto.")

    unused_sources = set(source_by_id) - referenced_sources
    if unused_sources:
        blockers.append("Fontes sem documento associado: " + ", ".join(sorted(unused_sources)) + ".")
    for family, splits in family_splits.items():
        if len(splits) > 1:
            blockers.append(f"Família atravessa partições: {family} -> {sorted(splits)}.")
    if any(not by_split[name] for name in split_names):
        blockers.append("Treino, validação e teste precisam conter documentos.")

    dominant_share = max(literary_chars.values(), default=0) / literary_total if literary_total else 1.0
    unseen_validation = sorted(validation_authors - train_authors)
    unseen_test = sorted(test_authors - train_authors)
    if len(train_authors) < min_train_authors:
        blockers.append(f"Autores literários distintos no treino: {len(train_authors)}; mínimo {min_train_authors}.")
    if len(train_genres) < min_train_genres:
        blockers.append(f"Gêneros literários distintos no treino: {len(train_genres)}; mínimo {min_train_genres}.")
    if dominant_share > max_dominant_author_share:
        blockers.append(f"Concentração do autor dominante: {dominant_share:.6f}; máximo {max_dominant_author_share:.2f}.")
    if not unseen_validation:
        blockers.append("Validation não contém autoria literária inédita em relação ao treino.")
    if not unseen_test:
        blockers.append("Test não contém autoria literária inédita em relação ao treino.")

    return {
        "schema_version": 1,
        "status": "passed" if not blockers else "blocked",
        "blockers": blockers,
        "summary": {
            "documents": len(documents),
            "sources": len(sources),
            "train_documents": len(by_split["train"]),
            "validation_documents": len(by_split["validation"]),
            "test_documents": len(by_split["test"]),
            "train_literary_author_count": len(train_authors),
            "train_literary_authors": sorted(train_authors),
            "train_literary_genre_count": len(train_genres),
            "train_literary_genres": dict(train_genres.most_common()),
            "dominant_literary_author_share": round(dominant_share, 6),
            "validation_unseen_authors": unseen_validation,
            "test_unseen_authors": unseen_test,
            "unique_document_hashes": len(seen_hashes),
        },
        "tokenizer_training_started": False,
        "optimizer_started": False,
        "checkpoint_modified": False,
    }


def audit_preflight(
    data_dir: str | Path,
    manifest_path: str | Path,
    token_budget_path: str | Path,
    *,
    min_tokens_per_parameter: float = 20.0,
    min_train_authors: int = 4,
    max_dominant_author_share: float = 0.50,
    min_train_genres: int = 3,
) -> dict[str, Any]:
    data_root = Path(data_dir)
    manifest_file = Path(manifest_path)
    manifest = _load_json(manifest_file, "Manifesto")
    token_budget = _load_json(Path(token_budget_path), "Orçamento BPE")
    blockers: list[str] = []
    manifest_sha256 = hashlib.sha256(manifest_file.read_bytes()).hexdigest()
    if token_budget.get("source_manifest_sha256") != manifest_sha256:
        blockers.append("token-budget não está vinculado ao SHA-256 exato do manifesto.")
    source_validation = token_budget.get("source_validation", {})
    if source_validation.get("documents") != len(manifest.get("documents", [])):
        blockers.append("Contagem de documentos no token-budget diverge do manifesto.")
    if source_validation.get("sources") != len(manifest.get("sources", [])):
        blockers.append("Contagem de fontes no token-budget diverge do manifesto.")

    sources = manifest.get("sources")
    documents = manifest.get("documents")
    if not isinstance(sources, list) or not isinstance(documents, list):
        raise ValueError("Manifesto precisa conter lists sources e documents.")
    source_by_id: dict[str, dict[str, Any]] = {}
    for source in sources:
        if not isinstance(source, dict):
            blockers.append("Manifesto contém fonte que não é objeto.")
            continue
        source_id = str(source.get("id", "")).strip()
        if not source_id or source_id in source_by_id:
            blockers.append(f"ID de fonte ausente/duplicado: {source_id!r}.")
            continue
        source_by_id[source_id] = source
        blockers.extend(_source_review_blockers(source, source_id))

    if manifest.get("whole_document_splits_preserved") is not True:
        blockers.append("Manifesto não confirma separação por documento inteiro.")
    if manifest.get("training_started") is True or manifest.get("checkpoint_modified") is True:
        blockers.append("O pacote de preflight declara treino/checkpoint já modificado; exige investigação.")
    excluded = {str(x).replace(".", "").replace("/", "") for x in manifest.get("excluded_acts", [])}
    if "Lei 11.340/2006".replace(".", "").replace("/", "") not in excluded:
        blockers.append("A Lei 11.340/2006 não está explicitamente registrada como excluída.")

    split_names = {"train", "validation", "test"}
    by_split: dict[str, list[dict[str, Any]]] = {name: [] for name in split_names}
    seen_paths: set[str] = set()
    seen_hashes: dict[str, str] = {}
    referenced_sources: set[str] = set()
    family_splits: dict[str, set[str]] = defaultdict(set)
    train_genres: Counter[str] = Counter()
    for index, document in enumerate(documents, 1):
        if not isinstance(document, dict):
            blockers.append(f"Documento {index} não é objeto.")
            continue
        path_value = str(document.get("path", "")).strip()
        source_id = str(document.get("source_id", "")).strip()
        split = str(document.get("split", "")).strip()
        if not path_value or path_value in seen_paths:
            blockers.append(f"Documento {index}: caminho ausente/duplicado.")
            continue
        seen_paths.add(path_value)
        if split not in split_names:
            blockers.append(f"{path_value}: split inválido ({split!r}).")
            continue
        if source_id not in source_by_id:
            blockers.append(f"{path_value}: source_id ausente do manifesto ({source_id}).")
            continue
        referenced_sources.add(source_id)
        if source_id.startswith("gutenberg-"):
            expected_author = str(source_by_id[source_id].get("author", "")).strip()
            if not document.get("author") or str(document["author"]).strip() != expected_author:
                blockers.append(f"{path_value}: autoria do documento diverge da fonte.")
        relative = Path(path_value)
        if relative.is_absolute() or ".." in relative.parts:
            blockers.append(f"{path_value}: caminho fora da raiz do corpus.")
            continue
        file_path = data_root / relative
        if not file_path.is_file():
            blockers.append(f"{path_value}: arquivo não encontrado.")
            continue
        expected_hash = str(document.get("sha256", "")).lower()
        if not SHA256_RE.fullmatch(expected_hash):
            blockers.append(f"{path_value}: SHA-256 inválido no manifesto.")
            continue
        reviewed_hash = str(source_by_id[source_id].get("reviewed_document_sha256", "")).lower()
        if reviewed_hash != expected_hash:
            blockers.append(f"{path_value}: hash do documento não corresponde ao hash vinculado às revisões humanas.")
        actual_hash = hashlib.sha256(file_path.read_bytes()).hexdigest()
        source_review_hash = str(source_by_id[source_id].get("reviewed_document_sha256", "")).lower()
        if source_review_hash != actual_hash:
            blockers.append(f"{path_value}: SHA-256 do documento não corresponde ao conteúdo efetivamente revisado.")
        if actual_hash != expected_hash:
            blockers.append(f"{path_value}: SHA-256 real diverge do manifesto.")
        if actual_hash in seen_hashes:
            blockers.append(f"{path_value}: conteúdo duplicado com {seen_hashes[actual_hash]}.")
        else:
            seen_hashes[actual_hash] = path_value
        by_split[split].append(document)
        families = document.get("families")
        if not isinstance(families, dict):
            blockers.append(f"{path_value}: metadados de famílias ausentes.")
        else:
            for family_key in ("origin", "authorship", "task", "structure"):
                family_value = str(families.get(family_key, "")).strip()
                if not family_value:
                    blockers.append(f"{path_value}: família {family_key} ausente.")
                elif family_key != "task":
                    # Task is a category/stratification label; the same task may
                    # legitimately occur in all partitions. It is not identity.
                    family_splits[f"{family_key}:{family_value}"].add(split)
            if str(document.get("content_family", "")) == "literature":
                author = str(document.get("author", "")).strip()
                if author:
                    family_splits[f"literary-author:{author.casefold()}"].add(split)
                genre = str(document.get("genre", "")).strip().casefold()
                if not genre:
                    blockers.append(f"{path_value}: gênero literário ausente; não classificar por suposição.")
                elif split == "train":
                    train_genres[genre] += int(document.get("characters", 0) or 0)

    unused_sources = set(source_by_id) - referenced_sources
    if unused_sources:
        blockers.append("Fontes sem documento associado: " + ", ".join(sorted(unused_sources)) + ".")
    for family, splits in family_splits.items():
        if len(splits) > 1:
            blockers.append(f"Família atravessa partições: {family} -> {sorted(splits)}.")
    if any(not by_split[name] for name in split_names):
        blockers.append("Treino, validação e teste precisam conter documentos.")

    tokenizer = token_budget.get("tokenizer", {})
    if tokenizer.get("type") != "byte-bpe-v2" or tokenizer.get("vocab_size") != 2048 or tokenizer.get("eos_token_id") != 2047:
        blockers.append("Tokenizador precisa ser byte-BPE v2, vocabulário 2048, EOS 2047.")

    splits_budget = token_budget.get("splits", {})
    train_budget = splits_budget.get("train", {})
    train_tokens = train_budget.get("tokens_including_eos")
    parameter_count = token_budget.get("parameter_count_reference")
    if not isinstance(train_tokens, int) or not isinstance(parameter_count, int) or parameter_count <= 0:
        blockers.append("Orçamento BPE sem contagem inteira de tokens ou parâmetros.")
        train_tokens = 0
        parameter_count = 0
    required_tokens = math.ceil(parameter_count * min_tokens_per_parameter)
    tokens_per_parameter = train_tokens / parameter_count if parameter_count else 0.0
    if train_tokens < required_tokens:
        blockers.append(
            f"Escala insuficiente: {train_tokens} tokens / {parameter_count} parâmetros "
            f"({tokens_per_parameter:.6f}); mínimo {min_tokens_per_parameter:.1f}."
        )

    token_documents = token_budget.get("documents")
    if not isinstance(token_documents, list):
        blockers.append("Orçamento BPE sem lista de documentos.")
        token_documents = []
    token_by_path = {str(item.get("path", "")): item for item in token_documents if isinstance(item, dict)}
    if len(token_by_path) != len(token_documents) or set(token_by_path) != seen_paths:
        blockers.append("Lista de documentos do orçamento BPE não corresponde ao manifesto.")
    else:
        token_sum_by_split = {name: 0 for name in split_names}
        for document in documents:
            path_value = str(document.get("path", ""))
            budget_doc = token_by_path[path_value]
            if budget_doc.get("sha256") != document.get("sha256"):
                blockers.append(f"{path_value}: hash do orçamento BPE diverge do manifesto.")
            if budget_doc.get("act_split") != document.get("split"):
                blockers.append(f"{path_value}: split do orçamento BPE diverge do manifesto.")
            count = budget_doc.get("tokens_including_eos")
            if not isinstance(count, int) or isinstance(count, bool) or count < 1:
                blockers.append(f"{path_value}: contagem BPE por documento inválida.")
            else:
                token_sum_by_split[document.get("split", "")] += count
        for split_name in split_names:
            expected = splits_budget.get(split_name, {}).get("tokens_including_eos")
            if not isinstance(expected, int) or isinstance(expected, bool):
                blockers.append(f"token-budget sem tokens_including_eos inteiro para {split_name}.")
            elif token_sum_by_split[split_name] != expected:
                blockers.append(
                    f"Soma BPE de {split_name} ({token_sum_by_split[split_name]}) "
                    f"não confere com token-budget ({expected})."
                )

    literary_train: Counter[str] = Counter()
    validation_authors: set[str] = set()
    test_authors: set[str] = set()
    train_authors: set[str] = set()
    literary_total = 0
    for split, items in by_split.items():
        for document in items:
            if str(document.get("content_family", "")) != "literature":
                continue
            author = str(document.get("author", "")).strip()
            characters = document.get("characters")
            if not author or not isinstance(characters, int) or characters <= 0:
                blockers.append(f"{document.get('path')}: literatura sem autor/caracteres válidos.")
                continue
            if split == "train":
                train_authors.add(author)
                literary_train[author] += characters
                literary_total += characters
            elif split == "validation":
                validation_authors.add(author)
            elif split == "test":
                test_authors.add(author)
    dominant_share = max(literary_train.values(), default=0) / literary_total if literary_total else 1.0
    unseen_validation = sorted(validation_authors - train_authors)
    unseen_test = sorted(test_authors - train_authors)
    if len(train_authors) < min_train_authors:
        blockers.append(f"Autores literários distintos no treino: {len(train_authors)}; mínimo {min_train_authors}.")
    if len(train_genres) < min_train_genres:
        blockers.append(f"Gêneros literários distintos no treino: {len(train_genres)}; mínimo {min_train_genres}.")
    if dominant_share > max_dominant_author_share:
        blockers.append(f"Concentração do autor dominante: {dominant_share:.6f}; máximo {max_dominant_author_share:.2f}.")
    if not unseen_validation:
        blockers.append("Validation não contém autoria literária inédita em relação ao treino.")
    if not unseen_test:
        blockers.append("Test não contém autoria literária inédita em relação ao treino.")

    summary = {
        "documents": len(documents),
        "sources": len(sources),
        "train_documents": len(by_split["train"]),
        "validation_documents": len(by_split["validation"]),
        "test_documents": len(by_split["test"]),
        "train_tokens": train_tokens,
        "parameter_count": parameter_count,
        "required_train_tokens": required_tokens,
        "tokens_per_parameter": round(tokens_per_parameter, 6),
        "train_literary_authors": sorted(train_authors),
        "train_literary_author_count": len(train_authors),
        "train_literary_genres": dict(train_genres.most_common()),
        "train_literary_genre_count": len(train_genres),
        "dominant_literary_author_share": round(dominant_share, 6),
        "validation_unseen_authors": unseen_validation,
        "test_unseen_authors": unseen_test,
        "unique_document_hashes": len(seen_hashes),
    }
    return {
        "schema_version": 1,
        "status": "passed" if not blockers else "blocked",
        "blockers": blockers,
        "summary": summary,
        "training_started": False,
        "sft_started": False,
        "checkpoint_modified": False,
        "publication_approved": False,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data-dir", required=True)
    parser.add_argument("--manifest", required=True)
    parser.add_argument("--token-budget", required=True)
    parser.add_argument("--report", default=None)
    parser.add_argument("--min-tokens-per-parameter", type=float, default=20.0)
    parser.add_argument("--min-train-authors", type=int, default=4)
    parser.add_argument("--max-dominant-author-share", type=float, default=0.50)
    parser.add_argument("--min-train-genres", type=int, default=3)
    args = parser.parse_args()
    try:
        report = audit_preflight(
            args.data_dir, args.manifest, args.token_budget,
            min_tokens_per_parameter=args.min_tokens_per_parameter,
            min_train_authors=args.min_train_authors,
            max_dominant_author_share=args.max_dominant_author_share,
            min_train_genres=args.min_train_genres,
        )
    except (OSError, json.JSONDecodeError, ValueError) as exc:
        print(json.dumps({"status": "invalid", "error": str(exc)}, ensure_ascii=False, indent=2), file=sys.stderr)
        raise SystemExit(2) from exc
    rendered = json.dumps(report, ensure_ascii=False, indent=2)
    if args.report:
        Path(args.report).parent.mkdir(parents=True, exist_ok=True)
        Path(args.report).write_text(rendered + "\n", encoding="utf-8")
    print(rendered)
    raise SystemExit(0 if report["status"] == "passed" else 1)


if __name__ == "__main__":
    main()
