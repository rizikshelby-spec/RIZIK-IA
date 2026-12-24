#!/usr/bin/env python3
"""Baixa obras brasileiras do Project Gutenberg somente para revisão em quarentena.

Este script NÃO aprova direitos e NÃO cria corpus de treinamento ativo.
Cada registro permanece Public-Domain-Candidate, sem permissões de treino,
uso comercial ou distribuição de checkpoint.
"""
from __future__ import annotations
import argparse, hashlib, json, re, unicodedata, urllib.request
from collections import Counter
from pathlib import Path

BOOKS = (
    {
        "ebook_id": "69187",
        "title": "O Cortiço",
        "author": "Aluísio Azevedo",
        "author_death_year": 1913,
        "original_publication": "Brazil: H. Garnier, 1897",
        "source_url": "https://www.gutenberg.org/ebooks/69187",
        "text_url": "https://www.gutenberg.org/cache/epub/69187/pg69187.txt",
        "illustrator": "",
        "review_flags": [
            "Examinar epígrafes/citações no front matter (Cícero, João Francisco Lisboa, Jacques de Voragine) e registrar atribuição/origem.",
            "Remover qualquer marcador de imagem; não ingerir imagens nem créditos de digitalização.",
            "A edição informada é de 1897; verificar integridade da transcrição e eventual material editorial acrescentado."
        ],
    },
    {
        "ebook_id": "68541",
        "title": "O Atheneu (chronica de saudades)",
        "author": "Raul Pompéia",
        "author_death_year": 1895,
        "original_publication": "Brazil: Livraria Francisco Alves, 1888",
        "source_url": "https://www.gutenberg.org/ebooks/68541",
        "text_url": "https://www.gutenberg.org/cache/epub/68541/pg68541.txt",
        "illustrator": "Raul Pompéia",
        "review_flags": [
            "A página indica edição definitiva conforme originais e desenhos deixados pelo autor.",
            "Marcadores de figuras são removidos; nenhuma imagem é incluída."
        ],
    },
    {
        "ebook_id": "69229",
        "title": "A fallencia",
        "author": "Júlia Lopes de Almeida",
        "author_death_year": 1934,
        "original_publication": "Brazil: Officinas de Obras d'A Tribuna, 1901",
        "source_url": "https://www.gutenberg.org/ebooks/69229",
        "text_url": "https://www.gutenberg.org/cache/epub/69229/pg69229.txt",
        "illustrator": "",
        "review_flags": [
            "Verificar qualidade do OCR/transcrição e confirmar que a edição não contém prefácio ou notas de terceiros.",
            "Remover qualquer marcador de imagem; não ingerir imagens nem créditos de digitalização."
        ],
    },
    {
        "ebook_id": "68635",
        "title": "Innocencia",
        "author": "Visconde de Taunay (Alfredo d'Escragnolle Taunay)",
        "author_death_year": 1899,
        "original_publication": "Brazil: N. Falcone, 1906",
        "source_url": "https://www.gutenberg.org/ebooks/68635",
        "text_url": "https://www.gutenberg.org/cache/epub/68635/pg68635.txt",
        "illustrator": "Alfredo Norfini (1867-1944)",
        "review_flags": [
            "A edição identifica ilustrador Alfredo Norfini; imagens e elementos gráficos são excluídos do candidato.",
            "Conferir que nenhuma legenda ou descrição editorial do ilustrador permaneceu no texto.",
            "Verificar integridade da transcrição e possíveis materiais de terceiros."
        ],
    },
    {
        "ebook_id": "74475",
        "title": "A escrava Isaura: romance",
        "author": "Bernardo Guimarães",
        "author_death_year": 1884,
        "original_publication": "Brazil: B. L. Garnier, 1875",
        "source_url": "https://www.gutenberg.org/ebooks/74475",
        "text_url": "https://www.gutenberg.org/cache/epub/74475/pg74475.txt",
        "illustrator": "",
        "review_flags": [
            "Conferir edição-fonte de 1875 e integridade da transcrição.",
            "Inspecionar prefácios, notas, citações, elementos editoriais e marcadores de imagens.",
            "Preservar contexto histórico da escravidão sem transformar a obra em fonte factual contemporânea."
        ],
    },
    {
        "ebook_id": "67831",
        "title": "A Pata da Gazella: romance brasileiro",
        "author": "José Martiniano de Alencar",
        "author_death_year": 1877,
        "original_publication": "Brazil: B. L. Garnier, 1870",
        "source_url": "https://www.gutenberg.org/ebooks/67831",
        "text_url": "https://www.gutenberg.org/cache/epub/67831/pg67831.txt",
        "illustrator": "",
        "review_flags": [
            "Autor já aparece em outras obras do corpus; verificar duplicação substantiva entre títulos e edições.",
            "Conferir edição de 1870, prefácios, notas, citações e elementos editoriais.",
            "Remover marcadores de imagens e créditos de digitalização."
        ],
    },
    {
        "ebook_id": "74854",
        "title": "Cantos: Collecção de poesias",
        "author": "Antônio Gonçalves Dias",
        "author_death_year": 1864,
        "original_publication": "Leipzig: F. A. Brockhaus, 1860",
        "source_url": "https://www.gutenberg.org/ebooks/74854",
        "text_url": "https://www.gutenberg.org/cache/epub/74854/pg74854.txt",
        "illustrator": "",
        "review_flags": [
            "Inspecionar o prólogo e as referências a Alexandre Herculano e outros terceiros.",
            "O frontispício registra retrato do autor; remover marcadores e confirmar que nenhuma legenda protegida permaneceu.",
            "A grafia histórica difere do português brasileiro contemporâneo; registrar isso na avaliação linguística."
        ],
    },
    {
        "ebook_id": "71724",
        "title": "Obras poeticas de Gregorio de Mattos Guerra - Tomo I",
        "author": "Gregório de Matos",
        "author_death_year": 1696,
        "original_publication": "Rio de Janeiro: Typographia Nacional, 1882",
        "source_url": "https://www.gutenberg.org/ebooks/71724",
        "text_url": "https://www.gutenberg.org/cache/epub/71724/pg71724.txt",
        "illustrator": "",
        "review_flags": [
            "A própria ficha Gutenberg apresenta falecimento como 1696?; confirmar em fonte bibliográfica independente.",
            "O volume inclui biografia atribuída a Manuel Pereira Rebello; identificar autoria, data de falecimento e direitos desse conteúdo separado.",
            "Conferir atribuição de poemas, variantes de manuscritos e notas editoriais.",
            "A ortografia histórica e a atribuição incerta exigem revisão linguística e bibliográfica."
        ],
    },
    {
        "ebook_id": "67594",
        "title": "A Intrusa",
        "author": "Júlia Lopes de Almeida",
        "author_death_year": 1934,
        "original_publication": "Brazil: Francisco Alves, 1908",
        "source_url": "https://www.gutenberg.org/ebooks/67594",
        "text_url": "https://www.gutenberg.org/cache/epub/67594/pg67594.txt",
        "illustrator": "",
        "review_flags": [
            "Autora registrada pela fonte em 1862–1934; confirmar datas em fonte biográfica brasileira independente.",
            "A ficha indica publicação original de 1908 e crédito de imagens do Internet Archive; imagens e legendas devem ficar fora.",
            "Conferir a nota de publicação seriada e a integridade do texto extraído."
        ],
    },
    {
        "ebook_id": "69239",
        "title": "Era uma vez...",
        "author": "Júlia Lopes de Almeida",
        "author_death_year": 1934,
        "original_publication": "Brazil: Jacintho Ribeiro dos Santos, 1917",
        "source_url": "https://www.gutenberg.org/ebooks/69239",
        "text_url": "https://www.gutenberg.org/cache/epub/69239/pg69239.txt",
        "illustrator": "",
        "review_flags": [
            "Autora registrada pela fonte em 1862–1934; confirmar datas em fonte biográfica brasileira independente.",
            "A ficha credita colaborador de imagens; nenhum conteúdo visual pode ser importado.",
            "Verificar se descrições/legendas de imagens ou matéria editorial permanecem no corpo."
        ],
    },
    {
        "ebook_id": "24190",
        "title": "No Paiz dos Yankees",
        "author": "Adolfo Ferreira Caminha",
        "author_death_year": 1897,
        "original_publication": "Rio de Janeiro: Domingos de Magalhães, Livraria Moderna, 1894",
        "source_url": "https://www.gutenberg.org/ebooks/24190",
        "text_url": "https://www.gutenberg.org/cache/epub/24190/pg24190.txt",
        "illustrator": "",
        "review_flags": [
            "A ficha identifica Adolfo Caminha em 1867–1897; conferir biografia independente.",
            "O próprio arquivo começa com nota editorial recente sobre correções tipográficas; esse bloco não deve entrar no treino sem revisão/separação.",
            "O arquivo tem marcadores visuais standalone; remover e revisar todas as legendas e créditos."
        ],
    },
    {
        "ebook_id": "38496",
        "title": "Ubirajara: Lenda Tupi",
        "author": "José Martiniano de Alencar",
        "author_death_year": 1877,
        "original_publication": "Edição textual exibida como Lisboa: Tipografia José Bastos, 1911; confirmar primeira edição e história editorial.",
        "source_url": "https://www.gutenberg.org/ebooks/38496",
        "text_url": "https://www.gutenberg.org/cache/epub/38496/pg38496.txt",
        "encoding": "iso-8859-1",
        "illustrator": "",
        "review_flags": [
            "ABL confirma falecimento do autor em 12/12/1877; a estimativa temporal não resolve direitos de edição.",
            "A página identifica transcrição em ISO-8859-1; conversão deve ser explícita e os hashes preservados.",
            "Verificar notas, prefácios, grafias editoriais, integridade e se a edição de 1911 contém contribuições de terceiros."
        ],
    },
    {
        "ebook_id": "67724",
        "family": "work:gutenberg-67724-67725",
        "title": "O Guarany: romance brazileiro, volume 1 de 2",
        "author": "José Martiniano de Alencar",
        "author_death_year": 1877,
        "original_publication": "Brazil: B. L. Garnier, quinta edição, 1883; obra originalmente publicada em 1857.",
        "source_url": "https://www.gutenberg.org/ebooks/67724",
        "text_url": "https://www.gutenberg.org/cache/epub/67724/pg67724.txt",
        "illustrator": "",
        "review_flags": [
            "ABL confirma falecimento do autor em 12/12/1877.",
            "A página/edição declara expressamente reserva de direitos de propriedade; manter em HOLD até revisão específica dessa reserva e do estatuto da edição.",
            "O texto inclui notas autorais e menciona fontes históricas; verificar material de terceiros e excluir imagens."
        ],
    },
    {
        "ebook_id": "67725",
        "family": "work:gutenberg-67724-67725",
        "title": "O Guarany: romance brazileiro, volume 2 de 2",
        "author": "José Martiniano de Alencar",
        "author_death_year": 1877,
        "original_publication": "Brazil: B. L. Garnier, quinta edição, 1883; obra originalmente publicada em 1857.",
        "source_url": "https://www.gutenberg.org/ebooks/67725",
        "text_url": "https://www.gutenberg.org/cache/epub/67725/pg67725.txt",
        "illustrator": "",
        "review_flags": [
            "ABL confirma falecimento do autor em 12/12/1877.",
            "A obra em dois volumes deve permanecer na mesma partição/família; não separar volume 1 e 2 entre treino, validação ou teste.",
            "A edição declara reserva de direitos de propriedade; manter em HOLD até revisão específica da reserva e de terceiros."
        ],
    },
    {
        "ebook_id": "30341",
        "title": "Contos Paraenses",
        "author": "João Marques de Carvalho",
        "author_death_year": 1910,
        "original_publication": "Pará: Pinto Barbosa & C., 1889.",
        "family": "author:joao-marques-de-carvalho",
        "source_url": "https://www.gutenberg.org/ebooks/30341",
        "text_url": "https://www.gutenberg.org/cache/epub/30341/pg30341.txt",
        "strip_gutenberg_end_credit": True,
        "illustrator": "",
        "review_flags": [
            "A folha de rosto identifica Pará, Pinto Barbosa & C., 1889; confirmar exemplar e integridade da transcrição.",
            "A transcrição informa digitalização a partir de scans do Google Books; conferir proveniência do scan separadamente da obra textual.",
            "Verificar dedicatória, paratextos, poema em prosa, citações e eventuais contribuições editoriais."
        ],
    },
    {
        "ebook_id": "28691",
        "title": "Contos do Norte",
        "author": "João Marques de Carvalho",
        "author_death_year": 1910,
        "original_publication": "Belém do Pará: editor Alfredo Augusto Silva, Typographia Elzeviriana, 1907 (2.ª edição).",
        "family": "author:joao-marques-de-carvalho",
        "source_url": "https://www.gutenberg.org/ebooks/28691",
        "text_url": "https://www.gutenberg.org/cache/epub/28691/pg28691.txt",
        "strip_gutenberg_end_credit": True,
        "illustrator": "",
        "review_flags": [
            "A ficha Gutenberg identifica o autor em 1866–1910; confirmar biografia independente e metadados editoriais.",
            "Verificar edição-base, prefácios, atribuição dos contos, OCR e eventual material editorial.",
            "Não tratar o resumo automático do catálogo como evidência bibliográfica."
        ],
    },
    {
        "ebook_id": "29161",
        "title": "Entre as Nymphéas",
        "author": "João Marques de Carvalho",
        "author_death_year": 1910,
        "original_publication": "Buenos Aires: Arnoldo Moen, editor, 1896; prefácio datado de 1895.",
        "family": "author:joao-marques-de-carvalho",
        "source_url": "https://www.gutenberg.org/ebooks/29161",
        "text_url": "https://www.gutenberg.org/cache/epub/29161/pg29161.txt",
        "strip_gutenberg_end_credit": True,
        "illustrator": "",
        "review_flags": [
            "A ficha Gutenberg identifica o autor em 1866–1910; confirmar biografia independente.",
            "Conferir a edição-fonte, direitos do editor, prefácios, notas e integridade da transcrição.",
            "Não presumir que o ano de lançamento do eBook seja o ano de publicação da obra."
        ],
    },
    {
        "ebook_id": "62896",
        "title": "Ao Entardecer (Contos Varios)",
        "author": "Visconde de Taunay (Alfredo d'Escragnolle Taunay)",
        "author_death_year": 1899,
        "original_publication": "Dados de edição original devem ser confirmados no exemplar; catálogo descreve coleção de contos brasileiros.",
        "source_url": "https://www.gutenberg.org/ebooks/62896",
        "text_url": "https://www.gutenberg.org/cache/epub/62896/pg62896.txt",
        "illustrator": "",
        "review_flags": [
            "A ficha identifica o autor como Alfredo d'Escragnolle Taunay (1843–1899); confirmar em fonte biográfica brasileira independente.",
            "O catálogo lista seis contos, incluindo Pobre menino e Ciganinha; conferir edição e se os textos foram publicados separadamente.",
            "Verificar prefácios, notas, materiais de terceiros, transcrição e marcadores de figuras."
        ],
    },
    {
        "ebook_id": "62525",
        "title": "Historias Brazileiras",
        "author": "Visconde de Taunay (Alfredo d'Escragnolle Taunay)",
        "author_death_year": 1899,
        "original_publication": "Dados da edição original não informados na ficha do eBook; confirmar no exemplar-fonte.",
        "source_url": "https://www.gutenberg.org/ebooks/62525",
        "text_url": "https://www.gutenberg.org/cache/epub/62525/pg62525.txt",
        "illustrator": "",
        "review_flags": [
            "A ficha identifica o autor como Alfredo d'Escragnolle Taunay (1843–1899); confirmar em fonte biográfica brasileira independente.",
            "A coleção contém ficção brasileira e texto relacionado ao Paraguai; conferir edição, cronologia e eventuais materiais históricos/terceiros.",
            "A ausência de edição original no cartão exige exame da folha de rosto e notas da transcrição."
        ],
    },
    {
        "ebook_id": "63606",
        "title": "Lupe",
        "author": "Conde de Affonso Celso (Affonso Celso de Assis Figueiredo)",
        "author_death_year": 1938,
        "original_publication": "Pernambuco: Hugo & C., 1895 (segunda edição corrigida, com prefácio novo).",
        "source_url": "https://www.gutenberg.org/ebooks/63606",
        "text_url": "https://www.gutenberg.org/cache/epub/63606/pg63606.txt",
        "strip_gutenberg_end_credit": True,
        "illustrator": "",
        "review_flags": [
            "A ficha identifica o autor como Affonso Celso de Assis Figueiredo (1860–1938); confirmar a data de falecimento em fonte biográfica independente.",
            "O cartão classifica a obra como ficção brasileira, mas não informa publicação original; não presumir a edição a partir da data do eBook.",
            "Conferir titularidade, edição, prefácios, notas, documentos citados, materiais de terceiros e integridade da transcrição."
        ],
    },
    {
        "ebook_id": "34750",
        "title": "Mysterio do Natal",
        "author": "Henrique Coelho Netto",
        "author_death_year": 1934,
        "original_publication": "Porto: Livraria Chardron / Lello & Irmão, 1911; impressão indicada como Imprensa Moderna.",
        "source_url": "https://www.gutenberg.org/ebooks/34750",
        "text_url": "https://www.gutenberg.org/cache/epub/34750/pg34750.txt",
        "strip_gutenberg_end_credit": True,
        "illustrator": "Fotografia do autor e logotipo editorial referidos no front matter; elementos visuais excluídos.",
        "review_flags": [
            "Conferir a folha de rosto e a edição de 1911, incluindo a declaração histórica de registro em bibliotecas.",
            "A declaração histórica de registro e a página do Gutenberg não substituem análise de direitos no Brasil.",
            "Fotografia do autor, logotipo, legendas e qualquer material editorial de terceiros exigem inspeção separada."
        ],
    },
    {
        "ebook_id": "67740",
        "title": "Iracema",
        "author": "José Martiniano de Alencar",
        "author_death_year": 1877,
        "original_publication": "Portugal: Companhia Nacional Editora, 1890; edição inclui notícia biográfica do autor.",
        "source_url": "https://www.gutenberg.org/ebooks/67740",
        "text_url": "https://www.gutenberg.org/cache/epub/67740/pg67740.txt",
        "illustrator": "",
        "review_flags": [
            "Autor José de Alencar faleceu em 1877; confirmar biografia em fonte brasileira independente.",
            "A edição de 1890 inclui notícia biográfica do autor cuja autoria/titularidade deve ser identificada e separada da obra original.",
            "A ficha credita imagens HathiTrust/Laura Natal Rodrigues; imagens, legendas e descrições visuais devem ser removidas."
        ],
    },
    {
        "ebook_id": "79326",
        "title": "Pau brasil: Cancioneiro de Oswald de Andrade",
        "author": "Oswaldo de Andrade",
        "author_death_year": 1954,
        "contributor": "Paulo Prado (1869-1943)",
        "original_publication": "Paris: Sans Pareil, 1925.",
        "source_url": "https://www.gutenberg.org/ebooks/79326",
        "text_url": "https://www.gutenberg.org/cache/epub/79326/pg79326.txt",
        "illustrator": "Tarsila (1886-1973); imagens não autorizadas e excluídas do texto",
        "review_flags": [
            "Oswald de Andrade faleceu em 1954; confirmar data e cálculo do prazo patrimonial brasileiro com fonte independente.",
            "Inclui prefácio de Paulo Prado (1869-1943), que precisa permanecer identificado como contribuição separada.",
            "A edição credita Tarsila (1886-1973) como ilustradora; não usar, copiar ou redistribuir imagens, gravuras ou material visual.",
            "O arquivo de texto traz metadado interno Language: English apesar do conteúdo ser português; conflito de metadados precisa de revisão.",
            "Inspecionar front matter, descrição de imagens, créditos de proofreading e transcrição antes de qualquer decisão."
        ],
    },
)
 
