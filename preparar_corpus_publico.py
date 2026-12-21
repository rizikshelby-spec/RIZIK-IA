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
USER_REVIEW_PATH = ROOT / "corpus_candidatos" / "revisao_usuario_declarada.json"
GUTENBERG_MIRROR = "https://gutenberg.pglaf.org"
SOURCES = [
    {
        "id": "PG-55752", "title": "Dom Casmurro", "author": "Machado de Assis",
        "author_death_year": 1908, "original_publication": 1899,
        "subject": "literatura brasileira e romance psicológico",
        "ebook_id": 55752, "path": "dom-casmurro.txt",
    },
    {
        "id": "PG-55682", "title": "Quincas Borba", "author": "Machado de Assis",
        "author_death_year": 1908, "original_publication": 1891,
        "subject": "literatura brasileira e crítica social",
        "ebook_id": 55682, "path": "quincas-borba.txt",
    },
    {
        "id": "PG-69187", "title": "O Cortiço", "author": "Aluísio Azevedo",
        "author_death_year": 1913, "original_publication": 1890,
        "subject": "literatura brasileira e naturalismo",
        "ebook_id": 69187, "path": "o-cortico.txt",
    },
    {
        "id": "PG-67740", "title": "Iracema", "author": "José de Alencar",
        "author_death_year": 1877, "original_publication": 1865,
        "subject": "literatura brasileira e cultura indígena",
        "ebook_id": 67740, "path": "iracema.txt",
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
        "author": "Jaime de Magalhães Lima", "author_death_year": 1936, "original_publication": 1920,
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
        "author_death_year": 1934, "original_publication": None,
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

# Fontes externas consultadas para autoria e bibliografia. Estes campos registram
# evidência de pesquisa; não substituem revisão humana nem liberam treinamento.
AUTHOR_DEATH_EVIDENCE = {
    "Machado de Assis": "https://www.academia.org.br/academicos/machado-de-assis/biografia",
    "Aluísio Azevedo": "https://www.academia.org.br/node/28/biografia",
    "José de Alencar": "https://www.academia.org.br/academicos/jose-de-alencar/biografia",
    "Francisco Manuel de Melo Ficalho": "https://www.arqnet.pt/dicionario/ficalho3c.html",
    "Diogo de Carvalho e Sampaio": "https://upload.wikimedia.org/wikipedia/commons/2/20/Diccionario_Bibliographico_Portuguez_%28Tomo_02_-_Letras_C-Fr%29.pdf",
    "Jaime de Magalhães Lima": "https://www.letras.ulisboa.pt/pt/espoliosedoacoes/multidisciplinares/md-jml-menu",
    "Almeida Garrett": "https://panteaonacional.gov.pt/homenageados/almeida-garrett",
    "Lima Barreto": "https://bndigital.bn.gov.br/lima-barreto/",
    "Júlia Lopes de Almeida": "https://filologando.fflch.usp.br/julia-lopes-de-almeida-0",
}

BIBLIOGRAPHIC_EVIDENCE = {
    "PG-55752": {"urls": ["https://digital.bbm.usp.br/handle/bbm/4828"], "status": "preliminary_verified", "note": "Primeira edição datada de 1899; circulação no Rio começou em 1900. O ano do script foi corrigido para 1899."},
    "PG-55682": {"urls": ["https://bbm.usp.br/documents/93/PrimeirasEdicoesDeMachadoDeAssisBBM.pdf", "https://edipro.com.br/livro/quincas-borba/"], "status": "source_edition_confirmed_title_page", "note": "A folha de rosto dos bytes usados no corpus imprime 1891; BBM também registra volume em 1891. Edipro informa 1892, mantido como divergência de metadado externo."},
    "PG-69187": {"urls": ["https://www.gutenberg.org/ebooks/69187"], "status": "source_edition_needs_separation", "note": "Primeira publicação indicada como 1890; metadados do exemplar digitalizado apontam edição-fonte de 1897."},
    "PG-67740": {"urls": ["https://acervo.bn.gov.br/sophia_web/acervo/detalhe/349837", "https://digital.bbm.usp.br/handle/bbm/4660", "https://www.gutenberg.org/ebooks/67740"], "status": "source_edition_verified_title_page", "note": "Primeira edição brasileira em 1865; a folha de rosto do arquivo usado imprime 13ª série, Lisboa, 1890."},
    "PG-28055": {"urls": ["https://www.realgabinete.com.br/Centro-de-Estudos/O-PPLB/Coloquios/6-Coloquio-do-PPLB-2012/Caderno-de-Resumos"], "status": "preliminary_verified", "note": "Fonte acadêmica descreve o projeto de 1878 e a publicação Memória sobre a Malagueta; conferir correspondência exata do arquivo baixado."},
    "PG-31190": {"urls": ["https://www.gutenberg.org/ebooks/31190", "https://play.google.com/store/books/details/Diogo_de_CARVALHO_E_SAMPAYO_Tratado_das_cores_que?id=Ld5eAAAAcAAJ", "https://alb-lang.org/library/read/31190"], "status": "preliminary_verified", "note": "Edição de 1787; transcrição declara correções de composição e reorganização de tabela. Morte em 1807 no catálogo Gutenberg; dicionário histórico delimita 1807–1812."},
    "PG-27715": {"urls": ["https://www.gutenberg.org/ebooks/27715", "https://www.letras.ulisboa.pt/pt/espoliosedoacoes/multidisciplinares/md-jml-menu"], "status": "source_edition_verified_title_page", "note": "A folha de rosto dos bytes usados imprime Porto, 1920; o arquivo credita digitalização à bibRIA."},
    "PG-44540": {"urls": ["https://www.gutenberg.org/ebooks/44540"], "status": "source_edition_verified_with_editorial_layer", "note": "Primeira publicação em folhetim em 1856; a folha de rosto do texto usado é edição especial de 1894. O arquivo também contém nota editorial de Rita Farinha de dezembro de 2013 sobre correções tipográficas."},
    "PG-29040": {"urls": ["https://bibdig.biblioteca.unesp.br/items/7737e18f-91f2-4c94-94ea-9a4e1dd384b6", "https://digital.bbm.usp.br/handle/bbm/4647"], "status": "posthumous_edition_review", "note": "A folha de rosto do arquivo usado imprime 1893; o texto editorial de abertura anuncia a antecipação da publicação por Mário de Alencar. Revisar separadamente esses elementos."},
    "PG-67724": {"urls": ["https://www.brasiliana.usp.br/handle/bbm/4655", "https://www.gutenberg.org/ebooks/67724"], "status": "source_edition_verified_title_page", "note": "A folha de rosto do arquivo usado imprime quinta edição, tomo primeiro, 1883; o próprio texto informa primeira edição em 1857 e revisão posterior pelo autor."},
    "PG-38496": {"urls": ["https://www.brasiliana.usp.br/handle/bbm/4669", "https://www.gutenberg.org/ebooks/38496"], "status": "source_edition_verified_with_transcription_team", "note": "Primeira edição em 1874; a folha de rosto do arquivo usado imprime 1911. O arquivo credita a transcrição a Júlio Reis e à equipe PGDP; verificar material ilustrativo/editorial."},
    "PG-24401": {"urls": ["https://www.gutenberg.org/ebooks/24401", "https://panteaonacional.gov.pt/homenageados/almeida-garrett"], "status": "preliminary_verified", "note": "Edição original de Lisboa indicada em 1846."},
    "PG-67535": {"urls": ["https://www.gutenberg.org/ebooks/67535", "https://bndigital.bn.gov.br/lima-barreto/"], "status": "serial_and_book_dates", "note": "A folha de rosto do arquivo usado imprime 1915; o texto final conserva indicação de publicação em Todos os Santos entre janeiro e março de 1911."},
    "PG-69229": {"urls": ["https://literaturabrasileira.ufsc.br/documentos?id=136501", "https://www.gutenberg.org/ebooks/69229"], "status": "source_edition_verified_first_edition_unresolved", "note": "A folha de rosto do arquivo usado imprime 2ª edição, 1901. O ano da primeira edição permanece pendente por divergência catalográfica."},
    "PG-69239": {"urls": ["https://www.gutenberg.org/ebooks/69239"], "status": "preliminary_verified", "note": "Metadados indicam publicação original brasileira em 1917."},
}

SOURCE_EDITION_YEARS = {
    "PG-55752": 1899,  # cataloged first edition; title-page block in archived text has no year
    "PG-55682": 1891,  # printed on exact title page in archived text
    "PG-69187": 1897,  # PG catalog source-edition metadata; archived text says fourth edition
    "PG-67740": 1890,  # printed on exact Lisbon title page
    "PG-28055": 1878,  # printed on exact title page
    "PG-31190": 1787,  # title-page / catalog evidence
    "PG-27715": 1920,  # printed on exact Porto title page
    "PG-44540": 1894,  # printed on exact title page; first serial appearance was 1856
    "PG-29040": 1893,  # printed on exact title page; posthumous publication
    "PG-67724": 1883,  # printed on exact title page; fifth edition
    "PG-38496": 1911,  # printed on exact title page
    "PG-24401": 1846,  # printed on exact title page
    "PG-67535": 1915,  # printed on exact title page; serial appearance began in 1911
    "PG-69229": 1901,  # printed on exact title page; explicitly second edition
    "PG-69239": 1917,  # printed on exact title page
}

SERIAL_PUBLICATION_YEARS = {
    "PG-55682": 1886,  # serialization began in 1886; book edition present in corpus is 1891
    "PG-44540": 1856,  # serialized in 1856
    "PG-67724": 1857,  # serialized and published in book form in 1857
    "PG-67535": 1911,  # serialized in 1911; book edition present in corpus is 1915
}



def load_user_content_review(source_ids: list[str]) -> dict:
    """Carrega somente a declaração de revisão de conteúdo do usuário; não concede direitos."""
    if not USER_REVIEW_PATH.is_file():
        raise FileNotFoundError(f"Registro de revisão de conteúdo ausente: {USER_REVIEW_PATH}")
    data = json.loads(USER_REVIEW_PATH.read_text(encoding="utf-8"))
    if data.get("status") != "reviewed_by_user":
        raise ValueError("A declaração de revisão do usuário não está marcada como reviewed_by_user.")
    item_review = data.get("item_level_user_review") or {}
    if item_review.get("status") != "declared_complete":
        raise ValueError("A declaração de revisão de conteúdo não está marcada como declared_complete.")
    rows = item_review.get("items")
    if not isinstance(rows, list):
        raise ValueError("A declaração do usuário não contém a lista de revisão por obra.")
    reviewed = {}
    for row in rows:
        sid = str(row.get("source_id", "")).strip()
        if not sid or sid in reviewed:
            raise ValueError("source_id ausente ou duplicado na declaração de revisão do usuário.")
        reviewed[sid] = row
    missing = sorted(set(source_ids) - set(reviewed))
    extra = sorted(set(reviewed) - set(source_ids))
    if missing or extra:
        raise ValueError(f"Escopo da declaração difere do inventário SOURCES; ausentes={missing}, extras={extra}.")
    for sid in source_ids:
        if reviewed[sid].get("content_reviewed_by_user") is not True:
            raise ValueError(f"{sid}: declaração do usuário não confirma revisão de conteúdo.")
    recorded_at = str(data.get("recorded_at", "")).strip()
    if not recorded_at:
        raise ValueError("A declaração de revisão do usuário não informa recorded_at.")
    return {
        "status": "user_declared_complete",
        "reviewer_identity": "user_attestation_recorded; identity not independently documented",
        "recorded_at": recorded_at,
        "record_reference": str(USER_REVIEW_PATH.relative_to(ROOT)),
        "scope": "content_review_only",
        "note": (
            "Registra apenas a revisão de conteúdo declarada pelo usuário. "
            "Não comprova direitos autorais, materiais de terceiros, privacidade, "
            "permissão de treinamento ou uso comercial."
        ),
    }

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
    user_content_review = load_user_content_review([item["id"] for item in SOURCES])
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
            "author_death_evidence_url": AUTHOR_DEATH_EVIDENCE.get(item["author"], ""),
            "bibliographic_evidence_urls": BIBLIOGRAPHIC_EVIDENCE.get(item["id"], {}).get("urls", []),
            "bibliographic_review_status": BIBLIOGRAPHIC_EVIDENCE.get(item["id"], {}).get("status", "not_reviewed"),
            "bibliographic_note": BIBLIOGRAPHIC_EVIDENCE.get(item["id"], {}).get("note", ""),
            "user_content_review": dict(user_content_review),
            "subject": item.get("subject", "literatura"),
            "original_publication": item.get("original_publication"),
            "source_edition_year": SOURCE_EDITION_YEARS.get(item["id"]),
            "serial_publication_year": SERIAL_PUBLICATION_YEARS.get(item["id"]),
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
