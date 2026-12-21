#!/usr/bin/env python3
"""Audit a small Dataseek SciELO sample against official SciELO ArticleMeta XML.

Read-only metadata audit. Full article text is processed in memory only to compute
SHA-256 and simple PII flags; it is never persisted in the report or an artifact.
No record receives training permission from this script.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import time
import xml.etree.ElementTree as ET
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

DATASET_ID = "dataseek/ptbr-scielo"
SOURCE_ID = "DATASEEK-PTBR-SCIELO-ARTIGOS"
LICENSE_ACCEPT = {
    ("by", "3.0"),
    ("by", "4.0"),
    ("cc0", "1.0"),
}
LICENSE_RE = re.compile(
    r"(?:creativecommons\.org/licenses|spdx\.org/licenses)/"
    r"(by-nc-nd|by-nc-sa|by-nc|by-nd|by-sa|by)"
    r"(?:/|-)([0-9]+\.[0-9]+)",
    re.I,
)
CC0_RE = re.compile(
    r"(?:creativecommons\.org/publicdomain/zero|spdx\.org/licenses/cc0)"
    r"(?:/|-)(1\.0)",
    re.I,
)
EMAIL_RE = re.compile(r"(?<![\w.+-])[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}(?![\w.-])")
CPF_RE = re.compile(r"(?<!\d)\d{3}[.]?\d{3}[.]?\d{3}[- ]?\d{2}(?!\d)")
CNPJ_RE = re.compile(r"(?<!\d)\d{2}[.]?\d{3}[.]?\d{3}[/ ]?\d{4}[- ]?\d{2}(?!\d)")
PHONE_RE = re.compile(r"(?<!\d)(?:\+55\s?)?\(?\d{2}\)?\s?9?\d{4}[- ]?\d{4}(?!\d)")
ARTICLEMETA_ENDPOINTS = (
    ("http://articlemeta.scielo.org/api/v1/article/", True),
    ("http://articlemeta.scielo.org/api/v1/article", False),
)


def sha256_text(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def local_name(tag: str) -> str:
    return tag.rsplit("}", 1)[-1].split(":")[-1].casefold()


def descendants_text(node: ET.Element | None) -> str:
    if node is None:
        return ""
    return " ".join(" ".join(part.strip() for part in node.itertext() if part.strip()).split())


def extract_xml_fields(xml_text: str) -> dict[str, Any]:
    """Extract only the primary article-meta fields, never titles in references."""
    try:
        root = ET.fromstring(xml_text)
    except ET.ParseError as exc:
        raise ValueError(f"articlemeta_invalid_xml:{exc}") from exc

    front = next((node for node in root.iter() if local_name(node.tag) == "front"), None)
    if front is None:
        raise ValueError("articlemeta_missing_front")
    article_meta = next(
        (node for node in front if local_name(node.tag) == "article-meta"),
        None,
    )
    if article_meta is None:
        raise ValueError("articlemeta_missing_primary_article_meta")

    journal_meta = next(
        (node for node in front if local_name(node.tag) == "journal-meta"),
        None,
    )

    def tag_nodes(node: ET.Element | None, wanted: str) -> list[ET.Element]:
        if node is None:
            return []
        return [item for item in node.iter() if local_name(item.tag) == wanted]

    dois: list[str] = []
    titles: list[str] = []
    journals: list[str] = []
    years: list[str] = []
    authors: list[str] = []
    license_urls: list[str] = []

    for node in tag_nodes(article_meta, "article-id"):
        pub_type = next(
            (value for key, value in node.attrib.items() if local_name(key) == "pub-id-type"),
            ""
        ).casefold()
        value = descendants_text(node)
        if value and (pub_type == "doi" or value.casefold().startswith("10.")):
            dois.append(value)

    for title_group in tag_nodes(article_meta, "title-group"):
        for title_node in title_group:
            if local_name(title_node.tag) == "article-title":
                value = descendants_text(title_node)
                if value:
                    titles.append(value)

    for node in tag_nodes(journal_meta, "journal-title"):
        value = descendants_text(node)
        if value:
            journals.append(value)

    for contrib_group in tag_nodes(article_meta, "contrib-group"):
        for contrib in contrib_group:
            if local_name(contrib.tag) != "contrib":
                continue
            contrib_type = next(
                (value for key, value in contrib.attrib.items() if local_name(key) == "contrib-type"),
                ""
            ).casefold()
            if contrib_type == "author":
                value = descendants_text(contrib)
                if value:
                    authors.append(value)

    for pub_date in tag_nodes(article_meta, "pub-date"):
        year = next(
            (descendants_text(child) for child in pub_date.iter() if local_name(child.tag) == "year"),
            ""
        )
        if year:
            years.append(year)

    for permissions in tag_nodes(article_meta, "permissions"):
        for license_node in permissions.iter():
            if local_name(license_node.tag) != "license":
                continue
            href = next(
                (value for key, value in license_node.attrib.items() if local_name(key) == "href"),
                ""
            )
            if href:
                license_urls.append(href.strip())

    unique = lambda values: list(dict.fromkeys(values))
    return {
        "dois": unique(dois),
        "titles": unique(titles),
        "journals": unique(journals),
        "years": unique(years),
        "authors": unique(authors),
        "license_urls": unique(license_urls),
    }


def classify_licenses(license_urls: list[str]) -> dict[str, Any]:
    parsed = []
    for url in license_urls:
        folded = url.casefold()
        match = LICENSE_RE.search(folded)
        cc0_match = CC0_RE.search(folded)
        if cc0_match:
            family, version = "cc0", cc0_match.group(1)
        elif match:
            family, version = match.group(1).casefold(), match.group(2)
        else:
            parsed.append({"url": url, "family": "unknown", "version": "", "compatible": False})
            continue
        compatible = (family, version) in LICENSE_ACCEPT
        parsed.append({
            "url": url,
            "family": family,
            "version": version,
            "compatible": compatible,
        })

    if not parsed:
        status = "blocked_license_missing"
    elif any(not item["compatible"] for item in parsed):
        status = "blocked_license_incompatible_or_unknown"
    else:
        status = "candidate_license_compatible_pending_human_review"
    return {"status": status, "licenses": parsed}


def pii_flags(text: str) -> list[str]:
    flags = []
    for name, pattern in (
        ("possible_email", EMAIL_RE),
        ("possible_cpf", CPF_RE),
        ("possible_cnpj", CNPJ_RE),
        ("possible_phone", PHONE_RE),
    ):
        if pattern.search(text):
            flags.append(name)
    return flags


def fetch_articlemeta(doc_id: str, session=None, timeout: int = 8) -> tuple[str, str]:
    """Resolve a SciELO PID using the two documented legacy ArticleMeta route forms."""
    if session is None:
        import requests
        session = requests.Session()

    errors = []
    for base, include_collection in ARTICLEMETA_ENDPOINTS:
        params = {"code": doc_id, "format": "xmlrsps"}
        if include_collection:
            params["collection"] = "scl"
        try:
            response = session.get(base, params=params, timeout=timeout)
            if response.status_code == 200 and response.text.lstrip().startswith("<"):
                # Parse now, so a 200 HTML error page is not accepted.
                ET.fromstring(response.text)
                return response.text, response.url
            errors.append(f"{response.status_code}:{response.url}")
        except Exception as exc:  # network/API failures are recorded as metadata status
            errors.append(f"{type(exc).__name__}:{exc}")
    raise RuntimeError("articlemeta_unresolved:" + " | ".join(errors[-4:]))


def audit_sample(
    rows: list[dict[str, Any]],
    *,
    revision: str,
    api_delay_seconds: float = 0.4,
    session=None,
) -> dict[str, Any]:
    records = []
    counts: dict[str, int] = {}
    for index, row in enumerate(rows):
        doc_id = str(row.get("doc_id", "")).strip()
        text = str(row.get("text", ""))
        entry: dict[str, Any] = {
            "sample_index": index,
            "doc_id": doc_id,
            "source": str(row.get("source", "")),
            "language": str(row.get("lang", "")),
            "year_dataset": row.get("year"),
            "doctype_dataset": str(row.get("doctype", "")),
            "characters_dataset": row.get("n_chars"),
            "text_characters_observed": len(text),
            "text_sha256": sha256_text(text),
            "possible_pii_flags": pii_flags(text),
            "articlemeta_status": "unresolved",
            "license_status": "blocked_unresolved",
            "training_permission": False,
            "commercial_use_allowed": False,
            "legal_reviewed": False,
        }
        if not doc_id:
            entry["articlemeta_error"] = "missing_doc_id"
        else:
            try:
                xml_text, api_url = fetch_articlemeta(doc_id, session=session)
                fields = extract_xml_fields(xml_text)
                license_result = classify_licenses(fields["license_urls"])
                entry.update({
                    "articlemeta_status": "resolved",
                    "articlemeta_url": api_url,
                    "doi": fields["dois"],
                    "titles": fields["titles"],
                    "authors": fields["authors"],
                    "journals": fields["journals"],
                    "years": fields["years"],
                    "license_urls": fields["license_urls"],
                    "license_status": license_result["status"],
                    "parsed_licenses": license_result["licenses"],
                })
                if license_result["status"] != "candidate_license_compatible_pending_human_review":
                    entry["record_status"] = license_result["status"]
                elif not fields["dois"]:
                    entry["record_status"] = "blocked_article_doi_missing"
                elif entry["possible_pii_flags"]:
                    entry["record_status"] = "blocked_possible_pii_review"
                else:
                    entry["record_status"] = "candidate_only_not_approved"
            except Exception as exc:
                entry["articlemeta_error"] = str(exc)[:2000]
                entry["record_status"] = "blocked_articlemeta_unresolved"
        records.append(entry)
        counts[entry["record_status"]] = counts.get(entry["record_status"], 0) + 1
        if index + 1 < len(rows) and api_delay_seconds > 0:
            time.sleep(api_delay_seconds)

    return {
        "schema_version": 1,
        "status": "sample_audit_completed_pending_human_review",
        "dataset_id": DATASET_ID,
        "dataset_revision": revision,
        "upstream_api": "SciELO ArticleMeta API",
        "collection": "scl",
        "sampled_records": len(records),
        "counts_by_status": counts,
        "training_permission": False,
        "commercial_use_allowed": False,
        "legal_reviewed": False,
        "training_started": False,
        "article_text_persisted": False,
        "policy": {
            "candidate_licenses_only": ["CC-BY-3.0", "CC-BY-4.0", "CC0-1.0"],
            "block": ["CC-BY-NC", "CC-BY-NC-ND", "CC-BY-NC-SA", "CC-BY-ND", "CC-BY-SA-unreviewed", "missing_or_unknown"],
            "pii_review": "Pattern scan only; a clean scan does not prove absence of personal/sensitive data.",
            "human_review_required": True,
        },
        "records": records,
    }


def load_sample(sample_size: int, revision: str, start_offset: int = 100_000) -> list[dict[str, Any]]:
    from datasets import load_dataset

    stream = load_dataset(DATASET_ID, split="train", streaming=True, revision=revision)
    # The previous deterministic buffer sample only covered the first 2,000
    # ordered records (all 2010). Start later in the split to inspect another
    # temporal slice without downloading/persisting the complete corpus.
    if start_offset > 0:
        stream = stream.skip(start_offset)
    stream = stream.shuffle(seed=20261221, buffer_size=1000)
    selected = []
    for row in stream:
        selected.append(dict(row))
        if len(selected) >= sample_size:
            break
    return selected


def main() -> None:
    import argparse
    import json
    from pathlib import Path
    from huggingface_hub import HfApi

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sample-size", type=int, default=12)
    parser.add_argument("--output", default="artifacts/scielo-license-audit/report.json")
    parser.add_argument("--delay", type=float, default=0.4)
    args = parser.parse_args()
    if args.sample_size < 1 or args.sample_size > 100:
        raise SystemExit("--sample-size deve estar entre 1 e 100.")
    if args.delay < 0 or args.delay > 10:
        raise SystemExit("--delay deve estar entre 0 e 10 segundos.")
    info = HfApi().dataset_info(DATASET_ID, revision="main", files_metadata=True)
    revision = str(info.sha)
    sample_start_offset = 100_000
    rows = load_sample(args.sample_size, revision, start_offset=sample_start_offset)
    report = audit_sample(rows, revision=revision, api_delay_seconds=args.delay)
    report["dataset_revision_resolved"] = revision
    report["sample_start_offset"] = sample_start_offset
    report["sample_method"] = "skip_100000_then_deterministic_buffer_shuffle_seed_20261221_from_pinned_streaming_split"
    report["artifact_contains_full_text"] = False
    target = Path(args.output)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({
        "status": report["status"],
        "dataset_revision": revision,
        "sampled_records": report["sampled_records"],
        "counts_by_status": report["counts_by_status"],
        "training_permission": False,
        "training_started": False,
        "article_text_persisted": False,
        "report": str(target),
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