START_RE = re.compile(r"^\*\*\* START OF THE PROJECT GUTENBERG EBOOK .+ \*\*\*$", re.M)
END_RE = re.compile(r"^\*\*\* END OF THE PROJECT GUTENBERG EBOOK .+ \*\*\*$", re.M)
FIGURE_RE = re.compile(r"^\s*(?:Image(?:\s*:\s*.*)?|\[(?:Figura|Ilustra[cç][aã]o|Illustration|Image)[^\]]*\])\s*$", re.I)
GUTENBERG_END_CREDIT_RE = re.compile(
    r"^\s*End of Project Gutenberg['’]s .+,\s+by .+\s*$",
    re.I,
)

def sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()

def fetch_text(book: dict) -> tuple[bytes, str]:
    request = urllib.request.Request(book["text_url"], headers={"User-Agent": "BACH-Review-Candidate/1.0"})
    with urllib.request.urlopen(request, timeout=90) as response:
        if response.status != 200:
            raise RuntimeError(f"HTTP {response.status} ao baixar eBook {book['ebook_id']}")
        payload = response.read(25 * 1024 * 1024 + 1)
    if len(payload) > 25 * 1024 * 1024:
        raise ValueError(f"eBook {book['ebook_id']} excedeu 25 MiB")
    return payload, book["text_url"]

