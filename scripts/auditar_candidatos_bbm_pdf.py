#!/usr/bin/env python3
"""Quarantine-only integrity audit for exact Brasiliana/USP source PDFs.

Downloads source files to memory on an ephemeral runner, computes raw PDF and
PDF-text-extraction hashes, and discards bytes. It does not OCR, persist text,
import data, create splits, grant permissions, or train any model.
"""
from __future__ import annotations

import argparse
import hashlib
import io
import json
import re
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any

from pypdf import PdfReader, __version__ as PYPDF_VERSION

MAX_DOWNLOAD_BYTES = 32 * 1024 * 1024
ALLOWED_HOST = "digital.bbm.usp.br"
USER_AGENT = "BACH-Brasiliana-Quarantine-Audit/1.0"


def validate_source_url(value: str) -> str:
    parsed = urllib.parse.urlparse(value)
    if (
        parsed.scheme != "https"
        or parsed.hostname != ALLOWED_HOST
        or parsed.username is not None
        or parsed.password is not None
        or parsed.port not in (None, 443)
        or parsed.query
        or parsed.fragment
        or not re.fullmatch(r"/bitstream/bbm/[0-9]+/1/[A-Za-z0-9._-]+\.pdf", parsed.path)
    ):
        raise ValueError("URL fora da allowlist de PDFs Brasiliana/USP")
    return value


def load_candidates(manifest: dict[str, Any]) -> list[dict[str, Any]]:
    research = manifest.get("research_update_bbm_2026_12_24")
    if not isinstance(research, dict):
        raise ValueError("Bloco de pesquisa Brasiliana ausente")
    records = research.get("candidates")
    if not isinstance(records, list) or len(records) != 4:
        raise ValueError("Esperados quatro candidatos Brasiliana em quarentena")

    for record in records:
        if not isinstance(record, dict):
            raise ValueError("Registro de candidato inválido")
        for field in ("candidate_id", "title", "author", "source_url", "digital_file"):
            if not isinstance(record.get(field), str) or not record[field].strip():
                raise ValueError(f"Campo obrigatório ausente: {field}")
        validate_source_url(record["source_url"])
        if record.get("rights_status") != "UNVERIFIED_FOR_BACH":
            raise ValueError(f"{record['candidate_id']}: direitos precisam continuar não verificados")
        if record.get("review_status") != "0_OF_3_INDEPENDENT_REVIEWS":
            raise ValueError(f"{record['candidate_id']}: revisões não podem ser presumidas")
        for flag in (
            "training_permission",
            "commercial_use_permission",
            "checkpoint_distribution_permission",
        ):
            if record.get(flag) is not False:
                raise ValueError(f"{record['candidate_id']}: {flag} deve permanecer false")
        if record.get("split") is not None:
            raise ValueError(f"{record['candidate_id']}: split deve permanecer null")
    return records


def download_pdf(url: str) -> bytes:
    validate_source_url(url)
    request = urllib.request.Request(
        url,
        headers={
            "User-Agent": USER_AGENT,
            "Accept": "application/pdf",
        },
    )
    last_error: Exception | None = None
    for attempt in range(3):
        try:
            with urllib.request.urlopen(request, timeout=60) as response:
                if response.status != 200:
                    raise ValueError(f"HTTP inesperado: {response.status}")
                content_type = (response.headers.get("Content-Type") or "").lower()
                data = response.read(MAX_DOWNLOAD_BYTES + 1)
            if len(data) > MAX_DOWNLOAD_BYTES:
                raise ValueError("PDF excede o limite de 32 MiB")
            if not data.startswith(b"%PDF-"):
                raise ValueError(f"Resposta não parece PDF (Content-Type={content_type!r})")
            if b"%%EOF" not in data[-2048:]:
                raise ValueError("Marcador final %%EOF não encontrado")
            return data
        except (urllib.error.URLError, TimeoutError, OSError) as exc:
            last_error = exc
            if attempt < 2:
                time.sleep(2 ** attempt)
    raise RuntimeError(f"Falha ao baixar PDF após três tentativas: {last_error}")


