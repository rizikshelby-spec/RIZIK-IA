#!/usr/bin/env python3
"""Fail-closed gate before running the reserved 31-case BPE baseline."""
from __future__ import annotations

import hashlib
import json
import re
import sys
from pathlib import Path
from typing import Any

REQUIRED_CATEGORIES = {
    "comprehension",
    "mathematics_logic",
    "portuguese",
    "generalization",
}


def validate(
    report_path: str | Path,
    expected_sha256: str,
    expected_run_id: str,
    expected_commit_sha: str | None = None,
) -> dict[str, Any]:
    root = Path.cwd().resolve()
    candidate = Path(report_path)
    if candidate.is_absolute():
        raise ValueError("O relatório deve ser um caminho relativo ao repositório.")
    resolved = (root / candidate).resolve()
    try:
        resolved.relative_to(root)
    except ValueError as exc:
        raise ValueError("O relatório não pode sair da raiz do repositório.") from exc
    if not resolved.is_file():
        raise FileNotFoundError("Relatório de generalização independente não encontrado.")

    expected = str(expected_sha256 or "").strip().lower()
    if not re.fullmatch(r"[0-9a-f]{64}", expected):
        raise ValueError("SHA-256 esperado precisa conter 64 caracteres hexadecimais.")
    actual = hashlib.sha256(resolved.read_bytes()).hexdigest()
    if actual != expected:
        raise ValueError("SHA-256 do relatório de generalização não corresponde ao arquivo.")

    try:
        report = json.loads(resolved.read_text(encoding="utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise ValueError("Relatório de generalização precisa ser JSON UTF-8 válido.") from exc
    if not isinstance(report, dict):
        raise ValueError("Relatório de generalização precisa ser um objeto JSON.")

    ci = report.get("ci")
    run_id = str(expected_run_id or "").strip()
    if not run_id.isdigit():
        raise ValueError("Run ID esperado precisa ser numérico.")
    if not isinstance(ci, dict) or ci.get("workflow") != "Validar BACH AI":
        raise ValueError("O relatório precisa vir do workflow oficial Validar BACH AI.")
    if str(ci.get("run_id", "")).strip() != run_id:
        raise ValueError("O run_id do relatório não corresponde à execução informada.")
    commit_sha = str(ci.get("commit_sha", "")).strip().lower()
    if not re.fullmatch(r"[0-9a-f]{40}", commit_sha):
        raise ValueError("O relatório precisa identificar o commit exato da avaliação.")
    if ci.get("ref") != "refs/heads/main":
        raise ValueError("O relatório precisa vir da main, não de um branch ou PR.")
    if expected_commit_sha:
        expected_commit = str(expected_commit_sha).strip().lower()
        if not re.fullmatch(r"[0-9a-f]{40}", expected_commit):
            raise ValueError("O SHA do commit esperado precisa conter 40 caracteres hexadecimais.")
        if commit_sha != expected_commit:
            raise ValueError("O commit do relatório não corresponde ao commit do run oficial.")

    if report.get("schema_version") != 1:
        raise ValueError("Versão de schema do relatório não suportada.")
    if report.get("suite") != "bach-independent-generalization-v1":
        raise ValueError("O relatório não pertence à suíte independente de generalização da BACH.")
    if report.get("status") != "passed":
        raise ValueError("A suíte independente de generalização não está aprovada.")
    if report.get("benchmark31_excluded") is not True or report.get("holdout31_used") is not False:
        raise ValueError("Os 31 casos congelados precisam permanecer fora desta avaliação.")
    for field in ("training_started", "weights_modified", "publication_approved"):
        if report.get(field) is not False:
            raise ValueError(f"{field} precisa permanecer false no relatório de generalização.")

    tasks = report.get("tasks")
    if not isinstance(tasks, list) or not tasks:
        raise ValueError("O relatório precisa incluir tarefas independentes.")
    task_ids = []
    categories = set()
    for index, task in enumerate(tasks):
        if not isinstance(task, dict):
            raise ValueError(f"Tarefa {index} precisa ser um objeto.")
        task_id = str(task.get("id", "")).strip()
        category = str(task.get("category", "")).strip()
        if not task_id or not category:
            raise ValueError(f"Tarefa {index} precisa de id e category.")
        task_ids.append(task_id)
        categories.add(category)
        if task.get("passed") is not True:
            raise ValueError(f"Tarefa independente reprovada: {task_id}.")
        if task.get("source") == "benchmark31" or task.get("derived_from_benchmark31") is True:
            raise ValueError(f"Tarefa {task_id} deriva dos 31 casos congelados.")

    if len(task_ids) != len(set(task_ids)):
        raise ValueError("IDs de tarefas independentes precisam ser únicos.")
    if not REQUIRED_CATEGORIES.issubset(categories):
        missing = sorted(REQUIRED_CATEGORIES - categories)
        raise ValueError("Faltam categorias obrigatórias de generalização: " + ", ".join(missing) + ".")
    if report.get("tasks_total") != len(tasks):
        raise ValueError("tasks_total não corresponde à lista de tarefas.")
    if report.get("tasks_passed") != len(tasks):
        raise ValueError("tasks_passed precisa corresponder a todas as tarefas aprovadas.")

    neural = report.get("neural_generalization")
    if not isinstance(neural, dict) or neural.get("passed") is not True:
        raise ValueError("Generalização neural real ainda não foi aprovada.")
    checkpoint_sha = str(neural.get("checkpoint_sha256", "")).strip().lower()
    tokenizer_sha = str(neural.get("tokenizer_sha256", "")).strip().lower()
    manifest_sha = str(neural.get("manifest_sha256", "")).strip().lower()
    architecture = str(neural.get("model_architecture", "")).strip()
    if not re.fullmatch(r"[0-9a-f]{64}", checkpoint_sha):
        raise ValueError("A evidência neural precisa identificar o SHA-256 exato do checkpoint.")
    if not re.fullmatch(r"[0-9a-f]{64}", tokenizer_sha):
        raise ValueError("A evidência neural precisa identificar o SHA-256 exato do tokenizer.")
    if not re.fullmatch(r"[0-9a-f]{64}", manifest_sha):
        raise ValueError("A evidência neural precisa identificar o SHA-256 exato do manifesto do modelo.")
    if not architecture:
        raise ValueError("A evidência neural precisa identificar a arquitetura exata do modelo.")
    onnx_sha = str(neural.get("onnx_sha256", "")).strip().lower()
    if not re.fullmatch(r"[0-9a-f]{64}", onnx_sha):
        raise ValueError("A evidência neural precisa identificar o SHA-256 exato do ONNX.")
    # A prova neural libera apenas a avaliação congelada; publicação e revisão
    # humana permanecem gates independentes e posteriores.
    for field in ("weights_changed", "integrity_verified", "learning_signal_verified", "validation_improved"):
        if neural.get(field) is not True:
            raise ValueError(f"{field} precisa ser true para liberar a avaliação congelada.")
    optimizer_steps = neural.get("optimizer_steps")
    if isinstance(optimizer_steps, bool) or not isinstance(optimizer_steps, int) or optimizer_steps <= 0:
        raise ValueError("optimizer_steps precisa comprovar passos reais do otimizador.")
    eos_rate = neural.get("eos_rate")
    if isinstance(eos_rate, bool) or not isinstance(eos_rate, (int, float)) or eos_rate < 0.50:
        raise ValueError("A taxa de EOS da avaliação neural precisa ser de pelo menos 50%.")
    neural_tasks = neural.get("tasks")
    if not isinstance(neural_tasks, list) or len(neural_tasks) != 23:
        raise ValueError("A avaliação neural independente precisa conter exatamente 23 tarefas novas.")
    neural_ids = []
    neural_passed_count = 0
    neural_eos_count = 0
    for index, task in enumerate(neural_tasks):
        if not isinstance(task, dict):
            raise ValueError(f"Tarefa neural {index} precisa ser um objeto.")
        task_id = str(task.get("id", "")).strip()
        passed = task.get("passed")
        content_passed = task.get("content_passed")
        eos_reached = task.get("eos_reached")
        if not task_id or not all(isinstance(value, bool) for value in (passed, content_passed, eos_reached)):
            raise ValueError(f"Tarefa neural sem ID ou métricas booleanas: {task_id or index}.")
        if passed is not (content_passed and eos_reached):
            raise ValueError(f"Resultado da tarefa neural {task_id} diverge de conteúdo/EOS.")
        neural_passed_count += int(passed)
        neural_eos_count += int(eos_reached)
        if task.get("derived_from_benchmark31") is True or task.get("source") == "benchmark31":
            raise ValueError(f"Tarefa neural {task_id} deriva dos 31 casos congelados.")
        neural_ids.append(task_id)
    if len(neural_ids) != len(set(neural_ids)):
        raise ValueError("IDs das tarefas neurais precisam ser únicos.")
    observed_eos_rate = neural_eos_count / 23
    if neural.get("tasks_total") != 23 or neural.get("tasks_passed") != neural_passed_count:
        raise ValueError("Contagens da avaliação neural não correspondem aos 23 resultados booleanos.")
    if not isinstance(neural.get("eos_rate"), (int, float)) or abs(float(neural["eos_rate"]) - observed_eos_rate) > 1e-9:
        raise ValueError("Taxa EOS declarada não corresponde aos 23 resultados individuais.")
    if neural_passed_count < 20:
        raise ValueError("Generalização neural precisa aprovar pelo menos 20/23 tarefas.")
    if neural.get("benchmark31_excluded") is not True:
        raise ValueError("A avaliação neural precisa comprovar a exclusão dos 31 casos.")

    return {
        "status": "passed",
        "suite": report["suite"],
        "report_path": str(candidate),
        "report_sha256": actual,
        "tasks_total": len(tasks),
        "categories": sorted(categories),
        "neural_generalization_passed": True,
        "neural_checkpoint_sha256": checkpoint_sha,
        "neural_tokenizer_sha256": tokenizer_sha,
        "neural_manifest_sha256": manifest_sha,
        "neural_model_architecture": architecture,
        "neural_weights_changed": neural.get("weights_changed") is True,
        "neural_integrity_verified": neural.get("integrity_verified") is True,
        "neural_learning_signal_verified": neural.get("learning_signal_verified") is True,
        "neural_validation_improved": neural.get("validation_improved") is True,
        "neural_optimizer_steps": optimizer_steps,
        "neural_tasks_total": len(neural_tasks),
        "benchmark31_excluded": True,
        "training_started": False,
        "weights_modified": False,
        "publication_approved": False,
    }


if __name__ == "__main__":
    if len(sys.argv) != 5:
        raise SystemExit(
            "Uso: python scripts/validar_gate_generalizacao.py <relatorio.json> <sha256> <run_id> <commit_sha>"
        )
    try:
        print(json.dumps(validate(sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4]), ensure_ascii=False, indent=2))
    except (ValueError, FileNotFoundError) as exc:
        print("GATE BLOQUEADO: " + str(exc), file=sys.stderr)
        raise SystemExit(1)
