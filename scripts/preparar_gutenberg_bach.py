#!/usr/bin/env python3
"""Prepare the exact owner-approved Brazilian public-domain Gutenberg batch for BACH.

The source commit, original manifest and item-level rights registry are pinned.
Every cleaned work is hash-checked before it enters a new, immutable output folder.
No OASST/dialogue data is included in this pretraining corpus.
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import json
import tempfile
import urllib.error
import urllib.request
from collections import Counter
from pathlib import Path

SOURCE_REPOSITORY = "rizikloop-creator/HARUNEXA"
SOURCE_COMMIT = "0c2a8119f21cb12e1a745954a145ed7075e86e40"
EXPECTED_APPROVAL = "user-authorization:chat-2026-12-15-gutenberg-batch"
EXPECTED_HELDOUT = {"55797", "67935"}
MAX_DOWNLOAD_BYTES = 8 * 1024 * 1024
USER_AGENT = "BACHGPT-approved-public-domain-corpus/1.0"
BACH_LICENSE_MARKER = "Public-Domain-Reviewed-Brazil"


def sha256_bytes(payload: bytes) -> str:
    return hashlib.sha256(payload).hexdigest()


def read_registry(path: Path) -> dict[str, dict[str, str]]:
    with path.open("r", encoding="utf-8-sig", newline="") as stream:
        rows = list(csv.DictReader(stream, delimiter="\t"))
    result: dict[str, dict[str, str]] = {}
    for row in rows:
        identifier = str(row.get("filename", "")).strip()
        if not identifier or identifier in result:
            raise ValueError("Rights registry contains a missing or duplicate filename.")
        result[identifier] = row
    return result


def validate_approved_batch(
    manifest: dict,
    registry: dict[str, dict[str, str]],
) -> list[dict]:
    if manifest.get("approved_by") != "project_owner":
        raise PermissionError("The Gutenberg batch is not marked as owner-approved.")
    if manifest.get("evidence") != EXPECTED_APPROVAL:
        raise PermissionError("The Gutenberg owner-approval evidence does not match.")
    if manifest.get("not_mixed_with_54829_windows") is not True:
        raise PermissionError("The previously approved #54829 windows must remain separate.")
    if set(manifest.get("held_out_whole_works", [])) != EXPECTED_HELDOUT:
        raise PermissionError("The whole-work validation/test holdouts have changed.")

    works = manifest.get("works")
    if not isinstance(works, list) or len(works) != 12:
        raise ValueError("Expected the exact 12-work reviewed batch.")
    ids = [str(work.get("ebook_id", "")).strip() for work in works]
    if len(set(ids)) != 12 or set(registry) != {f"gutenberg-{item}" for item in ids}:
        raise PermissionError("Manifest work IDs do not exactly match the reviewed rights registry.")

    counts = Counter(str(work.get("split", "")) for work in works)
    if counts != Counter({"train": 10, "validation": 1, "test": 1}):
        raise ValueError(f"Unexpected whole-work split assignment: {dict(counts)}")
    if {str(work["ebook_id"]) for work in works if work["split"] in {"validation", "test"}} != EXPECTED_HELDOUT:
        raise PermissionError("Validation/test books differ from the approved whole-work holdouts.")

    for work in works:
        ebook_id = str(work["ebook_id"])
        record = registry[f"gutenberg-{ebook_id}"]
        checks = {
            "work_title": work["title"],
            "author": work["author"],
            "publication_year": str(work["publication_year"]),
            "source_url": work["source_url"],
        }
        for field, expected in checks.items():
            if str(record.get(field, "")).strip() != str(expected).strip():
                raise PermissionError(f"gutenberg-{ebook_id}: registry {field} differs from the approved manifest.")
        if record.get("decision") != "approve":
            raise PermissionError(f"gutenberg-{ebook_id}: rights decision is not approve.")
        if record.get("work_rights_status") != "verified_public_domain":
            raise PermissionError(f"gutenberg-{ebook_id}: work is not verified public domain.")
        if record.get("translation_rights_status") != "not_applicable" or str(record.get("translator", "")).strip():
            raise PermissionError(f"gutenberg-{ebook_id}: translation/edition rights are not clear.")
        if record.get("license") != "Public-Domain":
            raise PermissionError(f"gutenberg-{ebook_id}: unexpected underlying rights classification.")
        for field in ("training_permission", "commercial_use_permission", "checkpoint_distribution_permission"):
            if record.get(field) != "yes":
                raise PermissionError(f"gutenberg-{ebook_id}: {field} is not authorized.")
        if record.get("license_evidence_url") != work.get("license_evidence_url"):
            raise PermissionError(f"gutenberg-{ebook_id}: legal evidence URL differs.")
        if record.get("reviewer") != "project_owner_confirmed" or record.get("reviewed_at") != "2026-12-15":
            raise PermissionError(f"gutenberg-{ebook_id}: owner review metadata differs from the approved registry.")
        if len(str(record.get("rights_note", ""))) < 100:
            raise PermissionError(f"gutenberg-{ebook_id}: item-level rights note is incomplete.")
        if not str(record.get("attribution_obligations", "")).strip():
            raise PermissionError(f"gutenberg-{ebook_id}: attribution obligations are missing.")
    return works


def download_clean_text(ebook_id: str) -> tuple[bytes, str]:
    relative = f"data/raw/gutenberg_approved/{ebook_id}-clean.txt"
    url = (
        f"https://raw.githubusercontent.com/{SOURCE_REPOSITORY}/"
        f"{SOURCE_COMMIT}/{relative}"
    )
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    try:
        with urllib.request.urlopen(request, timeout=90) as response:
            payload = response.read(MAX_DOWNLOAD_BYTES + 1)
            if response.status != 200:
                raise ValueError(f"HTTP {response.status}")
    except (urllib.error.URLError, urllib.error.HTTPError, TimeoutError) as exc:
        raise RuntimeError(f"Could not retrieve pinned Gutenberg work #{ebook_id}: {exc}") from exc
    if len(payload) > MAX_DOWNLOAD_BYTES or len(payload) < 500:
        raise ValueError(f"Unexpected cleaned-text size for Gutenberg #{ebook_id}.")
    return payload, url


def build_source_record(work: dict, registry_record: dict[str, str]) -> dict:
    source_id = f"gutenberg-{work['ebook_id']}"
    return {
        "id": source_id,
        "title": work["title"],
        "author": work["author"],
        "url": work["source_url"],
        "license": BACH_LICENSE_MARKER,
        "access_date": "2026-12-21",
        "training_permission": True,
        "commercial_use_allowed": True,
        "legal_reviewed": True,
        "review_note": registry_record["rights_note"],
        "permission_reference": EXPECTED_APPROVAL,
        "authorization_evidence": EXPECTED_APPROVAL,
        "license_evidence_url": registry_record["license_evidence_url"],
        "attribution_obligations": registry_record["attribution_obligations"],
        "review_status": "owner_confirmed_item_level_rights_review",
        "rights_registry_record": dict(registry_record),
        "review_scope_note": (
            "Revisão humana item a item registrada no rights_registry.tsv do lote aprovado. "
            "Não é apresentada como parecer jurídico externo nem como revisão independente por três revisores."
        ),
    }


def prepare_corpus(
    manifest_path: Path,
    registry_path: Path,
    output_dir: Path,
    downloader=download_clean_text,
) -> dict:
    if output_dir.exists():
        raise FileExistsError(f"Output directory already exists; refusing to overwrite: {output_dir}")
    source_manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    rights = read_registry(registry_path)
    works = validate_approved_batch(source_manifest, rights)

    prepared: list[tuple[dict, bytes, str]] = []
    for work in works:
        payload, retrieval_url = downloader(str(work["ebook_id"]))
        text = payload.decode("utf-8", errors="strict")
        actual_sha = sha256_bytes(payload)
        if actual_sha != work["clean_sha256"]:
            raise ValueError(
                f"gutenberg-{work['ebook_id']}: cleaned SHA-256 mismatch "
                f"(expected {work['clean_sha256']}, received {actual_sha})."
            )
        if len(text) != int(work["chars"]):
            raise ValueError(f"gutenberg-{work['ebook_id']}: cleaned character count differs.")
        if "\ufffd" in text or "project gutenberg" in text.casefold() or "www.gutenberg.org" in text.casefold():
            raise ValueError(f"gutenberg-{work['ebook_id']}: replacement character or platform wrapper detected.")
        prepared.append((work, payload, retrieval_url))

    temporary = Path(tempfile.mkdtemp(prefix=".bach-gutenberg-", dir=str(output_dir.parent)))
    try:
        documents = []
        sources = []
        split_counts = Counter()
        for work, payload, retrieval_url in prepared:
            ebook_id = str(work["ebook_id"])
            source_id = f"gutenberg-{ebook_id}"
            filename = f"{source_id}.txt"
            (temporary / filename).write_bytes(payload)
            split = str(work["split"])
            split_counts[split] += 1
            registry_record = rights[source_id]
            sources.append(build_source_record(work, registry_record))
            documents.append({
                "path": filename,
                "source_id": source_id,
                "sha256": sha256_bytes(payload),
                "split": split,
                "ebook_id": ebook_id,
                "title": work["title"],
                "author": work["author"],
                "publication_year": str(work["publication_year"]),
                "characters": len(payload.decode("utf-8")),
                "retrieval_url": retrieval_url,
                "source_url": work["source_url"],
                "rights_registry_filename": registry_record["filename"],
                "rights_registry_reviewer": registry_record["reviewer"],
                "rights_registry_reviewed_at": registry_record["reviewed_at"],
            })

        provenance = {
            "schema_version": 1,
            "corpus_id": "bach-gutenberg-approved-ptbr-2026-12-15",
            "source_repository": SOURCE_REPOSITORY,
            "source_commit": SOURCE_COMMIT,
            "source_manifest_sha256": sha256_bytes(manifest_path.read_bytes()),
            "rights_registry_sha256": sha256_bytes(registry_path.read_bytes()),
            "authorization_evidence": EXPECTED_APPROVAL,
            "rights_scope": "Brazilian public-domain source texts; training, commercial use and checkpoint distribution are approved in the item-level registry.",
            "review_limitation": "Owner-confirmed item-level registry review; no external legal opinion or independent multi-reviewer process is claimed.",
            "sources": sources,
            "documents": documents,
        }
        (temporary / "fontes.json").write_text(
            json.dumps(provenance, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )
        report = {
            "status": "AUTHORIZED_CORPUS_PREPARED",
            "authorization_evidence": EXPECTED_APPROVAL,
            "source_commit": SOURCE_COMMIT,
            "work_count": len(documents),
            "train_works": split_counts["train"],
            "validation_works": split_counts["validation"],
            "test_works": split_counts["test"],
            "train_characters": sum(item["characters"] for item in documents if item["split"] == "train"),
            "validation_characters": sum(item["characters"] for item in documents if item["split"] == "validation"),
            "test_characters": sum(item["characters"] for item in documents if item["split"] == "test"),
            "split_is_by_whole_work": True,
            "text_hashes_verified": True,
            "word_sequence_preserved_by_source_preparation": True,
            "rights_scope": provenance["rights_scope"],
            "review_limitation": provenance["review_limitation"],
            "documents": documents,
            "training_started": False,
            "checkpoint_modified": False,
        }
        (temporary / "preparation-report.json").write_text(
            json.dumps(report, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )
        output_dir.parent.mkdir(parents=True, exist_ok=True)
        temporary.rename(output_dir)
    except Exception:
        if temporary.exists():
            for path in temporary.iterdir():
                path.unlink()
            temporary.rmdir()
        raise
    return report


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--manifest", type=Path, default=Path("data/gutenberg_approved/manifest-2026-12-15.json"))
    parser.add_argument("--rights-registry", type=Path, default=Path("data/gutenberg_approved/rights_registry.tsv"))
    parser.add_argument("--output-dir", type=Path, default=Path("/tmp/bach-gutenberg-corpus"))
    args = parser.parse_args()
    report = prepare_corpus(args.manifest, args.rights_registry, args.output_dir)
    print(json.dumps({
        key: report[key] for key in (
            "status", "work_count", "train_works", "validation_works", "test_works",
            "train_characters", "validation_characters", "test_characters",
            "split_is_by_whole_work", "text_hashes_verified", "training_started",
        )
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
