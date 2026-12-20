#!/usr/bin/env python3
"""Prepara um candidato de pré-treinamento Carolina PT-BR, filtrando licença por documento.

Nunca altera corpus ativo, nunca inicia treinamento e não aprova fontes. O cabeçalho
geral do Carolina é CC BY-NC-SA; por isso somente a licença do texto original,
registrada dentro de biblFull, pode ser considerada para triagem.
"""
from __future__ import annotations

import argparse
import gzip
import hashlib
import json
import re
import unicodedata
import xml.etree.ElementTree as ET
from collections import Counter
from pathlib import Path
from typing import Any

REPO_ID = "carolina-c4ai/corpus-carolina"
DATASET_REVISION = "v1.2"
DATASET_PATH = "corpus/datasets_and_other_corpora/pt-BR/"
ACCESS_DATE = "2026-12-20"
MIN_TEXT_CHARS = 500
MAX_TEXT_CHARS = 250_000

LICENSES = {
    "CC-BY-4.0": {
        "url": "https://creativecommons.org/licenses/by/4.0/",
        "patterns": ("/licenses/by/4.0",),
    },
    "CC-BY-SA-4.0": {
        "url": "https://creativecommons.org/licenses/by-sa/4.0/",
        "patterns": ("/licenses/by-sa/4.0",),
    },
    "CC-BY-3.0": {
        "url": "https://creativecommons.org/licenses/by/3.0/",
        "patterns": ("/licenses/by/3.0",),
    },
    "CC-BY-SA-3.0": {
        "url": "https://creativecommons.org/licenses/by-sa/3.0/",
        "patterns": ("/licenses/by-sa/3.0",),
    },
    "CC0-1.0": {
        "url": "https://creativecommons.org/publicdomain/zero/1.0/",
        "patterns": ("/publicdomain/zero/1.0",),
    },
}
PUBLIC_DOMAIN_LABELS = ("public domain", "domínio público", "dominio publico")
DISALLOWED_MARKERS = ("-nc-", "/by-nc", "noncommercial", "não comercial", "nao comercial",
                      "-nd-", "/by-nd", "no derivatives", "sem derivados")


def local_name(tag: str) -> str:
    return tag.rsplit("}", 1)[-1].casefold()


def normalize_license(license_url: str, license_label: str) -> tuple[str | None, str | None, str]:
    """Reconhece somente licenças abertas comerciais explicitamente identificadas."""
    url = (license_url or "").strip().casefold()
    label = " ".join((license_label or "").split()).strip()
    combined = f"{url} {label.casefold()}"

    if any(marker in combined for marker in DISALLOWED_MARKERS):
        return None, None, "noncommercial_or_no_derivatives"

    for code, metadata in LICENSES.items():
        if any(pattern in url for pattern in metadata["patterns"]):
            return code, metadata["url"], "recognized_open_license"

    if any(marker in label.casefold() for marker in PUBLIC_DOMAIN_LABELS):
        return "Public-Domain-Candidate", None, "public_domain_claim_requires_human_verification"

    if not url and not label:
        return None, None, "missing_source_license"
    return None, None, "unrecognized_source_license"


def _first_text(element: ET.Element, path: str) -> str:
    node = element.find(path)
    if node is None:
        return ""
    return " ".join("".join(node.itertext()).split())


def _find_source_bibl(element: ET.Element) -> ET.Element | None:
    for node in element.iter():
        if local_name(node.tag) == "biblfull":
            return node
    return None


