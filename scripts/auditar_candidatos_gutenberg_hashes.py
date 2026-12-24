#!/usr/bin/env python3
"""Download Gutenberg plain-text candidates into an ephemeral directory and audit hashes/overlap.

This is a quarantine-only diagnostic. It never imports data into a corpus, creates splits,
updates permissions, writes training inputs, or starts training.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import tempfile
import time
import unicodedata
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

MAX_DOWNLOAD_BYTES = 20 * 1024 * 1024
USER_AGENT = "BACH-Gutenberg-Quarantine-Audit/1.0 (metadata-and-integrity-check)"
TOKEN_RE = re.compile(r"[^\W_]+", re.UNICODE)


def normalize(value: str) -> str:
    value = unicodedata.normalize("NFKC", value).casefold()
    value = "".join(ch for ch in unicodedata.normalize("NFKD", value)
                    if not unicodedata.combining(ch))
    return " ".join(value.split())


def extract_metadata_and_body(data: bytes, ebook_id: str) -> tuple[str, str, str]:
    text = data.decode("utf-8-sig", errors="strict")
    title_match = re.search(r"(?m)^Title:\s*(.*?)\s*$", text)
    author_match = re.search(r"(?m)^Author:\s*(.*?)\s*$", text)
    if not title_match or not author_match:
        raise ValueError(f"{ebook_id}: campos Title/Author ausentes no cabeçalho Gutenberg")
    if not re.search(rf"\[eBook\s+#\s*{re.escape(ebook_id)}\]", text, re.IGNORECASE):
        raise ValueError(f"{ebook_id}: número do eBook não confere")
    lines = text.splitlines(keepends=True)
    start_idx = next((i for i, line in enumerate(lines)
                      if re.search(r"\*\*\* START OF THE PROJECT GUTENBERG EBOOK .* \*\*\*",
                                    line, re.IGNORECASE)), None)
    end_idx = next((i for i, line in enumerate(lines)
                    if re.search(r"\*\*\* END OF THE PROJECT GUTENBERG EBOOK .* \*\*\*",
                                  line, re.IGNORECASE)), None)
    if start_idx is None or end_idx is None or end_idx <= start_idx:
        raise ValueError(f"{ebook_id}: marcadores START/END ausentes ou inválidos")
    body = "".join(lines[start_idx + 1:end_idx])
    if not body.strip():
        raise ValueError(f"{ebook_id}: corpo vazio")
    return title_match.group(1).strip(), author_match.group(1).strip(), body


def download_record(record: dict[str, Any]) -> bytes:
    source_id = str(record["source_id"])
    match = re.fullmatch(r"PG-(\d+)", source_id)
    if not match:
        raise ValueError(f"ID Gutenberg inválido: {source_id}")
    ebook_id = match.group(1)
    url = f"https://www.gutenberg.org/cache/epub/{ebook_id}/pg{ebook_id}.txt"
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    last_error: Exception | None = None
    for attempt in range(3):
        try:
            with urllib.request.urlopen(request, timeout=45) as response:
                if response.status != 200:
                    raise ValueError(f"{source_id}: HTTP {response.status}")
                data = response.read(MAX_DOWNLOAD_BYTES + 1)
            if len(data) > MAX_DOWNLOAD_BYTES:
                raise ValueError(f"{source_id}: arquivo excede limite de 20 MiB")
            return data
        except (urllib.error.URLError, TimeoutError, OSError) as exc:
            last_error = exc
            if attempt < 2:
                time.sleep(2 ** attempt)
    raise RuntimeError(f"{source_id}: falha ao baixar arquivo oficial: {last_error}")


def body_tokens(body: str) -> list[str]:
    normalized = normalize(body)
    return TOKEN_RE.findall(normalized)


def shingles(tokens: list[str], size: int = 7) -> set[tuple[str, ...]]:
    if len(tokens) < size:
        return set()
    return {tuple(tokens[i:i + size]) for i in range(len(tokens) - size + 1)}


def compare_records(left: dict[str, Any], right: dict[str, Any]) -> dict[str, Any]:
    a = set(tuple(x) for x in left["_shingles"])
    b = set(tuple(x) for x in right["_shingles"])
    intersection = len(a & b)
    union = len(a | b)
    smaller = min(len(a), len(b))
    jaccard = intersection / union if union else 0.0
    containment = intersection / smaller if smaller else 0.0
    return {
        "left": left["source_id"],
        "right": right["source_id"],
        "same_author_family": (
            left.get("author_family_key") or normalize(str(left["author"]))
        ) == (
            right.get("author_family_key") or normalize(str(right["author"]))
        ),
        "shared_7gram_shingles": intersection,
        "jaccard_7gram": round(jaccard, 8),
        "containment_of_smaller_7gram_set": round(containment, 8),
        "duplicate_signal": bool(jaccard >= 0.50 or containment >= 0.80),
        "interpretation": "heuristic_only_requires_manual_review",
    }


def load_discoveries(manifest: dict[str, Any]) -> list[dict[str, Any]]:
    if manifest.get("status") != "quarantine_only_all_permissions_false":
        raise ValueError("Manifesto não está no estado quarantine_only_all_permissions_false")
    policy = manifest.get("policy")
    if not isinstance(policy, dict):
        raise ValueError("Manifesto sem bloco policy válido")

    required_false_flags = (
        "import_started",
        "training_permission",
        "commercial_use_allowed",
        "checkpoint_distribution_permission",
        "legal_reviewed",
        "independent_reviews_complete",
        "training_started",
        "sft_started",
        "checkpoint_modified",
    )
    for flag in required_false_flags:
        if policy.get(flag) is not False:
            raise ValueError(f"Manifesto não está em quarentena: policy.{flag} deve ser false")
    for field in ("train_split", "validation_split", "test_split", "document_sha256"):
        if policy.get(field) is not None:
            raise ValueError(f"Manifesto não está em quarentena: policy.{field} deve ser null")

    discoveries = manifest.get("additional_discoveries_quarantined")
    if not isinstance(discoveries, list) or len(discoveries) != 5:
        raise ValueError("Esperados exatamente cinco registros adicionais em quarentena")
    for record in discoveries:
        if not isinstance(record, dict):
            raise ValueError("Registro de candidato inválido")
        source_id = str(record.get("source_id", ""))
        match = re.fullmatch(r"PG-([0-9]+)", source_id)
        if not match:
            raise ValueError(f"ID Gutenberg inválido: {source_id}")
        ebook_id = match.group(1)
        if record.get("ebook_url") != f"https://www.gutenberg.org/ebooks/{ebook_id}":
            raise ValueError(f"{source_id}: URL de catálogo não corresponde ao ID")
        for field in ("title", "author"):
            if not isinstance(record.get(field), str) or not record[field].strip():
                raise ValueError(f"{source_id}: campo {field} ausente")
        if record.get("status") != "triage_only_hash_pinned_diagnostic_only":
            raise ValueError(f"{source_id}: status de hash-pinning inesperado")
        if not re.fullmatch(r"[0-9a-f]{64}", str(record.get("source_sha256", "")).lower()):
            raise ValueError(f"{record.get('source_id')}: source_sha256 ausente/inválido")
        if not re.fullmatch(r"[0-9a-f]{64}", str(record.get("body_sha256", "")).lower()):
            raise ValueError(f"{record.get('source_id')}: body_sha256 ausente/inválido")
        required_record_flags = (
            "training_permission",
            "commercial_use_allowed",
            "checkpoint_distribution_permission",
            "independent_reviews_complete",
            "imported",
        )
        for field in required_record_flags:
            if record.get(field) is not False:
                raise ValueError(f"{source_id}: {field} deve permanecer false")
        if record.get("split") is not None:
            raise ValueError(f"{source_id}: split inesperado em quarentena")
        for field in ("legal_reviewed", "training_started", "sft_started", "checkpoint_modified"):
            if field in record and record[field] is not False:
                raise ValueError(f"{source_id}: {field} deve permanecer false")
    return discoveries


def audit(manifest_path: Path) -> dict[str, Any]:
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    discoveries = load_discoveries(manifest)
    checked: list[dict[str, Any]] = []
    with tempfile.TemporaryDirectory(prefix="bach-gutenberg-quarantine-") as temp:
        temp_dir = Path(temp)
        for record in discoveries:
            data = download_record(record)
            raw_path = temp_dir / f"{record['source_id']}.txt"
            raw_path.write_bytes(data)
            ebook_id = str(record["source_id"]).split("-", 1)[1]
            expected_url = f"https://www.gutenberg.org/ebooks/{ebook_id}"
            if record.get("ebook_url") != expected_url:
                raise ValueError(f"{record['source_id']}: URL de catálogo não confere")
            title, author, body = extract_metadata_and_body(data, ebook_id)
            if normalize(title) != normalize(str(record["title"])):
                raise ValueError(f"{record['source_id']}: título divergente: {title!r}")
            if normalize(str(record["author"])) not in normalize(author):
                raise ValueError(f"{record['source_id']}: autoria divergente: {author!r}")
            body_bytes = body.encode("utf-8")
            raw_sha256 = hashlib.sha256(data).hexdigest()
            body_sha256 = hashlib.sha256(body_bytes).hexdigest()
            if raw_sha256 != str(record["source_sha256"]).lower():
                raise ValueError(f"{record['source_id']}: hash bruto mudou desde o pin")
            if body_sha256 != str(record["body_sha256"]).lower():
                raise ValueError(f"{record['source_id']}: hash do corpo mudou desde o pin")
            tokens = body_tokens(body)
            canonical_author = str(record["author"]).strip()
            row = {
                "source_id": record["source_id"],
                "title": title,
                "author": canonical_author,
                "source_author_metadata": author,
                "author_family_key": normalize(canonical_author),
                "ebook_url": record["ebook_url"],
                "download_url": f"https://www.gutenberg.org/cache/epub/{ebook_id}/pg{ebook_id}.txt",
                "raw_sha256": raw_sha256,
                "body_sha256": body_sha256,
                "raw_bytes": len(data),
                "body_bytes": len(body_bytes),
                "body_lines": len(body.splitlines()),
                "body_word_tokens": len(tokens),
                "source_date_metadata": record.get("original_publication"),
                "triage_status": "downloaded_hash_pinned_diagnostic_only",
                "training_permission": False,
                "commercial_use_allowed": False,
                "imported": False,
                "_shingles": [list(x) for x in sorted(shingles(tokens))],
            }
            checked.append(row)
        comparisons = []
        same_author_pairs = []
        for i, left in enumerate(checked):
            for right in checked[i + 1:]:
                item = compare_records(left, right)
                comparisons.append(item)
                if item["same_author_family"]:
                    same_author_pairs.append(item)
    for row in checked:
        row.pop("_shingles", None)
    return {
        "schema_version": 1,
        "status": "completed_diagnostic_only_all_sources_quarantined",
        "created_at": "generated_by_workflow",
        "source_catalog": "Project Gutenberg plain-text UTF-8 files; exact URLs recorded per item",
        "records_count": len(checked),
        "same_author_comparisons_count": len(same_author_pairs),
        "records": checked,
        "pairwise_comparisons": comparisons,
        "same_author_comparisons": same_author_pairs,
        "duplicate_signal_count": sum(1 for item in comparisons if item["duplicate_signal"]),
        "limits": [
            "SHA-256 pins the downloaded Project Gutenberg raw file and extracted body bytes; it is not a legal-rights opinion.",
            "Seven-token shingle overlap is a heuristic, not semantic or textual-identity proof.",
            "Comparisons cover only the five additional discoveries in this manifest, not the 14-item review queue or the 23-source base corpus.",
            "Author-family matching uses the canonical author in the candidate catalog; the raw Project Gutenberg header is preserved separately.",
            "The files were held only in an ephemeral runner directory and were not committed or uploaded.",
        ],
        "comparison_scope": {
            "source_ids": [row["source_id"] for row in checked],
            "within_additional_discoveries_only": True,
            "existing_14_candidate_queue_compared": False,
            "approved_23_source_corpus_compared": False,
            "duplicate_screening_complete": False,
        },
        "permissions": {
            "training_permission": False,
            "commercial_use_allowed": False,
            "checkpoint_distribution_permission": False,
            "independent_reviews_complete": False,
        },
        "side_effects": {
            "source_text_committed": False,
            "corpus_imported": False,
            "rag_or_embeddings_updated": False,
            "splits_assigned": False,
            "training_started": False,
            "sft_started": False,
            "checkpoint_modified": False,
        },
        "next_gate": "Three distinct human reviews bound to each exact body SHA-256, followed by rights and diversity preflight.",
    }


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--manifest", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    result = audit(args.manifest)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n",
                            encoding="utf-8")
    print(json.dumps({
        "status": result["status"],
        "records_count": result["records_count"],
        "same_author_comparisons_count": result["same_author_comparisons_count"],
        "duplicate_signal_count": result["duplicate_signal_count"],
        "training_started": result["side_effects"]["training_started"],
        "checkpoint_modified": result["side_effects"]["checkpoint_modified"],
        "report": str(args.output),
    }, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
