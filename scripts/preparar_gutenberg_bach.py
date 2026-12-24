#!/usr/bin/env python3
"""Prepare a Gutenberg batch only after three independent item-level reviews per work.

The source commit, original manifest and item-level rights registry are pinned.
Every cleaned work is hash-checked before it enters a new, immutable output folder.
No OASST/dialogue data is included in this pretraining corpus.
"""
from __future__ import annotations

import argparse
from datetime import date
import csv
import hashlib
import json
import tempfile
import time
import urllib.error
import urllib.request
from collections import Counter
from pathlib import Path

SOURCE_REPOSITORY = "rizikloop-creator/HARUNEXA"
SOURCE_COMMIT = "0c2a8119f21cb12e1a745954a145ed7075e86e40"
EXPECTED_APPROVAL = "user-authorization:chat-2026-12-15-gutenberg-batch"
EXPECTED_HELDOUT = {"55797", "67935"}
MAX_DOWNLOAD_BYTES = 8 * 1024 * 1024
MAX_DOWNLOAD_ATTEMPTS = 5
TRANSIENT_HTTP_STATUS = {408, 425, 429, 500, 502, 503, 504}
USER_AGENT = "BACHGPT-approved-public-domain-corpus/1.0"
BACH_LICENSE_MARKER = "Public-Domain-Reviewed-Brazil"
PREPARATION_STATUS = "CANDIDATE_PREPARED_PENDING_STRICT_PREFLIGHT"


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
    """Valida qualquer lote Gutenberg itemizado, sem relaxar as provas por obra.

    Novas obras só entram quando aparecem tanto no manifesto quanto no
    rights_registry.tsv e cada uma possui decisão/aprovação explícita.
    """
    if manifest.get("approved_by") != "project_owner":
        raise PermissionError("The Gutenberg batch is not marked as owner-approved.")
    approval_evidence = str(manifest.get("evidence", "")).strip()
    if not approval_evidence.startswith("user-authorization:"):
        raise PermissionError("The Gutenberg batch is missing explicit owner authorization evidence.")
    if not str(manifest.get("batch", "")).strip():
        raise ValueError("The Gutenberg batch needs a stable batch identifier.")
    if manifest.get("not_mixed_with_54829_windows") is False:
        raise PermissionError("The previously approved #54829 windows must remain separate.")

    works = manifest.get("works")
    if not isinstance(works, list) or len(works) < 5:
        raise ValueError("Expected at least 5 whole works: 3 train, 1 validation and 1 test.")
    ids = [str(work.get("ebook_id", "")).strip() for work in works]
    if any(not item.isdigit() for item in ids):
        raise ValueError("Each Gutenberg ebook_id must be numeric.")
    if len(set(ids)) != len(ids) or set(registry) != {f"gutenberg-{item}" for item in ids}:
        raise PermissionError("Manifest work IDs do not exactly match the reviewed rights registry.")

    counts = Counter(str(work.get("split", "")) for work in works)
    if counts["train"] < 3 or counts["validation"] < 1 or counts["test"] < 1:
        raise ValueError(
            "Whole-work split needs at least 3 train works, 1 validation work and 1 test work."
        )
    invalid_splits = set(counts) - {"train", "validation", "test"}
    if invalid_splits:
        raise ValueError(f"Unexpected whole-work split labels: {sorted(invalid_splits)}")
    actual_holdouts = {
        str(work["ebook_id"])
        for work in works
        if work["split"] in {"validation", "test"}
    }
    declared_holdouts = {str(item).strip() for item in manifest.get("held_out_whole_works", [])}
    if not declared_holdouts or declared_holdouts != actual_holdouts:
        raise PermissionError("Declared whole-work validation/test holdouts differ from the manifest splits.")

    for work in works:
        ebook_id = str(work["ebook_id"])
        record = registry[f"gutenberg-{ebook_id}"]
        required_work_fields = (
            "title", "author", "publication_year", "source_url",
            "license_evidence_url", "clean_sha256", "chars",
        )
        if any(not str(work.get(field, "")).strip() for field in required_work_fields):
            raise ValueError(f"gutenberg-{ebook_id}: manifest is missing required work metadata.")
        digest = str(work["clean_sha256"]).lower()
        if len(digest) != 64 or any(char not in "0123456789abcdef" for char in digest):
            raise ValueError(f"gutenberg-{ebook_id}: invalid cleaned-text SHA-256.")
        try:
            character_count = int(work["chars"])
        except (TypeError, ValueError) as exc:
            raise ValueError(f"gutenberg-{ebook_id}: invalid character count.") from exc
        if character_count < 500:
            raise ValueError(f"gutenberg-{ebook_id}: cleaned work is too short.")

        checks = {
            "work_title": work["title"],
            "author": work["author"],
            "publication_year": str(work["publication_year"]),
            "source_url": work["source_url"],
        }
        for field, expected in checks.items():
            if str(record.get(field, "")).strip() != str(expected).strip():
                raise PermissionError(
                    f"gutenberg-{ebook_id}: registry {field} differs from the approved manifest."
                )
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
        # Owner confirmation and a public-domain estimate are not independent reviews.
        # Require three distinct reviewers, each bound to the exact cleaned-text SHA-256.
        if record.get("reviewer") != "project_owner_confirmed":
            raise PermissionError(f"gutenberg-{ebook_id}: legacy owner confirmation is missing.")
        reviewed_at = str(record.get("reviewed_at", "")).strip()
        try:
            date.fromisoformat(reviewed_at)
        except ValueError as exc:
            raise PermissionError(f"gutenberg-{ebook_id}: reviewed_at must be an ISO date.") from exc
        if len(str(record.get("rights_note", ""))) < 100:
            raise PermissionError(f"gutenberg-{ebook_id}: item-level rights note is incomplete.")
        if not str(record.get("attribution_obligations", "")).strip():
            raise PermissionError(f"gutenberg-{ebook_id}: attribution obligations are missing.")

        review_specs = (
            ("content", ("edition_integrity_verified", "third_party_materials_reviewed", "privacy_reviewed")),
            ("rights", ("jurisdiction_brazil", "rights_verified", "training_permitted", "adaptation_permitted")),
            ("commercial", ("model_training_permitted", "commercial_use_permitted", "checkpoint_distribution_permitted")),
        )
        reviewer_ids = []
        for prefix, scope_fields in review_specs:
            review = _review_record(record, prefix, scope_fields)
            reviewer = review["reviewer_pseudonym"]
            if not reviewer or reviewer.casefold() == "project_owner_confirmed":
                raise PermissionError(f"gutenberg-{ebook_id}: independent {prefix} reviewer is missing.")
            reviewer_ids.append(reviewer.casefold())
            if review["decision"].casefold() != "approve":
                raise PermissionError(f"gutenberg-{ebook_id}: independent {prefix} review is not approved.")
            if not review["independent_from_project_owner"]:
                raise PermissionError(f"gutenberg-{ebook_id}: {prefix} reviewer is not independent from project owner.")
            if review["document_sha256"] != digest:
                raise PermissionError(f"gutenberg-{ebook_id}: {prefix} review SHA-256 does not match the exact cleaned text.")
            try:
                date.fromisoformat(review["review_date"])
            except ValueError as exc:
                raise PermissionError(f"gutenberg-{ebook_id}: {prefix} review date must be ISO YYYY-MM-DD.") from exc
            if len(review["evidence_ref"]) < 8:
                raise PermissionError(f"gutenberg-{ebook_id}: {prefix} review evidence reference is missing.")
            if not all(review[field] for field in scope_fields):
                raise PermissionError(f"gutenberg-{ebook_id}: {prefix} review scope is incomplete.")
        if len(set(reviewer_ids)) != 3:
            raise PermissionError(f"gutenberg-{ebook_id}: content, rights and commercial reviewers must be three distinct people.")
    return works