def summarize_page_text(page_number: int, value: str) -> dict[str, Any]:
    """Return non-content quality signals only; never emit page text."""
    text = value or ""
    visible = [char for char in text if not char.isspace()]
    visible_count = len(visible)
    alpha_count = sum(char.isalpha() for char in visible)
    replacement_count = text.count("\\ufffd")
    control_count = sum(
        1 for char in text
        if unicodedata.category(char) == "Cc" and char not in "\\n\\r\\t\\f"
    )
    suspicious = []
    if len(text.strip()) < 80:
        suspicious.append("LOW_OR_EMPTY_TEXT")
    if visible_count and alpha_count / visible_count < 0.45:
        suspicious.append("LOW_ALPHABETIC_RATIO")
    if replacement_count:
        suspicious.append("UNICODE_REPLACEMENT_CHARACTERS")
    if control_count:
        suspicious.append("UNEXPECTED_CONTROL_CHARACTERS")
    return {
        "page_number": page_number,
        "characters": len(text),
        "non_whitespace_characters": visible_count,
        "alphabetic_characters": alpha_count,
        "replacement_characters": replacement_count,
        "unexpected_control_characters": control_count,
        "suspicious_flags": suspicious,
    }


def inspect_pdf_bytes(record: dict[str, Any], data: bytes) -> dict[str, Any]:
    raw_sha256 = hashlib.sha256(data).hexdigest()
    reader = PdfReader(io.BytesIO(data), strict=False)
    was_encrypted = reader.is_encrypted
    empty_password_status = "NOT_REQUIRED"
    if was_encrypted:
        # Try only the empty PDF user password commonly used for publicly
        # readable owner-restricted scans. Never guess or brute-force passwords.
        try:
            empty_password_result = reader.decrypt("")
        except Exception:
            empty_password_result = 0
        if not empty_password_result:
            return {
                "candidate_id": record["candidate_id"],
                "title": record["title"],
                "author": record["author"],
                "source_url": record["source_url"],
                "digital_file": record["digital_file"],
                "raw_pdf_sha256": raw_sha256,
                "raw_bytes": len(data),
                "pdf_status": "ENCRYPTED_PDF_EMPTY_PASSWORD_REJECTED",
                "pdf_pages": None,
                "was_encrypted_on_open": True,
                "empty_password_attempt": "REJECTED_NO_OTHER_PASSWORDS_ATTEMPTED",
                "text_extraction_status": "NOT_ATTEMPTED_ENCRYPTED",
                "extracted_text_sha256": None,
                "normalized_extraction_sha256": None,
                "extracted_text_chars": 0,
                "pages_with_text": None,
                "pages_without_text": None,
                "ocr_performed": False,
            }
        empty_password_status = "ACCEPTED"

    page_texts: list[str] = []
    page_quality: list[dict[str, Any]] = []
    extraction_errors = 0
    pages_with_text = 0
    for page_number, page in enumerate(reader.pages, start=1):
        try:
            page_text = page.extract_text() or ""
        except Exception:
            page_text = ""
            extraction_errors += 1
        if page_text.strip():
            pages_with_text += 1
        page_texts.append(page_text)
        page_quality.append(summarize_page_text(page_number, page_text))

    extracted = "\n\f\n".join(page_texts)
    normalized = unicodedata.normalize("NFC", extracted.replace("\r\n", "\n").replace("\r", "\n"))
    extracted_chars = len(extracted.strip())
    if extracted_chars:
        extraction_status = "TEXT_EXTRACTION_AVAILABLE_REQUIRES_MANUAL_QA"
        extracted_sha = hashlib.sha256(extracted.encode("utf-8")).hexdigest()
        normalized_sha = hashlib.sha256(normalized.encode("utf-8")).hexdigest()
    else:
        extraction_status = "NO_TEXT_LAYER_OR_EXTRACTION_FAILED"
        extracted_sha = None
        normalized_sha = None

    return {
        "candidate_id": record["candidate_id"],
        "title": record["title"],
        "author": record["author"],
        "source_url": record["source_url"],
        "digital_file": record["digital_file"],
        "raw_pdf_sha256": raw_sha256,
        "raw_bytes": len(data),
        "pdf_status": (
            "PDF_UNLOCKED_WITH_EMPTY_PASSWORD"
            if empty_password_status == "ACCEPTED"
            else "PDF_READABLE_BY_PYPDF"
        ),
        "pdf_pages": len(reader.pages),
        "pdf_parser": f"pypdf/{PYPDF_VERSION}",
        "empty_password_attempt": empty_password_status,
        "was_encrypted_on_open": was_encrypted,
        "text_extraction_status": extraction_status,
        "extracted_text_sha256": extracted_sha,
        "normalized_extraction_sha256": normalized_sha,
        "extracted_text_chars": extracted_chars,
        "pages_with_text": pages_with_text,
        "pages_without_text": len(reader.pages) - pages_with_text,
        "page_extraction_errors": extraction_errors,
        "page_quality_diagnostics": page_quality,
        "pages_flagged_for_visual_review": [
            item["page_number"] for item in page_quality if item["suspicious_flags"]
        ],
        "ocr_performed": False,
    }


