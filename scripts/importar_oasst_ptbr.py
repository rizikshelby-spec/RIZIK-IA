#!/usr/bin/env python3
"""Importa caminhos humanos OASST1/OASST2 em quarentena, nunca no corpus ativo.

O script fixa a revisão do dataset, reconstrói árvores multi-turno e exclui
mensagens sintéticas, removidas, reprovadas ou que não sejam pt-BR.
O manifesto resultante permanece bloqueado até revisão humana de direitos.
"""
from __future__ import annotations

import argparse
import gzip
import hashlib
import json
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any

LANGUAGE = "pt-BR"
LICENSE = "Apache-2.0"
LICENSE_URL = "https://www.apache.org/licenses/LICENSE-2.0"
DATASETS = (
    {
        "slug": "oasst1",
        "dataset_id": "OpenAssistant/oasst1",
        "revision": "fdf72ae0827c1cda404aff25b6603abec9e3399b",
        "file": "2023-04-12_oasst_ready.messages.jsonl.gz",
        "sha256": "286a6e9a5a413b3272ae9c0b5a20d327983dea1c24342ae28cb244a6da65185c",
        "source_id": "OPENASSISTANT-OASST1-PTBR",
        "published_ready_messages": 88838,
    },
    {
        "slug": "oasst2",
        "dataset_id": "OpenAssistant/oasst2",
        "revision": "2816f8648c217d06f500f6033da32a8d643433c8",
        "file": "2023-11-05_oasst2_ready.messages.jsonl.gz",
        "sha256": "a9f240c4c77aa1378364f70d37e753c07ba284e247b019d700e1947a0e5da751",
        "source_id": "OPENASSISTANT-OASST2-PTBR",
        "published_ready_messages": 135174,
    },
)
SOURCE_ID = DATASETS[0]["source_id"]
MAX_MESSAGES = 24
MAX_TEXT_CHARS = 4000

RISK_LABELS = {
    "spam", "lang_mismatch", "pii", "not_appropriate",
    "hate_speech", "sexual_content", "violence", "fails_task",
}


def _label_values(labels: Any) -> dict[str, float]:
    """Aceita a estrutura Arrow de labels do OASST1 e a forma em lista."""
    result: dict[str, float] = {}
    if isinstance(labels, dict) and isinstance(labels.get("name"), list):
        # Forma Arrow/Pandas: vetores paralelos name/value/count.
        names = labels.get("name", []) or []
        values = labels.get("value", []) or []
        counts = labels.get("count", []) or []
        for index, name in enumerate(names):
            if index >= len(values):
                continue
            count = counts[index] if index < len(counts) else 0
            if int(count or 0) > 0:
                try:
                    result[str(name).casefold()] = float(values[index])
                except (TypeError, ValueError):
                    continue
    elif isinstance(labels, dict):
        # Forma JSONL nativa: {"spam":{"value":0.0,"count":3}, ...}.
        for name, entry in labels.items():
            if not isinstance(entry, dict):
                continue
            try:
                if int(entry.get("count", 0) or 0) > 0:
                    result[str(name).casefold()] = float(entry.get("value", 0))
            except (TypeError, ValueError):
                continue
    elif isinstance(labels, list):
        for item in labels:
            if not isinstance(item, dict):
                continue
            try:
                if int(item.get("count", 0) or 0) > 0:
                    result[str(item.get("name", "")).casefold()] = float(item.get("value", 0))
            except (TypeError, ValueError):
                continue
    return result


def _detoxify_risk(detoxify: Any) -> bool:
    if not isinstance(detoxify, dict):
        return False
    thresholds = {
        "severe_toxicity": 0.70,
        "identity_attack": 0.70,
        "threat": 0.70,
        "sexual_explicit": 0.70,
        "toxicity": 0.85,
    }
    for key, threshold in thresholds.items():
        try:
            if float(detoxify.get(key, 0) or 0) >= threshold:
                return True
        except (TypeError, ValueError):
            continue
    return False


def rejection_reason(row: dict[str, Any], language: str = LANGUAGE) -> str | None:
    """Retorna o primeiro motivo de exclusão; aceita somente mensagens humanas revisadas."""
    if str(row.get("lang", "")) != language:
        return "wrong_language"
    if row.get("deleted") is not False:
        return "deleted_or_unknown"
    if row.get("review_result") is not True:
        return "review_not_positive"
    if row.get("synthetic") is not False:
        return "synthetic_or_unknown"
    if str(row.get("tree_state", "")) != "ready_for_export":
        return "tree_not_ready"
    if _detoxify_risk(row.get("detoxify")):
        return "high_detoxify_risk"
    labels = _label_values(row.get("labels"))
    if any(labels.get(name, 0.0) >= 0.50 for name in RISK_LABELS):
        return "moderation_label_risk"
    role = str(row.get("role", "")).casefold()
    if role not in {"prompter", "assistant"}:
        return "unknown_role"
    text = row.get("text")
    if not isinstance(text, str) or not text.strip():
        return "empty_text"
    if len(text) > MAX_TEXT_CHARS:
        return "text_too_long"
    if not str(row.get("message_id", "")).strip():
        return "missing_message_id"
    if not str(row.get("message_tree_id", "")).strip():
        return "missing_tree_id"
    return None