def resolve_source_revision(manifest: dict) -> tuple[str, str]:
    repository = str(manifest.get("source_repository", SOURCE_REPOSITORY)).strip()
    commit = str(manifest.get("source_commit", SOURCE_COMMIT)).strip().lower()
    if repository != SOURCE_REPOSITORY:
        raise PermissionError("Gutenberg text must be fetched from the reviewed HARUNEXA repository.")
    if len(commit) != 40 or any(char not in "0123456789abcdef" for char in commit):
        raise PermissionError("source_commit must be a full pinned 40-character Git commit SHA.")
    return repository, commit


def download_clean_text(
    ebook_id: str,
    source_repository: str = SOURCE_REPOSITORY,
    source_commit: str = SOURCE_COMMIT,
) -> tuple[bytes, str]:
    relative = f"data/raw/gutenberg_approved/{ebook_id}-clean.txt"
    url = (
        f"https://raw.githubusercontent.com/{source_repository}/"
        f"{source_commit}/{relative}"
    )
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    payload = b""
    for attempt in range(1, MAX_DOWNLOAD_ATTEMPTS + 1):
        try:
            with urllib.request.urlopen(request, timeout=90) as response:
                payload = response.read(MAX_DOWNLOAD_BYTES + 1)
                if response.status != 200:
                    raise ValueError(f"HTTP {response.status}")
            break
        except urllib.error.HTTPError as exc:
            if exc.code not in TRANSIENT_HTTP_STATUS or attempt >= MAX_DOWNLOAD_ATTEMPTS:
                raise RuntimeError(
                    f"Could not retrieve pinned Gutenberg work #{ebook_id}: {exc}"
                ) from exc
            # raw.githubusercontent.com pode limitar conexões temporariamente.
            # Repetir apenas erros transitórios; 403/404 continuam sendo falhas definitivas.
            time.sleep(min(30, 2 ** (attempt - 1)))
        except (urllib.error.URLError, TimeoutError) as exc:
            if attempt >= MAX_DOWNLOAD_ATTEMPTS:
                raise RuntimeError(
                    f"Could not retrieve pinned Gutenberg work #{ebook_id}: {exc}"
                ) from exc
            time.sleep(min(30, 2 ** (attempt - 1)))
    if len(payload) > MAX_DOWNLOAD_BYTES or len(payload) < 500:
        raise ValueError(f"Unexpected cleaned-text size for Gutenberg #{ebook_id}.")
    return payload, url


