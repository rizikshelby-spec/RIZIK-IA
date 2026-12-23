#!/usr/bin/env python3
"""Compare base language-model continuation on held-out Portuguese text; no training or SFT."""
from __future__ import annotations

import argparse
import hashlib
import json
import math
import random
from pathlib import Path
from typing import Any
import sys

REPOSITORY_ROOT = Path(__file__).resolve().parents[1]
if str(REPOSITORY_ROOT) not in sys.path:
    sys.path.insert(0, str(REPOSITORY_ROOT))

import torch

from motor_generativo import (
    BACHGPT,
    evaluate_model,
    load_docs,
    split_documents,
)
from tokenizador_bpe import ByteBPETokenizer


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def prepare_splits(data_dir: Path, seed: int):
    docs = load_docs(data_dir)
    random.seed(seed)
    random.shuffle(docs)
    source_manifest = json.loads((data_dir / "fontes.json").read_text(encoding="utf-8"))
    rows = source_manifest.get("documents", [])
    if not rows or any(not isinstance(row, dict) or "split" not in row for row in rows):
        raise ValueError("O manifesto precisa declarar split explícito para todos os documentos.")
    assignments = {str(data_dir / row["path"]): row["split"] for row in rows}
    train_docs, validation_docs, test_docs = split_documents(docs, assignments)
    corpus_sha = hashlib.sha256(
        (
            "\n\n".join(text for _, text in train_docs)
            + "\n"
            + "\n\n".join(text for _, text in validation_docs)
            + "\n"
            + "\n\n".join(text for _, text in test_docs)
        ).encode("utf-8")
    ).hexdigest()
    return train_docs, validation_docs, test_docs, corpus_sha


def encode_documents(tokenizer: ByteBPETokenizer, docs):
    ids: list[int] = []
    for _, text in docs:
        ids.extend(tokenizer.encode(text, add_eos=True))
    return torch.tensor(ids, dtype=torch.long)


def continuation_samples(
    model: BACHGPT,
    tokenizer: ByteBPETokenizer,
    test_tokens: torch.Tensor,
    *,
    context: int,
    device: str,
    max_new_tokens: int,
    seed: int,
) -> list[dict[str, Any]]:
    if len(test_tokens) <= context + 2:
        raise ValueError("O split de teste é curto demais para gerar continuações.")
    fractions = (0.20, 0.50, 0.80)
    results = []
    for sample_index, fraction in enumerate(fractions):
        position = max(context, min(len(test_tokens) - 2, round(len(test_tokens) * fraction)))
        prefix = test_tokens[position - context:position].unsqueeze(0).to(device)
        torch.manual_seed(seed + sample_index)
        with torch.inference_mode():
            generated = model.generate(
                prefix,
                max_new_tokens=max_new_tokens,
                temperature=0.8,
                top_k=40,
                eos_token_id=tokenizer.eos_token_id,
                repetition_penalty=1.12,
                repetition_window=64,
            )
        new_ids = generated[0, prefix.shape[1]:].tolist()
        eos_reached = bool(new_ids and new_ids[-1] == tokenizer.eos_token_id)
        visible_ids = [token_id for token_id in new_ids if token_id != tokenizer.eos_token_id]
        text = tokenizer.decode(visible_ids)
        prefix_text = tokenizer.decode(prefix[0].tolist())
        words = text.split()
        def repeated_ngram_ratio(items, n):
            grams = [tuple(item.casefold() for item in items[index:index+n])
                     for index in range(max(0, len(items)-n+1))]
            if not grams:
                return 0.0
            counts = {}
            for gram in grams:
                counts[gram] = counts.get(gram, 0) + 1
            repeated_occurrences = sum(count for count in counts.values() if count > 1)
            return round(repeated_occurrences / len(grams), 6)
        results.append({
            "test_token_position": position,
            "prefix_tokens": int(prefix.shape[1]),
            "prefix_text": prefix_text,
            "generated_tokens": len(new_ids),
            "eos_reached": eos_reached,
            "unique_word_ratio": round(
                len({word.casefold() for word in words}) / max(1, len(words)), 6
            ),
            "repeated_3gram_ratio": repeated_ngram_ratio(words, 3),
            "repeated_4gram_ratio": repeated_ngram_ratio(words, 4),
            "continuation": text,
            "human_review_required": True,
            "human_review": {
                "orthography": None,
                "grammar": None,
                "lexical_validity": None,
                "repetition": None,
                "coherence": None,
                "continuity": None,
                "notes": None,
            },
        })
    return results