def extract_document(element: ET.Element) -> dict[str, Any]:
    """Extrai somente licença/autoria/origem do texto-fonte, não do cabeçalho Carolina."""
    ns = "{http://www.tei-c.org/ns/1.0}"
    bibl = _find_source_bibl(element)
    if bibl is None:
        return {"eligible": False, "reason": "missing_biblFull"}

    licence_nodes = [
        node for node in bibl.iter()
        if local_name(node.tag) == "licence"
    ]
    if not licence_nodes:
        return {"eligible": False, "reason": "missing_source_license"}

    license_pairs = []
    for node in licence_nodes:
        target = str(node.attrib.get("target", "")).strip()
        label = " ".join("".join(node.itertext()).split())
        license_pairs.append((target, label))
    distinct_pairs = list(dict.fromkeys(license_pairs))
    if len(distinct_pairs) != 1:
        return {"eligible": False, "reason": "ambiguous_multiple_source_licenses"}

    license_url, license_label = distinct_pairs[0]
    license_code, normalized_url, license_status = normalize_license(
        license_url, license_label
    )
    if license_code is None:
        return {"eligible": False, "reason": license_status}

    title_node = next(
        (node for node in bibl.iter() if local_name(node.tag) == "title"),
        None,
    )
    title = ""
    original_url = ""
    if title_node is not None:
        for node in title_node.iter():
            if local_name(node.tag) == "name" and not title:
                title = " ".join("".join(node.itertext()).split())
            if local_name(node.tag) == "media" and not original_url:
                original_url = str(node.attrib.get("url", "")).strip()
        if not title:
            title = " ".join("".join(title_node.itertext()).split())

    authors = [
        " ".join("".join(node.itertext()).split())
        for node in bibl.iter()
        if local_name(node.tag) == "author" and "".join(node.itertext()).strip()
    ]
    doc_id = ""
    for node in element.iter():
        if local_name(node.tag) == "title" and node.text:
            candidate = node.text.strip()
            if candidate and re.fullmatch(r"[A-Za-z0-9_-]{3,100}", candidate):
                doc_id = candidate
                break
    if not doc_id:
        doc_id = hashlib.sha256(
            (title + "\0" + original_url).encode("utf-8")
        ).hexdigest()[:24]

    body = next(
        (node for node in element.iter() if local_name(node.tag) == "body"),
        None,
    )
    if body is None:
        return {"eligible": False, "reason": "missing_body"}
    text = "".join(body.itertext())
    text = unicodedata.normalize("NFC", text)
    text = re.sub(r"[ \t\r\f\v]+", " ", text)
    text = re.sub(r"\n[ \t]+", "\n", text)
    text = re.sub(r"\n{3,}", "\n\n", text).strip()

    if len(text) < MIN_TEXT_CHARS:
        return {"eligible": False, "reason": "text_too_short"}
    if len(text) > MAX_TEXT_CHARS:
        return {"eligible": False, "reason": "text_too_long"}
    letters = sum(ch.isalpha() for ch in text)
    if letters < 200 or letters / max(1, len(text)) < 0.35:
        return {"eligible": False, "reason": "low_text_quality"}

    source_author = "; ".join(dict.fromkeys(authors)) or "Autor não informado no metadado de origem"
    return {
        "eligible": True,
        "document_id": doc_id,
        "title": title or doc_id,
        "author": source_author,
        "source_url": original_url,
        "license": license_code,
        "license_url": normalized_url,
        "license_label": license_label,
        "license_status": license_status,
        "text": text,
    }


def iter_tei_documents(gzip_path: str | Path):
    """Percorre documentos TEI em streaming para não carregar o corpus na memória."""
    with gzip.open(gzip_path, "rb") as handle:
        stack: list[ET.Element] = []
        for event, element in ET.iterparse(handle, events=("start", "end")):
            if event == "start":
                stack.append(element)
                continue
            if local_name(element.tag) == "tei":
                yield element
                if len(stack) >= 2:
                    stack[-2].remove(element)
                element.clear()
            if stack:
                stack.pop()


