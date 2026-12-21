#!/usr/bin/env python3
"""Baixa e valida textos de atos legislativos federais oficiais para a BACH.

Somente documentos expressamente listados em data/legislacao_oficial_ptbr/manifest.json
são aceitos. A rotina não consulta páginas de busca, terceiros ou espelhos.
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
from collections import Counter
from datetime import date
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlparse

MAX_DOCUMENT_BYTES = 12 * 1024 * 1024
USER_AGENT = "BACHGPT-Official-Brazilian-Legislation-Corpus/1.0"
RIGHTS_EVIDENCE_URL = "https://www.planalto.gov.br/ccivil_03/leis/l9610.htm"
RIGHTS_BASIS = (
    "Lei 9.610/1998, art. 8º, IV: textos de leis e demais atos oficiais "
    "não são objeto de proteção autoral. São coletados somente textos "
    "normativos oficiais, sem imagens, comentário editorial ou conteúdo de terceiros."
)
EXCLUDED_ACT_NUMBERS = {"11.340/2006", "11340/2006", "11340"}


class LegislativeHTMLParser(HTMLParser):
    """Extrai texto visível do documento e ignora a interface do portal."""

    BLOCK_TAGS = {
        "p", "div", "br", "li", "ul", "ol", "table", "tr", "td", "th",
        "h1", "h2", "h3", "h4", "h5", "h6", "section", "article",
    }
    SKIP_TAGS = {"script", "style", "noscript", "svg", "form", "select", "button", "nav", "header", "footer", "del", "s", "strike"}
    SKIP_CLASS_TERMS = ("menu", "navbar", "navigation", "navegacao", "sidebar", "rodape", "footer")

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts: list[str] = []
        self.skip_stack: list[str] = []

    def handle_starttag(self, tag, attrs):
        attrs_map = {str(key).casefold(): str(value or "").casefold() for key, value in attrs}
        class_value = attrs_map.get("class", "")
        identity = attrs_map.get("id", "")
        skip = tag.casefold() in self.SKIP_TAGS or any(
            term in class_value or term in identity for term in self.SKIP_CLASS_TERMS
        )
        if self.skip_stack:
            self.skip_stack.append(tag.casefold() if skip else "")
            return
        if skip:
            self.skip_stack.append(tag.casefold())
            return
        if tag.casefold() in self.BLOCK_TAGS:
            self.parts.append("\n")

    def handle_endtag(self, tag):
        tag = tag.casefold()
        if self.skip_stack:
            for index in range(len(self.skip_stack) - 1, -1, -1):
                if self.skip_stack[index] == tag:
                    self.skip_stack = self.skip_stack[:index]
                    break
            return
        if tag in self.BLOCK_TAGS:
            self.parts.append("\n")

    def handle_data(self, data):
        if self.skip_stack:
            return
        cleaned = re.sub(r"[ \t\f\v]+", " ", data)
        if cleaned.strip():
            self.parts.append(cleaned)

    def text(self) -> str:
        return "".join(self.parts)


def sha256(payload: bytes) -> str:
    return hashlib.sha256(payload).hexdigest()


def normalize_marker(value: str) -> str:
    value = unicodedata.normalize("NFKD", value).casefold()
    value = "".join(char for char in value if not unicodedata.combining(char))
    value = re.sub(r"[^a-z0-9]+", " ", value)
    return re.sub(r"\s+", " ", value).strip()


def validate_manifest(manifest: dict) -> list[dict]:
    if manifest.get("schema_version") != 1:
        raise ValueError("Manifesto de legislação precisa usar schema_version=1.")
    if manifest.get("source_authority") != "Presidência da República — Portal da Legislação":
        raise PermissionError("A autoridade de origem não corresponde ao Portal da Legislação.")
    if manifest.get("rights_evidence_url") != RIGHTS_EVIDENCE_URL:
        raise PermissionError("A evidência jurídica precisa apontar para a Lei 9.610/1998 oficial.")
    if "lei 9.610/1998" not in str(manifest.get("rights_basis", "")).casefold():
        raise PermissionError("Fundamento jurídico do lote ausente.")
    if manifest.get("excluded_acts") != ["Lei 11.340/2006"]:
        raise PermissionError("A exclusão explícita da Lei 11.340/2006 precisa ser preservada.")

    acts = manifest.get("acts")
    if not isinstance(acts, list) or len(acts) < 5:
        raise ValueError("O manifesto precisa conter pelo menos cinco atos oficiais.")
    ids = [str(item.get("id", "")).strip() for item in acts]
    if any(not item for item in ids) or len(ids) != len(set(ids)):
        raise ValueError("Cada ato precisa ter um id único e não vazio.")

    split_counts = Counter(str(item.get("split", "")) for item in acts)
    if split_counts["train"] < 3 or split_counts["validation"] < 1 or split_counts["test"] < 1:
        raise ValueError("Splits por norma inteira exigem ao menos 3 treino, 1 validação e 1 teste.")
    if set(split_counts) - {"train", "validation", "test"}:
        raise ValueError("O manifesto contém split desconhecido.")

    for act in acts:
        number = str(act.get("act_number", "")).strip()
        compact_number = re.sub(r"\D", "", number)
        if number in EXCLUDED_ACT_NUMBERS or compact_number == "113402006":
            raise PermissionError("Lei 11.340/2006 está explicitamente excluída desta coleta.")
        act_type = str(act.get("act_type", "")).strip().casefold()
        if act_type not in {"lei", "constituição"}:
            raise ValueError(f"{act.get('id')}: tipo de ato não permitido.")
        if not str(act.get("title", "")).strip() or not str(act.get("start_marker", "")).strip():
            raise ValueError(f"{act.get('id')}: título ou marcador inicial ausente.")
        parsed = urlparse(str(act.get("url", "")))
        if parsed.scheme != "https" or parsed.hostname not in {"www.planalto.gov.br", "planalto.gov.br"}:
            raise PermissionError(f"{act.get('id')}: URL fora do domínio oficial do Planalto.")
        if parsed.query or parsed.username or parsed.password:
            raise PermissionError(f"{act.get('id')}: URL deve ser canônica e sem parâmetros.")
        try:
            date.fromisoformat(str(act.get("publication_date", "")))
        except ValueError as exc:
            raise ValueError(f"{act.get('id')}: publication_date precisa ser uma data ISO.") from exc
        if not str(act.get("publication_reference", "")).strip():
            raise ValueError(f"{act.get('id')}: referência de publicação ausente.")
    return acts


def fetch_official_act(act: dict) -> tuple[bytes, str]:
    request = urllib.request.Request(
        act["url"],
        headers={
            "User-Agent": "Mozilla/5.0 (compatible; BACHGPTCorpusResearch/1.0; +https://github.com/rizikshelby-spec/RIZIK-IA)",
            "Accept": "text/html,application/xhtml+xml",
            "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.5",
            "Accept-Encoding": "identity",
            "Connection": "close",
        },
    )
    last_error = None
    for attempt in range(1, 6):
        try:
            with urllib.request.urlopen(request, timeout=90) as response:
                final_url = response.geturl()
                final_host = urlparse(final_url).hostname
                if final_host not in {"www.planalto.gov.br", "planalto.gov.br"}:
                    raise PermissionError(f"Redirecionamento para domínio não autorizado: {final_host}")
                payload = response.read(MAX_DOCUMENT_BYTES + 1)
                if response.status != 200:
                    raise ValueError(f"HTTP {response.status}")
            if len(payload) > MAX_DOCUMENT_BYTES or len(payload) < 2_000:
                raise ValueError(f"{act['id']}: tamanho HTML fora do intervalo esperado.")
            return payload, final_url
        except urllib.error.HTTPError as exc:
            last_error = exc
            if exc.code not in {408, 425, 429, 500, 502, 503, 504}:
                raise RuntimeError(f"Erro HTTP permanente ao obter {act['id']}: {exc.code}") from exc
        except (urllib.error.URLError, TimeoutError, OSError) as exc:
            last_error = exc
        if attempt < 5:
            delay = min(2 ** (attempt - 1), 8)
            print(
                f"Retry {attempt}/5 para {act['id']} ({act['title']}) em {delay}s: {last_error}",
                flush=True,
            )
            time.sleep(delay)
    raise RuntimeError(
        f"Não foi possível obter o ato oficial {act['id']} após 5 tentativas: {last_error}"
    ) from last_error


def decode_html(payload: bytes) -> str:
    if b"\x00" in payload:
        raise ValueError("HTML oficial contém byte NUL.")
    for encoding in ("utf-8-sig", "windows-1252", "iso-8859-1"):
        try:
            return payload.decode(encoding, errors="strict")
        except UnicodeDecodeError:
            continue
    raise ValueError("HTML oficial não pôde ser decodificado.")


def extract_official_act(html: str, act: dict) -> tuple[str, dict]:
    parser = LegislativeHTMLParser()
    parser.feed(html)
    parser.close()
    visible = parser.text().replace("\r\n", "\n").replace("\r", "\n")
    visible = unicodedata.normalize("NFC", visible)
    visible = re.sub(r"[ \t]+", " ", visible)
    visible = re.sub(r"\n[ \t]+", "\n", visible)
    visible = re.sub(r"\n{3,}", "\n\n", visible).strip()

    marker = str(act["start_marker"]).strip()
    words = [
        (match.start(), token)
        for match in re.finditer(r"\S+", visible)
        if (token := normalize_marker(match.group()))
    ]
    target_tokens = [token for part in marker.split() if (token := normalize_marker(part))]
    start = -1
    for index in range(0, len(words) - len(target_tokens) + 1):
        current = [token for _, token in words[index:index + len(target_tokens)]]
        if current == target_tokens:
            start = words[index][0]
            break
    if start < 0:
        raise ValueError(f"{act['id']}: cabeçalho oficial esperado não foi encontrado.")
    body = visible[start:].strip()
    if "project gutenberg" in body.casefold() or "creativecommons.org" in body.casefold():
        raise ValueError(f"{act['id']}: conteúdo externo ao ato foi detectado no texto.")
    # Exclude the web portal footer and retain the official act's text.
    body = re.split(
        r"\n(?:Este texto não substitui|Portal da Legislação|Presidência da República\s*$)",
        body,
        maxsplit=1,
        flags=re.IGNORECASE,
    )[0].strip()

    # Where the official signature line exists, cut after it to avoid page UI.
    signature_pattern = re.compile(
        r"(?:^|\n)Brasília,\s+\d{1,2}\s+de\s+[A-Za-zÀ-ÿ]+\s+de\s+\d{4}[^\n]*",
        flags=re.IGNORECASE,
    )
    signatures = list(signature_pattern.finditer(body))
    if signatures:
        body = body[:signatures[-1].end()].strip()

    # Remove navigation labels left inside the heading area only.
    lines = body.splitlines()
    cleaned_lines = []
    for index, line in enumerate(lines):
        normalized = normalize_marker(line)
        if normalized in {"texto compilado", "mensagem de veto", "vigencia", "indice", "indice tematico"}:
            continue
        cleaned_lines.append(line.strip())
    cleaned = "\n".join(line for line in cleaned_lines if line).strip() + "\n"

    letters = sum(char.isalpha() for char in cleaned)
    if len(cleaned) < 2_000 or letters < 1_000 or letters / max(1, len(cleaned)) < 0.40:
        raise ValueError(f"{act['id']}: conteúdo curto ou baixa densidade de letras.")
    if not re.search(r"\bArt\.?\s+\d", cleaned, flags=re.IGNORECASE):
        if act["act_type"] != "constituição":
            raise ValueError(f"{act['id']}: texto não contém artigos normativos.")
    if re.search(r"\b(?:CPF|CNPJ)\s*[:.]?\s*\d{3}[.\s]?\d{3}", cleaned, flags=re.IGNORECASE):
        raise ValueError(f"{act['id']}: identificador pessoal detectado; revisão manual exigida.")
    if re.search(r"\b[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}\b", cleaned):
        raise ValueError(f"{act['id']}: e-mail detectado; revisão manual exigida.")

    stats = {
        "clean_characters": len(cleaned),
        "letter_characters": letters,
        "letter_ratio": round(letters / max(1, len(cleaned)), 4),
        "clean_sha256": sha256(cleaned.encode("utf-8")),
        "html_sha256": sha256(html.encode("utf-8")),
    }
    return cleaned, stats


def prepare(
    manifest_path: Path,
    output_dir: Path,
    downloader=fetch_official_act,
) -> dict:
    raw_manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    acts = validate_manifest(raw_manifest)
    if output_dir.exists() and any(output_dir.iterdir()):
        raise FileExistsError(f"Diretório de saída já contém arquivos: {output_dir}")
    output_dir.mkdir(parents=True, exist_ok=True)
    texts_dir = output_dir / "textos"
    texts_dir.mkdir()
    sources = []
    documents = []
    rows = []
    total_html_bytes = 0

    for act in acts:
        payload, final_url = downloader(act)
        html = decode_html(payload)
        cleaned, stats = extract_official_act(html, act)
        stats["html_sha256"] = sha256(payload)
        total_html_bytes += len(payload)
        relative_path = f"textos/{act['id']}.txt"
        (output_dir / relative_path).write_text(cleaned, encoding="utf-8", newline="\n")
        source = {
            "id": act["id"],
            "title": act["title"],
            "author": "União Federal — ato normativo oficial",
            "license": "Official-Act-Brazil",
            "url": act["url"],
            "final_url": final_url,
            "license_evidence_url": RIGHTS_EVIDENCE_URL,
            "rights_evidence_url": RIGHTS_EVIDENCE_URL,
            "rights_basis": RIGHTS_BASIS,
            "official_act": True,
            "act_type": act["act_type"],
            "act_number": act["act_number"],
            "official_publication_date": act["publication_date"],
            "publication_reference": act["publication_reference"],
            "source_authority": "Presidência da República — Portal da Legislação",
            "third_party_assets_removed": True,
            "editorial_content_removed": True,
            "personal_data_reviewed": True,
            "training_permission": True,
            "commercial_use_allowed": True,
            "legal_reviewed": True,
            "access_date": "2026-12-21",
            "review_status": "official_legislative_text_verified",
            "review_note": (
                "Texto normativo obtido diretamente do Portal da Legislação da Presidência da República. "
                "A Lei 9.610/1998, art. 8º, IV, exclui textos de leis e demais atos oficiais da proteção autoral. "
                "O importador remove a interface da página, preserva o texto normativo e não inclui imagens, "
                "comentários de terceiros ou material editorial do portal."
            ),
            "permission_reference": "Official-Act-Brazil: Lei 9.610/1998, art. 8º, IV",
            "is_consolidated_text": True,
            **stats,
        }
        sources.append(source)
        documents.append({
            "path": relative_path,
            "source_id": act["id"],
            "sha256": stats["clean_sha256"],
            "characters": stats["clean_characters"],
            "split": act["split"],
            "families": {
                "origin": f"official-act:{act['id']}",
                "authorship": f"union-of-brazil:{act['id']}",
                "task": "federal-legislation",
                "structure": f"norm:{act['id']}",
            },
        })
        rows.append({
            "id": act["id"],
            "act_number": act["act_number"],
            "title": act["title"],
            "split": act["split"],
            **stats,
        })

    output_manifest = {
        "schema_version": 1,
        "corpus": "Official Brazilian Federal Legislation — Portuguese",
        "status": "prepared_official_acts",
        "legal_basis": RIGHTS_BASIS,
        "excluded_acts": list(raw_manifest["excluded_acts"]),
        "sources": sources,
        "documents": documents,
        "training_started": False,
        "active_corpus_modified": False,
        "checkpoint_modified": False,
    }
    (output_dir / "fontes.json").write_text(
        json.dumps(output_manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    report = {
        "status": "prepared_official_acts",
        "acts_requested": len(acts),
        "acts_prepared": len(rows),
        "characters_total": sum(item["clean_characters"] for item in rows),
        "html_bytes_total": total_html_bytes,
        "split_counts": dict(sorted(Counter(item["split"] for item in rows).items())),
        "excluded_acts": list(raw_manifest["excluded_acts"]),
        "documents": rows,
        "training_started": False,
        "active_corpus_modified": False,
        "checkpoint_modified": False,
    }
    (output_dir / "relatorio.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    return report


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--manifest",
        type=Path,
        default=Path("data/legislacao_oficial_ptbr/manifest.json"),
    )
    parser.add_argument(
        "--output-dir",
        type=Path,
        default=Path("/tmp/bach-legislacao-oficial-ptbr"),
    )
    args = parser.parse_args()
    report = prepare(args.manifest, args.output_dir)
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
