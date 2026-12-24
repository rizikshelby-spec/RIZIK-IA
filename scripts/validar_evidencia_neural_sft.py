#!/usr/bin/env python3
"""Fail-closed validator for real neural update evidence in a BACH SFT candidate."""
from __future__ import annotations

import argparse
import hashlib
import json
import math
import re
from pathlib import Path
from typing import Any

SHA256_RE = re.compile(r"^[0-9a-f]{64}$")


def _read_json(path: Path) -> dict[str, Any]:
    if not path.is_file():
        raise ValueError(f"Arquivo obrigatório ausente: {path.name}.")
    try:
        value = json.loads(path.read_text(encoding="utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise ValueError(f"JSON inválido em {path.name}: {exc}") from exc
    if not isinstance(value, dict):
        raise ValueError(f"{path.name} precisa conter um objeto JSON.")
    return value


def _sha256(path: Path) -> str:
    if not path.is_file():
        raise ValueError(f"Artefato obrigatório ausente: {path.name}.")
    return hashlib.sha256(path.read_bytes()).hexdigest()


def _require_hash(value: Any, label: str) -> str:
    result = str(value or "").strip().lower()
    if not SHA256_RE.fullmatch(result):
        raise ValueError(f"{label} precisa conter um SHA-256 válido.")
    return result


def validate(candidate_dir: str | Path) -> dict[str, Any]:
    root = Path(candidate_dir).resolve()
    if not root.is_dir():
        raise ValueError("Diretório do candidato SFT não encontrado.")

    checkpoint_path = root / "bach_core.pt"
    tokenizer_path = root / "tokenizer.json"
    manifest_path = root / "manifest.json"
    integrity_path = root / "integrity.json"

    manifest = _read_json(manifest_path)
    integrity = _read_json(integrity_path)

    checkpoint_sha = _sha256(checkpoint_path)
    tokenizer_sha = _sha256(tokenizer_path)
    manifest_sha = _sha256(manifest_path)

    integrity_checkpoint = _require_hash(integrity.get("checkpoint_sha256"), "integrity.checkpoint_sha256")
    integrity_tokenizer = _require_hash(integrity.get("tokenizer_sha256"), "integrity.tokenizer_sha256")
    integrity_manifest = _require_hash(integrity.get("manifest_sha256"), "integrity.manifest_sha256")
    if integrity_checkpoint != checkpoint_sha:
        raise ValueError("SHA-256 do checkpoint não corresponde ao integrity.json.")
    if integrity_tokenizer != tokenizer_sha:
        raise ValueError("SHA-256 do tokenizer não corresponde ao integrity.json.")
    if integrity_manifest != manifest_sha:
        raise ValueError("SHA-256 do manifesto não corresponde ao integrity.json.")

    update = manifest.get("neural_update")
    integrity_update = integrity.get("neural_update")
    if not isinstance(update, dict) or not isinstance(integrity_update, dict):
        raise ValueError("Evidência neural ausente do manifesto ou integrity.json.")
    if update != integrity_update:
        raise ValueError("Evidência neural diverge entre manifest.json e integrity.json.")

    base_checkpoint_sha = _require_hash(update.get("base_checkpoint_sha256"), "base_checkpoint_sha256")
    base_tokenizer_sha = _require_hash(update.get("base_tokenizer_sha256"), "base_tokenizer_sha256")
    candidate_checkpoint_sha = _require_hash(update.get("checkpoint_sha256"), "checkpoint_sha256")
    candidate_tokenizer_sha = _require_hash(update.get("tokenizer_sha256"), "tokenizer_sha256")
    initial_state_sha = _require_hash(update.get("initial_state_dict_sha256"), "initial_state_dict_sha256")
    candidate_state_sha = _require_hash(update.get("candidate_state_dict_sha256"), "candidate_state_dict_sha256")

    if candidate_checkpoint_sha != checkpoint_sha or candidate_tokenizer_sha != tokenizer_sha:
        raise ValueError("Hashes registrados pela evidência neural não correspondem aos arquivos do candidato.")
    if base_checkpoint_sha != integrity.get("base_checkpoint_sha256"):
        raise ValueError("Checkpoint-base diverge entre a evidência neural e integrity.json.")
    if base_tokenizer_sha != integrity.get("base_tokenizer_sha256"):
        raise ValueError("Tokenizer-base diverge entre a evidência neural e integrity.json.")
    if base_checkpoint_sha == checkpoint_sha:
        raise ValueError("O checkpoint candidato é idêntico ao checkpoint-base.")

    dataset_sha = _require_hash(manifest.get("dataset_sha256"), "manifest.dataset_sha256")
    source_manifest_sha = _require_hash(manifest.get("source_manifest_sha256"), "manifest.source_manifest_sha256")
    if integrity.get("training_dataset_sha256") != dataset_sha:
        raise ValueError("Hash do dataset diverge entre manifesto e integrity.json.")
    if integrity.get("source_manifest_sha256") != source_manifest_sha:
        raise ValueError("Hash do manifesto de fontes diverge entre manifesto e integrity.json.")

    try:
        optimizer_steps = int(update.get("optimizer_steps", 0))
        parameters_total = int(update.get("parameters_total", 0))
        parameters_changed = int(update.get("parameters_changed", 0))
        tensors_changed = int(update.get("tensors_changed", 0))
        delta_l2 = float(update.get("parameter_delta_l2", 0.0))
        validation_before = float(update.get("base_validation_loss"))
        validation_after = float(update.get("candidate_validation_loss"))
    except (TypeError, ValueError):
        raise ValueError("Métricas da evidência neural ausentes ou inválidas.") from None

    if optimizer_steps <= 0:
        raise ValueError("A evidência precisa registrar pelo menos um passo real do otimizador.")
    if parameters_total <= 0 or parameters_changed <= 0 or parameters_changed > parameters_total:
        raise ValueError("A contagem de parâmetros alterados é inválida ou zero.")
    if tensors_changed <= 0 or not math.isfinite(delta_l2) or delta_l2 <= 0:
        raise ValueError("O delta dos pesos precisa ser finito e maior que zero.")
    if initial_state_sha == candidate_state_sha:
        raise ValueError("O hash do estado neural não mudou após o treinamento.")
    if update.get("weights_updated") is not True:
        raise ValueError("O treinador não confirmou atualização efetiva dos pesos.")
    if update.get("validation_improved") is not True:
        raise ValueError("A loss de validação não melhorou em relação à base.")
    if not math.isfinite(validation_before) or not math.isfinite(validation_after):
        raise ValueError("Loss de validação não finita.")
    if validation_after >= validation_before:
        raise ValueError("A loss de validação candidata não ficou abaixo da loss-base.")
    if update.get("learning_signal_verified") is not True:
        raise ValueError("O treinador não marcou o sinal de aprendizagem como verificado.")

    onnx_path = root / "bach_core.onnx"
    benchmark_path = root / "post-sft-benchmark.json"
    onnx_sha = None
    benchmark_sha = None
    if onnx_path.exists():
        onnx_sha = _sha256(onnx_path)
        if integrity.get("onnx_sha256") != onnx_sha:
            raise ValueError("SHA-256 do ONNX diverge do integrity.json.")
    if benchmark_path.exists():
        benchmark_sha = _sha256(benchmark_path)
        if integrity.get("post_sft_benchmark_sha256") != benchmark_sha:
            raise ValueError("SHA-256 do benchmark pós-SFT diverge do integrity.json.")

    return {
        "status": "neural_update_verified_pending_independent_generalization",
        "checkpoint_sha256": checkpoint_sha,
        "tokenizer_sha256": tokenizer_sha,
        "manifest_sha256": manifest_sha,
        "onnx_sha256": onnx_sha,
        "post_sft_benchmark_sha256": benchmark_sha,
        "base_checkpoint_sha256": base_checkpoint_sha,
        "base_tokenizer_sha256": base_tokenizer_sha,
        "dataset_sha256": dataset_sha,
        "source_manifest_sha256": source_manifest_sha,
        "optimizer_steps": optimizer_steps,
        "parameters_total": parameters_total,
        "parameters_changed": parameters_changed,
        "parameters_changed_fraction": parameters_changed / parameters_total,
        "tensors_changed": tensors_changed,
        "parameter_delta_l2": delta_l2,
        "weights_changed": update.get("weights_updated") is True,
        "learning_signal_verified": update.get("learning_signal_verified") is True,
        "validation_improved": update.get("validation_improved") is True,
        "integrity_verified": True,
        "base_validation_loss": validation_before,
        "candidate_validation_loss": validation_after,
        "benchmark31_excluded": True,
        "generalization_approved": False,
        "quality_approved": False,
        "publication_approved": False,
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--candidate-dir", default="artifacts/bach-chat")
    args = parser.parse_args()
    try:
        result = validate(args.candidate_dir)
    except (ValueError, FileNotFoundError) as exc:
        raise SystemExit("PROVA NEURAL BLOQUEADA: " + str(exc)) from exc
    print(json.dumps(result, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
