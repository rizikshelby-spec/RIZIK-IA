#!/usr/bin/env python3
"""Baixa obras em domínio público do Project Gutenberg para o corpus inicial da BACH.

Não usa modelos externos nem gera dados sintéticos. Mantém atribuição, origem,
licença, hash e limites do trecho Gutenberg para auditoria.
"""
from __future__ import annotations
import hashlib, json, re, urllib.request
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent
CORPUS = ROOT / "corpus_candidatos"
GUTENBERG_MIRROR = "https://gutenberg.pglaf.org"
SOURCES = [
    {
        "id": "PG-55752", "title": "Dom Casmurro", "author": "Machado de Assis",
        "author_death_year": 1908, "original_publication": 1900,
        "subject": "literatura brasileira e romance psicológico",
        "ebook_id": 55752, "path": "dom-casmurro.txt",
        "subject": "literatura brasileira, romance e sociedade",
    },
    {
        "id": "PG-55682", "title": "Quincas Borba", "author": "Machado de Assis",
        "author_death_year": 1908, "original_publication": 1892,
        "subject": "literatura brasileira e crítica social",
        "ebook_id": 55682, "path": "quincas-borba.txt",
        "subject": "literatura brasileira, romance e filosofia",
    },
    {
        "id": "PG-69187", "title": "O Cortiço", "author": "Aluísio Azevedo",
        "author_death_year": 1913, "original_publication": 1890,
        "subject": "literatura brasileira e naturalismo",
        "ebook_id": 69187, "path": "o-cortico.txt",
        "subject": "literatura brasileira, naturalismo e sociedade",
    },
    {
        "id": "PG-67740", "title": "Iracema", "author": "José de Alencar",
        "author_death_year": 1877, "original_publication": 1865,
        "subject": "literatura brasileira e cultura indígena",
        "ebook_id": 67740, "path": "iracema.txt",
        "subject": "literatura brasileira, romance indianista e cultura",
    },
    {
        "id": "PG-28055", "title": "Memórias sobre a influência dos descobrimentos portugueses no conhecimento das plantas",
        "author": "Francisco Manuel de Melo Ficalho", "author_death_year": 1903,
        "original_publication": 1878, "subject": "botânica e história da ciência",
        "ebook_id": 28055, "path": "memorias-botanica-ficalho.txt",
    },
    {
        "id": "PG-31190", "title": "Tratado das Cores",
        "author": "Diogo de Carvalho e Sampaio", "author_death_year": 1807,
        "original_publication": 1787, "subject": "física, luz e teoria das cores",
        "ebook_id": 31190, "path": "tratado-das-cores.txt",
    },
    {
        "id": "PG-27715", "title": "Eucalyptos e Acacias: Vinte annos de experiencias",
        "author": "Jaime de Magalhães Lima", "author_death_year": 1936,
        "subject": "agricultura, silvicultura e botânica",
        "ebook_id": 27715, "path": "eucalyptos-e-acacias.txt",
    },
    {
        "id": "PG-44540", "title": "Cinco minutos", "author": "José de Alencar",
        "author_death_year": 1877, "original_publication": 1856,
        "ebook_id": 44540, "path": "cinco-minutos-alencar.txt",
        "subject": "literatura brasileira e romance",
    },
    {
        "id": "PG-29040", "title": "Como e porque sou romancista", "author": "José de Alencar",
        "author_death_year": 1877, "original_publication": 1893,
        "ebook_id": 29040, "path": "como-e-porque-sou-romancista.txt",
        "subject": "literatura, autobiografia e escrita",
    },
    {
        "id": "PG-67724", "title": "O Guarany: romance brazileiro, Vol. 1", "author": "José de Alencar",
        "author_death_year": 1877, "original_publication": 1857,
        "ebook_id": 67724, "path": "o-guarany-volume-1.txt",
        "subject": "literatura brasileira e história",
    },
    {
        "id": "PG-38496", "title": "Ubirajara: Lenda Tupi", "author": "José de Alencar",
        "author_death_year": 1877, "original_publication": 1874,
        "ebook_id": 38496, "path": "ubirajara-alencar.txt",
        "subject": "literatura brasileira e cultura indígena",
    },
    {
        "id": "PG-24401", "title": "Viagens na Minha Terra", "author": "Almeida Garrett",
        "author_death_year": 1854, "original_publication": 1846,
        "ebook_id": 24401, "path": "viagens-na-minha-terra.txt",
        "subject": "literatura portuguesa, viagem e sociedade",
    },
    {
        "id": "PG-67535", "title": "Triste Fim de Policarpo Quaresma", "author": "Lima Barreto",
        "author_death_year": 1922, "original_publication": 1915,
        "ebook_id": 67535, "path": "triste-fim-policarpo-quaresma.txt",
        "subject": "literatura brasileira, história e crítica social",
    },
    {
        "id": "PG-69229", "title": "A Falência", "author": "Júlia Lopes de Almeida",
        "author_death_year": 1934, "original_publication": 1901,
        "ebook_id": 69229, "path": "a-falencia-julia-lopes.txt",
        "subject": "literatura brasileira e sociedade",
    },
    {
        "id": "PG-69239", "title": "Era uma vez...", "author": "Júlia Lopes de Almeida",
        "author_death_year": 1934, "original_publication": 1917,
        "ebook_id": 69239, "path": "era-uma-vez-julia-lopes.txt",
        "subject": "literatura infantil brasileira",
    },
]