def evaluate_candidates(
    data_dir: str | Path,
    candidates_root: str | Path,
    output_path: str | Path,
    *,
    seed: int = 20261221,
    max_new_tokens: int = 128,
    device: str = "cpu",
) -> dict[str, Any]:
    root = Path(data_dir)
    candidates = Path(candidates_root)
    train_docs, validation_docs, test_docs, corpus_sha = prepare_splits(root, seed)
    train_bytes = sum(len(text.encode("utf-8")) for _, text in train_docs)
    validation_bytes = sum(len(text.encode("utf-8")) for _, text in validation_docs)
    test_bytes = sum(len(text.encode("utf-8")) for _, text in test_docs)
    if min(train_bytes, validation_bytes, test_bytes) <= 0:
        raise ValueError("Um dos splits do corpus está vazio.")

    folders = sorted(path for path in candidates.iterdir() if path.is_dir())
    if len(folders) < 1:
        raise ValueError("É necessário ao menos um candidato para avaliação de continuação.")
    reports = []
    tokenizer_hashes = set()

    for folder in folders:
        checkpoint_path = folder / "bach_core.pt"
        tokenizer_path = folder / "tokenizer.json"
        if not checkpoint_path.is_file() or not tokenizer_path.is_file():
            raise FileNotFoundError(f"Candidato incompleto: {folder.name}")
        checkpoint_hash = sha256_file(checkpoint_path)
        tokenizer_hash = sha256_file(tokenizer_path)
        tokenizer_hashes.add(tokenizer_hash)
        tokenizer = ByteBPETokenizer.load(tokenizer_path)
        if tokenizer.format_type != "byte-bpe-v2" or tokenizer.vocab_size != 2048:
            raise ValueError(f"{folder.name}: esperado Byte-BPE v2 com vocabulário 2048.")

        train = encode_documents(tokenizer, train_docs)
        validation = encode_documents(tokenizer, validation_docs)
        test = encode_documents(tokenizer, test_docs)
        checkpoint = torch.load(checkpoint_path, map_location=device, weights_only=False)
        config = checkpoint["config"]
        if int(config["vocab_size"]) != tokenizer.vocab_size:
            raise ValueError(f"{folder.name}: tokenizer e checkpoint incompatíveis.")
        if int(config["context"]) < 128:
            raise ValueError(f"{folder.name}: contexto inesperadamente curto.")
        model = BACHGPT(
            config["vocab_size"],
            config["context"],
            config["width"],
            config["layers"],
            config["heads"],
            dropout=0,
        ).to(device)
        model.load_state_dict(checkpoint["state_dict"], strict=True)
        model.eval()
        parameters = sum(parameter.numel() for parameter in model.parameters())
        expected_parameter_suffix = folder.name.rsplit("-", 1)[-1]
        if expected_parameter_suffix.isdigit() and int(expected_parameter_suffix) != int(parameters):
            raise ValueError(f"{folder.name}: nome do candidato não confere com o número de parâmetros.")

        train_loss = evaluate_model(model, train, config["context"], device, max_batches=64)
        validation_loss = evaluate_model(
            model, validation, config["context"], device, max_batches=64
        )
        test_loss = evaluate_model(model, test, config["context"], device, max_batches=64)
        train_bpb = train_loss * len(train) / train_bytes / math.log(2)
        validation_bpb = validation_loss * len(validation) / validation_bytes / math.log(2)
        test_bpb = test_loss * len(test) / test_bytes / math.log(2)
        samples = continuation_samples(
            model,
            tokenizer,
            test,
            context=config["context"],
            device=device,
            max_new_tokens=max_new_tokens,
            seed=seed,
        )
        if not reports:
            split_token_counts = {
                "train": len(train),
                "validation": len(validation),
                "test": len(test),
            }
        reports.append({
            "candidate": folder.name,
            "parameters": int(parameters),
            "architecture": {
                "width": int(config["width"]),
                "layers": int(config["layers"]),
                "heads": int(config["heads"]),
                "context": int(config["context"]),
            },
            "checkpoint_sha256": checkpoint_hash,
            "tokenizer_sha256": tokenizer_hash,
            "train_tokens": int(len(train)),
            "train_tokens_per_parameter": float(len(train) / parameters),
            "train_loss": float(train_loss),
            "validation_loss": float(validation_loss),
            "test_loss": float(test_loss),
            "train_bits_per_byte": float(train_bpb),
            "validation_bits_per_byte": float(validation_bpb),
            "test_bits_per_byte": float(test_bpb),
            "continuation_samples": samples,
        })
        del model, checkpoint

    if len(tokenizer_hashes) != 1:
        raise ValueError("Os candidatos não usam exatamente o mesmo tokenizer BPE 2048.")
    report = {
        "schema_version": 1,
        "status": "read_only_base_continuation_evaluation",
        "evaluation_purpose": (
            "Avaliar modelagem de linguagem base em continuações de texto PT-BR reservado, "
            "não instrução-following nem conversa pós-SFT."
        ),
        "corpus_sha256": corpus_sha,
        "split_document_counts": {
            "train": len(train_docs),
            "validation": len(validation_docs),
            "test": len(test_docs),
        },
        "split_token_counts": split_token_counts,
        "tokenizer_sha256": next(iter(tokenizer_hashes)),
        "validation_bytes": validation_bytes,
        "test_bytes": test_bytes,
        "max_new_tokens": max_new_tokens,
        "models": reports,
        "interpretation": (
            "Bits-per-byte measures next-token fit; held-out continuations require human review. "
            "This report does not certify conversational ability or authorize SFT/publication."
        ),
        "weights_modified": False,
        "training_started": False,
        "sft_started": False,
        "publication_approved": False,
    }
    target = Path(output_path)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return report


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data-dir", required=True)
    parser.add_argument("--candidates-root", required=True)
    parser.add_argument("--output", required=True)
    parser.add_argument("--seed", type=int, default=20261221)
    parser.add_argument("--max-new-tokens", type=int, default=128)
    parser.add_argument("--device", choices=("cpu", "cuda"), default="cpu")
    args = parser.parse_args()
    report = evaluate_candidates(
        args.data_dir,
        args.candidates_root,
        args.output,
        seed=args.seed,
        max_new_tokens=args.max_new_tokens,
        device=args.device,
    )
    print(json.dumps({
        "status": report["status"],
        "corpus_sha256": report["corpus_sha256"],
        "models": [
            {
                "candidate": model["candidate"],
                "parameters": model["parameters"],
                "validation_bits_per_byte": model["validation_bits_per_byte"],
                "test_bits_per_byte": model["test_bits_per_byte"],
                "eos_reached_samples": sum(
                    bool(sample["eos_reached"]) for sample in model["continuation_samples"]
                ),
                "samples_generated": len(model["continuation_samples"]),
            }
            for model in report["models"]
        ],
        "training_started": report["training_started"],
        "sft_started": report["sft_started"],
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
