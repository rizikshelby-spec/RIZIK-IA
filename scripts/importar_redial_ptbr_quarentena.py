#!/usr/bin/env python3
"""Importa o ReDial PT-BR apenas para auditoria/quarentena; nunca inicia treino."""
from __future__ import annotations

import argparse
import hashlib
import json
import re
from collections import Counter
from pathlib import Path
from typing import Any

from huggingface_hub import hf_hub_download
import pyarrow.parquet as pq

REPO_ID = "matheusrdgsf/re_dial_ptbr"
REVISION = "861018ea23160fa6669070795c7bb822fd877a18"
FILES = {
    "train": {
        "path": "data/train-00000-of-00001-da780ec4cfe90677.parquet",
        "sha256": "f3c833394820cfeed034663cde47afcc4aae2cce1049ddb292ec5da571d5caa2",
    },
    "test": {
        "path": "data/test-00000-of-00001-4ca72be3c192f8f3.parquet",
        "sha256": "b9a63db7c8d339b07aaf0ee4c3b56cb165546bcfeab455768338b6ea1142f1e9",
    },
}
SOURCE_ID = "REDIAL-PTBR-MARITALK-DERIVATIVE"
REQUIRED_COLUMNS = {
    "conversationId",
    "initiatorWorkerId",
    "respondentWorkerId",
    "messages",
    "messages_translated",
}

PII_PATTERNS = {
    "email": re.compile(r"(?i)\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b"),
    "cpf": re.compile(r"(?<!\d)\d{3}\.?\d{3}\.?\d{3}-?\d{2}(?!\d)"),
    "phone": re.compile(r"(?<!\d)(?:\+?55\s*)?(?:\(?\d{2}\)?\s*)?9?\d{4}[-\s]?\d{4}(?!\d)"),
}


def sha256_file(path: str | Path) -> str:
    digest = hashlib.sha256()
    with Path(path).open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def _json_value(value: Any, field: str) -> Any:
    if isinstance(value, str):
        try:
            return json.loads(value)
        except json.JSONDecodeError as exc:
            raise ValueError(f"Campo {field} contém JSON inválido.") from exc
    return value


def _worker_key(value: Any) -> str:
    if value is None:
        return ""
    return str(value).strip()


def _parse_turns(value: Any, field: str) -> list[dict[str, str]]:
    value = _json_value(value, field)
    if not isinstance(value, list) or not value:
        raise ValueError(f"Campo {field} precisa ser uma lista de turnos.")
    turns: list[dict[str, str]] = []
    for index, item in enumerate(value):
        if not isinstance(item, dict):
            raise ValueError(f"Turno {index} em {field} não é um objeto.")
        sender = _worker_key(item.get("senderWorkerId", item.get("sender_worker_id")))
        text = item.get("text")
        if not sender or not isinstance(text, str) or not text.strip():
            raise ValueError(f"Turno {index} em {field} não tem autor/texto válido.")
        turns.append({"sender": sender, "text": text.strip()})
    return turns


def _role_for_sender(sender: str, initiator: str, respondent: str) -> str:
    if sender == initiator:
        return "user"
    if sender == respondent:
        return "assistant"
    raise ValueError("Turno atribuído a participante que não consta no diálogo.")


def _map_roles(
    turns: list[dict[str, str]], initiator: str, respondent: str
) -> list[dict[str, str]]:
    result = []
    for turn in turns:
        result.append({
            "role": _role_for_sender(turn["sender"], initiator, respondent),
            "content": turn["text"],
        })
    return result


def _group_consecutive_speakers(messages: list[dict[str, str]]) -> list[dict[str, str]]:
    """Junta mensagens adjacentes do mesmo participante em um único turno."""
    grouped: list[dict[str, str]] = []
    for item in messages:
        if grouped and grouped[-1]["role"] == item["role"]:
            grouped[-1]["content"] += "\n" + item["content"]
        else:
            grouped.append({"role": item["role"], "content": item["content"]})
    return grouped


def _pii_categories(messages: list[dict[str, str]]) -> list[str]:
    found = set()
    for message in messages:
        text = message["content"]
        for category, pattern in PII_PATTERNS.items():
            if pattern.search(text):
                found.add(category)
    return sorted(found)


