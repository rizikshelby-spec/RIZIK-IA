#!/usr/bin/env python3
"""Perfil determinístico do benchmark conversacional BACH; não é juiz nem gate de publicação."""
from __future__ import annotations
import argparse, json
from collections import Counter, defaultdict
from pathlib import Path


def read_jsonl(path):
    rows = []
    for line_no, line in enumerate(Path(path).read_text(encoding="utf-8").splitlines(), 1):
        if not line.strip():
            continue
        try:
            row = json.loads(line)
        except json.JSONDecodeError as exc:
            raise ValueError(f"JSONL inválido na linha {line_no}: {exc}") from exc
        if not isinstance(row, dict):
            raise ValueError(f"Linha {line_no} não contém objeto JSON.")
        rows.append(row)
    return rows


def load_cases(path):
    rows = read_jsonl(path)
    ids = [str(row.get("id", "")).strip() for row in rows]
    if any(not item for item in ids) or len(ids) != len(set(ids)):
        raise ValueError("IDs do benchmark vazios ou duplicados.")
    return {str(row["id"]): str(row.get("category", "sem_categoria")) for row in rows}, ids


def summarize(path, categories, expected_ids):
    report = json.loads(Path(path).read_text(encoding="utf-8"))
    raw_results = report.get("results") if isinstance(report, dict) else None
    if not isinstance(raw_results, list):
        raw_results = []
    results, duplicates = {}, []
    for row in raw_results:
        if not isinstance(row, dict) or row.get("id") is None:
            continue
        case_id = str(row["id"])
        if case_id in results:
            duplicates.append(case_id)
            continue
        results[case_id] = row

    missing = sorted(set(expected_ids) - set(results))
    extra = sorted(set(results) - set(expected_ids))
    try:
        cap = int(report.get("max_new_tokens"))
    except (TypeError, ValueError):
        cap = None
    auto = (report.get("automatic_quality") or {}).get("cases", [])
    auto_by_id = {str(x["id"]): x for x in auto if isinstance(x, dict) and x.get("id") is not None}
    totals, by_category, details = Counter(), defaultdict(Counter), []

    for case_id in expected_ids:
        row = results.get(case_id)
        flags, category = [], categories[case_id]
        if row is None:
            flags.append("missing_result")
            totals["missing_result"] += 1
        else:
            response = row.get("response") if isinstance(row.get("response"), str) else ""
            try:
                tokens = int(row.get("generated_tokens"))
            except (TypeError, ValueError):
                tokens = None
            if not response.strip():
                flags.append("empty_response")
                totals["empty_response"] += 1
            if row.get("eos_reached") is True:
                totals["eos_reached"] += 1
            else:
                flags.append("no_eos")
                totals["no_eos"] += 1
            if cap is not None and tokens is not None and tokens >= cap:
                flags.append("hit_generation_cap")
                totals["hit_generation_cap"] += 1
            if "\ufffd" in response:
                flags.append("utf8_replacement_character")
                totals["utf8_replacement_character"] += 1
            score = auto_by_id.get(case_id)
            if score is None:
                flags.append("automatic_score_missing")
                totals["automatic_score_missing"] += 1
            elif score.get("passed") is True:
                totals["automatic_case_pass"] += 1
            else:
                flags.append("automatic_case_fail")
                totals["automatic_case_fail"] += 1
        by_category[category]["cases"] += 1
        for flag in flags:
            by_category[category][flag] += 1
        details.append({"id": case_id, "category": category, "flags": flags})

    gate = report.get("quality_gate") or {}
    received = len(results) - len(extra)
    return {
        "file": str(path), "status": report.get("status", "unknown"),
        "expected_cases": len(expected_ids), "received_cases": len(results),
        "missing_case_ids": missing, "extra_case_ids": extra,
        "duplicate_result_ids": sorted(set(duplicates)), "max_new_tokens": cap,
        "diagnostics": {
            "empty_responses": totals["empty_response"], "no_eos": totals["no_eos"],
            "eos_reached": totals["eos_reached"],
            "eos_rate": round(totals["eos_reached"] / max(1, received), 4),
            "hit_generation_cap": totals["hit_generation_cap"],
            "utf8_replacement_characters": totals["utf8_replacement_character"],
            "automatic_cases_passed": totals["automatic_case_pass"],
            "automatic_cases_failed": totals["automatic_case_fail"],
            "automatic_scores_missing": totals["automatic_score_missing"],
        },
        "quality_gate": {key: gate.get(key) for key in (
            "passed", "cases_passed", "cases_total", "checks_passed",
            "checks_total", "case_pass_rate", "check_rate")},
        "by_category": {key: dict(value) for key, value in sorted(by_category.items())},
        "case_details": details,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cases", default="avaliacao/casos.jsonl")
    parser.add_argument("--reports", nargs="+", required=True)
    parser.add_argument("--out", default="avaliacao/resultados/diagnostico-31-casos.json")
    args = parser.parse_args()
    categories, ids = load_cases(args.cases)
    result = {
        "schema_version": 1, "status": "diagnostic_only",
        "purpose": "Perfil de cobertura e geração; não avalia semântica nem aprova candidato.",
        "benchmark_case_count": len(ids),
        "reports": [summarize(path, categories, ids) for path in args.reports],
        "training_data_warning": "Os casos são avaliação independente: não usar em pré-treino, SFT, RAG ou geração de exemplos.",
        "human_review_required": True,
    }
    target = Path(args.out)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"status": result["status"], "cases": len(ids),
        "reports": [{"file": x["file"], "diagnostics": x["diagnostics"], "quality_gate": x["quality_gate"]} for x in result["reports"]],
        "output": str(target)}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
