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
import unicodedata
from collections import Counter
from pathlib import Path
from typing import Any

# A execução como `python scripts/preparar_oasst_v2.py` coloca apenas
# a pasta scripts/ em sys.path[0]. Inclua a raiz do repositório para resolver
# os módulos compartilhados sem depender do diretório de execução.
REPOSITORY_ROOT = Path(__file__).resolve().parents[1]
if str(REPOSITORY_ROOT) not in sys.path:
    sys.path.insert(0, str(REPOSITORY_ROOT))

from treinar_conversas import MIN_EXTERNAL_HOLDOUT_EXAMPLES, build_training_provenance, load_conversations, split_conversations
from validar_corpus import audit_conversation_corpus, validate_conversation_corpus
from scripts.importar_oasst_ptbr import infer_category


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



def normalize_pair_text(value: str) -> str:
    return " ".join(unicodedata.normalize("NFKC", str(value)).casefold().split())


def build_preference_sft_examples(
    candidate_dir: Path,
    source_manifest: list[dict[str, Any]],
    existing_rows: list[dict[str, Any]],
) -> tuple[list[dict[str, Any]], dict[str, int]]:
    """Converte somente respostas rank-0 humanas em exemplos SFT, nunca as rejeitadas."""
    preference_path = candidate_dir / "preferencias.jsonl"
    report_path = candidate_dir / "relatorio_importacao.json"
    stats = {
        "preference_pairs_seen": 0,
        "preference_human_rank_pairs": 0,
        "preference_examples_added": 0,
        "preference_examples_deduplicated": 0,
        "preference_examples_rejected": 0,
    }
    if not preference_path.is_file():
        return [], stats
    if not report_path.is_file():
        raise ValueError("Preferências encontradas sem relatório de importação verificável.")

    import_report = json.loads(report_path.read_text(encoding="utf-8"))
    expected_hash = str(import_report.get("preferences_sha256", "")).strip()
    actual_hash = hashlib.sha256(preference_path.read_bytes()).hexdigest()
    if not expected_hash or expected_hash != actual_hash:
        raise ValueError("SHA-256 de preferencias.jsonl não confere com o relatório de importação.")
    expected_conversations = str(import_report.get("conversations_sha256", "")).strip()
    actual_conversations = hashlib.sha256((candidate_dir / "conversas.jsonl").read_bytes()).hexdigest()
    if not expected_conversations or expected_conversations != actual_conversations:
        raise ValueError("SHA-256 de conversas.jsonl não confere com o relatório de importação.")
    expected_manifest = str(import_report.get("source_manifest_sha256", "")).strip()
    actual_manifest = hashlib.sha256((candidate_dir / "fontes.json").read_bytes()).hexdigest()
    if not expected_manifest or expected_manifest != actual_manifest:
        raise ValueError("SHA-256 de fontes.json não confere com o relatório de importação.")
    if import_report.get("training_permission") is not True or import_report.get("commercial_use_allowed") is not True:
        raise ValueError("O relatório OASST não autoriza treinamento/comercial para este candidato.")

    allowed_sources = {
        str(source.get("id", "")).strip()
        for source in source_manifest
        if source.get("license") == "Apache-2.0"
        and source.get("training_permission") is True
        and source.get("commercial_use_allowed") is True
        and source.get("legal_reviewed") is True
    }
    existing_pairs = set()
    for row in existing_rows:
        messages = row.get("messages", [])
        for left, right in zip(messages, messages[1:]):
            if left.get("role") == "user" and right.get("role") == "assistant":
                existing_pairs.add((
                    normalize_pair_text(left.get("content", "")),
                    normalize_pair_text(right.get("content", "")),
                ))

    rows = []
    seen_pairs = set(existing_pairs)
    with preference_path.open("r", encoding="utf-8") as handle:
        for line_number, line in enumerate(handle, 1):
            if not line.strip():
                continue
            stats["preference_pairs_seen"] += 1
            try:
                pair = json.loads(line)
            except json.JSONDecodeError as exc:
                raise ValueError(f"Preferências linha {line_number}: JSON inválido.") from exc
            if not isinstance(pair, dict):
                stats["preference_examples_rejected"] += 1
                continue
            if pair.get("preference_signal") != "human_rank":
                stats["preference_examples_rejected"] += 1
                continue
            stats["preference_human_rank_pairs"] += 1
            try:
                chosen_rank = float(pair.get("chosen_value"))
                rejected_rank = float(pair.get("rejected_value"))
            except (TypeError, ValueError):
                stats["preference_examples_rejected"] += 1
                continue
            if chosen_rank != 0.0 or rejected_rank <= chosen_rank:
                stats["preference_examples_rejected"] += 1
                continue
            source_id = str(pair.get("source_id", "")).strip()
            prompt = str(pair.get("prompt", "")).strip()
            chosen = str(pair.get("chosen", "")).strip()
            families = pair.get("families")
            ids = pair.get("source_record_ids")
            if (
                source_id not in allowed_sources or not prompt or not chosen
                or not isinstance(families, dict)
                or any(not isinstance(families.get(key), str) or not families[key].strip()
                       for key in ("origin", "authorship", "task", "structure"))
                or not isinstance(ids, list) or len(ids) < 3
                or any(not isinstance(value, str) or not value.strip() for value in ids)
            ):
                stats["preference_examples_rejected"] += 1
                continue
            key = (normalize_pair_text(prompt), normalize_pair_text(chosen))
            if key in seen_pairs:
                stats["preference_examples_deduplicated"] += 1
                continue
            seen_pairs.add(key)
            messages = [
                {"role": "user", "content": prompt},
                {"role": "assistant", "content": chosen},
            ]
            rows.append({
                "messages": messages,
                "source_id": source_id,
                "category": infer_category(messages),
                "families": {
                    key: str(families[key]).strip()
                    for key in ("origin", "authorship", "task", "structure")
                },
                "source_record_ids": list(ids[:2]),  # somente prompt e resposta escolhida entram no SFT

                "training_signal": "human_rank_0",
            })
    stats["preference_examples_added"] = len(rows)
    return rows, stats