def _sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def import_carolina(
    output_dir: str | Path,
    max_documents: int = 50_000,
    max_files: int = 0,
) -> dict[str, Any]:
    try:
        from huggingface_hub import HfApi, hf_hub_download
    except ImportError as exc:
        raise RuntimeError(
            "Dependência ausente. Instale requirements-carolina.txt."
        ) from exc

    target = Path(output_dir)
    if target.exists() and any(target.iterdir()):
        raise FileExistsError(
            f"{target} já contém arquivos. Use um diretório vazio para novo candidato."
        )

    api = HfApi()
    info = api.dataset_info(
        REPO_ID,
        revision=DATASET_REVISION,
        files_metadata=True,
    )
    resolved_commit = str(info.sha)
    siblings = {
        item.rfilename: item
        for item in (info.siblings or [])
    }
    files = sorted(
        name for name in siblings
        if name.startswith(DATASET_PATH) and name.endswith(".xml.gz")
    )
    if not files:
        raise ValueError(
            f"Nenhum shard XML encontrado em {DATASET_PATH} na revisão {DATASET_REVISION}."
        )
    if max_files > 0:
        files = files[:max_files]

    texts_dir = target / "textos"
    texts_dir.mkdir(parents=True, exist_ok=True)
    sources: dict[str, dict[str, Any]] = {}
    documents = []
    rejection_counts: Counter = Counter()
    license_counts: Counter = Counter()
    seen_text_hashes: set[str] = set()
    file_reports = []
    processed_rows = 0
    accepted_rows = 0
    stopped_by_limit = False

    for relative_path in files:
        if max_documents > 0 and accepted_rows >= max_documents:
            stopped_by_limit = True
            break

        local_path = Path(hf_hub_download(
            repo_id=REPO_ID,
            filename=relative_path,
            repo_type="dataset",
            revision=resolved_commit,
        ))
        file_sha = _sha256(local_path)
        sibling = siblings[relative_path]
        expected_sha = ""
        lfs_metadata = getattr(sibling, "lfs", None)
        if isinstance(lfs_metadata, dict):
            expected_sha = str(lfs_metadata.get("sha256", "")).lower()
        elif lfs_metadata is not None:
            expected_sha = str(getattr(lfs_metadata, "sha256", "")).lower()
        if expected_sha and file_sha != expected_sha:
            raise ValueError(
                f"SHA-256 divergente no shard {relative_path}: "
                f"esperado={expected_sha}, recebido={file_sha}"
            )

        rows_in_file = 0
        accepted_in_file = 0
        for element in iter_tei_documents(local_path):
            processed_rows += 1
            rows_in_file += 1
            item = extract_document(element)
            if not item["eligible"]:
                rejection_counts[item["reason"]] += 1
                continue

            text = item.pop("text")
            content_sha = hashlib.sha256(text.encode("utf-8")).hexdigest()
            if content_sha in seen_text_hashes:
                rejection_counts["duplicate_content"] += 1
                continue
            seen_text_hashes.add(content_sha)

            document_id = str(item["document_id"])
            source_id = "CAROLINA-" + re.sub(r"[^A-Za-z0-9_-]", "_", document_id)
            if source_id in sources:
                source_id += "-" + content_sha[:10]

            text_path = Path("textos") / f"{accepted_rows:08d}-{content_sha[:12]}.txt"
            full_path = target / text_path
            full_path.write_text(text + "\n", encoding="utf-8")
            file_doc_sha = _sha256(full_path)

            license_code = item["license"]
            license_url = item["license_url"]
            source = {
                "id": source_id,
                "title": item["title"],
                "author": item["author"],
                "url": item["source_url"] or f"https://huggingface.co/datasets/{REPO_ID}",
                "license": license_code,
                "license_url": license_url,
                "access_date": ACCESS_DATE,
                "source_dataset": REPO_ID,
                "source_dataset_revision": resolved_commit,
                "source_dataset_file": relative_path,
                "source_dataset_file_sha256": file_sha,
                "source_document_id": document_id,
                "source_document_license_label": item["license_label"],
                "training_permission": False,
                "commercial_use_allowed": False,
                "legal_reviewed": False,
                "review_note": (
                    "CANDIDATO EM QUARENTENA. Licença identificada no metadado "
                    "do documento de origem, não no cabeçalho geral do Carolina. "
                    "Permissão de treinamento e uso comercial não foram aprovadas "
                    "pela equipe; exige inspeção humana do texto, atribuição e "
                    "compatibilidade da licença antes de qualquer treino."
                ),
                "permission_reference": item["source_url"] or (
                    f"https://huggingface.co/datasets/{REPO_ID}/tree/{resolved_commit}/"
                ),
            }
            if license_code == "Public-Domain-Candidate":
                source["verification_note"] = (
                    "O metadado do documento declara domínio público; a situação "
                    "jurídica da obra, edição, tradução e elementos de terceiros "
                    "ainda precisa ser verificada por uma pessoa responsável."
                )
            sources[source_id] = source
            documents.append({
                "path": str(text_path).replace("\\", "/"),
                "source_id": source_id,
                "sha256": file_doc_sha,
                "document_id": document_id,
                "source_url": item["source_url"],
                "content_license": license_code,
                "category": "texto-pre-treino-ptbr",
                "families": {
                    "origin": f"carolina:{document_id}",
                    "authorship": f"carolina-author:{hashlib.sha256(item['author'].encode('utf-8')).hexdigest()[:16]}",
                    "task": "monolingual-text-pretraining",
                    "structure": f"carolina-doc:{document_id}",
                },
            })
            accepted_rows += 1
            accepted_in_file += 1
            license_counts[license_code] += 1
            if max_documents > 0 and accepted_rows >= max_documents:
                stopped_by_limit = True
                break

        file_reports.append({
            "file": relative_path,
            "sha256": file_sha,
            "rows_read": rows_in_file,
            "documents_accepted": accepted_in_file,
            "source_lfs_sha256_verified": bool(expected_sha),
        })
        if stopped_by_limit:
            break

    manifest = {
        "schema_version": 1,
        "status": "quarantined_pending_human_review",
        "corpus_name": "Carolina — Corpus Geral do Português Brasileiro Contemporâneo",
        "corpus_version": DATASET_REVISION,
        "resolved_commit": resolved_commit,
        "taxonomy": DATASET_PATH,
        "header_license": "CC-BY-NC-SA-4.0",
        "header_license_note": (
            "O cabeçalho do corpus é NC-SA. Os textos só entram neste candidato "
            "quando a licença do conteúdo original, dentro de biblFull, é "
            "explicitamente reconhecida como comercialmente reutilizável. "
            "O cabeçalho Carolina não é usado como licença do conteúdo."
        ),
        "sources": list(sources.values()),
        "documents": documents,
        "training_permission": False,
        "training_started": False,
    }
    manifest_path = target / "fontes.json"
    manifest_path.write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    report = {
        "schema_version": 1,
        "status": "quarantined_pending_human_review",
        "dataset": REPO_ID,
        "dataset_revision": DATASET_REVISION,
        "resolved_commit": resolved_commit,
        "taxonomy": DATASET_PATH,
        "files_considered": len(files),
        "files_processed": len(file_reports),
        "rows_processed": processed_rows,
        "documents_accepted": accepted_rows,
        "documents_rejected_by_reason": dict(sorted(rejection_counts.items())),
        "accepted_documents_by_license": dict(sorted(license_counts.items())),
        "max_documents": max_documents,
        "stopped_by_limit": stopped_by_limit,
        "training_permission": False,
        "training_started": False,
        "file_reports": file_reports,
        "next_required_action": (
            "Revisão humana dos direitos e amostras, correção de eventuais "
            "metadados e aprovação expressa. Não adicionar ao corpus ativo nem "
            "iniciar pré-treinamento antes da aprovação."
        ),
    }
    (target / "relatorio_importacao.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    return report


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--output-dir",
        default="corpus_candidatos/carolina_ptbr",
    )
    parser.add_argument(
        "--max-documents",
        type=int,
        default=50_000,
        help="Máximo de documentos; 0 processa todos os shards.",
    )
    parser.add_argument(
        "--max-files",
        type=int,
        default=0,
        help="Máximo de shards para smoke test; 0 usa todos.",
    )
    args = parser.parse_args()
    report = import_carolina(
        args.output_dir,
        max_documents=args.max_documents,
        max_files=args.max_files,
    )
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
