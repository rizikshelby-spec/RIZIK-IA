#!/usr/bin/env python3
"""Auditoria reproduzível do caminho generativo BACH (sem iniciar treinamento).

Exemplo:
  python scripts/auditar_caminho_generativo.py \
    --checkpoint artifacts/bach-core/bach_core.pt \
    --tokenizer artifacts/bach-core/tokenizer.json

O diagnóstico mede o prefixo realmente usado após o limite de contexto e
separa os tokens novos do prompt truncado. Não aprova qualidade linguística.
"""
from __future__ import annotations

import argparse
import json
import math
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

import torch
from motor_generativo import BACHGPT
from tokenizador_bpe import ByteBPETokenizer


def load_model(checkpoint_path: Path, tokenizer_path: Path, device: str):
    tokenizer = ByteBPETokenizer.load(tokenizer_path)
    checkpoint = torch.load(checkpoint_path, map_location=device, weights_only=False)
    if not isinstance(checkpoint, dict) or not isinstance(checkpoint.get("state_dict"), dict):
        raise ValueError("Checkpoint inválido: state_dict ausente.")

    config = checkpoint.get("config")
    required = ("vocab_size", "context", "width", "layers", "heads")
    if not isinstance(config, dict) or any(key not in config for key in required):
        raise ValueError("Checkpoint inválido: configuração incompleta.")
    if int(config["vocab_size"]) != tokenizer.vocab_size:
        raise ValueError(
            f"Vocabulário divergente: checkpoint={config['vocab_size']}, "
            f"tokenizer={tokenizer.vocab_size}."
        )
    if int(config["context"]) < 1:
        raise ValueError("Checkpoint inválido: contexto precisa ser positivo.")
    checkpoint_eos = checkpoint.get("eos_token_id")
    if checkpoint_eos is not None and checkpoint_eos != tokenizer.eos_token_id:
        raise ValueError("Token EOS do checkpoint não corresponde ao tokenizer.")

    model = BACHGPT(
        int(config["vocab_size"]),
        int(config["context"]),
        int(config["width"]),
        int(config["layers"]),
        int(config["heads"]),
    ).to(device)
    model.load_state_dict(checkpoint["state_dict"], strict=True)
    model.eval()
    return model, tokenizer, config


def diagnose(
    model,
    tokenizer,
    config: dict,
    prompt: str,
    max_new_tokens: int,
    temperature: float,
    top_k: int,
    repetition_penalty: float,
    repetition_window: int,
):
    prompt_ids = tokenizer.encode(prompt)
    if not prompt_ids:
        raise ValueError("O prompt precisa produzir ao menos um token.")

    context_size = int(config["context"])
    prompt_tokens_used = min(len(prompt_ids), context_size)
    prompt_truncated = len(prompt_ids) > prompt_tokens_used
    x = torch.tensor([prompt_ids], dtype=torch.long, device=next(model.parameters()).device)

    with torch.no_grad():
        generated = model.generate(
            x,
            max_new_tokens=max_new_tokens,
            temperature=temperature,
            top_k=top_k,
            eos_token_id=tokenizer.eos_token_id,
            repetition_penalty=repetition_penalty,
            repetition_window=repetition_window,
        )

    # generate() conserva somente a última janela do prompt, então o sufixo
    # novo começa depois do prefixo efetivamente usado, não do prompt original.
    new_ids = generated[0, prompt_tokens_used:].tolist()
    eos_reached = bool(
        tokenizer.eos_token_id is not None
        and new_ids
        and new_ids[-1] == tokenizer.eos_token_id
    )
    visible_ids = [
        token_id for token_id in new_ids
        if token_id != tokenizer.eos_token_id
    ]
    output_text = tokenizer.decode(visible_ids)

    words = output_text.split()
    unique_word_ratio = len(set(word.casefold() for word in words)) / max(1, len(words))
    unique_token_ratio = len(set(visible_ids)) / max(1, len(visible_ids))
    warnings = []
    if len(output_text.strip()) < 5:
        warnings.append("resposta vazia ou muito curta")
    if len(words) > 8 and unique_word_ratio < 0.3:
        warnings.append("alta repetição de palavras")
    if len(visible_ids) > 8 and unique_token_ratio < 0.15:
        warnings.append("baixa diversidade de tokens")

    report = {
        "architecture": "BACHGPT",
        "parameters": sum(parameter.numel() for parameter in model.parameters()),
        "vocab_size": tokenizer.vocab_size,
        "context_size": context_size,
        "prompt_tokens": len(prompt_ids),
        "prompt_tokens_used": prompt_tokens_used,
        "prompt_truncated": prompt_truncated,
        "omitted_prompt_tokens": len(prompt_ids) - prompt_tokens_used,
        "generated_tokens": len(new_ids),
        "visible_generated_tokens": len(visible_ids),
        "eos_token_id": tokenizer.eos_token_id,
        "eos_reached": eos_reached,
        "unique_word_ratio": round(unique_word_ratio, 3),
        "unique_token_ratio": round(unique_token_ratio, 3),
        "output_preview": output_text[:500],
        "warnings": warnings,
        "quality_approved": False,
        "quality_note": (
            "Este diagnóstico verifica execução, limites e sinais superficiais. "
            "A aprovação conversacional depende do benchmark independente e revisão humana."
        ),
    }
    return report


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--checkpoint", required=True)
    parser.add_argument("--tokenizer", required=True)
    parser.add_argument(
        "--prompt",
        default="Usuário:\nOlá, como você está?\nBACH:\n",
    )
    parser.add_argument("--max-new", type=int, default=64)
    parser.add_argument("--temperature", type=float, default=0.7)
    parser.add_argument("--top-k", type=int, default=40)
    parser.add_argument("--repetition-penalty", type=float, default=1.12)
    parser.add_argument("--repetition-window", type=int, default=64)
    parser.add_argument("--seed", type=int, default=20261221)
    parser.add_argument(
        "--fail-on-warning",
        action="store_true",
        help="Retorna código 2 quando os alertas superficiais forem acionados.",
    )
    args = parser.parse_args()

    if args.max_new < 0:
        parser.error("--max-new precisa ser não negativo.")
    if not math.isfinite(args.temperature):
        parser.error("--temperature precisa ser finita.")
    if not math.isfinite(args.repetition_penalty):
        parser.error("--repetition-penalty precisa ser finita.")

    torch.manual_seed(args.seed)
    device = "cuda" if torch.cuda.is_available() else "cpu"
    model, tokenizer, config = load_model(
        Path(args.checkpoint), Path(args.tokenizer), device
    )
    report = diagnose(
        model,
        tokenizer,
        config,
        args.prompt,
        args.max_new,
        args.temperature,
        args.top_k,
        args.repetition_penalty,
        args.repetition_window,
    )

    print("=== Diagnóstico do caminho generativo ===")
    print(json.dumps(report, ensure_ascii=False, indent=2))
    return 2 if args.fail_on_warning and report["warnings"] else 0


if __name__ == "__main__":
    raise SystemExit(main())
