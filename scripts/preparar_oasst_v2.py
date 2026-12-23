#!/usr/bin/env python3
"""Prepara OASST PT-BR em divisões sem vazamento para pré-treino e SFT BACHGPT v2.

A divisão inicial é feita por pergunta, árvore de origem, tarefa e estrutura.
Somente a partição train alimenta o pré-treino e o SFT. Validation/test ficam
separados desde o início e nunca entram nos arquivos de treino.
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
from validar_corpus import validate_conversation_corpus, validate_text_corpus


def write_jsonl(path: Path, rows: list[dict[str, Any]]) -> str:
    path.parent.mkdir(parents=True, exist_ok=True)
    payload = "".join(
        json.dumps(row, ensure_ascii=False, sort_keys=True) + "\n"
        for row in rows
    )
    path.write_text(payload, encoding="utf-8", newline="\n")
    return hashlib.sha256(path.read_bytes()).hexdigest()


def render_conversation(row: dict[str, Any]) -> str:
    messages = row.get("messages") or [
        {"role": "user", "content": row.get("user", "")},
        {"role": "assistant", "content": row.get("assistant", "")},
    ]
    parts = []
    for item in messages:
        role = str(item.get("role", ""))
        marker = "Usuário:\n" if role == "user" else "BACH:\n"
        parts.append(marker + str(item.get("content", "")).strip() + "\n")
    return "".join(parts).strip()


def build_pretraining_documents(
    rows: list[dict[str, Any]],
    corpus_dir: Path,
    sources: list[dict[str, Any]],
    chunk_conversations: int = 30,
) -> list[dict[str, Any]]:
    if chunk_conversations < 1:
        raise ValueError("chunk_conversations precisa ser positivo.")

    by_source: dict[str, dict[str, list[dict[str, Any]]]] = {}
    for row in rows:
        source_id = str(row.get("source_id", "")).strip()
        families = row.get("families")
        family_id = str(families.get("origin", "")).strip() if isinstance(families, dict) else ""
        if not source_id:
            raise ValueError("Conversa sem source_id durante a preparação do pré-treino.")
        if not family_id:
            raise ValueError("Conversa sem families.origin durante a preparação do pré-treino.")
        by_source.setdefault(source_id, {}).setdefault(family_id, []).append(row)

    corpus_dir.mkdir(parents=True, exist_ok=True)
    for old in corpus_dir.rglob("*.txt"):
        old.unlink()

    docs: list[dict[str, Any]] = []
    for source_id in sorted(by_source):
        # Árvores de diálogo são indivisíveis: arquivos distintos nunca
        # compartilham o mesmo origin, mesmo quando uma árvore é muito longa.
        family_groups = by_source[source_id]
        chunks: list[dict[str, Any]] = []
        current_rows: list[dict[str, Any]] = []
        current_families: list[str] = []
        for family_id in sorted(family_groups):
            group = family_groups[family_id]
            if current_rows and len(current_rows) + len(group) > chunk_conversations:
                chunks.append({
                    "rows": current_rows,
                    "family_ids": current_families,
                })
                current_rows = []
                current_families = []
            current_rows.extend(group)
            current_families.append(family_id)
        if current_rows:
            chunks.append({"rows": current_rows, "family_ids": current_families})

        rendered = [
            {
                "text": "\n\n".join(render_conversation(row) for row in chunk["rows"]).strip(),
                "conversations": len(chunk["rows"]),
                "family_ids": list(chunk["family_ids"]),
            }
            for chunk in chunks
        ]
        if len(rendered) > 1 and len(rendered[-1]["text"]) < 500:
            rendered[-2]["text"] += "\n\n" + rendered[-1]["text"]
            rendered[-2]["conversations"] += rendered[-1]["conversations"]
            rendered[-2]["family_ids"].extend(rendered[-1]["family_ids"])
            rendered.pop()
        for chunk_index, item in enumerate(rendered):
            body = item["text"]
            if len(body) < 500:
                continue
            filename = f"{source_id.lower()}-{chunk_index:03d}.txt"
            path = corpus_dir / filename
            path.write_text(body + "\n", encoding="utf-8", newline="\n")
            raw = path.read_bytes()
            docs.append({
                "path": filename,
                "source_id": source_id,
                "sha256": hashlib.sha256(raw).hexdigest(),
                "characters": len(body),
                "conversations": item["conversations"],
                "family_ids": sorted(f"{source_id}:{family_id}" for family_id in item["family_ids"]),
            })

    if len(docs) < 3:
        raise ValueError(
            f"Pré-treino precisa de pelo menos 3 documentos válidos; gerados {len(docs)}."
        )
    manifest = {"schema_version": 1, "sources": sources, "documents": docs}
    (corpus_dir / "fontes.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    return docs


def prepare(
    candidate_dir: str | Path,
    output_dir: str | Path,
    seed: int = 20261221,
    chunk_conversations: int = 30,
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

    holdout_dir = output / "holdout"
    validation_hash = write_jsonl(holdout_dir / "validation.jsonl", validation_rows)
    test_hash = write_jsonl(holdout_dir / "test.jsonl", test_rows)

    corpus_dir = output / "corpus"
    documents = build_pretraining_documents(
        train_rows, corpus_dir, sources, chunk_conversations
    )
    text_validation = validate_text_corpus(corpus_dir, corpus_dir / "fontes.json")

    report = {
        "schema_version": 1,
        "status": "prepared_and_validated",
        "seed": seed,
        "input_conversations": len(rows),
        "pretrain_and_sft_train_partition": len(train_rows),
        "external_validation_holdout": len(validation_rows),
        "external_test_holdout": len(test_rows),
        "sft_dataset_sha256": sft_hash,
        "validation_holdout_sha256": validation_hash,
        "test_holdout_sha256": test_hash,
        # Separate os hashes do manifesto original e da copia exata
        # consumida por treinar_conversas/build_training_provenance.
        # O preflight precisa conferir a mesma copia que o SFT leu.
        "source_manifest_sha256": hashlib.sha256(
            source_manifest_path.read_bytes()
        ).hexdigest(),
        "sft_source_manifest_sha256": hashlib.sha256(
            (sft_dir / "fontes.json").read_bytes()
        ).hexdigest(),
        "categories_train": dict(sorted(Counter(row["category"] for row in train_rows).items())),
        "pretraining_documents": len(documents),
        "pretraining_characters": sum(item["characters"] for item in documents),
        "pretraining_corpus_validation": text_validation,
        "sft_corpus_validation": sft_validation,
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
    parser.add_argument("--chunk-conversations", type=int, default=30)
    args = parser.parse_args()
    print(json.dumps(
        prepare(args.candidate_dir, args.output_dir, args.seed, args.chunk_conversations),
        ensure_ascii=False,
        indent=2,
    ))


if __name__ == "__main__":
    main()
