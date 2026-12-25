#!/usr/bin/env python3
"""Audita o export Tatoeba sentences_CC0; gera somente candidato de pré-treino em quarentena.

Somente o export sentences_CC0, somente frases originais base=0, autoria vinculada
por sentences_detailed, pseudônimo por contribuinte, filtro de PII óbvia e duplicatas.
Nunca cria diálogos SFT, split aprovado, permissão ou inicia treinamento.
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import io
import json
import re
import tarfile
import unicodedata
import urllib.request
from collections import Counter
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path
from urllib.parse import urlparse
from typing import Any, Iterable

SOURCE_ID = "TATOEBA-PT-LEXICAL-SENTENCES"
EXPORT_BASE = "https://downloads.tatoeba.org/exports/"
ARCHIVES = {
    "cc0": "sentences_CC0.tar.bz2",
    "base": "sentences_base.tar.bz2",
    "detailed": "sentences_detailed.tar.bz2",
}
CC0_LICENSE = "CC0-1.0"
CC0_LICENSE_URL = "https://creativecommons.org/publicdomain/zero/1.0/"
DOWNLOADS_URL = "https://tatoeba.org/en/downloads"
TERMS_URL = "https://tatoeba.org/en/terms_of_use"
CC0_RULES_URL = "https://en.wiki.tatoeba.org/articles/show/cc0-contributions"
MAX_ARCHIVE_BYTES = 512 * 1024 * 1024
MAX_UNPACKED_TSV_BYTES = 2 * 1024 * 1024 * 1024
MAX_SNAPSHOT_SKEW_SECONDS = 48 * 60 * 60
CHUNK_SIZE = 1024 * 1024

EMAIL_RE = re.compile(r"(?i)\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b")
CPF_RE = re.compile(r"(?<!\d)\d{3}\.?\d{3}\.?\d{3}-?\d{2}(?!\d)")
CNPJ_RE = re.compile(r"(?<!\d)\d{2}\.?\d{3}\.?\d{3}/?\d{4}-?\d{2}(?!\d)")
PHONE_RE = re.compile(r"(?<![\d.])(?:\+?55[\s.-]?)?(?:\(?[1-9]\d\)?[\s.-]?)?9?\d{4}[\s.-]?\d{4}(?!\d|\.\d)")


def sha256_file(path: str | Path) -> str:
    digest = hashlib.sha256()
    with Path(path).open("rb") as handle:
        for chunk in iter(lambda: handle.read(CHUNK_SIZE), b""):
            digest.update(chunk)
    return digest.hexdigest()


def sha256_text(value: str) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


def normalize_sentence(value: str) -> str:
    return " ".join(unicodedata.normalize("NFKC", value).casefold().split())


def author_family(username: str) -> str:
    canonical = unicodedata.normalize("NFKC", username).strip().casefold()
    digest = hashlib.sha256(("tatoeba-author-v1:" + canonical).encode("utf-8")).hexdigest()
    return "tatoeba:contributor:" + digest[:20]


def _has_obvious_pii(text: str) -> bool:
    return any(pattern.search(text) for pattern in (EMAIL_RE, CPF_RE, CNPJ_RE, PHONE_RE))


def _has_control_characters(text: str) -> bool:
    return any(unicodedata.category(character) == "Cc" for character in text)


def _parse_last_modified(value: str, filename: str) -> datetime:
    if not value:
        raise ValueError(f"{filename}: cabeçalho Last-Modified ausente; snapshot não pode ser fixado.")
    parsed = parsedate_to_datetime(value)
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    return parsed.astimezone(timezone.utc)


def validate_snapshot_metadata(metadata: list[dict[str, Any]]) -> dict[str, Any]:
    expected = set(ARCHIVES.values())
    observed = {str(item.get("filename", "")) for item in metadata}
    if observed != expected or len(metadata) != len(expected):
        raise ValueError("O snapshot precisa conter exatamente os três exports oficiais: CC0, base e detailed.")
    parsed = {
        str(item["filename"]): _parse_last_modified(str(item.get("last_modified", "")), str(item["filename"]))
        for item in metadata
    }
    skew = (max(parsed.values()) - min(parsed.values())).total_seconds()
    if skew > MAX_SNAPSHOT_SKEW_SECONDS:
        raise ValueError(f"Exports Tatoeba não pertencem ao mesmo snapshot temporal: diferença de {int(skew)} segundos.")
    for item in metadata:
        digest = str(item.get("sha256", "")).lower()
        if not re.fullmatch(r"[0-9a-f]{64}", digest):
            raise ValueError(f"{item.get('filename')}: SHA-256 inválido.")
        size = item.get("size_bytes")
        if not isinstance(size, int) or isinstance(size, bool) or size <= 0 or size > MAX_ARCHIVE_BYTES:
            raise ValueError(f"{item.get('filename')}: tamanho ausente ou fora do limite.")
    snapshot_material = "\n".join(
        f"{item['filename']}:{item['sha256']}" for item in sorted(metadata, key=lambda row: row["filename"])
    )
    snapshot_id = hashlib.sha256(snapshot_material.encode("utf-8")).hexdigest()
    return {
        "snapshot_id": "tatoeba-export-" + snapshot_id[:20],
        "last_modified_earliest": min(parsed.values()).isoformat(),
        "last_modified_latest": max(parsed.values()).isoformat(),
        "last_modified_skew_seconds": int(skew),
        "archives": sorted(metadata, key=lambda row: row["filename"]),
    }


def validate_official_redirect(final_url: str, filename: str) -> None:
    parsed = urlparse(final_url)
    expected_path = f"/exports/{filename}"
    if parsed.scheme != "https" or parsed.hostname != "downloads.tatoeba.org" or parsed.path != expected_path:
        raise ValueError(f"{filename}: redirecionamento para origem não oficial ou caminho inesperado.")


def download_archives(download_dir: str | Path) -> tuple[dict[str, Path], list[dict[str, Any]]]:
    """Baixa somente os três exports oficiais de texto; nunca áudio nem export geral."""
    target = Path(download_dir)
    if target.exists():
        raise FileExistsError(f"{target} já existe; use um diretório novo para fixar um snapshot limpo.")
    target.mkdir(parents=True, exist_ok=False)
    paths: dict[str, Path] = {}
    metadata: list[dict[str, Any]] = []
    for key, filename in ARCHIVES.items():
        url = EXPORT_BASE + filename
        request = urllib.request.Request(url, headers={"User-Agent": "BACH-Tatoeba-CC0-Quarantine-Audit/1.0"})
        path = target / filename
        digest = hashlib.sha256()
        size = 0
        with urllib.request.urlopen(request, timeout=180) as response:
            validate_official_redirect(response.geturl(), filename)
            last_modified = response.headers.get("Last-Modified", "")
            raw_length = response.headers.get("Content-Length")
            declared_length = None
            if raw_length:
                try:
                    declared_length = int(raw_length)
                except ValueError as exc:
                    raise ValueError(f"{filename}: Content-Length inválido.") from exc
                if declared_length <= 0 or declared_length > MAX_ARCHIVE_BYTES:
                    raise ValueError(f"{filename}: export excede o limite de tamanho configurado.")
            with path.open("xb") as output:
                while True:
                    chunk = response.read(CHUNK_SIZE)
                    if not chunk:
                        break
                    size += len(chunk)
                    if size > MAX_ARCHIVE_BYTES:
                        raise ValueError(f"{filename}: download excedeu o limite de tamanho configurado.")
                    output.write(chunk)
                    digest.update(chunk)
        if declared_length is not None and size != declared_length:
            raise ValueError(f"{filename}: tamanho recebido difere do Content-Length.")
        paths[key] = path
        metadata.append({
            "filename": filename,
            "url": url,
            "last_modified": last_modified,
            "size_bytes": size,
            "sha256": digest.hexdigest(),
        })
    validate_snapshot_metadata(metadata)
    return paths, metadata

def read_archive_rows(path: str | Path, expected_stem: str) -> Iterable[list[str]]:
    """Lê um único TSV de um TAR.BZ2 sem extrair caminhos para o disco."""
    source = Path(path)
    if not source.is_file():
        raise ValueError(f"Arquivo de origem ausente: {source}")
    with tarfile.open(source, mode="r:bz2") as archive:
        members = [member for member in archive.getmembers() if member.isfile()]
        if len(members) != 1:
            raise ValueError(f"{source.name}: esperado exatamente um arquivo regular dentro do TAR.")
        member = members[0]
        if member.size > MAX_UNPACKED_TSV_BYTES:
            raise ValueError(f"{source.name}: TSV descompactado excede o limite de segurança.")
        if member.name.casefold() != (expected_stem + ".csv").casefold():
            raise ValueError(f"{source.name}: membro inesperado {Path(member.name).name!r}; esperado {expected_stem}.csv.")
        extracted = archive.extractfile(member)
        if extracted is None:
            raise ValueError(f"{source.name}: não foi possível ler o membro do TAR.")
        with io.TextIOWrapper(extracted, encoding="utf-8", newline="") as text_handle:
            reader = csv.reader(text_handle, delimiter="\t", quotechar='"')
            for line_number, row in enumerate(reader, start=1):
                if not row:
                    continue
                first = row[0].strip().casefold()
                if line_number == 1 and first in {"sentence id", "sentence_id", "id"}:
                    continue
                yield row


def _require_columns(row: list[str], count: int, label: str, line_number: int) -> None:
    if len(row) != count:
        raise ValueError(f"{label}, linha {line_number}: esperado {count} campos TSV; recebido {len(row)}.")


def prepare_rows(
    cc0_rows: Iterable[list[str]],
    base_rows: Iterable[list[str]],
    detailed_rows: Iterable[list[str]],
    snapshot: dict[str, Any],
) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    """Cruza CC0 + base + detailed e mantém apenas originais por=0 com autor verificável."""
    snapshot_info = validate_snapshot_metadata(snapshot["archives"])
    if snapshot_info["snapshot_id"] != snapshot.get("snapshot_id"):
        raise ValueError("snapshot_id não corresponde aos hashes dos três arquivos.")
    rejected: Counter[str] = Counter()
    cc0: dict[str, dict[str, str]] = {}
    input_counts = {"cc0_rows": 0, "cc0_portuguese_rows": 0, "base_rows": 0, "detailed_rows": 0}

    for line_number, row in enumerate(cc0_rows, start=1):
        input_counts["cc0_rows"] += 1
        _require_columns(row, 4, "sentences_CC0", line_number)
        sentence_id, language, text, modified = (field.strip() for field in row)
        if not sentence_id.isdigit():
            rejected["invalid_sentence_id_cc0"] += 1
            continue
        if language != "por":
            continue
        input_counts["cc0_portuguese_rows"] += 1
        if sentence_id in cc0:
            if cc0[sentence_id]["text"] != text:
                raise ValueError(f"sentences_CC0: id {sentence_id} aparece com textos conflitantes.")
            rejected["duplicate_cc0_id"] += 1
            continue
        if not text.strip():
            rejected["empty_sentence"] += 1
            continue
        cc0[sentence_id] = {"text": text, "modified": modified}

    if not cc0:
        raise ValueError("O export sentences_CC0 não contém linhas language=por.")

    cc0_ids = set(cc0)
    bases: dict[str, str] = {}
    for line_number, row in enumerate(base_rows, start=1):
        input_counts["base_rows"] += 1
        _require_columns(row, 2, "sentences_base", line_number)
        sentence_id, base = (field.strip() for field in row)
        if sentence_id not in cc0_ids:
            continue
        if sentence_id in bases and bases[sentence_id] != base:
            raise ValueError(f"sentences_base: id {sentence_id} aparece com bases conflitantes.")
        bases[sentence_id] = base

    details: dict[str, dict[str, str]] = {}
    for line_number, row in enumerate(detailed_rows, start=1):
        input_counts["detailed_rows"] += 1
        _require_columns(row, 6, "sentences_detailed", line_number)
        sentence_id, language, text, username, added, modified = (field.strip() for field in row)
        if sentence_id not in cc0_ids:
            continue
        if sentence_id in details:
            raise ValueError(f"sentences_detailed: id {sentence_id} aparece duplicado.")
        details[sentence_id] = {
            "language": language, "text": text, "username": username,
            "date_added": added, "date_modified": modified,
        }

    candidates: list[dict[str, Any]] = []
    text_to_ids: dict[str, list[str]] = {}
    for sentence_id, row in cc0.items():
        base = bases.get(sentence_id)
        if base is None:
            rejected["missing_base_record"] += 1
            continue
        if base != "0":
            rejected["translation_excluded" if base.isdigit() else "unknown_base_excluded"] += 1
            continue
        detail = details.get(sentence_id)
        if detail is None:
            rejected["missing_detailed_author_record"] += 1
            continue
        if detail["language"] != "por":
            rejected["detailed_language_mismatch"] += 1
            continue
        if detail["text"] != row["text"]:
            rejected["cc0_detailed_text_mismatch"] += 1
            continue
        username = detail["username"]
        if not username or username == r"\N":
            rejected["missing_author"] += 1
            continue
        text = row["text"]
        if _has_obvious_pii(text):
            rejected["possible_pii"] += 1
            continue
        if _has_control_characters(text):
            rejected["control_characters"] += 1
            continue
        if len(text.strip()) < 2:
            rejected["too_short"] += 1
            continue
        normalized = normalize_sentence(text)
        text_to_ids.setdefault(normalized, []).append(sentence_id)
        candidates.append({
            "sentence_id": sentence_id, "text": text, "username": username,
            "date_added": detail["date_added"],
            "date_modified": detail["date_modified"] or row["modified"],
            "normalized_key": normalized,
        })

    duplicate_keys = {key for key, ids in text_to_ids.items() if len(ids) > 1}
    output: list[dict[str, Any]] = []
    for item in candidates:
        if item["normalized_key"] in duplicate_keys:
            rejected["duplicate_normalized_sentence"] += 1
            continue
        output.append({
            "sentence_id": item["sentence_id"],
            "text": item["text"],
            "language": "por",
            "license": CC0_LICENSE,
            "source_id": SOURCE_ID,
            "source_revision": snapshot_info["snapshot_id"],
            "source_record_id": "tatoeba:sentence:" + item["sentence_id"],
            "author_family": author_family(item["username"]),
            "originality": "base=0",
            "regional_variant": "unknown",
            "regional_variant_review": "pending",
            "privacy_review": "pending",
            "content_sha256": sha256_text(item["text"]),
            "split": None,
            "pretraining_eligible": False,
            "sft_eligible": False,
        })

    authors = Counter(row["author_family"] for row in output)
    author_count = len(authors)
    total = len(output)
    shares = [count / total for count in authors.values()] if total else []
    ordered = sorted(authors.values(), reverse=True)
    report = {
        "schema_version": 1,
        "status": "quarantined_pending_ptbr_variant_privacy_authorship_diversity_and_human_review",
        "source_id": SOURCE_ID,
        "source_revision": snapshot_info["snapshot_id"],
        "retrieved_at_utc": datetime.now(timezone.utc).isoformat(),
        "snapshot": snapshot_info,
        "input_counts": input_counts,
        "accepted_candidates": total,
        "unique_author_families": author_count,
        "top_author_share": round(ordered[0] / total, 6) if total else None,
        "top_10_author_share": round(sum(ordered[:10]) / total, 6) if total else None,
        "author_hhi": round(sum(share * share for share in shares), 8) if shares else None,
        "rejected": dict(sorted(rejected.items())),
        "language_filter": "por (ISO 639-3 Portuguese; does not distinguish PT-BR from PT-PT).",
        "originality_filter": "Only sentences_base base=0. Unknown base and translated sentences are excluded.",
        "license_basis": "sentences_CC0 export + official Tatoeba CC0 contribution rules; CC0 is used only for original sentences.",
        "usernames_exported": False,
        "author_family_method": "SHA-256 pseudonym from casefolded username; raw usernames are not exported.",
        "companion_metadata_license": "CC-BY-2.0-France",
        "metadata_attribution_status": "pending_human_review",
        "metadata_attribution_preserved": False,
        "regional_variant_verified": False,
        "training_permission": False,
        "commercial_use_allowed": False,
        "legal_reviewed": False,
        "checkpoint_distribution_permission": False,
        "pretraining_eligible": False,
        "sft_eligible": False,
        "training_started": False,
        "weights_modified": False,
        "next_required_actions": [
            "Human-review each sentence for PT-BR compatibility; por alone cannot distinguish Brazil from Portugal or other Portuguese variants.",
            "Review privacy and third-party quotations beyond automatic email/CPF/CNPJ/phone patterns.",
            "Review author-family concentration and reserve entire contributor families in one future split.",
            "Verify the downloaded archive hashes and snapshot metadata against the retained review artifact.",
            "Keep this dataset in pretraining-text review only; never convert isolated sentences into user/assistant SFT.",
        ],
    }
    return output, report


def write_candidate(output_dir: str | Path, records: list[dict[str, Any]], report: dict[str, Any]) -> dict[str, Any]:
    output = Path(output_dir)
    if output.exists():
        raise FileExistsError(f"{output} já existe; não sobrescrevendo pacote de revisão.")
    output.mkdir(parents=True, exist_ok=False)
    jsonl_path = output / "sentencas.jsonl"
    with jsonl_path.open("w", encoding="utf-8", newline="\n") as handle:
        for record in records:
            handle.write(json.dumps(record, ensure_ascii=False, sort_keys=True) + "\n")
    file_sha = sha256_file(jsonl_path)
    manifest = {
        "schema_version": 1,
        "status": report["status"],
        "corpus_type": "human-authored-portuguese-lexical-sentence-candidate",
        "candidate_jsonl": "sentencas.jsonl",
        "candidate_jsonl_sha256": file_sha,
        "source": {
            "id": SOURCE_ID,
            "title": "Tatoeba — frases originais no export sentences_CC0",
            "url": DOWNLOADS_URL,
            "terms_url": TERMS_URL,
            "cc0_contribution_rules_url": CC0_RULES_URL,
            "license": CC0_LICENSE,
            "license_url": CC0_LICENSE_URL,
            "license_scope": "Only sentence text in the dedicated sentences_CC0 export and original sentences (sentences_base=0).",
            "companion_metadata_license": "CC-BY-2.0-France",
            "metadata_attribution_status": "pending_human_review",
            "metadata_attribution_preserved": False,
            "snapshot": report["snapshot"],
            "training_permission": False,
            "commercial_use_allowed": False,
            "legal_reviewed": False,
            "checkpoint_distribution_permission": False,
            "review_note": (
                "Quarentena. CC0 export includes Portuguese but not a Brazilian variant label. "
                "Only base=0 original sentences are retained, with author-family pseudonyms. "
                "Every item still requires PT-BR, privacy, provenance, quality and diversity review. "
                "Companion metadata remains CC-BY-2.0-France; contributor attribution is not yet preserved, "
                "so this artifact is not eligible for redistribution or training."
            ),
        },
        "document_count": len(records),
        "regional_variant_verified": False,
        "metadata_attribution_status": "pending_human_review",
        "metadata_attribution_preserved": False,
        "split_assigned": False,
        "pretraining_eligible": False,
        "sft_eligible": False,
        "training_started": False,
        "weights_modified": False,
    }
    (output / "fontes.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    report_with_hash = dict(report)
    report_with_hash["candidate_jsonl_sha256"] = file_sha
    (output / "relatorio_importacao.json").write_text(
        json.dumps(report_with_hash, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    readme = (
        "# Tatoeba CC0 — candidato de frases em quarentena\n\n"
        "Este pacote é somente para revisão. Não é corpus de treino aprovado.\n\n"
        "- Fonte: export oficial sentences_CC0.\n"
        "- Licença: CC0-1.0 por sentença; somente originais base=0.\n"
        "- Variante: por não distingue PT-BR de PT-PT; revisão humana pendente.\n"
        "- Autoria: pseudônimos estáveis por contribuinte; usernames não são exportados.\n"
        "- Metadados auxiliares: CC-BY-2.0-France; atribuição por contribuidor pendente.\n"
        "- PII/qualidade: filtro automático limitado; revisão humana obrigatória.\n"
        "- SFT: proibido; frases isoladas não são diálogos user/assistant.\n"
        "- Treinamento, uso comercial, revisão legal e checkpoints: permissões false.\n"
    )
    (output / "README.md").write_text(readme, encoding="utf-8")
    return report_with_hash


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--download", action="store_true", help="Baixa os três exports oficiais atuais.")
    parser.add_argument("--download-dir", default=".tatoeba-downloads")
    parser.add_argument("--output-dir", default="artifacts/tatoeba-cc0-ptbr-quarantine")
    args = parser.parse_args()

    if not args.download:
        parser.error("A auditoria exige --download para fixar proveniência HTTPS da origem oficial; arquivos locais arbitrários não são aceitos.")
    paths, metadata = download_archives(args.download_dir)
    snapshot = validate_snapshot_metadata(metadata)
    records, report = prepare_rows(
        read_archive_rows(paths["cc0"], "sentences_CC0"),
        read_archive_rows(paths["base"], "sentences_base"),
        read_archive_rows(paths["detailed"], "sentences_detailed"),
        snapshot,
    )
    report_out = write_candidate(args.output_dir, records, report)
    print(json.dumps({
        "status": report_out["status"],
        "accepted_candidates": report_out["accepted_candidates"],
        "unique_author_families": report_out["unique_author_families"],
        "top_author_share": report_out["top_author_share"],
        "top_10_author_share": report_out["top_10_author_share"],
        "rejected": report_out["rejected"],
        "training_permission": report_out["training_permission"],
        "commercial_use_allowed": report_out["commercial_use_allowed"],
        "pretraining_eligible": report_out["pretraining_eligible"],
        "sft_eligible": report_out["sft_eligible"],
        "training_started": report_out["training_started"],
        "weights_modified": report_out["weights_modified"],
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
