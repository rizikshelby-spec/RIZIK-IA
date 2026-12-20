import unittest

from scripts.importar_dataseek_ptbr import (
    DATASETS,
    LICENSE,
    LICENSE_URL,
    normalize_row,
    _alpha_ratio,
    _pii_reason,
    normalize_official_dou_url,
)


def portuguese_text(prefix=(
    "Este documento público trata da administração brasileira. "
    "O governo e as leis que são publicadas no Brasil e em todo o país "
    "devem seguir regras de transparência e de interesse público. "
)):
    return (prefix * 50).strip()


class DataSeekImporterTests(unittest.TestCase):
    def test_books_candidate_preserves_public_archive_metadata(self):
        row = {
            "id": 103919,
            "filename": "ue000323.pdf",
            "book_type": "literatura",
            "text": portuguese_text(),
            "n_chars": 3000,
            "timestamp": "2025-12-11T20:38:27",
        }
        candidate, reason = normalize_row("books", row)
        self.assertIsNone(reason)
        self.assertIsNotNone(candidate)
        self.assertEqual(candidate["source_id"], DATASETS["books"]["source_id"])
        self.assertEqual(candidate["metadata"]["filename"], "ue000323.pdf")
        self.assertEqual(candidate["metadata"]["book_type"], "literatura")
        self.assertEqual(len(candidate["content_sha256"]), 64)

    def test_dou_candidate_keeps_official_provenance_fields(self):
        row = {
            "id_materia": "2025-000001",
            "article_id": "1",
            "pub_name": "DO1",
            "pub_date": "2025-01-10",
            "art_type": "DECRETO",
            "art_category": "Atos do Poder Executivo",
            "art_class": "Normativo",
            "edition_number": "7",
            "page_number": "3",
            "pdf_url": "https://in.gov.br/web/dou/-/decreto-000001",
            "identifica": "DECRETO Nº 1",
            "titulo": "Decreto de exemplo",
            "ementa": "Dispõe sobre exemplo administrativo.",
            "text": portuguese_text(
                "O presente decreto estabelece normas que devem ser publicadas "
                "para a administração pública e que são aplicadas em todo o território nacional. "
            ),
            "n_chars": 3000,
            "n_words": 500,
        }
        candidate, reason = normalize_row("dou", row)
        self.assertIsNone(reason)
        self.assertIsNotNone(candidate)
        self.assertEqual(candidate["metadata"]["id_materia"], "2025-000001")
        self.assertEqual(candidate["metadata"]["pub_name"], "DO1")
        self.assertEqual(candidate["metadata"]["pdf_url"], row["pdf_url"])

    def test_dou_pdf_url_is_optional_when_official_record_ids_exist(self):
        row = {
            "id_materia": "2025-000002",
            "article_id": "2",
            "pub_name": "DO1E",
            "pdf_url": "",
            "pub_date": "2025-01-11",
            "titulo": "Aviso oficial",
            "text": portuguese_text(
                "O presente aviso informa regras que devem ser aplicadas para a "
                "administração pública e que são publicadas em todo o país. "
            ),
        }
        candidate, reason = normalize_row("dou", row)
        self.assertIsNone(reason)
        self.assertIsNotNone(candidate)
        self.assertEqual(candidate["metadata"]["pdf_url"], "")
        self.assertEqual(candidate["families"]["origin"], "dou:materia:2025-000002")

    def test_chunks_from_same_book_or_gazette_matter_share_family(self):
        book_a, reason_a = normalize_row("books", {
            "id": 1,
            "filename": "livro0001.pdf",
            "book_type": "literatura",
            "text": portuguese_text(),
        })
        book_b, reason_b = normalize_row("books", {
            "id": 2,
            "filename": "livro0001.pdf",
            "book_type": "literatura",
            "text": portuguese_text("Este livro público descreve assuntos brasileiros. "
                "O texto e as notas que estão no volume são importantes para o leitor "
                "e para a história do país. "),
        })
        self.assertIsNone(reason_a)
        self.assertIsNone(reason_b)
        self.assertEqual(book_a["families"]["origin"], book_b["families"]["origin"])

        dou_base = {
            "id_materia": "2025-000003",
            "pub_name": "DO1",
            "pdf_url": "",
            "text": portuguese_text(
                "O ato público estabelece regras que são aplicadas para a "
                "administração e para os serviços públicos em todo o país. "
            ),
        }
        dou_a, _ = normalize_row("dou", {**dou_base, "article_id": "1"})
        dou_b, _ = normalize_row("dou", {**dou_base, "article_id": "2"})
        self.assertEqual(dou_a["families"]["origin"], dou_b["families"]["origin"])

    def test_dou_accepts_http_and_bare_official_in_gov_br_urls(self):
        for raw in (
            "http://www.in.gov.br/web/dou/-/documento",
            "https://pesquisa.in.gov.br/imprensa/jsp/visualiza/index.jsp",
            "www.in.gov.br/web/dou/-/documento",
            "",
        ):
            with self.subTest(raw=raw):
                normalized, valid = normalize_official_dou_url(raw)
                self.assertTrue(valid)
                if raw.startswith("www."):
                    self.assertTrue(normalized.startswith("https://"))

    def test_dou_rejects_non_official_pdf_url_hosts(self):
        for raw in (
            "https://example.com/document.pdf",
            "ftp://in.gov.br/document.pdf",
            "javascript:alert(1)",
        ):
            with self.subTest(raw=raw):
                _, valid = normalize_official_dou_url(raw)
                self.assertFalse(valid)

    def test_dou_rejects_non_gazette_section(self):
        row = {
            "id_materia": "2025-000001",
            "article_id": "1",
            "pub_name": "DO2",
            "pdf_url": "https://in.gov.br/documento.pdf",
            "text": portuguese_text(),
        }
        candidate, reason = normalize_row("dou", row)
        self.assertIsNone(candidate)
        self.assertEqual(reason, "not_official_gazette_section")

    def test_books_rejects_missing_file_provenance(self):
        row = {
            "id": 1,
            "filename": "",
            "book_type": "literatura",
            "text": portuguese_text(),
        }
        candidate, reason = normalize_row("books", row)
        self.assertIsNone(candidate)
        self.assertEqual(reason, "missing_or_invalid_book_filename")

    def test_rejects_email_cpf_cnpj_and_phone(self):
        samples = (
            ("contato pessoa@example.org", "possible_email"),
            ("CPF 123.456.789-00", "possible_cpf"),
            ("CNPJ 12.345.678/0001-90", "possible_cnpj"),
            ("Telefone (41) 99999-1234", "possible_phone"),
        )
        for personal, expected_reason in samples:
            with self.subTest(personal=personal):
                text = portuguese_text() + " " + personal
                self.assertEqual(_pii_reason(text), expected_reason)

    def test_rejects_too_short_text_and_non_portuguese_text(self):
        row = {
            "id": 1,
            "filename": "livro.pdf",
            "book_type": "literatura",
            "text": "Texto curto.",
        }
        candidate, reason = normalize_row("books", row)
        self.assertIsNone(candidate)
        self.assertEqual(reason, "text_too_short")

        row["text"] = (
            "This document is written in English and discusses public administration "
            "with words that are not Portuguese, so it should not pass the language gate. "
        ) * 30
        candidate, reason = normalize_row("books", row)
        self.assertIsNone(candidate)
        self.assertEqual(reason, "weak_portuguese_signal")

    def test_rejects_low_alpha_ratio(self):
        row = {
            "id": 1,
            "filename": "livro.pdf",
            "book_type": "literatura",
            "text": ("!!!! 12345 ??? " * 200) + portuguese_text(),
        }
        candidate, reason = normalize_row("books", row)
        self.assertIsNone(candidate)
        self.assertEqual(reason, "low_alpha_ratio")

    def test_candidates_use_cc0_but_do_not_self_approve_training(self):
        self.assertEqual(LICENSE, "CC0-1.0")
        self.assertEqual(
            LICENSE_URL,
            "https://creativecommons.org/publicdomain/zero/1.0/",
        )
        for dataset in DATASETS.values():
            self.assertTrue(dataset["url"].startswith("https://huggingface.co/datasets/"))
            self.assertTrue(dataset["citation"])

    def test_books_and_dou_are_separate_pretraining_sources(self):
        self.assertNotEqual(
            DATASETS["books"]["source_id"],
            DATASETS["dou"]["source_id"],
        )
        self.assertIn("Domínio Público", DATASETS["books"]["upstream"])
        self.assertIn("INLABS", DATASETS["dou"]["upstream"])


if __name__ == "__main__":
    unittest.main()