def audit(manifest_path: Path) -> dict[str, Any]:
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    candidates = load_candidates(manifest)
    records: list[dict[str, Any]] = []
    failures: list[dict[str, str]] = []

    for candidate in candidates:
        try:
            data = download_pdf(candidate["source_url"])
            records.append(inspect_pdf_bytes(candidate, data))
            del data
        except Exception as exc:
            failures.append({
                "candidate_id": candidate["candidate_id"],
                "source_url": candidate["source_url"],
                "error_type": type(exc).__name__,
                "error": str(exc)[:500],
            })

    complete = len(records) == len(candidates) and not failures
    return {
        "schema_version": 1,
        "status": (
            "COMPLETED_HASH_AND_EXTRACTION_DIAGNOSTIC_ONLY"
            if complete else "PARTIAL_SOURCE_DOWNLOAD_OR_PARSE_FAILURE"
        ),
        "source_institution": "Biblioteca Brasiliana Guita e José Mindlin / USP",
        "records_expected": len(candidates),
        "records_audited": len(records),
        "records": records,
        "failures": failures,
        "method": [
            "Download dos PDFs exatos em memória no runner; nenhum PDF é salvo no repositório.",
            "SHA-256 calculado sobre os bytes integrais recebidos.",
            "Extração textual com pypdf, sem OCR; hashes referem-se exatamente à saída do extrator.",
            "A extração não é texto limpo nem transcrição aprovada e exige revisão humana integral.",
        ],
        "permissions": {
            "training_permission": False,
            "commercial_use_permission": False,
            "checkpoint_distribution_permission": False,
            "independent_reviews_complete": False,
        },
        "side_effects": {
            "source_pdf_committed": False,
            "source_text_committed": False,
            "corpus_imported": False,
            "splits_assigned": False,
            "tokenizer_training_started": False,
            "pretraining_started": False,
            "sft_started": False,
            "checkpoint_modified": False,
        },
        "next_gate": "Três revisões humanas independentes por documento vinculadas ao hash exato do texto efetivamente revisado, além de aprovação de direitos para treinamento, uso comercial e distribuição de checkpoint.",
    }


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--manifest", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    report = audit(args.manifest)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(
        json.dumps(report, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(json.dumps({
        "status": report["status"],
        "records_expected": report["records_expected"],
        "records_audited": report["records_audited"],
        "failures": report["failures"],
        "training_permission": report["permissions"]["training_permission"],
        "checkpoint_modified": report["side_effects"]["checkpoint_modified"],
        "report": str(args.output),
    }, ensure_ascii=False, indent=2))
    return 0 if report["status"] == "COMPLETED_HASH_AND_EXTRACTION_DIAGNOSTIC_ONLY" else 1


if __name__ == "__main__":
    raise SystemExit(main())