def _validate_dialogue_participants(messages: list[dict[str, str]]) -> bool:
    # A quarantine import must preserve transcript order. Do not require the
    # seeker to speak first or the recommender to speak last; both patterns
    # occur in valid human-human sessions. Both participants must be present,
    # and adjacent messages must already be grouped into a single turn.
    if len(messages) < 2:
        return False
    if {item["role"] for item in messages} != {"user", "assistant"}:
        return False
    return all(
        messages[index]["role"] != messages[index - 1]["role"]
        for index in range(1, len(messages))
    )


def build_record(row: dict[str, Any], split: str) -> tuple[dict[str, Any] | None, str | None]:
    conversation_id = _worker_key(row.get("conversationId", row.get("conversation_id")))
    initiator = _worker_key(row.get("initiatorWorkerId", row.get("initiator_worker_id")))
    respondent = _worker_key(row.get("respondentWorkerId", row.get("respondent_worker_id")))
    if not conversation_id or not initiator or not respondent or initiator == respondent:
        return None, "invalid_participant_metadata"

    try:
        original_turns = _parse_turns(row.get("messages"), "messages")
        translated_turns = _parse_turns(row.get("messages_translated"), "messages_translated")
        original = _group_consecutive_speakers(
            _map_roles(original_turns, initiator, respondent)
        )
        translated = _group_consecutive_speakers(
            _map_roles(translated_turns, initiator, respondent)
        )
    except ValueError:
        return None, "invalid_or_incomplete_turns"

    if len(original) != len(translated):
        return None, "translation_turn_count_mismatch"
    if [item["role"] for item in original] != [item["role"] for item in translated]:
        return None, "translation_speaker_alignment_mismatch"
    if not _validate_dialogue_participants(original) or not _validate_dialogue_participants(translated):
        return None, "missing_one_participant_or_unmerged_turns"

    pii = sorted(set(_pii_categories(original)) | set(_pii_categories(translated)))
    if pii:
        return None, "possible_pii:" + ",".join(pii)

    # Worker IDs are intentionally discarded after in-memory split checks.
    # The conversation ID is a source-record identifier, not a participant ID.
    return {
        "source_id": SOURCE_ID,
        "source_record_id": f"redial:{split}:{conversation_id}",
        "official_split": split,
        "original_language": "en",
        "target_language": "pt-BR",
        "translation_method": "machine_translation_reported_as_MariTalk_API",
        "messages_original": original,
        "messages_ptbr": translated,
        "turn_count": len(original),
        "review_status": "quarantine_machine_translation_not_human_reviewed",
        "training_permission": False,
        "commercial_use_allowed": False,
        "legal_reviewed": False,
    }, None


def load_split(path: Path, split: str) -> tuple[list[dict[str, Any]], set[str], Counter]:
    table = pq.read_table(path)
    missing = REQUIRED_COLUMNS - set(table.column_names)
    if missing:
        raise ValueError(f"Parquet {split} sem colunas obrigatórias: {sorted(missing)}")
    rows = table.to_pylist()
    exported = []
    workers: set[str] = set()
    rejected: Counter = Counter()

    for row in rows:
        # IDs are read only in memory for train/test leakage auditing.
        initiator = _worker_key(row.get("initiatorWorkerId"))
        respondent = _worker_key(row.get("respondentWorkerId"))
        if initiator:
            workers.add(initiator)
        if respondent:
            workers.add(respondent)
        record, reason = build_record(row, split)
        if record is None:
            rejected[reason or "unknown_rejection"] += 1
        else:
            exported.append(record)
    return exported, workers, rejected


