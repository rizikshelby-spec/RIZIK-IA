#!/usr/bin/env python3
"""Audit a small Dataseek SciELO sample against official SciELO ArticleMeta XML.

Read-only metadata audit. Full article text is processed in memory only to compute
SHA-256 and simple PII flags; it is never persisted in the report or an artifact.
No record receives training permission from this script.
"""
from __future__ import annotations

import argparse
import hashlib
from html.parser import HTMLParser
import json
import re
import time
import unicodedata
import xml.etree.ElementTree as ET
from pathlib import Path
from typing import Any
from urllib.parse import quote, urlparse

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


class CrossrefResolutionError(RuntimeError):
    pass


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


class _SciELOPageParser(HTMLParser):
    """Collect only canonical DOI metadata and Creative Commons license hrefs."""
    def __init__(self):
        super().__init__()
        self.dois: list[str] = []
        self.license_urls: list[str] = []

    def handle_starttag(self, tag, attrs):
        values = {str(key).casefold(): str(value or "").strip() for key, value in attrs if key}
        if tag.casefold() == "meta":
            name = (values.get("name") or values.get("property") or "").casefold()
            content = values.get("content", "")
            if name in {"citation_doi", "dc.identifier", "dc.identifier.doi"} and content:
                if content.casefold().startswith("10."):
                    self.dois.append(content)
        href = values.get("href", "")
        if href:
            if "creativecommons.org/licenses/" in href.casefold() or "creativecommons.org/publicdomain/zero/" in href.casefold():
                self.license_urls.append(href)


def extract_page_fields(html_text: str, doc_id: str) -> dict[str, Any]:
    """Extract page-level license and DOI from the official SciELO article landing page."""
    parser = _SciELOPageParser()
    parser.feed(html_text)
    # The standard SciELO DOI convention is not trusted by itself: accept it
    # only when that exact DOI appears in the article page's own HTML.
    candidate = f"10.1590/{doc_id}"
    if candidate.casefold() in html_text.casefold():
        parser.dois.append(candidate)
    return {
        "dois": list(dict.fromkeys(parser.dois)),
        "license_urls": list(dict.fromkeys(parser.license_urls)),
    }


def fetch_article_page_metadata(doc_id: str, session=None, timeout: int = 10) -> tuple[dict[str, Any], str]:
    """Cross-check ArticleMeta against the official SciELO article landing page."""
    if session is None:
        import requests
        session = requests.Session()
    response = session.get(
        "https://www.scielo.br/scielo.php",
        params={"script": "sci_arttext", "pid": doc_id, "lng": "en"},
        timeout=timeout,
        headers={"User-Agent": "BACH-SciELO-License-Audit/1.0 (metadata-only; contact: project-owner)"},
    )
    if response.status_code != 200:
        raise RuntimeError(f"scielo_article_page_http_{response.status_code}")
    hostname = (urlparse(response.url).hostname or "").casefold()
    if not (hostname == "scielo.br" or hostname.endswith(".scielo.br")):
        raise RuntimeError("scielo_article_page_redirected_outside_official_domain")
    fields = extract_page_fields(response.text, doc_id)
    if not fields["license_urls"]:
        raise RuntimeError("scielo_article_page_license_missing")
    return fields, response.url


def normalize_title(value: str) -> str:
    decomposed = unicodedata.normalize("NFKD", str(value or "").casefold())
    without_marks = "".join(ch for ch in decomposed if not unicodedata.combining(ch))
    return "".join(ch for ch in without_marks if ch.isalnum())


def fetch_crossref_metadata(doi: str, session=None, timeout: int = 12) -> dict[str, Any]:
    """Resolve a DOI through Crossref and return its deposited bibliographic/license metadata."""
    if session is None:
        import requests
        session = requests.Session()
    url = "https://api.crossref.org/works/" + quote(doi, safe="")
    response = session.get(
        url,
        timeout=timeout,
        headers={"User-Agent": "BACH-SciELO-License-Audit/1.0"},
    )
    if response.status_code != 200:
        raise RuntimeError(f"crossref_http_{response.status_code}")
    payload = response.json()
    message = payload.get("message") or {}
    registered_doi = str(message.get("DOI", "")).strip()
    if registered_doi.casefold() != doi.casefold():
        raise RuntimeError("crossref_doi_mismatch")
    titles = [str(item).strip() for item in message.get("title", []) if str(item).strip()]
    license_rows = message.get("license") or []
    license_urls = []
    license_details = []
    for item in license_rows:
        if not isinstance(item, dict):
            continue
        url_value = str(item.get("URL", "")).strip()
        if not url_value:
            continue
        license_urls.append(url_value)
        license_details.append({
            "url": url_value,
            "content_version": str(item.get("content-version", "")),
            "start": item.get("start"),
            "delay_in_days": item.get("delay-in-days"),
        })
    return {
        "doi": registered_doi,
        "titles": list(dict.fromkeys(titles)),
        "license_urls": list(dict.fromkeys(license_urls)),
        "license_details": license_details,
        "publisher": str(message.get("publisher", "")),
        "type": str(message.get("type", "")),
        "published": message.get("published") or message.get("published-print") or message.get("published-online"),
    }