def _registry_bool(value: object) -> bool:
    return str(value or "").strip().casefold() in {"yes", "true", "1"}


def _review_record(
    registry_record: dict[str, str],
    prefix: str,
    scope_fields: tuple[str, ...],
) -> dict:
    return {
        "reviewer_pseudonym": str(registry_record.get(f"{prefix}_reviewer_pseudonym", "")).strip(),
        "decision": str(registry_record.get(f"{prefix}_decision", "")).strip(),
        "review_date": str(registry_record.get(f"{prefix}_review_date", "")).strip(),
        "evidence_ref": str(registry_record.get(f"{prefix}_evidence_ref", "")).strip(),
        "independent_from_project_owner": _registry_bool(
            registry_record.get(f"{prefix}_independent_from_project_owner", "")
        ),
        "document_sha256": str(
            registry_record.get(f"{prefix}_document_sha256", "")
        ).strip().lower(),
        **{
            field: _registry_bool(registry_record.get(f"{prefix}_{field}", ""))
            for field in scope_fields
        },
    }


def build_source_record(work: dict, registry_record: dict[str, str], approval_evidence: str) -> dict:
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
        "permission_reference": approval_evidence,
        "authorization_evidence": approval_evidence,
        "license_evidence_url": registry_record["license_evidence_url"],
        "attribution_obligations": registry_record["attribution_obligations"],
        "review_status": "three_independent_item_level_reviews_approved",
        "independent_review_verification": "validated_by_preparer_against_exact_text_sha256",
        "training_authorized_by_preparer": False,
        "sft_authorized_by_preparer": False,
        "strict_preflight_required": True,
        "content_review": _review_record(
            registry_record,
            "content",
            ("edition_integrity_verified", "third_party_materials_reviewed", "privacy_reviewed"),
        ),
        "independent_rights_review": _review_record(
            registry_record,
            "rights",
            ("jurisdiction_brazil", "rights_verified", "training_permitted", "adaptation_permitted"),
        ),
        "commercial_review": _review_record(
            registry_record,
            "commercial",
            ("model_training_permitted", "commercial_use_permitted", "checkpoint_distribution_permitted"),
        ),
        "rights_registry_record": dict(registry_record),
        "review_scope_note": (
            "O preparador só emite este registro após validar três revisões independentes, por pessoas distintas, "
            "com evidência e SHA-256 idêntico ao texto limpo. O preparador não cria nem preenche decisões humanas."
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
    approval_evidence = str(source_manifest["evidence"]).strip()
    source_repository, source_commit = resolve_source_revision(source_manifest)

    prepared: list[tuple[dict, bytes, str]] = []
    for work in works:
        payload, retrieval_url = downloader(str(work["ebook_id"]), source_repository, source_commit)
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

    output_dir.parent.mkdir(parents=True, exist_ok=True)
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
            sources.append(build_source_record(work, registry_record, approval_evidence))
            documents.append({
                "path": filename,
                "source_id": source_id,
                "sha256": sha256_bytes(payload),
                "split": split,
                "ebook_id": ebook_id,
                "title": work["title"],
                "author": work["author"],
                "genre": str(registry_record.get("genre", "")).strip(),
                "publication_year": str(work["publication_year"]),
                "characters": len(payload.decode("utf-8")),
                "content_family": "literature",
                "families": {
                    "origin": f"project-gutenberg-work-{ebook_id}",
                    "authorship": f"literary-author:{work['author']}",
                    "task": "literature",
                    "structure": f"whole-work-{ebook_id}",
                },
                "retrieval_url": retrieval_url,
                "source_url": work["source_url"],
                "rights_registry_filename": registry_record["filename"],
                "rights_registry_reviewer": registry_record["reviewer"],
                "rights_registry_reviewed_at": registry_record["reviewed_at"],
            })

        provenance = {
            "schema_version": 1,
            "corpus_id": f"bach-{source_manifest['batch']}",
            "source_repository": source_repository,
            "source_commit": source_commit,
            "source_manifest_sha256": sha256_bytes(manifest_path.read_bytes()),
            "rights_registry_sha256": sha256_bytes(registry_path.read_bytes()),
            "authorization_evidence": approval_evidence,
            "rights_scope": "Brazilian public-domain source texts with three independent item-level reviews checked against exact cleaned-text SHA-256; strict corpus scale, authorship diversity and holdout preflight remain required.",
            "review_limitation": "This workflow validates item-level rights evidence but does not authorize pretraining or SFT. The exact-manifest strict preflight must pass before any tokenizer training or optimizer step.",
            "independent_review_verification": "validated_by_preparer_against_exact_text_sha256",
            "training_authorized_by_preparer": False,
            "sft_authorized_by_preparer": False,
            "strict_preflight_required": True,
            "sources": sources,
            "documents": documents,
        }
        (temporary / "fontes.json").write_text(
            json.dumps(provenance, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )
        report = {
            "status": PREPARATION_STATUS,
            "preparation_complete": True,
            "independent_review_verification": "validated_by_preparer_against_exact_text_sha256",
            "training_authorized_by_preparer": False,
            "sft_authorized_by_preparer": False,
            "strict_preflight_required": True,
            "authorization_evidence": approval_evidence,
            "source_commit": source_commit,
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
