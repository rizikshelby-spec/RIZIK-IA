#!/usr/bin/env python3
"""Importa caminhos humanos do OASST1 em uma área candidata, nunca no corpus ativo.

O script fixa a revisão do dataset, reconstrói árvores multi-turno e exclui
mensagens sintéticas, removidas, reprovadas ou que não sejam pt-BR.
O manifesto resultante permanece bloqueado até revisão humana de direitos.
"""
from __future__ import annotations

import argparse
import json
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any

DATASET_ID = "OpenAssistant/oasst1"
DATASET_REVISION = "fdf72ae0827c1cda404aff25b6603abec9e3399b"
SOURCE_ID = "OPENASSISTANT-OASST1-PTBR"
LANGUAGE = "pt-BR"
LICENSE = "Apache-2.0"
LICENSE_URL = "https://www.apache.org/licenses/LICENSE-2.0"
MAX_MESSAGES = 24
MAX_TEXT_CHARS = 4000

RISK_LABELS = {
    "spam", "lang_mismatch", "pii", "not_appropriate",
    "hate_speech", "sexual_content", "violence",
}


def _label_values(labels: Any) -> dict[str, float]:
    """Aceita a estrutura Arrow de labels do OASST1 e a forma em lista."""
    result: dict[str, float] = {}
    if isinstance(labels, dict):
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
    risk_keys = {"severe_toxicity", "identity_attack", "threat", "sexual_explicit"}
    for key in risk_keys:
        try:
            if float(detoxify.get(key, 0) or 0) >= 0.70:
                return True
        except (TypeError, ValueError):
            continue
    return False


def rejection_reason(row: dict[str, Any]) -> str | None:
    """Retorna o primeiro motivo de exclusão; aceita somente mensagens humanas revisadas."""
    if str(row.get("lang", "")) != LANGUAGE:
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


def validate_split_tree_isolation(train_rows, validation_rows) -> None:
    """Impede que mensagens de uma mesma árvore cruzem o split original."""
    train_ids = {
        str(row.get("message_tree_id", "")).strip()
        for row in train_rows
        if str(row.get("message_tree_id", "")).strip()
    }
    validation_ids = {
        str(row.get("message_tree_id", "")).strip()
        for row in validation_rows
        if str(row.get("message_tree_id", "")).strip()
    }
    overlap = train_ids & validation_ids
    if overlap:
        raise ValueError(
            "OASST1 separou mensagens de uma mesma árvore entre train/validation; "
            f"importação interrompida para evitar vazamento ({len(overlap)} árvores)."
        )


def build_conversations(rows, rejected: Counter | None = None) -> list[dict[str, Any]]:
    """Reconstrói cada caminho de raiz até folha; não combina respostas alternativas."""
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
                "source_id": SOURCE_ID,
                "source_record_ids": [str(item["message_id"]) for item in next_path],
                "category": "dialogo-geral-ptbr",
                "families": {
                    "origin": f"oasst1-tree:{tree_id}",
                    "authorship": f"oasst1-community-tree:{tree_id}",
                    "task": f"oasst1-dialogue-tree:{tree_id}",
                    "structure": f"oasst1-path:{leaf_id}",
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
    return {
        "schema_version": 1,
        "sources": [{
            "id": SOURCE_ID,
            "title": "OpenAssistant Conversations Dataset OASST1 — mensagens humanas pt-BR não sintéticas",
            "author": "OpenAssistant contributors (IDs individuais não são exportados)",
            "url": "https://huggingface.co/datasets/OpenAssistant/oasst1",
            "license": LICENSE,
            "license_url": LICENSE_URL,
            "access_date": "2026-12-20",
            "dataset_revision": DATASET_REVISION,
            "training_permission": False,
            "commercial_use_allowed": False,
            "legal_reviewed": False,
            "review_note": (
                "CANDIDATO EM QUARENTENA. A página do dataset declara Apache-2.0. "
                "A importação filtra pt-BR, review_result=true, deleted=false, "
                "synthetic=false e árvores ready_for_export. Ainda exige revisão humana "
                "dos termos, atribuição, conteúdo e adequação antes de qualquer treino."
            ),
            "permission_reference": (
                "https://huggingface.co/datasets/OpenAssistant/oasst1/tree/"
                + DATASET_REVISION
            ),
        }],
    }


def import_dataset(output_dir: str | Path, overwrite: bool = False) -> dict[str, Any]:
    try:
        from datasets import load_dataset
    except ImportError as exc:
        raise RuntimeError(
            "Dependência ausente. Instale requirements-corpus.txt para importar OASST1."
        ) from exc

    target = Path(output_dir)
    if target.exists() and any(target.iterdir()) and not overwrite:
        raise FileExistsError(
            f"{target} já contém arquivos. Use --overwrite para substituir o candidato."
        )

    dataset = load_dataset(DATASET_ID, revision=DATASET_REVISION)
    if "train" not in dataset or "validation" not in dataset:
        raise ValueError("OASST1 precisa disponibilizar os splits train e validation.")

    train_rows = [dict(row) for row in dataset["train"]]
    validation_rows = [dict(row) for row in dataset["validation"]]
    validate_split_tree_isolation(train_rows, validation_rows)

    rejected: Counter = Counter()
    conversations = build_conversations(train_rows + validation_rows, rejected)
    if len(conversations) < 10:
        raise ValueError(
            "Menos de 10 caminhos humanos pt-BR elegíveis após os filtros. "
            "Nenhum candidato foi gravado."
        )

    target.mkdir(parents=True, exist_ok=True)
    data_path = target / "conversas.jsonl"
    manifest_path = target / "fontes.json"
    report_path = target / "relatorio_importacao.json"

    with data_path.open("w", encoding="utf-8", newline="\n") as handle:
        for row in conversations:
            handle.write(json.dumps(row, ensure_ascii=False, sort_keys=True) + "\n")

    manifest = make_source_manifest()
    manifest_path.write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    report = {
        "schema_version": 1,
        "status": "quarantined_pending_human_review",
        "dataset_id": DATASET_ID,
        "dataset_revision": DATASET_REVISION,
        "language": LANGUAGE,
        "license_reported_by_dataset": LICENSE,
        "rows_read": len(train_rows) + len(validation_rows),
        "eligible_conversation_paths": len(conversations),
        "eligible_messages": len({
            message_id
            for row in conversations
            for message_id in row["source_record_ids"]
        }),
        "rejected_messages_by_reason": dict(sorted(rejected.items())),
        "source_record_ids_retained": False,
        "individual_user_ids_retained": False,
        "training_permission": False,
        "training_started": False,
        "next_required_action": (
            "Revisão humana dos termos/licença e inspeção amostral do corpus; "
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
        default="corpus_conversas/candidatos/oasst1_ptbr",
    )
    parser.add_argument("--overwrite", action="store_true")
    args = parser.parse_args()
    report = import_dataset(args.output_dir, overwrite=args.overwrite)
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
