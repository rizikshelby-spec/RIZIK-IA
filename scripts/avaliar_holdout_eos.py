#!/usr/bin/env python3
"""Avalia loss de EOS em textos curtos, independentes e aprovados somente para avaliação.

Formato JSONL por registro:
text_id, source_id, work_id, text, text_sha256,
review_status="approved_for_evaluation", evaluation_permission=true,
natural_end_reviewed=true, privacy_reviewed=true, source_url,
rights_evidence_url.

O split manifest precisa conter "works" ou "documents", com work_id/ebook_id/id
e split. Obras de treino e teste são bloqueadas automaticamente.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import math
from pathlib import Path
from typing import Any

import torch
from torch.nn import functional as F

from motor_generativo import BACHGPT
from tokenizador_bpe import ByteBPETokenizer


MINIMUM_INDEPENDENT_TEXTS = 30


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def sha256_text(value: str) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


def load_blocked_work_ids(split_manifest_path: str | Path) -> tuple[set[str], str]:
    path = Path(split_manifest_path)
    raw = json.loads(path.read_text(encoding="utf-8"))
    rows = raw.get("works", raw.get("documents"))
    if not isinstance(rows, list) or not rows:
        raise ValueError("Manifesto de splits precisa conter works ou documents.")
    blocked: set[str] = set()
    seen = 0
    for row in rows:
        if not isinstance(row, dict):
            raise ValueError("Linha inválida no manifesto de splits.")
        split = str(row.get("split", "")).strip().lower()
        work_id = row.get("work_id", row.get("ebook_id", row.get("id")))
        if work_id is None or str(work_id).strip() == "":
            raise ValueError("Cada obra do manifesto precisa de work_id, ebook_id ou id.")
        if split in {"train", "test"}:
            blocked.add(str(work_id))
            seen += 1
    if not blocked or seen == 0:
        raise ValueError("Não foi possível identificar obras de treino/teste para bloquear.")
    return blocked, sha256_file(path)


def load_holdout_records(
    dataset_path: str | Path,
    split_manifest_path: str | Path,
    minimum_examples: int = MINIMUM_INDEPENDENT_TEXTS,
) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    dataset = Path(dataset_path)
    blocked_work_ids, split_sha256 = load_blocked_work_ids(split_manifest_path)
    records: list[dict[str, Any]] = []
    text_ids: set[str] = set()

    for line_number, line in enumerate(dataset.read_text(encoding="utf-8").splitlines(), 1):
        if not line.strip():
            continue
        try:
            row = json.loads(line)
        except json.JSONDecodeError as exc:
            raise ValueError(f"JSONL inválido na linha {line_number}: {exc}") from exc
        if not isinstance(row, dict):
            raise ValueError(f"Registro da linha {line_number} não é um objeto JSON.")

        required = (
            "text_id", "source_id", "work_id", "text", "text_sha256",
            "review_status", "evaluation_permission", "natural_end_reviewed",
            "privacy_reviewed", "source_url", "rights_evidence_url",
        )
        missing = [field for field in required if field not in row]
        if missing:
            raise ValueError(f"Linha {line_number}: campos ausentes: {', '.join(missing)}.")

        text_id = str(row["text_id"]).strip()
        source_id = str(row["source_id"]).strip()
        work_id = str(row["work_id"]).strip()
        text = row["text"]
        if not text_id or not source_id or not work_id or not isinstance(text, str) or len(text.strip()) < 40:
            raise ValueError(f"Linha {line_number}: identificadores/texto inválidos ou texto muito curto.")
        if text_id in text_ids:
            raise ValueError(f"Identificador de texto duplicado: {text_id}.")
        text_ids.add(text_id)
        if work_id in blocked_work_ids:
            raise ValueError(f"Vazamento detectado: obra {work_id} pertence ao treino/teste.")
        if row["review_status"] != "approved_for_evaluation":
            raise ValueError(f"Linha {line_number}: texto sem aprovação explícita para avaliação.")
        if row["evaluation_permission"] is not True:
            raise ValueError(f"Linha {line_number}: evaluation_permission precisa ser true.")
        if row["natural_end_reviewed"] is not True or row["privacy_reviewed"] is not True:
            raise ValueError(f"Linha {line_number}: revisão do final natural e privacidade são obrigatórias.")
        if not str(row["source_url"]).strip() or not str(row["rights_evidence_url"]).strip():
            raise ValueError(f"Linha {line_number}: fonte e evidência de direitos são obrigatórias.")
        if str(row["text_sha256"]).lower() != sha256_text(text):
            raise ValueError(f"Linha {line_number}: SHA-256 do texto não confere.")
        records.append({
            "text_id": text_id,
            "source_id": source_id,
            "work_id": work_id,
            "text": text,
            "text_sha256": str(row["text_sha256"]).lower(),
            "source_url": str(row["source_url"]),
            "rights_evidence_url": str(row["rights_evidence_url"]),
        })

    if not records:
        raise ValueError("O conjunto EOS está vazio.")
    unique_sources = len({row["source_id"] for row in records})
    unique_works = len({row["work_id"] for row in records})
    independent_count = min(unique_sources, unique_works)
    qualified = (
        len(records) >= minimum_examples
        and unique_sources >= minimum_examples
        and unique_works >= minimum_examples
    )
    report = {
        "texts": len(records),
        "unique_sources": unique_sources,
        "unique_works": unique_works,
        "independent_examples": independent_count,
        "minimum_independent_examples": minimum_examples,
        "independent_holdout_qualified": qualified,
        "status": (
            "eligible_independent_holdout"
            if qualified
            else "exploratory_insufficient_independent_texts"
        ),
        "decision_thresholds_applicable": qualified,
        "dataset_sha256": sha256_file(dataset),
        "split_manifest_sha256": split_sha256,
        "blocked_train_test_work_count": len(blocked_work_ids),
        "weights_modified": False,
        "training_started": False,
    }
    return records, report


@torch.no_grad()
def evaluate_records(
    model: BACHGPT,
    tokenizer: ByteBPETokenizer,
    records: list[dict[str, Any]],
    *,
    context: int,
    device: str,
) -> dict[str, Any]:
    if tokenizer.eos_token_id is None:
        raise ValueError("O tokenizer precisa ser byte-bpe-v2 com token EOS.")
    eos_id = int(tokenizer.eos_token_id)
    previous_mode = model.training
    model.eval()
    eos_loss_sum = 0.0
    non_eos_loss_sum = 0.0
    eos_probability_non_eos_sum = 0.0
    eos_probability_eos_sum = 0.0
    non_eos_count = 0
    per_text = []

    try:
        for row in records:
            encoded = tokenizer.encode(row["text"], add_eos=False)
            if not encoded:
                raise ValueError(f"Texto sem tokens: {row['text_id']}.")
            if len(encoded) > context:
                raise ValueError(
                    f"Texto {row['text_id']} excede o contexto ({len(encoded)} > {context}); "
                    "não truncar holdout silenciosamente."
                )
            token_ids = encoded + [eos_id]
            inputs = torch.tensor(token_ids[:-1], dtype=torch.long, device=device).unsqueeze(0)
            targets = torch.tensor(token_ids[1:], dtype=torch.long, device=device).unsqueeze(0)
            logits, _ = model(inputs)
            flat_logits = logits.reshape(-1, logits.size(-1))
            flat_targets = targets.reshape(-1)
            losses = F.cross_entropy(flat_logits, flat_targets, reduction="none")
            probabilities = F.softmax(flat_logits, dim=-1)[:, eos_id]
            eos_mask = flat_targets.eq(eos_id)
            if int(eos_mask.sum().item()) != 1 or int(torch.nonzero(eos_mask)[-1].item()) != len(flat_targets) - 1:
                raise AssertionError(f"Texto {row['text_id']} não terminou em exatamente um EOS.")
            eos_loss = float(losses[eos_mask].item())
            eos_probability = float(probabilities[eos_mask].item())
            other_mask = ~eos_mask
            other_count = int(other_mask.sum().item())
            other_loss = float(losses[other_mask].sum().item()) if other_count else 0.0
            other_probability = float(probabilities[other_mask].sum().item()) if other_count else 0.0
            eos_loss_sum += eos_loss
            eos_probability_eos_sum += eos_probability
            non_eos_loss_sum += other_loss
            eos_probability_non_eos_sum += other_probability
            non_eos_count += other_count
            per_text.append({
                "text_id": row["text_id"],
                "source_id": row["source_id"],
                "work_id": row["work_id"],
                "encoded_text_tokens": len(encoded),
                "eos_cross_entropy": eos_loss,
                "non_eos_cross_entropy": other_loss / other_count if other_count else None,
            })
    finally:
        model.train(previous_mode)

    return {
        "eos_target_count": len(records),
        "non_eos_target_count": non_eos_count,
        "eos_cross_entropy": eos_loss_sum / len(records),
        "non_eos_cross_entropy": non_eos_loss_sum / non_eos_count if non_eos_count else None,
        "mean_eos_probability_on_eos_targets": eos_probability_eos_sum / len(records),
        "mean_eos_probability_on_non_eos_targets": (
            eos_probability_non_eos_sum / non_eos_count if non_eos_count else None
        ),
        "per_text": per_text,
    }


def evaluate_checkpoint(
    checkpoint_path: str | Path,
    tokenizer_path: str | Path,
    dataset_path: str | Path,
    split_manifest_path: str | Path,
    output_path: str | Path,
    *,
    device: str = "cpu",
) -> dict[str, Any]:
    records, holdout_report = load_holdout_records(dataset_path, split_manifest_path)
    checkpoint_file = Path(checkpoint_path)
    tokenizer_file = Path(tokenizer_path)
    tokenizer = ByteBPETokenizer.load(tokenizer_file)
    checkpoint = torch.load(checkpoint_file, map_location=device, weights_only=False)
    config = checkpoint["config"]
    if tokenizer.format_type != "byte-bpe-v2":
        raise ValueError("A avaliação EOS exige Byte-BPE v2.")
    if int(config["vocab_size"]) != tokenizer.vocab_size:
        raise ValueError("Checkpoint e tokenizer possuem vocabulários incompatíveis.")
    if int(config["context"]) < 1:
        raise ValueError("Contexto inválido no checkpoint.")
    if checkpoint.get("eos_token_id", tokenizer.eos_token_id) != tokenizer.eos_token_id:
        raise ValueError("Checkpoint e tokenizer possuem IDs EOS incompatíveis.")
    model = BACHGPT(
        int(config["vocab_size"]),
        int(config["context"]),
        int(config["width"]),
        int(config["layers"]),
        int(config["heads"]),
        dropout=0,
    ).to(device)
    model.load_state_dict(checkpoint["state_dict"], strict=True)
    metrics = evaluate_records(
        model, tokenizer, records, context=int(config["context"]), device=device
    )
    report = {
        "schema_version": 1,
        "status": holdout_report["status"],
        "purpose": "read_only_dedicated_eos_holdout_evaluation",
        "holdout": holdout_report,
        "metrics": metrics,
        "checkpoint_sha256": sha256_file(checkpoint_file),
        "tokenizer_sha256": sha256_file(tokenizer_file),
        "weights_modified": False,
        "training_started": False,
        "publication_approved": False,
        "interpretation": (
            "Com menos de 30 textos, 30 obras e 30 fontes independentes, as métricas são exploratórias. "
            "Mesmo com o holdout qualificado, este relatório mede apenas loss de EOS/não-EOS; "
            "não aprova capacidade conversacional nem publicação."
        ),
    }
    target = Path(output_path)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return report


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--checkpoint", required=True)
    parser.add_argument("--tokenizer", required=True)
    parser.add_argument("--dataset", required=True, help="JSONL com textos independentes aprovados para avaliação.")
    parser.add_argument("--split-manifest", required=True, help="Manifesto que identifica obras de treino/teste.")
    parser.add_argument("--output", required=True)
    parser.add_argument("--device", choices=("cpu", "cuda"), default="cpu")
    args = parser.parse_args()
    if args.device == "cuda" and not torch.cuda.is_available():
        raise SystemExit("CUDA solicitado, mas não está disponível.")
    report = evaluate_checkpoint(
        args.checkpoint, args.tokenizer, args.dataset, args.split_manifest,
        args.output, device=args.device,
    )
    print(json.dumps({
        "status": report["status"],
        "independent_examples": report["holdout"]["independent_examples"],
        "minimum_independent_examples": report["holdout"]["minimum_independent_examples"],
        "decision_thresholds_applicable": report["holdout"]["decision_thresholds_applicable"],
        "eos_cross_entropy": report["metrics"]["eos_cross_entropy"],
        "non_eos_cross_entropy": report["metrics"]["non_eos_cross_entropy"],
        "training_started": report["training_started"],
        "weights_modified": report["weights_modified"],
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