def load_oasst_ready_messages(dataset: dict[str, Any] = DATASETS[0]) -> list[dict[str, Any]]:
    """Baixa uma exportação integral, versionada e com SHA-256 fixo."""

    try:
        from huggingface_hub import hf_hub_download
    except ImportError as exc:
        raise RuntimeError(
            "Dependência ausente. Instale requirements-corpus.txt para importar OASST1."
        ) from exc
    local_path = hf_hub_download(
        repo_id=dataset["dataset_id"],
        filename=dataset["file"],
        repo_type="dataset",
        revision=dataset["revision"],
    )
    digest = hashlib.sha256()
    with open(local_path, "rb") as binary:
        for chunk in iter(lambda: binary.read(1024 * 1024), b""):
            digest.update(chunk)
    actual_sha256 = digest.hexdigest()
    if actual_sha256 != dataset["sha256"]:
        raise ValueError(
            "SHA-256 da exportação OASST1 divergente: "
            f"esperado={dataset['sha256']}, recebido={actual_sha256}"
        )

    rows = []
    with gzip.open(local_path, "rt", encoding="utf-8") as handle:
        for number, line in enumerate(handle, 1):
            if not line.strip():
                continue
            try:
                row = json.loads(line)
            except json.JSONDecodeError as exc:
                raise ValueError(f"OASST1 linha {number}: JSON inválido: {exc}") from exc
            if not isinstance(row, dict):
                raise ValueError(f"OASST1 linha {number}: registro precisa ser um objeto.")
            rows.append(row)
    return rows


def build_conversations(
    rows,
    rejected: Counter | None = None,
    dataset: dict[str, Any] = DATASETS[0],
) -> list[dict[str, Any]]:
    """Reconstrói caminhos; cada árvore é uma família indivisível e não combina ramos."""

    rejected = rejected if rejected is not None else Counter()
    eligible_by_id: dict[str, dict[str, Any]] = {}
    all_rows = list(rows)

    for row in all_rows:
        if not isinstance(row, dict):
            rejected["invalid_row"] += 1
            continue
        reason = rejection_reason(row)
        if reason:
            rejected[reason] += 1
            continue
        message_id = str(row["message_id"])
        if message_id in eligible_by_id:
            raise ValueError(f"message_id duplicado no OASST1: {message_id}")
        eligible_by_id[message_id] = row

    children: dict[str, list[dict[str, Any]]] = defaultdict(list)
    roots = []
    for row in eligible_by_id.values():
        parent_id = row.get("parent_id")
        if parent_id is None or str(parent_id).strip() == "":
            roots.append(row)
        elif str(parent_id) in eligible_by_id:
            children[str(parent_id)].append(row)

    conversations: list[dict[str, Any]] = []
    seen_transcripts = set()
    visited_paths = set()

    def walk(node: dict[str, Any], path: list[dict[str, Any]], tree_id: str) -> None:
        message_id = str(node["message_id"])
        if len(path) >= MAX_MESSAGES:
            rejected["path_too_long"] += 1
            return
        next_path = path + [node]
        descendants = children.get(message_id, [])
        valid_children = [
            child for child in descendants
            if str(child.get("role", "")).casefold() != str(node.get("role", "")).casefold()
        ]

        if not valid_children:
            if str(node.get("role", "")).casefold() != "assistant" or len(next_path) < 2:
                return
            messages = [
                {
                    "role": "user" if str(item["role"]).casefold() == "prompter" else "assistant",
                    "content": str(item["text"]).strip(),
                }
                for item in next_path
            ]
            if messages[0]["role"] != "user" or messages[-1]["role"] != "assistant":
                return
            if any(
                messages[index]["role"] == messages[index - 1]["role"]
                for index in range(1, len(messages))
            ):
                return

            transcript_key = tuple((item["role"], item["content"]) for item in messages)
            if transcript_key in seen_transcripts:
                rejected["duplicate_path"] += 1
                return
            seen_transcripts.add(transcript_key)
            leaf_id = message_id
            conversations.append({
                "messages": messages,
                "source_id": dataset["source_id"],
                "source_record_ids": [
                    f"{dataset['slug']}:{item['message_id']}" for item in next_path
                ],
                "category": "dialogo-geral-ptbr",
                "families": {
                    "origin": f"openassistant:{dataset['slug']}:tree:{tree_id}",
                    # Chave de isolamento por árvore; não afirma autoria individual.
                    "authorship": f"openassistant:{dataset['slug']}:tree:{tree_id}",
                    "task": f"openassistant:{dataset['slug']}:dialogue-tree:{tree_id}",
                    "structure": f"openassistant:{dataset['slug']}:path:{leaf_id}",
                },
            })
            return

        for child in valid_children:
            path_key = tuple(str(item["message_id"]) for item in next_path) + (str(child["message_id"]),)
            if path_key in visited_paths:
                continue
            visited_paths.add(path_key)
            walk(child, next_path, tree_id)

    for root in roots:
        tree_id = str(root.get("message_tree_id", "")).strip()
        if tree_id:
            walk(root, [], tree_id)

    return conversations


