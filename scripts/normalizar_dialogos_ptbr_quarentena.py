#!/usr/bin/env python3
"""Conservative variation of repeated BACH PT-BR dialogue wrappers."""
from __future__ import annotations
import argparse, hashlib, json, re
from pathlib import Path

PREFIXES = (
    r"^claro\s*[!,.…:]\s*",
    r"^vamos por partes\s*[.!…:]\s*",
    r"^uma forma simples de entender(?: é esta)?\s*:\s*",
)
SUFFIXES = (
    r"\s*se quiser, posso detalhar um exemplo\s*[.!…]?\s*$",
    r"\s*o importante é adaptar isso à situação concreta\s*[.!…]?\s*$",
)
ALTERNATIVE_OPENINGS = (
    "Na prática, ", "Em resumo, ", "Vale olhar assim: ",
    "Um jeito de pensar nisso: ", "De forma direta, ",
    "Considere este ponto: ", "Para começar, ",
    "Em termos simples, ", "Uma leitura possível: ",
    "O ponto principal é: ",
)

def clean_answer(value: str, variant_index: int = 0) -> str:
    text = value.strip()
    changed_prefix = False
    candidate = re.sub(r"^(?:claro|vamos por partes|uma forma simples de entender(?: é esta)?)\b[!,.…:]?\s*", "", text, count=1, flags=re.IGNORECASE).strip()
    if candidate and candidate != text:
        text = candidate
        changed_prefix = True
    for pattern in SUFFIXES:
        candidate = re.sub(pattern, "", text, count=1, flags=re.IGNORECASE).strip()
        if candidate:
            text = candidate
    text = re.sub(r"\s+", " ", text).strip()
    if changed_prefix and text:
        text = ALTERNATIVE_OPENINGS[variant_index % len(ALTERNATIVE_OPENINGS)] + text
    return text

def transform(source: Path, destination: Path) -> dict:
    raw = source.read_bytes()
    rows = [json.loads(line) for line in raw.decode("utf-8").splitlines() if line.strip()]
    changed = 0
    for row in rows:
        before = row["assistant"]
        suffix = re.search(r"(\d+)$", str(row.get("example_id", "")))
        variant_index = int(suffix.group(1)) if suffix else len(row)
        after = clean_answer(before, variant_index)
        if after and after != before:
            row["assistant"] = after
            changed += 1
    encoded = "".join(json.dumps(row, ensure_ascii=False, separators=(",", ":")) + "\n" for row in rows).encode("utf-8")
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_bytes(encoded)
    return {
        "records": len(rows),
        "changed_answers": changed,
        "source_sha256": hashlib.sha256(raw).hexdigest(),
        "candidate_sha256": hashlib.sha256(encoded).hexdigest(),
        "candidate_bytes": len(encoded),
        "transformation": "replace repeated generic openings with ten varied neutral structures and remove repeated generic closings; preserve substantive answer text, user text, IDs, categories and provenance",
        "human_quality_reviewed": False,
        "training_authorized_by_transform": False,
        "quarantine": True,
    }

def main():
    p = argparse.ArgumentParser()
    p.add_argument("input", type=Path)
    p.add_argument("output", type=Path)
    p.add_argument("--report", type=Path, required=True)
    a = p.parse_args()
    report = transform(a.input, a.output)
    a.report.parent.mkdir(parents=True, exist_ok=True)
    a.report.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(report, ensure_ascii=False, indent=2))

if __name__ == "__main__":
    main()