def clean_payload(
    payload: bytes,
    ebook_id: str,
    encoding: str = "utf-8",
    remove_gutenberg_end_credit: bool = False,
) -> tuple[str, dict]:
    raw = payload.decode(encoding, errors="strict")
    if "\ufffd" in raw or "\x00" in raw:
        raise ValueError(f"eBook {ebook_id}: caractere inválido ou NUL")
    start_marker = "*** START OF THE PROJECT GUTENBERG EBOOK "
    end_marker = "*** END OF THE PROJECT GUTENBERG EBOOK "
    start_at = raw.find(start_marker)
    if start_at < 0:
        raise ValueError(f"eBook {ebook_id}: marcador START do Gutenberg ausente")
    body_start = raw.find("\n", start_at)
    end_at = raw.find(end_marker, body_start + 1)
    if body_start < 0 or end_at <= body_start:
        raise ValueError(f"eBook {ebook_id}: marcador END do Gutenberg ausente ou inválido")
    body = raw[body_start + 1:end_at]
    normalized_lines = body.replace("\r\n", "\n").replace("\r", "\n").split("\n")
    removed_gutenberg_end_credit = 0
    if remove_gutenberg_end_credit:
        last_nonempty = next(
            (i for i in range(len(normalized_lines) - 1, -1, -1) if normalized_lines[i].strip()),
            None,
        )
        if last_nonempty is not None and GUTENBERG_END_CREDIT_RE.fullmatch(normalized_lines[last_nonempty]):
            normalized_lines[last_nonempty] = ""
            removed_gutenberg_end_credit = 1
    removed_figures = 0
    kept = []
    for line in normalized_lines:
        if FIGURE_RE.match(line):
            removed_figures += 1
            continue
        kept.append(line.rstrip())
    cleaned = unicodedata.normalize("NFC", "\n".join(kept)).strip() + "\n"
    letters = sum(ch.isalpha() for ch in cleaned)
    if len(cleaned) < 50_000 or letters < 30_000 or letters / max(1, len(cleaned)) < 0.35:
        raise ValueError(f"eBook {ebook_id}: texto muito curto ou baixa densidade de letras")
    if "project gutenberg" in cleaned.casefold() or "www.gutenberg.org" in cleaned.casefold():
        raise ValueError(f"eBook {ebook_id}: wrapper do Project Gutenberg permaneceu")
    return cleaned, {
        "raw_bytes": len(payload),
        "clean_characters": len(cleaned),
        "letter_characters": letters,
        "figure_markers_removed": removed_figures,
        "gutenberg_end_credit_lines_removed": removed_gutenberg_end_credit,
        "source_sha256": sha256(payload),
        "clean_sha256": sha256(cleaned.encode("utf-8")),
    }

