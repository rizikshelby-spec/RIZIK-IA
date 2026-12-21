#!/usr/bin/env python3
"""Applies item-level content and independent rights attestations; never approves by default."""
from __future__ import annotations
import argparse
import csv
import hashlib
import json
from datetime import date
from pathlib import Path
from urllib.parse import urlparse

REQUIRED = {
    "source_id", "document_sha256", "rights_status",
    "reviewer", "review_date", "personal_data_status", "third_party_status",
    "edition_review_status", "jurisdiction", "rights_basis", "rights_evidence_url",
    "legal_reviewer", "legal_review_date", "legal_review_reference",
    "commercial_use_status", "commercial_reviewer", "commercial_review_date",
    "commercial_use_reference", "third_party_review_note", "notes",
}


def required_text(row, field, source_id, minimum=1):
    value = str(row.get(field, "") or "").strip()
    if len(value) < minimum:
        raise ValueError(f"{source_id}: campo {field} ausente ou curto demais.")
    return value


def validate_date(value, field, source_id):
    try:
        date.fromisoformat(value)
    except ValueError as exc:
        raise ValueError(f"{source_id}: {field} precisa estar no formato AAAA-MM-DD.") from exc


def https_url(value, field, source_id):
    parsed = urlparse(value)
    if parsed.scheme != "https" or not parsed.netloc or parsed.username or parsed.password:
        raise ValueError(f"{source_id}: {field} precisa ser uma URL HTTPS válida.")
    return value


