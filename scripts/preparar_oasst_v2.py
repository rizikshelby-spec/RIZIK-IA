#!/usr/bin/env python3
"""Prepara exclusivamente o SFT OASST PT-BR e mantém holdouts externos.

O pré-treinamento usa fontes textuais longas e autorizadas em trilha separada.
Conversas humanas não são copiadas para o corpus de pré-treino. A divisão SFT
é feita por pergunta, origem, autoria, tarefa e estrutura.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import sys
from collections import Counter
from pathlib import Path
from typing import Any

# A execução como `python scripts/preparar_oasst_v2.py` coloca apenas
# a pasta scripts/ em sys.path[0]. Inclua a raiz do repositório para resolver
# os módulos compartilhados sem depender do diretório de execução.
REPOSITORY_ROOT = Path(__file__).resolve().parents[1]
if str(REPOSITORY_ROOT) not in sys.path:
    sys.path.insert(0, str(REPOSITORY_ROOT))

from treinar_conversas import load_conversations, split_conversations
from validar_corpus import validate_conversation_corpus
from scripts.auditar_diversidade_sft import audit_rows
from scripts.importar_oasst_ptbr import infer_category


def reclassify_categories_from_user_prompts(rows: list[dict[str, Any]]) -> dict[str, int]:
    """Recalcula apenas metadados de categoria com base nas perguntas humanas.

    O conteúdo das mensagens, source_record_ids e famílias de proveniência
    permanecem byte-equivalentes no nível do texto. Palavras da resposta BACH
    nunca influenciam a classificação temática.
    """
    original = Counter(str(row.get("category", "")) for row in rows)
    for row in rows:
        row["category"] = infer_category(row["messages"])
    return dict(sorted(original.items()))


def messages_only_sha256(rows: list[dict[str, Any]]) -> str:
    """Fingerprint do diálogo humano, independente de rótulos/campos derivados."""
    payload = "".join(
        json.dumps(row["messages"], ensure_ascii=False, sort_keys=True) + "\\n"
        for row in rows
    )
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


def dialogue_turn_depth_counts(rows: list[dict[str, Any]]) -> dict[str, int]:
    counts = Counter(
        str(sum(message["role"] == "user" for message in row["messages"]))
        for row in rows
    )
    return dict(sorted(counts.items(), key=lambda item: int(item[0])))


def write_jsonl(path: Path, rows: list[dict[str, Any]]) -> str:
    path.parent.mkdir(parents=True, exist_ok=True)
    payload = "".join(
        json.dumps(row, ensure_ascii=False, sort_keys=True) + "\n"
        for row in rows
    )
    path.write_text(payload, encoding="utf-8", newline="\n")
    return hashlib.sha256(path.read_bytes()).hexdigest()


def prepare(
    candidate_dir: str | Path,
    output_dir: str | Path,
    seed: int = 20261221,
) -> dict[str, Any]:
    candidate = Path(candidate_dir)
    output = Path(output_dir)
    source_manifest_path = candidate / "fontes.json"
    data_path = candidate / "conversas.jsonl"
    if not source_manifest_path.is_file() or not data_path.is_file():
        raise FileNotFoundError("O candidato OASST precisa conter conversas.jsonl e fontes.json.")

    source_manifest = json.loads(source_manifest_path.read_text(encoding="utf-8"))
    sources = source_manifest.get("sources")
    if not isinstance(sources, list) or len(sources) < 2:
        raise ValueError("Esperadas fontes OASST1 e OASST2 no manifesto.")
    for source in sources:
        if source.get("license") != "Apache-2.0":
            raise ValueError(f"Licença não suportada: {source.get('id')}")
        if source.get("training_permission") is not True:
            raise ValueError(f"Fonte sem permissão de treino: {source.get('id')}")
        if source.get("commercial_use_allowed") is not True:
            raise ValueError(f"Fonte sem uso comercial: {source.get('id')}")
        if source.get("legal_reviewed") is not True:
            raise ValueError(f"Fonte sem revisão de licença: {source.get('id')}")

    # load_conversations remove duplicatas exatas, valida famílias e normaliza
    # todas as mensagens antes da separação determinística.
    rows = load_conversations(data_path)
    validate_conversation_corpus(data_path, source_manifest_path)
    original_categories = reclassify_categories_from_user_prompts(rows)
    train_rows, validation_rows, test_rows = split_conversations(rows, seed)

    if not train_rows or not validation_rows or not test_rows:
        raise ValueError("A divisão independente deixou uma partição vazia.")
    if len(train_rows) + len(validation_rows) + len(test_rows) != len(rows):
        raise ValueError("A divisão independente perdeu ou duplicou conversas.")

    # A cópia SFT usa somente a partição train. O SFT ainda faz seu próprio
    # split interno por famílias, sem tocar nos holdouts externos.
    sft_dir = output / "sft"
    sft_hash = write_jsonl(sft_dir / "conversas.jsonl", train_rows)
    (sft_dir / "fontes.json").write_text(
        json.dumps(source_manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    sft_validation = validate_conversation_corpus(
        sft_dir / "conversas.jsonl", sft_dir / "fontes.json"
    )
    diversity_report = audit_rows(train_rows)
    (output / "diversity-audit.json").write_text(
        json.dumps(diversity_report, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    holdout_dir = output / "holdout"
    validation_hash = write_jsonl(holdout_dir / "validation.jsonl", validation_rows)
    test_hash = write_jsonl(holdout_dir / "test.jsonl", test_rows)

    report = {
        "schema_version": 1,
        "status": "prepared_and_validated",
        "seed": seed,
        "input_conversations": len(rows),
        "sft_train_partition": len(train_rows),
        "external_validation_holdout": len(validation_rows),
        "external_test_holdout": len(test_rows),
        "sft_dataset_sha256": sft_hash,
        "validation_holdout_sha256": validation_hash,
        "test_holdout_sha256": test_hash,
        "source_manifest_sha256": hashlib.sha256(
            source_manifest_path.read_bytes()
        ).hexdigest(),
        "categories_train": dict(sorted(Counter(row["category"] for row in train_rows).items())),
        "assistant_response_categories_train": dict(sorted(Counter(
            row["category"]
            for row in train_rows
            for message in row["messages"]
            if message["role"] == "assistant"
        ).items())),
        "original_categories_before_reclassification": original_categories,
        "category_policy": "question_only_expanded_rules_v2",
        "training_messages_sha256": messages_only_sha256(train_rows),
        "validation_messages_sha256": messages_only_sha256(validation_rows),
        "test_messages_sha256": messages_only_sha256(test_rows),
        "train_dialogue_turn_depth_counts": dialogue_turn_depth_counts(train_rows),
        "train_multiturn_conversations": sum(
            sum(message["role"] == "user" for message in row["messages"]) > 1
            for row in train_rows
        ),
        "pretraining_documents_from_dialogue_corpus": 0,
        "pretraining_source_ids": [],
        "sft_source_ids": sorted({str(row["source_id"]) for row in train_rows}),
        "training_tracks_separate": True,
        "sft_corpus_validation": sft_validation,
        "sft_diversity_status": diversity_report["status"],
        "sft_diversity_blockers": diversity_report["blockers"],
        "no_external_holdout_in_training": True,
    }
    (output / "preparacao.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    return report


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--candidate-dir", default="corpus_conversas/candidatos/openassistant_ptbr")
    parser.add_argument("--output-dir", default="artifacts/oasst-v2-training")
    parser.add_argument("--seed", type=int, default=20261221)
    args = parser.parse_args()
    print(json.dumps(
        prepare(args.candidate_dir, args.output_dir, args.seed),
        ensure_ascii=False,
        indent=2,
    ))


if __name__ == "__main__":
    main()