def prepare(
    candidate_dir: str | Path,
    output_dir: str | Path,
    seed: int = 20261221,
    chunk_conversations: int = 30,
) -> dict[str, Any]:
    candidate = Path(candidate_dir)
    output = Path(output_dir)
    if (output / "sft").exists() or (output / "holdout").exists():
        raise FileExistsError(
            f"{output} já contém SFT/holdout; use um diretório novo para evitar reutilizar splits antigos."
        )
    source_manifest_path = candidate / "fontes.json"
    data_path = candidate / "conversas.jsonl"
    if not source_manifest_path.is_file() or not data_path.is_file():
        raise FileNotFoundError("O candidato OASST precisa conter conversas.jsonl e fontes.json.")

    source_manifest = json.loads(source_manifest_path.read_text(encoding="utf-8"))
    sources = source_manifest.get("sources")
    if not isinstance(sources, list) or len(sources) < 2:
        raise ValueError("Esperadas fontes OASST1 e OASST2 no manifesto.")
    source_blockers = []
    for source in sources:
        if source.get("license") != "Apache-2.0":
            source_blockers.append(
                f"Licença não suportada para {source.get('id')}: {source.get('license')!r}."
            )

    # Autorização do proprietário e licença declarada não liberam treinamento
    # enquanto faltarem as três revisões humanas independentes do arquivo exato.
    # O bloqueio é registrado como resultado válido do preflight: não se cria
    # SFT/holdout e a CI pode confirmar a decisão sem alterar permissões.
    try:
        build_training_provenance(data_path)
    except ValueError as exc:
        source_blockers.append(str(exc))

    if source_blockers:
        output.mkdir(parents=True, exist_ok=True)
        input_conversations = sum(
            1 for line in data_path.read_text(encoding="utf-8").splitlines()
            if line.strip()
        )
        report = {
            "schema_version": 1,
            "status": "blocked_source_rights_review_pending",
            "seed": seed,
            "base_conversations": input_conversations,
            "input_conversations": input_conversations,
            "preference_examples_added_to_candidate": 0,
            "preference_data": {
                "preference_pairs_seen": 0,
                "preference_human_rank_pairs": 0,
                "preference_examples_added": 0,
                "preference_examples_deduplicated": 0,
                "preference_examples_rejected": 0,
            },
            "training_blockers": list(dict.fromkeys(source_blockers)),
            "source_manifest_sha256": hashlib.sha256(
                source_manifest_path.read_bytes()
            ).hexdigest(),
            "base_dataset_sha256": hashlib.sha256(data_path.read_bytes()).hexdigest(),
            "no_external_holdout_in_training": True,
            "preference_holdouts_split_with_conversations": False,
            "pretraining_status": "blocked_same_oasst_source_reserved_for_sft_only",
            "pretraining_documents": 0,
            "sft_started": False,
            "training_started": False,
            "checkpoints_modified": False,
            "next_required_action": (
                "Obter três revisões humanas independentes, distintas e aprovadas "
                "para cada arquivo-fonte exato, vinculadas ao SHA-256, antes de "
                "qualquer SFT. Não marcar permissões como true automaticamente."
            ),
        }
        (output / "preparacao.json").write_text(
            json.dumps(report, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )
        return report

    # A base humana e o arquivo de preferências possuem hashes imutáveis.
    # Respostas rank-0 entram como exemplos SFT somente depois de dedupe e
    # validação de autoria/origem; nenhum texto rejeitado é copiado.
    base_rows = load_conversations(data_path)
    preference_rows, preference_stats = build_preference_sft_examples(
        candidate, sources, base_rows
    )
    merged_path = output / "_input" / "conversas-unificadas.jsonl"
    write_jsonl(merged_path, base_rows + preference_rows)
    rows = load_conversations(merged_path)
    merged_audit = audit_conversation_corpus(merged_path, source_manifest_path)
    if merged_path.exists():
        merged_path.unlink()
        merged_path.parent.rmdir()

    unselected_reconstruction_rows = [
        row for row in rows
        if str(row.get("families", {}).get("authorship", "")).startswith(
            "openassistant:unselected-tree:"
        )
    ]
    family_counts = {
        field: len({
            str(row["families"][field]).strip()
            for row in rows
            if field != "authorship"
            or not str(row["families"][field]).startswith("openassistant:unselected-tree:")
        })
        for field in ("origin", "authorship", "task", "structure")
    }
    blockers = list(merged_audit.get("training_blockers", []))
    if unselected_reconstruction_rows:
        blockers.append(
            f"{len(unselected_reconstruction_rows)} conversas usam rótulos temporários "
            "de reconstrução, sem autoria de resposta selecionada; não podem ser "
            "contadas como grupos independentes nem usadas no SFT."
        )
    blockers.extend(
        f"Famílias independentes insuficientes em {field}: {count}; mínimo operacional 3."
        for field, count in family_counts.items()
        if count < 3
    )
    if blockers:
        output.mkdir(parents=True, exist_ok=True)
        report = {
            "schema_version": 1,
            "status": "blocked_insufficient_author_clusters",
            "seed": seed,
            "base_conversations": len(base_rows),
            "preference_examples_added_to_candidate": len(preference_rows),
            "input_conversations": len(rows),
            "preference_data": preference_stats,
            "independent_family_counts": family_counts,
            "unselected_reconstruction_rows": len(unselected_reconstruction_rows),
            "training_blockers": list(dict.fromkeys(blockers)),
            "source_manifest_sha256": hashlib.sha256(source_manifest_path.read_bytes()).hexdigest(),
            "base_dataset_sha256": hashlib.sha256(data_path.read_bytes()).hexdigest(),
            "no_external_holdout_in_training": True,
            "preference_holdouts_split_with_conversations": False,
            "pretraining_status": "blocked_same_oasst_source_reserved_for_sft_only",
            "pretraining_documents": 0,
            "sft_started": False,
            "training_started": False,
            "checkpoints_modified": False,
            "next_required_action": (
                "Resolver a proveniência dos alvos reconstruídos e revisar a "
                "distribuição agregada de autores assistentes. Rótulos temporários "
                "não são autoria independente; não inventar splits nem descartar "
                "autores automaticamente. Só iniciar SFT após revisão humana e "
                "três ou mais famílias independentes por dimensão."
            ),
        }
        (output / "preparacao.json").write_text(
            json.dumps(report, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )
        return report

    # O preflight estrutural só passa após a auditoria de direitos e de
    # metadados; então o splitter comprova que os componentes não se cruzam.
    merged_for_validation = output / "_input" / "conversas-unificadas.jsonl"
    write_jsonl(merged_for_validation, rows)
    validate_conversation_corpus(merged_for_validation, source_manifest_path)
    merged_for_validation.unlink()
    merged_for_validation.parent.rmdir()
    try:
        train_rows, validation_rows, test_rows = split_conversations(rows, seed)
    except ValueError as exc:
        message = str(exc)
        if message.startswith("Holdouts externos bloqueados"):
            blocked_status = "blocked_external_holdout_too_small"
        elif message.startswith("Treino bloqueado"):
            blocked_status = "blocked_train_partition_not_viable"
        else:
            blocked_status = "blocked_insufficient_author_clusters"
        output.mkdir(parents=True, exist_ok=True)
        report = {
            "schema_version": 1,
            "status": blocked_status,
            "seed": seed,
            "base_conversations": len(base_rows),
            "preference_examples_added_to_candidate": len(preference_rows),
            "input_conversations": len(rows),
            "preference_data": preference_stats,
            "independent_family_counts": family_counts,
            "training_blockers": [message],
            "source_manifest_sha256": hashlib.sha256(source_manifest_path.read_bytes()).hexdigest(),
            "base_dataset_sha256": hashlib.sha256(data_path.read_bytes()).hexdigest(),
            "no_external_holdout_in_training": True,
            "preference_holdouts_split_with_conversations": False,
            "pretraining_status": "blocked_same_oasst_source_reserved_for_sft_only",
            "pretraining_documents": 0,
            "sft_started": False,
            "training_started": False,
            "checkpoints_modified": False,
            "next_required_action": "Obter grupos de autoria/tarefa/estrutura independentes antes de qualquer split ou SFT.",
        }
        (output / "preparacao.json").write_text(
            json.dumps(report, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )
        return report
    if not train_rows or not validation_rows or not test_rows:
        raise ValueError("A divisão independente deixou uma partição vazia.")
    if len(train_rows) + len(validation_rows) + len(test_rows) != len(rows):
        raise ValueError("A divisão independente perdeu ou duplicou conversas.")

    def summarize_partition(partition: list[dict[str, Any]]) -> dict[str, Any]:
        return {
            "conversations": len(partition),
            "categories": dict(sorted(Counter(row.get("category", "") for row in partition).items())),
            "families": {
                field: len({str(row.get("families", {}).get(field, "")).strip() for row in partition})
                for field in ("origin", "authorship", "task", "structure")
            },
        }

    partition_summary = {
        "train": summarize_partition(train_rows),
        "validation": summarize_partition(validation_rows),
        "test": summarize_partition(test_rows),
    }

    # Holdouts muito pequenos não permitem medir generalização fora do treino.
    # Bloquear antes de criar qualquer arquivo de SFT ou de validação/teste.
    minimum_holdout_conversations = MIN_EXTERNAL_HOLDOUT_EXAMPLES
    undersized_holdouts = {
        name: {
            "conversations": summary["conversations"],
            "authorship_families": summary["families"]["authorship"],
        }
        for name, summary in partition_summary.items()
        if name in {"validation", "test"}
        and (
            summary["conversations"] < minimum_holdout_conversations
            or summary["families"]["authorship"] < 3
        )
    }
    if undersized_holdouts:
        output.mkdir(parents=True, exist_ok=True)
        report = {
            "schema_version": 1,
            "status": "blocked_external_holdout_too_small",
            "seed": seed,
            "base_conversations": len(base_rows),
            "input_conversations": len(rows),
            "preference_examples_added_to_candidate": len(preference_rows),
            "independent_family_counts": family_counts,
            "partition_summary": partition_summary,
            "minimum_holdout_conversations": minimum_holdout_conversations,
            "training_blockers": [
                *[
                    f"{name}: apenas {summary['conversations']} conversas; mínimo operacional "
                    f"{minimum_holdout_conversations}."
                    for name, summary in sorted(undersized_holdouts.items())
                    if summary["conversations"] < minimum_holdout_conversations
                ],
                *[
                    f"{name}: apenas {summary['authorship_families']} famílias de autoria; "
                    "mínimo operacional 3."
                    for name, summary in sorted(undersized_holdouts.items())
                    if summary["authorship_families"] < 3
                ],
            ],
            "source_manifest_sha256": hashlib.sha256(source_manifest_path.read_bytes()).hexdigest(),
            "base_dataset_sha256": hashlib.sha256(data_path.read_bytes()).hexdigest(),
            "no_external_holdout_in_training": True,
            "preference_holdouts_split_with_conversations": False,
            "pretraining_status": "blocked_same_oasst_source_reserved_for_sft_only",
            "pretraining_documents": 0,
            "sft_started": False,
            "training_started": False,
            "checkpoints_modified": False,
            "next_required_action": (
                "Ampliar diálogos humanos e grupos de autoria independentes até "
                f"validation e test terem pelo menos {MIN_EXTERNAL_HOLDOUT_EXAMPLES} conversas cada. Não reduzir "
                "o mínimo para liberar o SFT."
            ),
        }
        (output / "preparacao.json").write_text(
            json.dumps(report, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )
        return report

    # Validar a partição train antes de criar a pasta sft/ ou os holdouts.
    # Um splitter pode ter >=3 componentes globais e ainda deixar um split
    # pequeno demais para o validador; isso é bloqueio, não treino parcial.
    train_preflight_path = output / "_input" / "sft-train-preflight.jsonl"
    write_jsonl(train_preflight_path, train_rows)
    try:
        sft_validation = validate_conversation_corpus(
            train_preflight_path, source_manifest_path
        )
    except ValueError as exc:
        train_preflight_path.unlink()
        train_preflight_path.parent.rmdir()
        output.mkdir(parents=True, exist_ok=True)
        report = {
            "schema_version": 1,
            "status": "blocked_train_partition_not_viable",
            "seed": seed,
            "base_conversations": len(base_rows),
            "input_conversations": len(rows),
            "preference_examples_added_to_candidate": len(preference_rows),
            "independent_family_counts": family_counts,
            "partition_summary": partition_summary,
            "training_blockers": [str(exc)],
            "source_manifest_sha256": hashlib.sha256(source_manifest_path.read_bytes()).hexdigest(),
            "base_dataset_sha256": hashlib.sha256(data_path.read_bytes()).hexdigest(),
            "no_external_holdout_in_training": True,
            "preference_holdouts_split_with_conversations": True,
            "pretraining_status": "blocked_same_oasst_source_reserved_for_sft_only",
            "pretraining_documents": 0,
            "sft_started": False,
            "training_started": False,
            "checkpoints_modified": False,
            "next_required_action": (
                "Ampliar o número de famílias realmente independentes ou revisar "
                "a política de alocação; não relaxar o mínimo de dez exemplos, "
                "não treinar com uma partição pequena e não produzir SFT/holdouts "
                "parciais."
            ),
        }
        (output / "preparacao.json").write_text(
            json.dumps(report, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )
        return report
    train_preflight_path.unlink()
    train_preflight_path.parent.rmdir()

    # Holdouts pequenos não constituem evidência útil de generalização.
    # Exigimos pelo menos 26 conversas e três componentes independentes de
    # autoria em cada holdout externo, sem dividir famílias para atingir o piso.
    holdout_blockers = []
    for split_name in ("validation", "test"):
        summary = partition_summary[split_name]
        if summary["conversations"] < MIN_EXTERNAL_HOLDOUT_EXAMPLES:
            holdout_blockers.append(
                f"{split_name} tem {summary['conversations']} conversas; "
                f"mínimo operacional {MIN_EXTERNAL_HOLDOUT_EXAMPLES}."
            )
        if summary["families"]["authorship"] < 3:
            holdout_blockers.append(
                f"{split_name} tem {summary['families']['authorship']} famílias de autoria; "
                "mínimo operacional 3."
            )
    if holdout_blockers:
        output.mkdir(parents=True, exist_ok=True)
        report = {
            "schema_version": 1,
            "status": "blocked_holdout_partitions_not_viable",
            "seed": seed,
            "base_conversations": len(base_rows),
            "input_conversations": len(rows),
            "preference_examples_added_to_candidate": len(preference_rows),
            "preference_data": preference_stats,
            "independent_family_counts": family_counts,
            "partition_summary": partition_summary,
            "training_blockers": holdout_blockers,
            "source_manifest_sha256": hashlib.sha256(source_manifest_path.read_bytes()).hexdigest(),
            "base_dataset_sha256": hashlib.sha256(data_path.read_bytes()).hexdigest(),
            "no_external_holdout_in_training": True,
            "preference_holdouts_split_with_conversations": True,
            "pretraining_status": "blocked_same_oasst_source_reserved_for_sft_only",
            "pretraining_documents": 0,
            "sft_started": False,
            "training_started": False,
            "checkpoints_modified": False,
            "next_required_action": (
                "Ampliar a base com conversas humanas autorizadas de autores independentes "
                "ou obter nova revisão humana das fontes. Não diminuir o piso dos holdouts, "
                "não repartir árvores/autores conectados e não iniciar SFT."
            ),
        }
        (output / "preparacao.json").write_text(
            json.dumps(report, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )
        return report

    # A cópia SFT usa somente a partição train já validada. Holdouts continuam
    # em arquivos separados, nunca carregados pelo treinamento.
    sft_dir = output / "sft"
    sft_hash = write_jsonl(sft_dir / "conversas.jsonl", train_rows)
    (sft_dir / "fontes.json").write_text(
        json.dumps(source_manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    holdout_dir = output / "holdout"
    validation_hash = write_jsonl(holdout_dir / "validation.jsonl", validation_rows)
    test_hash = write_jsonl(holdout_dir / "test.jsonl", test_rows)

    # OASST é reservado ao SFT. Não reutilizar o mesmo lote conversacional
    # como pré-treino e ajuste supervisionado; a expansão linguística fica
    # em corpus separado com direitos e proveniência próprios.
    documents = []
    text_validation = {"status": "not_generated", "reason": "OASST reservado exclusivamente ao SFT."}

    report = {
        "schema_version": 1,
        "status": "prepared_and_validated",
        "seed": seed,
        "base_conversations": len(base_rows),
        "input_conversations": len(rows),
        "preference_examples_added_to_candidate": len(preference_rows),
        "independent_family_counts": family_counts,
        "partition_summary": partition_summary,
        "pretrain_and_sft_train_partition": len(train_rows),
        "external_validation_holdout": len(validation_rows),
        "external_test_holdout": len(test_rows),
        "minimum_external_holdout_conversations": MIN_EXTERNAL_HOLDOUT_EXAMPLES,
        "sft_dataset_sha256": sft_hash,
        "validation_holdout_sha256": validation_hash,
        "test_holdout_sha256": test_hash,
        "source_manifest_sha256": hashlib.sha256(
            source_manifest_path.read_bytes()
        ).hexdigest(),
        "categories_train": dict(sorted(Counter(row["category"] for row in train_rows).items())),
        "preference_data": preference_stats,
        "pretraining_documents": 0,
        "pretraining_characters": 0,
        "pretraining_corpus_validation": text_validation,
        "pretraining_status": "blocked_same_oasst_source_reserved_for_sft_only",
        "sft_corpus_validation": sft_validation,
        "no_external_holdout_in_training": True,
        "preference_holdouts_split_with_conversations": True,
        "training_started": False,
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