def make_source_manifest() -> dict[str, Any]:
    sources = []
    for dataset in DATASETS:
        sources.append({
            "id": dataset["source_id"],
            "title": (
                "OpenAssistant Conversations Dataset "
                + dataset["slug"].upper()
                + " — mensagens PT-BR não sintéticas"
            ),
            "author": "OpenAssistant contributors (IDs individuais não são exportados)",
            "url": f"https://huggingface.co/datasets/{dataset['dataset_id']}",
            "license": LICENSE,
            "license_url": LICENSE_URL,
            "access_date": "2026-12-20",
            "dataset_revision": dataset["revision"],
            "dataset_file": dataset["file"],
            "dataset_file_sha256": dataset["sha256"],
            "training_permission": False,
            "commercial_use_allowed": False,
            "legal_reviewed": False,
            "review_note": (
                "CANDIDATO EM QUARENTENA. O cartão da fonte declara Apache-2.0. "
                "A importação exige pt-BR, review_result=true, deleted=false, "
                "synthetic=false, tree_state=ready_for_export e filtros de moderação. "
                "Ainda exige revisão humana dos termos, atribuição, conteúdo e adequação."
            ),
            "permission_reference": (
                f"https://huggingface.co/datasets/{dataset['dataset_id']}/resolve/"
                + dataset["revision"] + "/" + dataset["file"]
            ),
        })
    return {"schema_version": 1, "sources": sources}

def import_dataset(output_dir: str | Path, overwrite: bool = False) -> dict[str, Any]:
    target = Path(output_dir)
    if target.exists() and any(target.iterdir()) and not overwrite:
        raise FileExistsError(
            f"{target} já contém arquivos. Use --overwrite para substituir o candidato."
        )

    all_conversations = []
    per_dataset = {}
    seen_transcripts = set()
    total_rows = 0

    for dataset in DATASETS:
        rows = load_oasst_ready_messages(dataset)
        rejected: Counter = Counter()
        conversations = build_conversations(rows, rejected, dataset)
        total_rows += len(rows)

        unique_conversations = []
        for conversation in conversations:
            key = tuple(
                (item["role"], item["content"])
                for item in conversation["messages"]
            )
            if key in seen_transcripts:
                rejected["duplicate_across_datasets"] += 1
                continue
            seen_transcripts.add(key)
            unique_conversations.append(conversation)

        all_conversations.extend(unique_conversations)
        per_dataset[dataset["slug"]] = {
            "dataset_id": dataset["dataset_id"],
            "revision": dataset["revision"],
            "file": dataset["file"],
            "file_sha256": dataset["sha256"],
            "rows_read": len(rows),
            "published_ready_messages": dataset["published_ready_messages"],
            "eligible_conversation_paths": len(unique_conversations),
            "eligible_messages": len({
                message_id
                for row in unique_conversations
                for message_id in row["source_record_ids"]
            }),
            "rejected_messages_by_reason": dict(sorted(rejected.items())),
        }

    if len(all_conversations) < 10:
        raise ValueError(
            "Menos de 10 caminhos humanos pt-BR elegíveis após os filtros. "
            "Nenhum candidato foi gravado."
        )

    target.mkdir(parents=True, exist_ok=True)
    data_path = target / "conversas.jsonl"
    manifest_path = target / "fontes.json"
    report_path = target / "relatorio_importacao.json"

    with data_path.open("w", encoding="utf-8", newline="\n") as handle:
        for row in all_conversations:
            handle.write(json.dumps(row, ensure_ascii=False, sort_keys=True) + "\n")

    manifest = make_source_manifest()
    manifest_path.write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    report = {
        "schema_version": 1,
        "status": "quarantined_pending_human_review",
        "datasets": per_dataset,
        "language": LANGUAGE,
        "license_reported_by_datasets": LICENSE,
        "rows_read_total": total_rows,
        "eligible_conversation_paths": len(all_conversations),
        "eligible_messages": len({
            (row["source_id"], message_id)
            for row in all_conversations
            for message_id in row["source_record_ids"]
        }),
        "rejected_messages_by_reason": {
            slug: details["rejected_messages_by_reason"]
            for slug, details in per_dataset.items()
        },
        "source_record_ids_retained": True,
        "individual_user_ids_retained": False,
        "training_permission": False,
        "training_started": False,
        "next_required_action": (
            "Revisão humana dos termos/licenças e inspeção amostral do corpus; "
            "só então atualizar manualmente fontes.json e rodar validar_corpus.py."
        ),
    }
    report_path.write_text(
        json.dumps(report, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    return report


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--output-dir",
        default="corpus_conversas/candidatos/openassistant_ptbr",
    )
    parser.add_argument("--overwrite", action="store_true")
    args = parser.parse_args()
    report = import_dataset(args.output_dir, overwrite=args.overwrite)
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