def audit_sample(
    rows: list[dict[str, Any]],
    *,
    revision: str,
    api_delay_seconds: float = 0.4,
    session=None,
) -> dict[str, Any]:
    if session is None:
        import requests
        session = requests.Session()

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
                entry["articlemeta_status"] = "resolved"
                entry["articlemeta_url"] = api_url

                page_fields = None
                article_page_url = ""
                page_error = ""
                try:
                    page_fields, article_page_url = fetch_article_page_metadata(doc_id, session=session)
                    entry["article_page_status"] = "resolved"
                except Exception as exc:
                    page_error = str(exc)[:2000]
                    entry["article_page_status"] = "unavailable"
                    entry["official_page_crosscheck_error"] = page_error

                article_dois = fields["dois"]
                candidate_doi = article_dois[0] if article_dois else f"10.1590/{doc_id}"
                try:
                    crossref = fetch_crossref_metadata(candidate_doi, session=session)
                except Exception as exc:
                    raise CrossrefResolutionError(str(exc)) from exc
                crossref_title_matches = any(
                    normalize_title(title) == normalize_title(xml_title)
                    for title in crossref["titles"]
                    for xml_title in fields["titles"]
                )
                # ArticleMeta is the primary per-article SciELO rights record.
                # Crossref is a DOI/title cross-check; its license field may be
                # absent or contain TDM permissions that are not the article's
                # publication license. Compare only explicit Creative Commons
                # license URLs when Crossref actually deposits one.
                xml_license_result = classify_licenses(fields["license_urls"])
                crossref_cc_license_urls = [
                    url for url in crossref["license_urls"]
                    if (
                        "creativecommons.org/licenses/" in url.casefold()
                        or "creativecommons.org/publicdomain/zero/" in url.casefold()
                        or "spdx.org/licenses/cc0" in url.casefold()
                    )
                ]
                crossref_license_result = (
                    classify_licenses(crossref_cc_license_urls)
                    if crossref_cc_license_urls
                    else {"status": "not_deposited", "licenses": []}
                )

                xml_license_keys = sorted(
                    (item["family"], item["version"], item["compatible"])
                    for item in xml_license_result["licenses"]
                )
                crossref_license_keys = sorted(
                    (item["family"], item["version"], item["compatible"])
                    for item in crossref_license_result["licenses"]
                )
                license_agreement = None
                if crossref_cc_license_urls:
                    license_agreement = bool(xml_license_keys) and xml_license_keys == crossref_license_keys
                page_license_agreement = None
                page_doi_agreement = None
                if page_fields is not None:
                    page_license_result = classify_licenses(page_fields["license_urls"])
                    page_license_keys = sorted(
                        (item["family"], item["version"], item["compatible"])
                        for item in page_license_result["licenses"]
                    )
                    page_license_agreement = bool(xml_license_keys) and xml_license_keys == page_license_keys
                    page_doi_agreement = (
                        not page_fields["dois"]
                        or crossref["doi"].casefold() in {doi.casefold() for doi in page_fields["dois"]}
                    )
                else:
                    page_license_result = None
                license_conflict = (
                    license_agreement is False or page_license_agreement is False
                )
                corroboration_values = [
                    value for value in (license_agreement, page_license_agreement)
                    if value is not None
                ]
                license_sources_agree = (
                    False if license_conflict
                    else (all(corroboration_values) if corroboration_values else None)
                )

                article_doi_agreement = (
                    not article_dois
                    or crossref["doi"].casefold() in {doi.casefold() for doi in article_dois}
                )
                doi_verified = article_doi_agreement and crossref_title_matches
                if page_fields is not None:
                    doi_verified = doi_verified and bool(page_doi_agreement)

                verified_dois = [crossref["doi"]]
                if article_dois:
                    verified_dois = list(dict.fromkeys(article_dois + verified_dois))
                if page_fields and page_fields["dois"]:
                    verified_dois = list(dict.fromkeys(verified_dois + page_fields["dois"]))

                entry.update({
                    "articlemeta_status": "resolved",
                    "crossref_status": "resolved",
                    "crossref_doi": crossref["doi"],
                    "crossref_titles": crossref["titles"],
                    "crossref_publisher": crossref["publisher"],
                    "crossref_work_type": crossref["type"],
                    "crossref_license_urls": crossref["license_urls"],
                    "crossref_cc_license_urls": crossref_cc_license_urls,
                    "crossref_license_details": crossref["license_details"],
                    "crossref_license_status": crossref_license_result["status"],
                    "crossref_title_matches_articlemeta": crossref_title_matches,
                    "article_page_url": article_page_url or None,
                    "article_page_doi": page_fields["dois"] if page_fields else [],
                    "article_page_license_urls": page_fields["license_urls"] if page_fields else [],
                    "articlemeta_doi": article_dois,
                    "articlemeta_license_urls": fields["license_urls"],
                    "doi": verified_dois,
                    "doi_source_agreement": doi_verified,
                    "license_source_agreement": license_sources_agree,
                    "article_page_license_agreement": page_license_agreement,
                    "titles": fields["titles"],
                    "authors": fields["authors"],
                    "journals": fields["journals"],
                    "years": fields["years"],
                    "license_urls": fields["license_urls"],
                    "license_status": xml_license_result["status"],
                    "parsed_licenses": xml_license_result["licenses"],
                })
                if not crossref_title_matches:
                    entry["record_status"] = "blocked_crossref_title_mismatch"
                elif not article_doi_agreement or page_doi_agreement is False:
                    entry["record_status"] = "blocked_doi_source_disagreement"
                elif license_conflict:
                    entry["record_status"] = "blocked_license_source_disagreement"
                elif xml_license_result["status"] != "candidate_license_compatible_pending_human_review":
                    entry["record_status"] = xml_license_result["status"]
                elif entry["possible_pii_flags"]:
                    entry["record_status"] = "blocked_possible_pii_review"
                elif str(row.get("doctype", "")).casefold() in {"case-report", "clinical-trial", "clinical-case"}:
                    entry["record_status"] = "blocked_sensitive_doctype_review"
                else:
                    entry["record_status"] = "candidate_only_not_approved"
            except CrossrefResolutionError as exc:
                entry["crossref_status"] = "unresolved"
                entry["crossref_error"] = str(exc)[:2000]
                entry["record_status"] = "blocked_crossref_unresolved"
            except Exception as exc:
                if entry["articlemeta_status"] == "resolved":
                    entry["metadata_crosscheck_error"] = str(exc)[:2000]
                    entry["record_status"] = "blocked_metadata_crosscheck_unresolved"
                else:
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
        "upstream_api": "SciELO ArticleMeta API + Crossref REST API + official SciELO article landing page (when accessible)",
        "collection": "scl",
        "license_crosscheck_required": True,
        "doi_crosscheck_required": True,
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
            "license_crosscheck": "ArticleMeta is the primary per-article license source. Explicit CC license metadata in Crossref and the official SciELO page, when present, must agree with ArticleMeta. Missing Crossref license metadata is recorded as not_deposited, not as a conflict. Non-CC TDM terms are retained but are not classified as article CC licenses.",
            "crossref_doi": "The PID-derived 10.1590/{PID} DOI is accepted only when Crossref returns that exact DOI and an exact normalized title match.",
            "fallback": "If the official SciELO article page returns HTTP 403, ArticleMeta remains the primary per-article license source and Crossref is used for DOI/title corroboration; any explicit CC license conflict remains blocking."
        },
        "records": records,
    }