def download_text(source: dict) -> tuple[str, str]:
    ebook_id = source["ebook_id"]
    url = f"{GUTENBERG_MIRROR}/cache/epub/{ebook_id}/pg{ebook_id}.txt"
    request = urllib.request.Request(url, headers={"User-Agent": "BACH-Corpus-Builder/1.0 (public-domain text preparation)"})
    with urllib.request.urlopen(request, timeout=45) as response:
        raw = response.read()
    text = raw.decode("utf-8-sig")
    start = re.search(r"\*\*\* START OF THE PROJECT GUTENBERG EBOOK .*?\*\*\*", text, re.I | re.S)
    end = re.search(r"\*\*\* END OF THE PROJECT GUTENBERG EBOOK .*?\*\*\*", text, re.I | re.S)
    if not start or not end or end.start() <= start.end():
        raise ValueError(f"Marcadores de início/fim não encontrados no eBook {ebook_id}; arquivo não foi aceito.")
    body = text[start.end():end.start()].strip()
    body = body.replace("\r\n", "\n").replace("\r", "\n")
    body = re.sub(r"\n{4,}", "\n\n\n", body)
    if len(body) < 5000:
        raise ValueError(f"Texto inesperadamente curto para {source['title']}: {len(body)} caracteres.")
    return body + "\n", url

def main():
    CORPUS.mkdir(parents=True, exist_ok=True)
    manifest = {
        "schema_version": 1,
        "created_at": date.today().isoformat(),
        "policy": "Somente obras originais em português; sem traduções modernas, resumos sintéticos ou respostas de outros modelos.",
        "sources": [],
        "documents": [],
    }
    report = []
    for item in SOURCES:
        body, url = download_text(item)
        path = CORPUS / item["path"]
        path.write_text(body, encoding="utf-8", newline="\n")
        digest = hashlib.sha256(body.encode("utf-8")).hexdigest()
        source = {
            "id": item["id"],
            "title": item["title"],
            "author": item["author"],
            "author_death_year": item["author_death_year"],
            "subject": item.get("subject", "literatura"),
            "original_publication": item.get("original_publication"),
            "url": url,
            "license": "Public-Domain-Candidate",
            "access_date": date.today().isoformat(),
            "training_permission": False,
            "commercial_use_allowed": False,
            "legal_reviewed": False,
            "review_status": "pending_human_legal_and_item_review",
            "verification_note": (
                f"Obra original em português; autor faleceu em {item['author_death_year']}. "
                "Triagem preliminar pelo art. 41 da Lei brasileira 9.610/1998: "
                "prazo patrimonial geral de 70 anos a partir de 1º de janeiro do ano seguinte "
                "ao falecimento. Coautoria, edição, tradução, notas, ilustrações, elementos "
                "editoriais e direitos de terceiros ainda exigem revisão humana."
            ),
            "review_note": (
                "Texto obtido do arquivo UTF-8 do Project Gutenberg; cabeçalho e rodapé "
                "do eBook foram removidos, mantendo o texto da obra. A declaração do "
                "Gutenberg de domínio público nos EUA não substitui a análise da lei brasileira. "
                "Fonte bloqueada para treinamento e uso comercial até aprovação humana documentada."
            ),
            "ebook_id": item["ebook_id"],
            "sha256": digest,
        }
        manifest["sources"].append(source)
        manifest["documents"].append({"path": item["path"], "source_id": item["id"], "sha256": digest})
        report.append({
            "title": item["title"], "path": item["path"], "subject": item.get("subject", "literatura"),
            "characters": len(body), "bytes": len(body.encode("utf-8")),
            "sha256": digest, "source": url,
        })
        print(f"OK {item['title']}: {len(body):,} caracteres | sha256 {digest}")
    (CORPUS / "fontes.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    (CORPUS / "download-report.json").write_text(
        json.dumps({"created_at": date.today().isoformat(), "documents": report}, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8"
    )
    print(f"Corpus preparado: {len(report)} obras. Nenhum treinamento foi iniciado.")

if __name__ == "__main__":
    main()
