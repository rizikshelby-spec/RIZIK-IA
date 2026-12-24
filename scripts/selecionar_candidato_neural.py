#!/usr/bin/env python3
"""Seleciona o candidato SFT somente após a prova neural independente de 20/23."""
from __future__ import annotations

import argparse
import json
import math
from pathlib import Path


def read_json(path: str | Path) -> dict:
    value = json.loads(Path(path).read_text(encoding="utf-8"))
    if not isinstance(value, dict):
        raise ValueError(f"JSON precisa conter objeto: {path}")
    return value


def candidate_metrics(report: dict, manifest: dict, expected_training_run_id: str) -> dict:
    neural = report.get("neural_generalization") or {}
    if report.get("status") != "passed" or neural.get("passed") is not True:
        raise ValueError("Candidato não passou a prova neural completa.")
    tasks = neural.get("tasks")
    if neural.get("tasks_total") != 23 or not isinstance(tasks, list) or len(tasks) != 23:
        raise ValueError("A prova precisa conter exatamente 23 tarefas.")
    passed_count = 0
    eos_count = 0
    for index, task in enumerate(tasks):
        if not isinstance(task, dict) or not all(isinstance(task.get(key), bool)
                for key in ("passed", "content_passed", "eos_reached")):
            raise ValueError(f"Métricas booleanas ausentes na tarefa neural {index}.")
        if task["passed"] is not (task["content_passed"] and task["eos_reached"]):
            raise ValueError(f"Resultado da tarefa neural {index} diverge de conteúdo/EOS.")
        passed_count += int(task["passed"])
        eos_count += int(task["eos_reached"])
    if neural.get("tasks_passed") != passed_count:
        raise ValueError("Contagem de tarefas aprovadas diverge dos resultados individuais.")
    observed_eos_rate = eos_count / 23
    if not isinstance(neural.get("eos_rate"), (int, float)) or abs(float(neural["eos_rate"]) - observed_eos_rate) > 1e-9:
        raise ValueError("Taxa EOS declarada diverge dos resultados individuais.")
    if passed_count < 20:
        raise ValueError("Candidato abaixo do mínimo de 20/23.")
    if observed_eos_rate < 0.50:
        raise ValueError("Taxa EOS abaixo de 50%.")
    if neural.get("benchmark31_excluded") is not True or report.get("benchmark31_excluded") is not True:
        raise ValueError("A prova neural precisa excluir os 31 casos congelados.")
    if report.get("candidate_training_run_id") != expected_training_run_id:
        raise ValueError("O relatório não corresponde ao run de SFT autorizado.")
    loss = manifest.get("test_loss", manifest.get("best_validation_loss"))
    if isinstance(loss, bool) or not isinstance(loss, (int, float)) or not math.isfinite(float(loss)):
        raise ValueError("Manifesto não contém test_loss/validation_loss finita.")
    return {
        "tasks_total": 23,
        "tasks_passed": neural["tasks_passed"],
        "eos_rate": float(neural["eos_rate"]),
        "test_loss": float(loss),
        "checkpoint_sha256": neural.get("checkpoint_sha256"),
        "tokenizer_sha256": neural.get("tokenizer_sha256"),
        "manifest_sha256": neural.get("manifest_sha256"),
        "training_run_id": expected_training_run_id,
    }


def select(control_report: dict, weighted_report: dict, control_manifest: dict,
           weighted_manifest: dict, training_run_id: str) -> dict:
    candidates = []
    errors = {}
    for variant, report, manifest in (
        ("control", control_report, control_manifest),
        ("weighted", weighted_report, weighted_manifest),
    ):
        try:
            metrics = candidate_metrics(report, manifest, training_run_id)
            candidates.append((variant, metrics, report))
        except ValueError as exc:
            errors[variant] = str(exc)
    if not candidates:
        raise ValueError("Nenhum candidato atingiu 20/23; benchmark de 31 casos permanece bloqueado. "
                         + json.dumps(errors, ensure_ascii=False))
    # Prioridade: mais tarefas corretas, maior EOS, menor loss; desempate estável por nome.
    candidates.sort(key=lambda item: (-item[1]["tasks_passed"], -item[1]["eos_rate"],
                                      item[1]["test_loss"], item[0]))
    selected_variant, selected_metrics, selected_report = candidates[0]
    output = dict(selected_report)
    output["selected_candidate_variant"] = selected_variant
    output["candidate_selection"] = {
        "policy": "tasks_passed_desc,eos_rate_desc,test_loss_asc,variant_asc",
        "selected": selected_metrics,
        "evaluated": {
            variant: metrics for variant, metrics, _ in candidates
        },
        "rejected": errors,
        "minimum_neural_tasks": 20,
        "required_neural_tasks_total": 23,
        "benchmark31_executed": False,
    }
    output["benchmark31_excluded"] = True
    output["publication_approved"] = False
    return output


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--control-report", required=True)
    parser.add_argument("--weighted-report", required=True)
    parser.add_argument("--control-manifest", required=True)
    parser.add_argument("--weighted-manifest", required=True)
    parser.add_argument("--training-run-id", required=True)
    parser.add_argument("--output", required=True)
    args = parser.parse_args()
    result = select(
        read_json(args.control_report), read_json(args.weighted_report),
        read_json(args.control_manifest), read_json(args.weighted_manifest),
        str(args.training_run_id).strip(),
    )
    target = Path(args.output)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({
        "status": result.get("status"),
        "selected_candidate_variant": result["selected_candidate_variant"],
        "tasks_passed": result["candidate_selection"]["selected"]["tasks_passed"],
        "tasks_total": 23,
        "eos_rate": result["candidate_selection"]["selected"]["eos_rate"],
        "benchmark31_executed": False,
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