def prepare(output_dir: str | Path, cache_dir: str | Path | None = None) -> dict[str, Any]:
    output = Path(output_dir)
    cache = Path(cache_dir) if cache_dir else output / "_download_cache"
    cache.mkdir(parents=True, exist_ok=True)
    output.mkdir(parents=True, exist_ok=True)

    downloaded: dict[str, Path] = {}
    checksums: dict[str, str] = {}
    for split, info in FILES.items():
        path = Path(hf_hub_download(
            repo_id=REPO_ID,
            repo_type="dataset",
            filename=info["path"],
            revision=REVISION,
            cache_dir=str(cache),
        ))
        actual = sha256_file(path)
        if actual != info["sha256"]:
            raise ValueError(
                f"SHA-256 divergente no arquivo {split}: esperado {info['sha256']}, recebido {actual}."
            )
        downloaded[split] = path
        checksums[split] = actual

    train_rows, train_workers, train_rejected = load_split(downloaded["train"], "train")
    test_rows, test_workers, test_rejected = load_split(downloaded["test"], "test")
    overlap = train_workers & test_workers
    if overlap:
        raise ValueError(
            f"Separação oficial contaminada: {len(overlap)} participantes aparecem em treino e teste."
        )

    unique = set()
    deduplicated = []
    for row in train_rows + test_rows:
        key = tuple((m["role"], m["content"]) for m in row["messages_ptbr"])
        if key in unique:
            continue
        unique.add(key)
        deduplicated.append(row)

    for split in ("train", "test"):
        split_rows = [row for row in deduplicated if row["official_split"] == split]
        path = output / f"{split}_quarentena.jsonl"
        path.write_text(
            "".join(json.dumps(row, ensure_ascii=False, sort_keys=True) + "\n" for row in split_rows),
            encoding="utf-8",
        )

    report = {
        "schema_version": 1,
        "source_id": SOURCE_ID,
        "status": "quarantine_only",
        "source_repository": REPO_ID,
        "source_revision": REVISION,
        "file_sha256": checksums,
        "train_source_rows": pq.read_metadata(downloaded["train"]).num_rows,
        "test_source_rows": pq.read_metadata(downloaded["test"]).num_rows,
        "train_conversations_exported": sum(row["official_split"] == "train" for row in deduplicated),
        "test_conversations_exported": sum(row["official_split"] == "test" for row in deduplicated),
        "train_distinct_participants": len(train_workers),
        "test_distinct_participants": len(test_workers),
        "train_test_worker_overlap": 0,
        "pii_or_format_rejections_train": dict(sorted(train_rejected.items())),
        "pii_or_format_rejections_test": dict(sorted(test_rejected.items())),
        "deduplicated_records": len(train_rows) + len(test_rows) - len(deduplicated),
        "worker_ids_exported": False,
        "conversation_texts_are_machine_translated": True,
        "human_translation_review_completed": False,
        "derivative_rights_verified": False,
        "training_permission": False,
        "commercial_use_allowed": False,
        "legal_reviewed": False,
        "training_started": False,
        "sft_ready": False,
        "quality_approval": False,
        "publication_approval": False,
        "blocked_reasons": [
            "A tradução PT-BR é informada como automática e ainda não passou por revisão linguística humana independente.",
            "A licença MIT declarada pelo derivado, a licença CC BY 4.0 upstream e os termos do provedor de tradução precisam de revisão jurídica conjunta.",
            "Os registros pertencem ao domínio estreito de recomendação de filmes e não substituem conversas gerais PT-BR.",
        ],
    }
    (output / "fontes.json").write_text(
        json.dumps({
            "schema_version": 1,
            "sources": [{
                "id": SOURCE_ID,
                "title": "ReDial human-human dialogues, machine-translated to PT-BR",
                "license": "UNVERIFIED_DERIVATIVE_MIT_AND_UPSTREAM_CC_BY_4_0",
                "training_permission": False,
                "commercial_use_allowed": False,
                "legal_reviewed": False,
                "source_revision": REVISION,
                "translation_method": "MariTalk API (dataset card declaration)",
                "human_translation_review_completed": False,
            }],
        }, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    (output / "relatorio_quarentena.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    return report


def main() -> None:
    parser = argparse.ArgumentParser(description="Importa ReDial PT-BR para quarentena; não treina.")
    parser.add_argument("--output-dir", default="artifacts/redial-ptbr-quarantine")
    parser.add_argument("--cache-dir")
    args = parser.parse_args()
    report = prepare(args.output_dir, args.cache_dir)
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
