#!/usr/bin/env python3
"""Checks deterministicos de qualidade da BACH; nao substituem avaliacao humana.
Os criterios sao regras verificaveis, versionadas e revisaveis por pessoas.
Nenhum modelo externo atua como juiz.
"""
from __future__ import annotations
import json
import re
import unicodedata
from pathlib import Path
from typing import Any

DEFAULT_CRITERIA = Path(__file__).with_name("criterios.json")


def normalize(value: Any) -> str:
    text = unicodedata.normalize("NFKD", str(value or "").casefold())
    text = "".join(ch for ch in text if not unicodedata.combining(ch))
    return re.sub(r"\s+", " ", text).strip()


def normalize_lines(value: Any) -> str:
    text = unicodedata.normalize("NFKD", str(value or "").casefold())
    text = "".join(ch for ch in text if not unicodedata.combining(ch))
    text = text.replace("\\r\\n", "\\n").replace("\\r", "\\n")
    return re.sub(r"[ \\t]+", " ", text)


def load_criteria(path: str | Path = DEFAULT_CRITERIA) -> dict[str, Any]:
    data = json.loads(Path(path).read_text(encoding="utf-8"))
    if not isinstance(data.get("criteria"), dict) or not data["criteria"]:
        raise ValueError("Arquivo de criterios vazio ou invalido.")
    return data


def score_response(response: str, rules: dict[str, Any]) -> dict[str, Any]:
    raw = str(response or "")
    normalized = normalize(raw)
    normalized_lines = normalize_lines(raw)
    checks: list[dict[str, Any]] = []

    def add(name: str, passed: bool) -> None:
        checks.append({"name": name, "passed": bool(passed)})

    def contains_term(term: str) -> bool:
        # Números precisam corresponder a um token numérico completo:
        # "68" não pode ser satisfeito por "168" ou "680".
        if re.fullmatch(r"\d+(?:[.,]\d+)?", term):
            return re.search(r"(?<!\d)" + re.escape(term) + r"(?!\d)", normalized) is not None
        return term in normalized

    for group in rules.get("required_any", []):
        terms = [normalize(term) for term in group if normalize(term)]
        add("required_any:" + " | ".join(terms), any(contains_term(term) for term in terms))

    for term in rules.get("required_all", []):
        normalized_term = normalize(term)
        add("required_all:" + normalized_term, bool(normalized_term) and contains_term(normalized_term))

    for pattern in rules.get("patterns", []):
        try:
            passed = re.search(pattern, normalized_lines, flags=re.IGNORECASE | re.MULTILINE) is not None
        except re.error as exc:
            raise ValueError(f"Regex de criterio invalida {pattern!r}: {exc}") from exc
        add("pattern:" + pattern, passed)

    for term in rules.get("forbidden_terms", []):
        normalized_term = normalize(term)
        add("forbidden_absent:" + normalized_term, bool(normalized_term) and normalized_term not in normalized)

    numbered = re.findall(r"(?m)^\s*(\d+)[.)]\s+(.+?)\s*$", raw)
    if "exact_numbered_items" in rules:
        expected = int(rules["exact_numbered_items"])
        found_numbers = [number for number, _ in numbered]
        add(f"exact_numbered_items:{expected}", len(numbered) == expected and found_numbers == [str(i) for i in range(1, expected + 1)])

    if "minimum_numbered_items" in rules:
        minimum = int(rules["minimum_numbered_items"])
        add(f"minimum_numbered_items:{minimum}", len(numbered) >= minimum)

    if "max_words_per_numbered_item" in rules:
        maximum = int(rules["max_words_per_numbered_item"])
        word_counts = [len(re.findall(r"\S+", item)) for _, item in numbered]
        add(f"max_words_per_numbered_item:{maximum}", bool(word_counts) and all(count <= maximum for count in word_counts))

    sentences = [part for part in re.split(r"(?<=[.!?])\s+", raw.strip()) if part.strip()]
    if "exact_sentence_count" in rules:
        add(f"exact_sentence_count:{rules['exact_sentence_count']}", len(sentences) == int(rules["exact_sentence_count"]))
    if "max_sentence_count" in rules:
        maximum = int(rules["max_sentence_count"])
        add(f"max_sentence_count:{maximum}", len(sentences) <= maximum)

    total = len(checks)
    passed = sum(1 for item in checks if item["passed"])
    return {
        "passed": total > 0 and passed == total,
        "checks_passed": passed,
        "checks_total": total,
        "score": round(passed / total, 4) if total else 0.0,
        "checks": checks,
    }


