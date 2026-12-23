#!/usr/bin/env python3
"""Avalia generalização do SFT em holdouts OASST que nunca entram no treinamento.

Mede loss supervisionada nas respostas humanas e gera prévias opcionais
somente para inspeção humana. Não atualiza pesos nem lê o benchmark congelado.
"""
from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path
from typing import Any

import torch

from motor_generativo import BACHGPT
from tokenizador_bpe import ByteBPETokenizer
from treinar_conversas import (
    batch_examples,
    encode_conversation,
    generate_validation_previews,
    load_conversations,
    masked_loss_components,
)
from validar_corpus import validate_conversation_corpus


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def evaluate_external_holdout(
    checkpoint_path: str | Path,
    tokenizer_path: str | Path,
    data_path: str | Path,
    manifest_path: str | Path,
    preparation_report_path: str | Path,
    *,
    holdout_name: str,
    batch_size: int = 16,
    preview_count: int = 0,
    preview_tokens: int = 96,
) -> dict[str, Any]:
    checkpoint_file = Path(checkpoint_path)
    tokenizer_file = Path(tokenizer_path)
    data_file = Path(data_path)
    source_manifest_file = Path(manifest_path)
    preparation_report_file = Path(preparation_report_path)
    for path in (checkpoint_file, tokenizer_file, data_file, source_manifest_file, preparation_report_file):
        if not path.is_file():
            raise FileNotFoundError(f"Arquivo obrigatório ausente: {path}")
    if holdout_name not in {"validation", "test"}:
        raise ValueError("holdout_name precisa ser validation ou test.")
    if batch_size < 1 or preview_count < 0 or preview_tokens < 1:
        raise ValueError("batch_size/preview_count/preview_tokens inválidos.")

    source_validation = validate_conversation_corpus(data_file, source_manifest_file)
    preparation = json.loads(preparation_report_file.read_text(encoding="utf-8"))
    expected_data_hash = preparation.get(
        "validation_holdout_sha256" if holdout_name == "validation" else "test_holdout_sha256"
    )
    expected_manifest_hash = preparation.get("holdout_source_manifest_sha256")
    if expected_data_hash != sha256_file(data_file):
        raise ValueError(f"SHA-256 do holdout {holdout_name} não corresponde à preparação.")
    if expected_manifest_hash != sha256_file(source_manifest_file):
        raise ValueError("SHA-256 do manifesto não corresponde à preparação.")
    if preparation.get("no_external_holdout_in_training") is not True:
        raise ValueError("Relatório não comprova isolamento dos holdouts.")
    rows = load_conversations(data_file)
    checkpoint = torch.load(checkpoint_file, map_location="cpu", weights_only=False)
    cfg = dict(checkpoint.get("config") or {})
    required = ("vocab_size", "context", "width", "layers", "heads")
    if any(key not in cfg for key in required):
        raise ValueError("Checkpoint SFT sem configuração completa.")
    if checkpoint.get("initialized_from_pretrained") is not True:
        raise ValueError("O holdout deve avaliar um checkpoint SFT derivado da base BACH.")
    if checkpoint.get("tokenizer_type") != "byte-bpe-v2":
        raise ValueError("Checkpoint não é compatível com byte-bpe-v2.")

    tokenizer = ByteBPETokenizer.load(tokenizer_file)
    if tokenizer.format_type != "byte-bpe-v2" or tokenizer.eos_token_id is None:
        raise ValueError("Tokenizador externo inválido ou sem EOS.")
    if tokenizer.vocab_size != int(cfg["vocab_size"]):
        raise ValueError("Vocabulário do tokenizador difere do checkpoint.")
    if int(checkpoint.get("eos_token_id", -1)) != int(tokenizer.eos_token_id):
        raise ValueError("Token EOS diverge entre checkpoint e tokenizador.")

    device = "cuda" if torch.cuda.is_available() else "cpu"
    model = BACHGPT(
        int(cfg["vocab_size"]),
        int(cfg["context"]),
        int(cfg["width"]),
        int(cfg["layers"]),
        int(cfg["heads"]),
    ).to(device)
    model.load_state_dict(checkpoint["state_dict"], strict=True)
    model.eval()

    windows = [
        window
        for row in rows
        for window in encode_conversation(row, tokenizer, int(cfg["context"]))
    ]
    if not windows:
        raise ValueError("Holdout não produziu janelas supervisionadas.")
    total_loss = 0.0
    total_tokens = 0
    with torch.no_grad():
        for start in range(0, len(windows), batch_size):
            indices = list(range(start, min(start + batch_size, len(windows))))
            x, y, mask = batch_examples(windows, indices, device)
            loss_sum, token_count = masked_loss_components(
                model, x, y, mask, tokenizer.eos_token_id, 1.0
            )
            total_loss += float(loss_sum.item())
            total_tokens += int(token_count.item())

    previews = generate_validation_previews(
        model,
        rows,
        tokenizer,
        int(cfg["context"]),
        device,
        count=preview_count,
        max_new_tokens=preview_tokens,
    ) if preview_count else []
    return {
        "schema_version": 1,
        "status": "external_holdout_evaluated",
        "holdout": holdout_name,
        "conversations": len(rows),
        "supervised_windows": len(windows),
        "assistant_target_tokens": total_tokens,
        "assistant_token_loss": total_loss / max(1, total_tokens),
        "data_sha256": sha256_file(data_file),
        "source_manifest_sha256": sha256_file(source_manifest_file),
        "preparation_report_sha256": sha256_file(preparation_report_file),
        "checkpoint_sha256": sha256_file(checkpoint_file),
        "tokenizer_sha256": sha256_file(tokenizer_file),
        "source_validation": source_validation,
        "preview_count": len(previews),
        "previews": previews,
        "training_started": False,
        "checkpoint_modified": False,
        "note": (
            "Loss é uma medida de predição supervisionada, não prova de capacidade geral. "
            "Inspecione as prévias de validação; mantenha o teste externo como avaliação final."
        ),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--checkpoint", required=True)
    parser.add_argument("--tokenizer", required=True)
    parser.add_argument("--data", required=True)
    parser.add_argument("--manifest", required=True)
    parser.add_argument("--preparation-report", required=True)
    parser.add_argument("--holdout", required=True, choices=("validation", "test"))
    parser.add_argument("--batch-size", type=int, default=16)
    parser.add_argument("--preview-count", type=int, default=0)
    parser.add_argument("--preview-tokens", type=int, default=96)
    parser.add_argument("--output", required=True)
    args = parser.parse_args()
    report = evaluate_external_holdout(
        args.checkpoint,
        args.tokenizer,
        args.data,
        args.manifest,
        args.preparation_report,
        holdout_name=args.holdout,
        batch_size=args.batch_size,
        preview_count=args.preview_count,
        preview_tokens=args.preview_tokens,
    )
    output = Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({
        key: report[key]
        for key in (
            "status", "holdout", "conversations", "supervised_windows",
            "assistant_target_tokens", "assistant_token_loss",
            "data_sha256", "checkpoint_sha256", "preview_count",
        )
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
