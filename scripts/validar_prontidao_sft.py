#!/usr/bin/env python3
"""Bloqueio de prontidao para novo SFT da BACH.

O preflight evita repetir os artefatos reprovados em 21/12/2026 e exige
expansao mensuravel de dados, base linguistica em escala minima, proveniencia
autorizada e holdouts sem vazamento. Passar neste preflight NAO aprova qualidade.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import math
import unicodedata
from pathlib import Path
from typing import Any

from treinar_conversas import split_conversations

OLD_FAILED_SFT_DATASET_SHA256 = "27d04345ed4d2d1821f67374779d92db08ace9c6a3d8205f6bb0e79e547ce903"
OLD_FAILED_BASE_CHECKPOINT_SHA256 = "49db9a7366b1d8824ffdb7d94a600c1dabeedf30d624a2279b02658518b14007"
OLD_FAILED_BASE_CORPUS_SHA256 = "086876b93b044ac8d331b408f6c1861fc27517adf92a90f7af57bdf9982c4b56"

MIN_TRAIN_CONVERSATIONS = 500
MIN_ASSISTANT_TARGET_TOKENS = 500_000
MIN_TOKENS_PER_PARAMETER = 20.0
MIN_EXTERNAL_HOLDOUT = 25
MIN_CATEGORIES = 5


def sha256_file(path: str | Path) -> str:
    digest = hashlib.sha256()
    with Path(path).open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def normalize_key(value: Any) -> str:
    value = unicodedata.normalize("NFKC", str(value or "")).casefold()
    return " ".join(value.split())


def read_json(path: str | Path) -> dict[str, Any]:
    try:
        value = json.loads(Path(path).read_text(encoding="utf-8"))
    except (OSError, UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise ValueError(f"JSON obrigatório ausente ou inválido em {path}: {exc}") from exc
    if not isinstance(value, dict):
        raise ValueError(f"O JSON em {path} precisa conter um objeto.")
    return value


def load_jsonl(path: str | Path) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    for number, line in enumerate(Path(path).read_text(encoding="utf-8").splitlines(), 1):
        if not line.strip():
            continue
        try:
            row = json.loads(line)
        except json.JSONDecodeError as exc:
            raise ValueError(f"JSONL inválido na linha {number}: {exc}") from exc
        if not isinstance(row, dict):
            raise ValueError(f"Linha {number} do JSONL não é um objeto.")
        rows.append(row)
    if not rows:
        raise ValueError("Dataset SFT vazio.")
    return rows


def conversation_messages(row: dict[str, Any]) -> list[dict[str, str]]:
    messages = row.get("messages")
    if messages is None:
        messages = [
            {"role": "user", "content": row.get("user", "")},
            {"role": "assistant", "content": row.get("assistant", "")},
        ]
    if not isinstance(messages, list):
        raise ValueError("Campo messages precisa ser uma lista.")
    result: list[dict[str, str]] = []
    for item in messages:
        if not isinstance(item, dict):
            raise ValueError("Cada mensagem precisa ser um objeto.")
        role = str(item.get("role", ""))
        content = item.get("content")
        if role not in {"user", "assistant"} or not isinstance(content, str) or not content.strip():
            raise ValueError("Mensagem com role/content inválido ou vazio.")
        result.append({"role": role, "content": content})
    if not any(item["role"] == "assistant" for item in result):
        raise ValueError("Conversa sem resposta assistant.")
    return result


def count_assistant_target_tokens(rows: list[dict[str, Any]], tokenizer: Any) -> int:
    eos_id = getattr(tokenizer, "eos_token_id", None)
    if eos_id is None:
        raise ValueError("Tokenizador BACH precisa ter EOS explícito.")
    total = 0
    for row in rows:
        for message in conversation_messages(row):
            if message["role"] == "assistant":
                # Mesmo formato de treinar_conversas.encode_conversation:
                # resposta + newline e exatamente um EOS por turno assistant.
                total += len(tokenizer.encode(message["content"] + "\n")) + 1
    return total


def _int_or_default(value: Any, default: int = -1) -> int:
    try:
        if isinstance(value, bool):
            return default
        return int(value)
    except (TypeError, ValueError, OverflowError):
        return default


def _source_index(source_manifest: dict[str, Any]) -> dict[str, dict[str, Any]]:
    sources = source_manifest.get("sources")
    if not isinstance(sources, list):
        raise ValueError("Manifesto de fontes precisa conter uma lista sources.")
    index: dict[str, dict[str, Any]] = {}
    for source in sources:
        if not isinstance(source, dict):
            raise ValueError("Manifesto contém uma fonte que não é objeto.")
        source_id = str(source.get("id", "")).strip()
        if not source_id or source_id in index:
            raise ValueError("Manifesto contém id de fonte vazio ou duplicado.")
        index[source_id] = source
    return index


def check_sft_readiness(
    dataset_path: str | Path,
    sources_path: str | Path,
    preparation_path: str | Path,
    tokenizer: Any,
    base_checkpoint_path: str | Path,
    base_manifest_path: str | Path,
    evaluation_cases_path: str | Path,
    base_sources_path: str | Path | None = None,
    *,
    minimum_conversations: int = MIN_TRAIN_CONVERSATIONS,
    minimum_assistant_tokens: int = MIN_ASSISTANT_TARGET_TOKENS,
    minimum_tokens_per_parameter: float = MIN_TOKENS_PER_PARAMETER,
    minimum_categories: int = MIN_CATEGORIES,
    seed: int = 20261223,
) -> dict[str, Any]:
    """Valida todos os pré-requisitos; thresholds menores só são usados em testes."""
    required_paths = [
        dataset_path, sources_path, preparation_path,
        base_checkpoint_path, base_manifest_path, evaluation_cases_path,
    ]
    if base_sources_path is not None:
        required_paths.append(base_sources_path)
    missing = [str(path) for path in required_paths if not Path(path).is_file()]
    if missing:
        return {"passed": False, "reasons": [f"Arquivo obrigatório ausente: {p}" for p in missing]}

    reasons: list[str] = []
    try:
        dataset_hash = sha256_file(dataset_path)
        base_checkpoint_hash = sha256_file(base_checkpoint_path)
        preparation = read_json(preparation_path)
        base_manifest = read_json(base_manifest_path)
        source_manifest = read_json(sources_path)
        rows = load_jsonl(dataset_path)
        source_by_id = _source_index(source_manifest)
        eval_rows = load_jsonl(evaluation_cases_path)
        dataset_conversations = len(rows)
        train_rows, validation_rows, test_rows = split_conversations(rows, seed)
        train_conversations = len(train_rows)
        assistant_tokens = count_assistant_target_tokens(train_rows, tokenizer)
    except (OSError, UnicodeDecodeError, ValueError, TypeError) as exc:
        return {"passed": False, "reasons": [str(exc)]}

    base_corpus_hash = str(base_manifest.get("corpus_sha256", ""))
    source_manifest_hash = sha256_file(sources_path)

    if dataset_hash == OLD_FAILED_SFT_DATASET_SHA256:
        reasons.append("Dataset idêntico ao SFT reprovado (0/31); não repetir.")
    if base_checkpoint_hash == OLD_FAILED_BASE_CHECKPOINT_SHA256:
        reasons.append("Checkpoint idêntico à base do SFT reprovado; não reutilizar.")
    if base_corpus_hash == OLD_FAILED_BASE_CORPUS_SHA256:
        reasons.append("Corpus idêntico ao pré-treino que gerou a base reprovada; exige nova base.")

    if preparation.get("status") != "prepared_and_validated":
        reasons.append("Preparação OASST não está marcada como prepared_and_validated.")
    if preparation.get("no_external_holdout_in_training") is not True:
        reasons.append("A preparação não comprova isolamento dos holdouts externos.")
    if preparation.get("sft_dataset_sha256") != dataset_hash:
        reasons.append("Hash do dataset não corresponde ao relatório de preparação.")
    prepared_sft_manifest_hash = preparation.get("sft_source_manifest_sha256")
    if prepared_sft_manifest_hash != source_manifest_hash:
        reasons.append("Hash da cópia do manifesto usada no SFT não corresponde à preparação.")
    if _int_or_default(preparation.get("pretrain_and_sft_train_partition")) != dataset_conversations:
        reasons.append("Contagem de conversas não corresponde à partição de treino preparada.")
    if _int_or_default(preparation.get("external_validation_holdout"), 0) < MIN_EXTERNAL_HOLDOUT:
        reasons.append(f"Validação externa precisa conter ao menos {MIN_EXTERNAL_HOLDOUT} conversas.")
    if _int_or_default(preparation.get("external_test_holdout"), 0) < MIN_EXTERNAL_HOLDOUT:
        reasons.append(f"Teste externo precisa conter ao menos {MIN_EXTERNAL_HOLDOUT} conversas.")
    categories = preparation.get("categories_train")
    if not isinstance(categories, dict) or len(categories) < int(minimum_categories):
        reasons.append(f"Treino precisa abranger ao menos {minimum_categories} categorias.")
    if train_conversations < int(minimum_conversations):
        reasons.append(
            f"Volume conversacional insuficiente: {train_conversations} < {minimum_conversations} conversas."
        )
    if assistant_tokens < int(minimum_assistant_tokens):
        reasons.append(
            f"Tokens supervisionados insuficientes: {assistant_tokens:,} < {int(minimum_assistant_tokens):,} tokens assistant."
        )

    internal_categories = {str(row.get("category", "")).strip() for row in train_rows if str(row.get("category", "")).strip()}
    if len(internal_categories) < int(minimum_categories):
        reasons.append(
            f"Treino interno do SFT precisa abranger ao menos {minimum_categories} categorias; "
            f"foram encontradas {len(internal_categories)}."
        )

    ratio = base_manifest.get("train_tokens_per_parameter")
    try:
        ratio_value = float(ratio)
    except (TypeError, ValueError):
        ratio_value = float("nan")
    if not math.isfinite(ratio_value) or ratio_value < float(minimum_tokens_per_parameter):
        reasons.append(
            "Base linguística insuficiente ou sem métrica verificável: "
            f"train_tokens_per_parameter={ratio!r}; mínimo do projeto={minimum_tokens_per_parameter:g}."
        )
    if base_manifest.get("minimum_train_scale_gate_passed") is not True:
        reasons.append("A base não registra aprovação do gate de escala de pré-treino.")
    if base_manifest.get("tokenizer_type") != "byte-bpe-v2":
        reasons.append("Base precisa usar byte-bpe-v2.")
    if base_manifest.get("context") != 220:
        reasons.append("A base candidata deve preservar o contexto 220 validado.")
    if not isinstance(base_manifest.get("parameters"), int) or base_manifest.get("parameters", 0) <= 0:
        reasons.append("Manifesto-base sem contagem válida de parâmetros.")
    if not isinstance(base_manifest.get("train_tokens"), int) or base_manifest.get("train_tokens", 0) <= 0:
        reasons.append("Manifesto-base sem contagem real de tokens BPE de treino.")

    used_source_ids: set[str] = set()
    user_questions: set[str] = set()
    for row in rows:
        source_id = str(row.get("source_id", "")).strip()
        if not source_id or source_id not in source_by_id:
            reasons.append("Dataset contém source_id ausente ou não cadastrado.")
            break
        used_source_ids.add(source_id)
        try:
            messages = conversation_messages(row)
        except ValueError as exc:
            reasons.append(str(exc))
            continue
        user_questions.update(
            normalize_key(item["content"])
            for item in messages if item["role"] == "user"
        )

    unauthorized = sorted(
        source_id for source_id in used_source_ids
        if source_by_id[source_id].get("training_permission") is not True
    )
    if unauthorized:
        reasons.append("Fonte sem permissão de treinamento: " + ", ".join(unauthorized))
    if len(used_source_ids) < 2:
        reasons.append("O SFT precisa preservar proveniência de ao menos duas fontes distintas.")

    evaluation_questions = {
        normalize_key(item.get("prompt", ""))
        for item in eval_rows if str(item.get("prompt", "")).strip()
    }
    leaked = sorted(question for question in evaluation_questions if question in user_questions)
    if leaked:
        reasons.append(
            f"Holdout contaminado: {len(leaked)} pergunta(s) do benchmark aparecem exatamente no treino."
        )

    if base_sources_path is not None:
        try:
            base_sources = _source_index(read_json(base_sources_path))
            overlap = sorted(set(base_sources) & used_source_ids)
            if overlap:
                reasons.append("Fontes de pré-treino e SFT não são disjuntas: " + ", ".join(overlap))
        except (OSError, UnicodeDecodeError, ValueError) as exc:
            reasons.append("Não foi possível conferir a separação de fontes: " + str(exc))

    return {
        "passed": not reasons,
        "reasons": reasons,
        "dataset_sha256": dataset_hash,
        "source_manifest_sha256": source_manifest_hash,
        "base_checkpoint_sha256": base_checkpoint_hash,
        "base_corpus_sha256": base_corpus_hash,
        "dataset_conversations": dataset_conversations,
        "sft_internal_train_conversations": len(train_rows),
        "sft_internal_validation_conversations": len(validation_rows),
        "sft_internal_test_conversations": len(test_rows),
        "train_conversations": train_conversations,
        "assistant_target_tokens": assistant_tokens,
        "sft_split_seed": seed,
        "base_parameters": base_manifest.get("parameters"),
        "base_train_tokens": base_manifest.get("train_tokens"),
        "base_train_tokens_per_parameter": ratio_value if math.isfinite(ratio_value) else None,
        "external_validation_holdout": preparation.get("external_validation_holdout"),
        "external_test_holdout": preparation.get("external_test_holdout"),
        "used_source_ids": sorted(used_source_ids),
        "quality_approval": False,
        "publication_approval": False,
        "note": (
            "Preflight de dados e escala aprovado não significa qualidade conversacional aprovada. "
            "O benchmark de 31 casos e a revisão humana continuam obrigatórios."
        ),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Preflight bloqueante para SFT novo da BACH.")
    parser.add_argument("--dataset", required=True)
    parser.add_argument("--sources", required=True)
    parser.add_argument("--preparation", required=True)
    parser.add_argument("--tokenizer", required=True)
    parser.add_argument("--base-checkpoint", required=True)
    parser.add_argument("--base-manifest", required=True)
    parser.add_argument("--base-sources", required=True)
    parser.add_argument("--evaluation-cases", default="avaliacao/casos.jsonl")
    parser.add_argument("--seed", type=int, default=20261223)
    parser.add_argument("--output", default="artifacts/sft-readiness.json")
    args = parser.parse_args()

    from tokenizador_bpe import ByteBPETokenizer
    tokenizer = ByteBPETokenizer.load(args.tokenizer)
    result = check_sft_readiness(
        args.dataset, args.sources, args.preparation, tokenizer,
        args.base_checkpoint, args.base_manifest, args.evaluation_cases,
        base_sources_path=args.base_sources,
        seed=args.seed,
    )
    output = Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(result, ensure_ascii=False, indent=2))
    if not result["passed"]:
        raise SystemExit("SFT BLOQUEADO: corrija os pré-requisitos listados antes de iniciar o treinamento.")


if __name__ == "__main__":
    main()