EXPECTED_DATASET_ROWS = 154_218
SAMPLE_WINDOW_BUFFER = 1_000


def sample_window_plan(
    sample_size: int,
    expected_rows: int = EXPECTED_DATASET_ROWS,
    window_count: int = 4,
) -> list[dict[str, int]]:
    """Distribui a amostra por janelas ao longo da coleção, sem fingir aleatoriedade global."""
    if sample_size < 1 or sample_size > 100:
        raise ValueError("sample_size deve estar entre 1 e 100.")
    count = min(window_count, sample_size)
    if expected_rows < count:
        raise ValueError("expected_rows é menor que o número de janelas.")
    base, remainder = divmod(sample_size, count)
    max_offset = max(0, expected_rows - SAMPLE_WINDOW_BUFFER)
    plan = []
    for index in range(count):
        offset = round(max_offset * index / max(1, count - 1))
        plan.append({
            "window": index,
            "offset": offset,
            "sample_count": base + (1 if index < remainder else 0),
        })
    return plan


def load_sample(sample_size: int, revision: str) -> list[dict[str, Any]]:
    from datasets import load_dataset

    selected: list[dict[str, Any]] = []
    plan = sample_window_plan(sample_size)
    for item in plan:
        stream = load_dataset(
            DATASET_ID, split="train", streaming=True, revision=revision
        )
        stream = stream.skip(item["offset"]).shuffle(
            seed=20261221 + item["window"],
            buffer_size=SAMPLE_WINDOW_BUFFER,
        )
        window_rows = []
        for row in stream:
            window_rows.append(dict(row))
            if len(window_rows) >= item["sample_count"]:
                break
        if len(window_rows) != item["sample_count"]:
            raise RuntimeError(
                f"janela {item['window']} retornou {len(window_rows)} "
                f"de {item['sample_count']} registros esperados"
            )
        selected.extend(window_rows)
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
    sample_plan = sample_window_plan(args.sample_size)
    rows = load_sample(args.sample_size, revision)
    report = audit_sample(rows, revision=revision, api_delay_seconds=args.delay)
    report["dataset_revision_resolved"] = revision
    report["sample_windows"] = sample_plan
    report["sample_method"] = "four_distributed_offset_windows_with_deterministic_buffer_shuffle_per_window"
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
