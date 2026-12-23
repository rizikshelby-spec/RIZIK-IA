#!/usr/bin/env python3
"""Auditoria fail-closed da diversidade de respostas antes do SFT BACHGPT.

O auditor mede diversidade lexical por categoria e nunca remove, duplica ou
reescreve exemplos. É um detector de concentração/template, não um avaliador
semântico; a decisão final ainda exige benchmark independente e revisão humana.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any


def normalize_answer(value: Any) -> str:
    text = unicodedata.normalize("NFKC", str(value or "")).casefold()
    text = unicodedata.normalize("NFKD", text)
    text = "".join(char for char in text if not unicodedata.combining(char))
    words = re.findall(r"[^\W_]+", text, flags=re.UNICODE)
    return " ".join(words)


def read_rows(path: str | Path) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    for number, line in enumerate(Path(path).read_text(encoding="utf-8").splitlines(), 1):
        if not line.strip():
            continue
        try:
            row = json.loads(line)
        except json.JSONDecodeError as exc:
            raise ValueError(f"Linha {number}: JSON inválido: {exc}") from exc
        if not isinstance(row, dict):
            raise ValueError(f"Linha {number}: cada conversa precisa ser um objeto JSON.")
        rows.append(row)
    if not rows:
        raise ValueError("O conjunto SFT está vazio.")
    return rows


def _assistant_messages(row: dict[str, Any], number: int) -> list[str]:
    messages = row.get("messages")
    if not isinstance(messages, list):
        raise ValueError(f"Conversa {number}: messages precisa ser uma lista.")
    answers = []
    for message in messages:
        if not isinstance(message, dict):
            raise ValueError(f"Conversa {number}: mensagem inválida.")
        if str(message.get("role", "")).strip().casefold() == "assistant":
            answers.append(str(message.get("content", "")))
    if not answers:
        raise ValueError(f"Conversa {number}: nenhuma mensagem assistant encontrada.")
    return answers


def audit_rows(
    rows: list[dict[str, Any]],
    *,
    min_categories: int = 5,
    min_category_responses: int = 20,
    min_unique_responses: int = 20,
    max_exact_concentration: float = 0.25,
    max_opening_concentration: float = 0.25,
) -> dict[str, Any]:
    if not 0 < max_exact_concentration <= 1 or not 0 < max_opening_concentration <= 1:
        raise ValueError("Limites de concentração precisam estar no intervalo (0, 1].")
    categories: dict[str, list[str]] = defaultdict(list)
    family_counts: dict[str, dict[str, set[str]]] = defaultdict(
        lambda: {"origin": set(), "authorship": set(), "task": set(), "structure": set()}
    )
    source_ids: set[str] = set()
    total_turns = 0
    empty_responses = 0

    for index, row in enumerate(rows, 1):
        category = str(row.get("category", "")).strip()
        source_id = str(row.get("source_id", "")).strip()
        families = row.get("families")
        if not category:
            raise ValueError(f"Conversa {index}: categoria ausente.")
        if not source_id:
            raise ValueError(f"Conversa {index}: source_id ausente.")
        if not isinstance(families, dict):
            raise ValueError(f"Conversa {index}: famílias de proveniência ausentes.")
        source_ids.add(source_id)
        for field in ("origin", "authorship", "task", "structure"):
            value = str(families.get(field, "")).strip()
            if not value:
                raise ValueError(f"Conversa {index}: families.{field} ausente.")
            family_counts[category][field].add(value)

        for answer in _assistant_messages(row, index):
            normalized = normalize_answer(answer)
            total_turns += 1
            if not normalized:
                empty_responses += 1
            categories[category].append(normalized)

    blockers: list[str] = []
    category_report: dict[str, Any] = {}
    if len(categories) < min_categories:
        blockers.append(
            f"categorias insuficientes: {len(categories)}; mínimo exigido: {min_categories}"
        )
    if empty_responses:
        blockers.append(f"respostas vazias: {empty_responses}")

    for category in sorted(categories):
        answers = categories[category]
        frequencies = Counter(answers)
        nonempty = [answer for answer in answers if answer]
        nonempty_frequencies = Counter(nonempty)
        openings = Counter(" ".join(answer.split()[:8]) for answer in nonempty)
        response_count = len(answers)
        unique_count = len(nonempty_frequencies)
        exact_share = (
            max(nonempty_frequencies.values()) / len(nonempty)
            if nonempty and nonempty_frequencies else 1.0
        )
        opening_share = max(openings.values()) / len(nonempty) if nonempty and openings else 1.0
        short_count = sum(len(answer.split()) <= 10 for answer in nonempty)
        short_share = short_count / len(nonempty) if nonempty else 1.0

        category_blockers = []
        if response_count < min_category_responses:
            category_blockers.append(
                f"apenas {response_count} respostas; mínimo {min_category_responses}"
            )
        if unique_count < min_unique_responses:
            category_blockers.append(
                f"apenas {unique_count} respostas distintas; mínimo {min_unique_responses}"
            )
        if exact_share > max_exact_concentration:
            category_blockers.append(
                f"concentração da resposta dominante {exact_share:.4f} > {max_exact_concentration:.4f}"
            )
        if opening_share > max_opening_concentration:
            category_blockers.append(
                f"concentração da abertura de 8 palavras {opening_share:.4f} > {max_opening_concentration:.4f}"
            )
        for reason in category_blockers:
            blockers.append(f"{category}: {reason}")

        top_answer = nonempty_frequencies.most_common(1)[0][0] if nonempty_frequencies else ""
        category_report[category] = {
            "responses": response_count,
            "unique_responses": unique_count,
            "unique_ratio": round(unique_count / max(1, response_count), 4),
            "dominant_exact_share": round(exact_share, 4),
            "dominant_opening_share": round(opening_share, 4),
            "short_responses_le_10_words": short_count,
            "short_response_share": round(short_share, 4),
            "origin_families": len(family_counts[category]["origin"]),
            "authorship_families": len(family_counts[category]["authorship"]),
            "task_families": len(family_counts[category]["task"]),
            "structure_families": len(family_counts[category]["structure"]),
            "dominant_response_sha256": hashlib.sha256(top_answer.encode("utf-8")).hexdigest() if top_answer else None,
            "passed": not category_blockers,
            "blockers": category_blockers,
        }

    return {
        "schema_version": 1,
        "auditor": "BACH-SFT-diversity-v1",
        "status": "passed" if not blockers else "blocked",
        "can_train": not blockers,
        "conversation_count": len(rows),
        "assistant_response_count": total_turns,
        "category_count": len(categories),
        "source_count": len(source_ids),
        "source_ids": sorted(source_ids),
        "records_removed": 0,
        "records_duplicated": 0,
        "source_dataset_mutated": False,
        "thresholds": {
            "minimum_categories": min_categories,
            "minimum_responses_per_category": min_category_responses,
            "minimum_unique_responses_per_category": min_unique_responses,
            "maximum_exact_response_concentration": max_exact_concentration,
            "maximum_8_word_opening_concentration": max_opening_concentration,
        },
        "categories": category_report,
        "blockers": blockers,
        "limitations": [
            "A auditoria mede repetição lexical e concentração, não qualidade semântica.",
            "Passar neste gate não aprova o modelo nem substitui benchmark independente e revisão humana cega.",
        ],
    }


def audit_file(
    data_path: str | Path,
    output_path: str | Path | None = None,
    **kwargs: Any,
) -> dict[str, Any]:
    data_path = Path(data_path)
    raw = data_path.read_bytes()
    report = audit_rows(read_rows(data_path), **kwargs)
    report["dataset_sha256"] = hashlib.sha256(raw).hexdigest()
    if output_path is not None:
        target = Path(output_path)
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return report


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--min-categories", type=int, default=5)
    parser.add_argument("--min-category-responses", type=int, default=20)
    parser.add_argument("--min-unique-responses", type=int, default=20)
    parser.add_argument("--max-exact-concentration", type=float, default=0.25)
    parser.add_argument("--max-opening-concentration", type=float, default=0.25)
    parser.add_argument("--fail-on-blockers", action="store_true")
    args = parser.parse_args()
    if args.min_categories < 1 or args.min_category_responses < 1 or args.min_unique_responses < 1:
        parser.error("os mínimos precisam ser positivos")
    report = audit_file(
        args.data,
        args.output,
        min_categories=args.min_categories,
        min_category_responses=args.min_category_responses,
        min_unique_responses=args.min_unique_responses,
        max_exact_concentration=args.max_exact_concentration,
        max_opening_concentration=args.max_opening_concentration,
    )
    print(json.dumps({
        "status": report["status"],
        "can_train": report["can_train"],
        "conversation_count": report["conversation_count"],
        "assistant_response_count": report["assistant_response_count"],
        "category_count": report["category_count"],
        "blockers": report["blockers"],
        "output": str(args.output),
    }, ensure_ascii=False, indent=2))
    if args.fail_on_blockers and not report["can_train"]:
        raise SystemExit(2)


if __name__ == "__main__":
    main()