def import_candidates(output_dir: Path, ebook_ids: list[str] | None = None) -> dict:
    supplied_ids = list(ebook_ids or [])
    if len(supplied_ids) != len(set(supplied_ids)):
        raise ValueError("IDs Gutenberg selecionados contêm duplicatas.")
    requested_ids = set(supplied_ids)
    available_ids = {str(book["ebook_id"]) for book in BOOKS}
    unknown_ids = requested_ids - available_ids
    if unknown_ids:
        raise ValueError(f"IDs desconhecidos: {', '.join(sorted(unknown_ids))}")
    selected_books = [
        book for book in BOOKS
        if not requested_ids or str(book["ebook_id"]) in requested_ids
    ]
    if output_dir.exists() and any(output_dir.iterdir()):
        raise FileExistsError(f"Diretório de saída já contém arquivos: {output_dir}")
    output_dir.mkdir(parents=True, exist_ok=True)
    texts = output_dir / "textos"
    texts.mkdir()
    manifest_sources = []
    documents = []
    rows = []
    rejected_books = []
    for book in selected_books:
        try:
            payload, url = fetch_text(book)
            cleaned, stats = clean_payload(
                payload,
                book["ebook_id"],
                book.get("encoding", "utf-8"),
                book.get("strip_gutenberg_end_credit", False),
            )
        except (ValueError, RuntimeError, UnicodeError) as exc:
            rejected_books.append({
                "ebook_id": book["ebook_id"],
                "title": book["title"],
                "reason": str(exc),
                "status": "excluded_from_staged_text_pending_manual_source_review",
                "training_permission": False,
            })
            continue
        filename = f"gutenberg-{book['ebook_id']}.txt"
        target = texts / filename
        target.write_text(cleaned, encoding="utf-8", newline="\n")
        source_id = f"GUTENBERG-CANDIDATE-{book['ebook_id']}"
        # Pela regra brasileira, o prazo patrimonial é contado por 70 anos
        # desde 1º de janeiro do ano seguinte à morte. A estimativa não é
        # confirmação de domínio público nem substitui revisão de edição/terceiros.
        estimated_pd = f"{book['author_death_year'] + 71}-01-01"
        source = {
            "id": source_id,
            "title": book["title"],
            "author": book["author"],
            "author_death_year_source_metadata": book["author_death_year"],
            "illustrator": book["illustrator"],
            "source_encoding": book.get("encoding", "utf-8"),
            "original_publication": book["original_publication"],
            "source_url": book["source_url"],
            "download_url": url,
            "access_date": "2026-12-21",
            "source_dataset": "Project Gutenberg",
            "source_ebook_id": book["ebook_id"],
            "license": "Public-Domain-Candidate",
            "license_evidence_url": "https://www.planalto.gov.br/ccivil_03/leis/l9610.htm",
            "rights_status": "candidate_only_item_level_review_required",
            "brazilian_term_estimate_from": estimated_pd,
            "term_estimate_basis": "Lei 9.610/1998, art. 41: 70 anos contados de 1º de janeiro do ano subsequente ao falecimento.",
            "training_permission": False,
            "commercial_use_allowed": False,
            "checkpoint_distribution_permission": False,
            "legal_reviewed": False,
            "reviewer": "",
            "reviewed_at": "",
            "review_note": "QUARENTENA. O Gutenberg declara domínio público nos EUA e orienta verificar a lei local. A estimativa temporal brasileira é apenas triagem; conferir titularidade, edição, tradutor, prefácios, notas, citações, ilustrações e terceiros. Não usar em treinamento até aprovação humana explícita.",
            "review_flags": list(book["review_flags"]),
            **stats,
        }
        manifest_sources.append(source)
        documents.append({
            "path": f"textos/{filename}",
            "source_id": source_id,
            "sha256": stats["clean_sha256"],
            "characters": stats["clean_characters"],
            "split": "unassigned_quarantine",
            "family": book.get("family", f"work:{book['ebook_id']}"),
        })
        rows.append({
            "ebook_id": book["ebook_id"],
            "title": book["title"],
            "author": book["author"],
            "characters": stats["clean_characters"],
            "source_sha256": stats["source_sha256"],
            "clean_sha256": stats["clean_sha256"],
            "figure_markers_removed": stats["figure_markers_removed"],
            "gutenberg_end_credit_lines_removed": stats["gutenberg_end_credit_lines_removed"],
            "training_permission": False,
            "status": "quarantined_pending_human_review",
        })
    manifest = {
        "schema_version": 1,
        "status": "quarantined_pending_human_review",
        "corpus": "Project Gutenberg Brazilian Portuguese historical works — review candidates",
        "purpose": "Pretraining data candidates only; no permission to train.",
        "law_reference": "https://www.planalto.gov.br/ccivil_03/leis/l9610.htm",
        "sources": manifest_sources,
        "documents": documents,
        "training_started": False,
        "active_corpus_modified": False,
        "checkpoint_modified": False,
    }
    (output_dir / "fontes.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2)+"\n", encoding="utf-8")
    report = {
        "status": "quarantined_pending_human_review",
        "works_requested": len(selected_books),
        "works_processed": len(rows),
        "works_rejected": len(rejected_books),
        "rejected_books": rejected_books,
        "characters_total": sum(x["characters"] for x in rows),
        "training_started": False,
        "active_corpus_modified": False,
        "checkpoint_modified": False,
        "books": rows,
        "notes": [
            "Nenhum registro tem training_permission=true.",
            "Nenhum registro foi adicionado ao corpus ativo.",
            "Obras rejeitadas por integridade/tamanho permanecem fora do pacote de texto; não reduzir os limites para forçar ingestão.",
            "Revisão humana de direitos, edição, terceiros, OCR e linguagem é obrigatória."
        ]
    }
    (output_dir / "relatorio_importacao.json").write_text(json.dumps(report, ensure_ascii=False, indent=2)+"\n", encoding="utf-8")
    return report

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--output-dir", type=Path, default=Path("corpus_candidatos/gutenberg_ptbr_review"))
    parser.add_argument(
        "--ebook-ids",
        nargs="+",
        default=None,
        help="IDs exatos para preparar uma fila menor; sem este argumento, processa BOOKS inteiro.",
    )
    args = parser.parse_args()
    print(json.dumps(import_candidates(args.output_dir, args.ebook_ids), ensure_ascii=False, indent=2))

if __name__ == "__main__":
    main()
