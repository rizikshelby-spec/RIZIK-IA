#!/usr/bin/env python3
"""Auditoria estrutural e de repetição de diálogos PT-BR; não avalia semântica."""
from __future__ import annotations
import argparse, collections, hashlib, json, re, unicodedata
from pathlib import Path

def normalize(text: str) -> str:
    text = unicodedata.normalize("NFKD", str(text).casefold())
    text = "".join(ch for ch in text if not unicodedata.combining(ch))
    return " ".join(re.findall(r"[a-z0-9]+", text))

def messages_from(row: dict) -> tuple[str, str]:
    if isinstance(row.get("user"), str) and isinstance(row.get("assistant"), str):
        return row["user"], row["assistant"]
    messages = row.get("messages")
    if isinstance(messages, list):
        user = next((m.get("content", "") for m in messages if isinstance(m, dict) and m.get("role") == "user"), "")
        assistant = next((m.get("content", "") for m in reversed(messages) if isinstance(m, dict) and m.get("role") == "assistant"), "")
        if isinstance(user, str) and isinstance(assistant, str):
            return user, assistant
    raise ValueError("Registro sem campos user/assistant ou messages compatíveis")

def top_counts(values, limit=20):
    return [{"value": value, "count": count} for value, count in collections.Counter(values).most_common(limit)]

def audit(path: Path, manifest_path: Path | None = None) -> dict:
    raw = path.read_bytes()
    rows = [json.loads(line) for line in raw.decode("utf-8").splitlines() if line.strip()]
    pairs = [messages_from(row) for row in rows]
    users = [normalize(u) for u, _ in pairs]
    answers = [normalize(a) for _, a in pairs]
    openings3 = [" ".join(a.split()[:3]) for a in answers]
    openings5 = [" ".join(a.split()[:5]) for a in answers]
    phrase_docs = {}
    for n in (3, 4, 5):
        counts = collections.Counter()
        for answer in answers:
            words = answer.split()
            counts.update(set(" ".join(words[i:i+n]) for i in range(max(0, len(words)-n+1))))
        phrase_docs[str(n)] = {
            "phrases_in_3plus_answers": sum(v >= 3 for v in counts.values()),
            "top_repeated_phrases": [{"phrase": k, "answer_count": v} for k, v in counts.most_common(20) if v >= 3],
        }
    word_counts = sorted(len(a.split()) for a in answers)
    def quantile(q):
        return word_counts[round((len(word_counts)-1)*q)] if word_counts else 0
    report = {
        "schema_version": 1,
        "input": str(path),
        "file_sha256": hashlib.sha256(raw).hexdigest(),
        "records": len(rows),
        "unique_questions": len(set(users)),
        "unique_answers": len(set(answers)),
        "exact_duplicate_answer_groups": sum(v > 1 for v in collections.Counter(answers).values()),
        "opening_3_word_unique": len(set(openings3)),
        "opening_3_word_top": top_counts(openings3, 20),
        "opening_5_word_unique": len(set(openings5)),
        "opening_5_word_top": top_counts(openings5, 20),
        "repeated_phrase_document_frequency": phrase_docs,
        "assistant_words": {"min": word_counts[0] if word_counts else 0, "median": quantile(.5), "p90": quantile(.9), "max": word_counts[-1] if word_counts else 0},
        "category_counts": dict(sorted(collections.Counter(str(r.get("category", "unknown")) for r in rows).items())),
        "semantic_quality_assessed": False,
        "training_authorized_by_this_report": False,
    }
    if manifest_path:
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        source = (manifest.get("sources") or [{}])[0]
        report["manifest"] = {
            "source_id": source.get("id"),
            "license": source.get("license"),
            "training_permission": source.get("training_permission", False),
            "commercial_use_allowed": source.get("commercial_use_allowed", False),
            "checkpoint_distribution_allowed": source.get("checkpoint_distribution_allowed", False),
            "independent_reviews_complete": source.get("independent_reviews_complete", False),
            "declared_sha256": source.get("dataset_sha256"),
            "sha256_matches": source.get("dataset_sha256") == report["file_sha256"],
        }
    return report

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("jsonl", type=Path)
    parser.add_argument("--manifest", type=Path)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    report = audit(args.jsonl, args.manifest)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({k: report[k] for k in ("records", "unique_questions", "unique_answers", "opening_3_word_unique", "opening_3_word_top", "assistant_words", "semantic_quality_assessed")}, ensure_ascii=False, indent=2))
    print("Relatório:", args.output)

if __name__ == "__main__":
    main()