def evaluate_report(report: dict[str, Any], criteria: dict[str, Any] | None = None) -> dict[str, Any]:
    criteria = criteria or load_criteria()
    rules_by_id = criteria["criteria"]
    results_by_id = {
        str(item.get("id")): item
        for item in report.get("results", [])
        if isinstance(item, dict) and item.get("id") is not None
    }

    evaluated = []
    checks_total = checks_passed = cases_passed = 0
    missing = []
    for case_id, rules in rules_by_id.items():
        result = results_by_id.get(case_id)
        if result is None:
            missing.append(case_id)
            scored = score_response("", rules)
        else:
            scored = score_response(result.get("response", ""), rules)
        checks_total += scored["checks_total"]
        checks_passed += scored["checks_passed"]
        cases_passed += int(scored["passed"])
        evaluated.append({"id": case_id, **scored})

    expected_cases = len(rules_by_id)
    actual_cases = len(results_by_id)
    check_rate = checks_passed / checks_total if checks_total else 0.0
    case_rate = cases_passed / expected_cases if expected_cases else 0.0
    minimum_cases = int(criteria.get("minimum_cases", 15))
    minimum_check_rate = float(criteria.get("minimum_check_rate", 0.75))
    minimum_case_rate = float(criteria.get("minimum_case_pass_rate", 0.60))
    enough_cases = actual_cases >= minimum_cases and not missing
    passed = enough_cases and check_rate >= minimum_check_rate and case_rate >= minimum_case_rate

    category_stats = {}
    for item in evaluated:
        source = results_by_id.get(item["id"], {})
        category = str(source.get("category") or "sem_categoria")
        bucket = category_stats.setdefault(category, {"cases_total": 0, "cases_passed": 0, "checks_total": 0, "checks_passed": 0})
        bucket["cases_total"] += 1
        bucket["cases_passed"] += int(item["passed"])
        bucket["checks_total"] += item["checks_total"]
        bucket["checks_passed"] += item["checks_passed"]
    for bucket in category_stats.values():
        bucket["case_pass_rate"] = round(bucket["cases_passed"] / max(1, bucket["cases_total"]), 4)
        bucket["check_rate"] = round(bucket["checks_passed"] / max(1, bucket["checks_total"]), 4)

    summary = {
        "category_summary": category_stats,
        "criteria_version": f"{criteria.get('benchmark', 'BACH')}-criteria-v{criteria.get('schema_version', 1)}",
        "passed": passed,
        "checks_passed": checks_passed,
        "checks_total": checks_total,
        "check_rate": round(check_rate, 4),
        "cases_passed": cases_passed,
        "cases_total": expected_cases,
        "case_pass_rate": round(case_rate, 4),
        "results_received": actual_cases,
        "minimum_cases": minimum_cases,
        "minimum_check_rate": minimum_check_rate,
        "minimum_case_pass_rate": minimum_case_rate,
        "missing_case_ids": missing,
        "manual_review_required": True,
        "note": "Este gate e um filtro automatico deterministico; nao comprova inteligencia geral nem substitui revisao humana.",
    }
    report["automatic_quality"] = {"summary": summary, "cases": evaluated}
    report["quality_gate"] = summary
    report["manual_review_required"] = True
    return summary