def build_approved(manifest_path, decisions_path, output_dir):
    manifest_path = Path(manifest_path)
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    documents = manifest.get("documents")
    source_rows = manifest.get("sources")
    if not isinstance(documents, list) or not documents:
        raise ValueError("Manifesto sem documentos.")
    if not isinstance(source_rows, list) or not source_rows:
        raise ValueError("Manifesto sem fontes.")
    docs = {}
    for doc in documents:
        sid = str(doc.get("source_id", "")).strip()
        if not sid or sid in docs:
            raise ValueError("source_id ausente ou duplicado nos documentos.")
        digest = str(doc.get("sha256", "")).lower()
        if len(digest) != 64 or any(ch not in "0123456789abcdef" for ch in digest):
            raise ValueError(f"Hash SHA-256 inválido no documento: {sid}")
        docs[sid] = doc
    sources = {}
    for source in source_rows:
        sid = str(source.get("id", "")).strip()
        if not sid or sid in sources:
            raise ValueError("id de fonte ausente ou duplicado.")
        sources[sid] = source
    if set(docs) != set(sources):
        raise ValueError("Fontes e documentos precisam corresponder exatamente, sem itens ausentes ou extras.")

    decisions = {}
    with Path(decisions_path).open(encoding="utf-8-sig", newline="") as fh:
        reader = csv.DictReader(fh)
        if not reader.fieldnames or not REQUIRED.issubset(reader.fieldnames):
            raise ValueError("CSV de revisão incompleto.")
        for row in reader:
            sid = str(row.get("source_id", "")).strip()
            if not sid or sid in decisions:
                raise ValueError("source_id vazio ou duplicado no CSV de revisão.")
            decisions[sid] = row
    if set(decisions) != set(docs):
        raise ValueError("É necessária uma decisão individual para cada documento, sem itens extras.")

    approved_sources = []
    approved_decisions = []
    for sid, doc in docs.items():
        row = decisions[sid]
        source = sources[sid]
        expected = str(doc["sha256"]).lower()
        source_digest = str(source.get("sha256", "")).lower()
        if source_digest != expected:
            raise ValueError(f"Hash da fonte e do documento divergem: {sid}")
        if required_text(row, "document_sha256", sid).lower() != expected:
            raise ValueError(f"Hash divergente: {sid}")
        if str(row.get("rights_status", "")).strip() != "approved_public_domain":
            raise ValueError(f"Direitos não aprovados: {sid}")
        for field in ("personal_data_status", "third_party_status", "edition_review_status"):
            expected_value = "clear"
            if str(row.get(field, "")).strip() != expected_value:
                raise ValueError(f"Item com ressalva ou sem revisão em {field}: {sid}")

        content_reviewer = required_text(row, "reviewer", sid)
        content_date = required_text(row, "review_date", sid)
        validate_date(content_date, "review_date", sid)
        content_notes = required_text(row, "notes", sid, 30)
        third_party_note = required_text(row, "third_party_review_note", sid, 30)

        jurisdiction = required_text(row, "jurisdiction", sid)
        rights_basis = required_text(row, "rights_basis", sid, 60)
        rights_url = https_url(required_text(row, "rights_evidence_url", sid), "rights_evidence_url", sid)
        source_url = str(source.get("url", "") or "")
        if source_url and urlparse(rights_url).netloc.lower() == urlparse(source_url).netloc.lower():
            raise ValueError(f"{sid}: evidência de direitos precisa ser independente da página de origem do texto.")
        author_death_year = source.get("author_death_year")
        original_publication = source.get("original_publication")
        if not isinstance(author_death_year, int) or not isinstance(original_publication, int):
            raise ValueError(f"{sid}: manifesto não registra ano de falecimento e publicação original para revisão jurídica.")

        legal_reviewer = required_text(row, "legal_reviewer", sid)
        legal_date = required_text(row, "legal_review_date", sid)
        legal_reference = required_text(row, "legal_review_reference", sid, 15)
        validate_date(legal_date, "legal_review_date", sid)
        if legal_reviewer.casefold() == content_reviewer.casefold():
            raise ValueError(f"{sid}: revisão jurídica deve ser feita por pessoa diferente da revisão de conteúdo.")

        if str(row.get("commercial_use_status", "")).strip() != "approved":
            raise ValueError(f"{sid}: uso comercial não foi aprovado separadamente.")
        commercial_reviewer = required_text(row, "commercial_reviewer", sid)
        commercial_date = required_text(row, "commercial_review_date", sid)
        commercial_reference = required_text(row, "commercial_use_reference", sid, 15)
        validate_date(commercial_date, "commercial_review_date", sid)
        reviewers = {content_reviewer.casefold(), legal_reviewer.casefold()}
        if commercial_reviewer.casefold() in reviewers:
            raise ValueError(f"{sid}: revisão de uso comercial deve ser independente das outras duas revisões.")

        record = dict(source)
        record.update({
            "license": "Public-Domain-Verified",
            "training_permission": True,
            "commercial_use_allowed": True,
            "legal_reviewed": True,
            "review_status": "item_level_content_and_independent_rights_reviewed",
            "verification_note": (
                f"Revisão humana registrada para jurisdição {jurisdiction}. Base informada: {rights_basis} "
                f"Evidência independente: {rights_url}. Edição/publicação original: {original_publication}; "
                f"falecimento do autor: {author_death_year}. O script registra a decisão humana e não "
                "faz uma determinação jurídica automatizada."
            ),
            "review_note": content_notes,
            "permission_reference": legal_reference,
            "rights_review": {
                "jurisdiction": jurisdiction,
                "basis": rights_basis,
                "evidence_url": rights_url,
                "reviewer": legal_reviewer,
                "review_date": legal_date,
                "reference": legal_reference,
                "edition_review_status": "clear",
                "personal_data_status": "clear",
                "third_party_status": "clear",
                "third_party_review_note": third_party_note,
            },
            "content_review": {
                "reviewer": content_reviewer,
                "review_date": content_date,
                "notes": content_notes,
            },
            "commercial_use_review": {
                "status": "approved",
                "reviewer": commercial_reviewer,
                "review_date": commercial_date,
                "reference": commercial_reference,
            },
            "source_document_sha256": expected,
        })
        approved_sources.append(record)
        approved_decisions.append({
            "source_id": sid,
            "sha256": expected,
            "reviewer": content_reviewer,
            "review_date": content_date,
            "legal_reviewer": legal_reviewer,
            "legal_review_date": legal_date,
            "commercial_reviewer": commercial_reviewer,
            "commercial_review_date": commercial_date,
        })

    out = Path(output_dir)
    target = out / "fontes.json"
    if target.exists():
        raise FileExistsError(f"Saída já existe; para preservar artefatos, não será sobrescrita: {target}")
    payload = dict(manifest)
    payload.update({
        "schema_version": 1,
        "status": "approved_for_pretraining",
        "training_permission": True,
        "decision_count": len(approved_decisions),
        "sources": approved_sources,
        "documents": documents,
        "decisions": approved_decisions,
        "source_manifest_sha256": hashlib.sha256(manifest_path.read_bytes()).hexdigest(),
    })
    out.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return payload


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--manifest", required=True)
    parser.add_argument("--decisions", required=True)
    parser.add_argument("--out", required=True)
    args = parser.parse_args()
    print(json.dumps(build_approved(args.manifest, args.decisions, args.out), ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
