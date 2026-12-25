#!/usr/bin/env python3
"""Compara gerações já produzidas; nunca lê os casos congelados nem treina."""
from __future__ import annotations
import argparse, collections, hashlib, json, re, statistics
from pathlib import Path

def read_predictions(path: Path):
    rows = [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]
    by_id = {}
    for row in rows:
        rid = str(row.get("eval_id", ""))
        if not rid or rid in by_id:
            raise ValueError(f"eval_id ausente ou duplicado em {path}: {rid!r}")
        if not isinstance(row.get("prompt_sha256"), str) or not re.fullmatch(r"[0-9a-f]{64}", row["prompt_sha256"]):
            raise ValueError(f"prompt_sha256 inválido para {rid}")
        if not isinstance(row.get("output"), str):
            raise ValueError(f"output ausente para {rid}")
        by_id[rid] = row
    return by_id

def normalize(text):
    return " ".join(re.findall(r"[\wÀ-ÿ]+", text.casefold()))

def summarize(rows):
    outputs = [normalize(r["output"]) for r in rows.values()]
    words = [len(x.split()) for x in outputs]
    openings = collections.Counter(" ".join(x.split()[:5]) for x in outputs if x)
    return {
        "n": len(rows),
        "empty": sum(not x for x in outputs),
        "unique_outputs": len(set(outputs)),
        "unique_output_ratio": round(len(set(outputs))/len(outputs), 4) if outputs else 0,
        "unique_5_word_openings": len(openings),
        "top_5_word_openings": [{"opening": k, "count": v} for k,v in openings.most_common(10)],
        "output_words": {"median": statistics.median(words) if words else 0, "max": max(words, default=0)},
    }

def compare(small_path: Path, previous_path: Path, expected_n=200, human_review_path: Path | None=None):
    small, previous = read_predictions(small_path), read_predictions(previous_path)
    if set(small) != set(previous):
        raise ValueError("Os modelos não usaram exatamente os mesmos eval_id; comparação inválida.")
    if len(small) != expected_n:
        raise ValueError(f"Esperados {expected_n} casos de avaliação; recebidos {len(small)}.")
    for rid in small:
        if small[rid]["prompt_sha256"] != previous[rid]["prompt_sha256"]:
            raise ValueError(f"Hash do prompt diverge entre modelos: {rid}")
    report = {
        "schema_version": 1,
        "evaluation_count": len(small),
        "same_prompt_hashes": True,
        "small_model": summarize(small),
        "previous_round": summarize(previous),
        "human_semantic_score": None,
        "good_bad_examples": [],
        "evaluation_is_measurement_only": True,
        "training_permission": False,
    }
    if human_review_path:
        reviews = [json.loads(line) for line in human_review_path.read_text(encoding="utf-8").splitlines() if line.strip()]
        for review in reviews:
            rid, label = str(review.get("eval_id", "")), str(review.get("label", ""))
            if rid not in small or label not in {"good", "bad", "uncertain"}:
                raise ValueError(f"Revisão humana inválida: {rid}")
            report["good_bad_examples"].append({
                "eval_id": rid, "label": label,
                "small_output": small[rid]["output"],
                "previous_output": previous[rid]["output"],
                "reviewer_note": str(review.get("note", "")),
            })
        report["human_review_count"] = len(reviews)
    return report

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--small", type=Path, required=True)
    parser.add_argument("--previous", type=Path, required=True)
    parser.add_argument("--expected-n", type=int, default=200)
    parser.add_argument("--human-review", type=Path)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    report = compare(args.small, args.previous, args.expected_n, args.human_review)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(report, ensure_ascii=False, indent=2))
if __name__ == "__main__":
    main()
