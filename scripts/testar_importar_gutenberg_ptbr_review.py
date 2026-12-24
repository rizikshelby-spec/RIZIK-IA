import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from scripts import importar_gutenberg_ptbr_review as importer


def sample_payload():
    body = ("Esta é uma frase longa em português brasileiro, com acentuação correta, "
            "para testar a limpeza e integridade do texto original.\r\n") * 4200
    return (
        "*** START OF THE PROJECT GUTENBERG EBOOK TESTE ***\r\n"
        + body
        + "[Figura 1]\r\n"
        + "[Ilustração removida]\r\n"
        + "Image\r\n"
        + "*** END OF THE PROJECT GUTENBERG EBOOK TESTE ***\r\n"
    ).encode("utf-8")


class GutenbergReviewImporterTests(unittest.TestCase):
    def test_candidate_book_ids_are_unique_and_include_review_expansion(self):
        ids=[book["ebook_id"] for book in importer.BOOKS]
        self.assertEqual(len(ids),23)
        self.assertEqual(len(ids),len(set(ids)))
        self.assertIn("67594",ids)  # A Intrusa
        self.assertIn("69239",ids)  # Era uma vez...
        self.assertIn("24190",ids)  # No Paiz dos Yankees
        self.assertIn("67724",ids)  # O Guarany, vol. 1
        self.assertIn("67725",ids)  # O Guarany, vol. 2
        self.assertIn("62896",ids)  # Ao Entardecer
        self.assertIn("62525",ids)  # Historias Brazileiras
        self.assertIn("63606",ids)  # Lupe
        self.assertIn("67740",ids)  # Iracema
        self.assertIn("79326",ids)  # Pau Brasil
        self.assertIn("30341",ids)  # Contos Paraenses
        self.assertIn("34750",ids)  # Mysterio do Natal


    def test_three_joao_marques_works_share_one_author_family(self):
        books={book["ebook_id"]:book for book in importer.BOOKS}
        expected="author:joao-marques-de-carvalho"
        for ebook_id in ("30341","28691","29161"):
            self.assertEqual(books[ebook_id]["family"],expected)

    def test_selected_ids_prepare_only_requested_books_and_keep_quarantine(self):
        payload = sample_payload()
        selected = (
            {"ebook_id":"30341","title":"Contos Paraenses","author":"João Marques de Carvalho",
             "author_death_year":1910,"original_publication":"Pará, 1889",
             "source_url":"https://www.gutenberg.org/ebooks/30341",
             "text_url":"https://www.gutenberg.org/cache/epub/30341/pg30341.txt",
             "illustrator":"","review_flags":[]},
            {"ebook_id":"34750","title":"Mysterio do Natal","author":"Henrique Coelho Netto",
             "author_death_year":1934,"original_publication":"Porto, 1911",
             "source_url":"https://www.gutenberg.org/ebooks/34750",
             "text_url":"https://www.gutenberg.org/cache/epub/34750/pg34750.txt",
             "illustrator":"","review_flags":[]},
        )
        with tempfile.TemporaryDirectory() as temp:
            output=Path(temp)/"selected"
            with patch.object(importer,"BOOKS",selected):
                with patch.object(importer,"fetch_text",side_effect=[
                    (payload,selected[0]["text_url"]),(payload,selected[1]["text_url"])
                ]):
                    report=importer.import_candidates(output,["34750"])
            manifest=json.loads((output/"fontes.json").read_text(encoding="utf-8"))
            self.assertEqual(report["works_requested"],1)
            self.assertEqual(report["works_processed"],1)
            self.assertEqual([x["source_ebook_id"] for x in manifest["sources"]],["34750"])
            self.assertEqual(len(manifest["documents"]),1)
            self.assertFalse(manifest["sources"][0]["training_permission"])
            self.assertFalse(manifest["sources"][0]["commercial_use_allowed"])
            self.assertFalse(manifest["sources"][0]["checkpoint_distribution_permission"])
            self.assertFalse(report["training_started"])
            self.assertFalse(report["active_corpus_modified"])
            self.assertFalse(report["checkpoint_modified"])

    def test_selected_ids_reject_unknown_or_duplicate_ids(self):
        with tempfile.TemporaryDirectory() as temp:
            with self.assertRaisesRegex(ValueError,"IDs desconhecidos"):
                importer.import_candidates(Path(temp)/"out",["999999"])
            with self.assertRaisesRegex(ValueError,"duplicatas"):
                importer.import_candidates(Path(temp)/"dup",["69187","69187"])

    def test_two_volume_work_uses_one_shared_family(self):
        volumes={book["ebook_id"]:book for book in importer.BOOKS if book["ebook_id"] in {"67724","67725"}}
        self.assertEqual(set(volumes),{"67724","67725"})
        self.assertEqual(volumes["67724"]["family"],volumes["67725"]["family"])
        self.assertEqual(volumes["67724"]["family"],"work:gutenberg-67724-67725")

    def test_regex_patterns_compile_and_match_gutenberg_markers(self):
        self.assertIsNotNone(importer.START_RE.search("*** START OF THE PROJECT GUTENBERG EBOOK TESTE ***"))
        self.assertIsNotNone(importer.END_RE.search("*** END OF THE PROJECT GUTENBERG EBOOK TESTE ***"))
        self.assertIsNotNone(importer.FIGURE_RE.match("[Figura 12]"))
        self.assertIsNotNone(importer.FIGURE_RE.match("[Ilustração: prancha]"))
        self.assertIsNotNone(importer.FIGURE_RE.match("[Illustration 3]"))
        self.assertIsNotNone(importer.FIGURE_RE.match("Image"))
        self.assertIsNotNone(importer.FIGURE_RE.match("[Image: portrait]"))
        self.assertIsNotNone(importer.FIGURE_RE.match("Image: Livro de estreia em poesia"))
        self.assertIsNotNone(importer.GUTENBERG_END_CREDIT_RE.fullmatch("End of Project Gutenberg's Obra, by Autor"))
        self.assertIsNone(importer.GUTENBERG_END_CREDIT_RE.fullmatch("Uma frase da narrativa menciona Project Gutenberg"))

    def test_clean_payload_normalizes_newlines_and_removes_figure_markers(self):
        text, stats = importer.clean_payload(sample_payload(), "99999")
        self.assertIn("Esta é uma frase longa em português brasileiro", text)
        self.assertNotIn("[Figura 1]", text)
        self.assertNotIn("[Ilustração removida]", text)
        self.assertNotIn("\\nImage\\n", text)
        self.assertEqual(stats["figure_markers_removed"], 3)
        self.assertEqual(stats["gutenberg_end_credit_lines_removed"], 0)
        self.assertNotIn("\r", text)
        self.assertTrue(text.endswith("\n"))


    def test_clean_payload_removes_only_verified_trailing_gutenberg_credit_when_enabled(self):
        body=("Texto narrativo em português, sem referência ao serviço editorial. " * 1200)
        raw=(
            "*** START OF THE PROJECT GUTENBERG EBOOK TESTE ***\n"
            + body
            + "\nEnd of Project Gutenberg's Obra de Teste, by Autor Exemplo\n"
            + "*** END OF THE PROJECT GUTENBERG EBOOK TESTE ***\n"
        ).encode("utf-8")
        cleaned,stats=importer.clean_payload(raw,"12345",remove_gutenberg_end_credit=True)
        self.assertNotIn("End of Project Gutenberg",cleaned)
        self.assertEqual(stats["gutenberg_end_credit_lines_removed"],1)

    def test_clean_payload_does_not_strip_nontrailing_gutenberg_mentions(self):
        body=("Trecho narrativo em português brasileiro. " * 1200)
        raw=(
            "*** START OF THE PROJECT GUTENBERG EBOOK TESTE ***\n"
            + "A narrativa cita Project Gutenberg em uma fala.\n"
            + body
            + "\nEnd of Project Gutenberg's Obra de Teste, by Autor Exemplo\n"
            + "*** END OF THE PROJECT GUTENBERG EBOOK TESTE ***\n"
        ).encode("utf-8")
        with self.assertRaisesRegex(ValueError,"wrapper do Project Gutenberg permaneceu"):
            importer.clean_payload(raw,"12345",remove_gutenberg_end_credit=True)

    def test_clean_payload_keeps_gutenberg_end_credit_blocked_without_opt_in(self):
        body=("Texto narrativo em português brasileiro. " * 3000)
        raw=(
            "*** START OF THE PROJECT GUTENBERG EBOOK TESTE ***\n"
            + body
            + "\nEnd of Project Gutenberg's Obra de Teste, by Autor Exemplo\n"
            + "*** END OF THE PROJECT GUTENBERG EBOOK TESTE ***\n"
        ).encode("utf-8")
        with self.assertRaisesRegex(ValueError,"wrapper do Project Gutenberg permaneceu"):
            importer.clean_payload(raw,"12345")

    def test_clean_payload_accepts_declared_legacy_encoding(self):
        body=("Ação, coração e português brasileiro preservados. " * 1400)
        raw=("*** START OF THE PROJECT GUTENBERG EBOOK LEGADO ***\n"+body+
             "\n*** END OF THE PROJECT GUTENBERG EBOOK LEGADO ***\n").encode("iso-8859-1")
        text,stats=importer.clean_payload(raw,"38496","iso-8859-1")
        self.assertIn("Ação, coração",text)
        self.assertEqual(stats["clean_characters"],len(text))

    def test_clean_payload_rejects_invalid_unicode_nul_and_missing_markers(self):
        with self.assertRaisesRegex(ValueError, "caractere inválido"):
            importer.clean_payload(b"\xef\xbb\xbftexto \xef\xbf\xbd", "1")
        with self.assertRaisesRegex(ValueError, "caractere inválido"):
            importer.clean_payload(b"texto\x00", "1")
        with self.assertRaisesRegex(ValueError, "marcador START"):
            importer.clean_payload(b"texto sem marcadores", "1")

    def test_rejected_short_work_is_recorded_without_aborting_batch(self):
        good = sample_payload()
        short = (
            b"*** START OF THE PROJECT GUTENBERG EBOOK CURTO ***\n"
            b"Texto pequeno demais.\n"
            b"*** END OF THE PROJECT GUTENBERG EBOOK CURTO ***\n"
        )
        books = importer.BOOKS[:2]
        with tempfile.TemporaryDirectory() as temp:
            output = Path(temp) / "candidate"
            with patch.object(
                importer,
                "fetch_text",
                side_effect=[
                    (good, books[0]["text_url"]),
                    (short, books[1]["text_url"]),
                ],
            ):
                with patch.object(importer, "BOOKS", books):
                    report = importer.import_candidates(output)
            manifest = json.loads((output / "fontes.json").read_text(encoding="utf-8"))
            self.assertEqual(report["works_requested"], 2)
            self.assertEqual(report["works_processed"], 1)
            self.assertEqual(report["works_rejected"], 1)
            self.assertEqual(report["rejected_books"][0]["ebook_id"], books[1]["ebook_id"])
            self.assertIn("texto muito curto", report["rejected_books"][0]["reason"])
            self.assertEqual(len(manifest["sources"]), 1)
            self.assertFalse(report["training_started"])
            self.assertFalse(report["active_corpus_modified"])
            self.assertFalse(report["checkpoint_modified"])

    def test_import_candidates_stays_in_quarantine(self):
        payload = sample_payload()
        with tempfile.TemporaryDirectory() as temp:
            output = Path(temp) / "candidate"
            with patch.object(importer, "fetch_text", return_value=(payload, "https://example.invalid/book.txt")):
                with patch.object(importer, "BOOKS", (importer.BOOKS[0],)):
                    report = importer.import_candidates(output)
            manifest = json.loads((output / "fontes.json").read_text(encoding="utf-8"))
            self.assertEqual(report["status"], "quarantined_pending_human_review")
            self.assertFalse(report["training_started"])
            self.assertFalse(report["active_corpus_modified"])
            self.assertFalse(report["checkpoint_modified"])
            self.assertEqual(len(manifest["sources"]), 1)
            source = manifest["sources"][0]
            self.assertFalse(source["training_permission"])
            self.assertFalse(source["commercial_use_allowed"])
            self.assertFalse(source["checkpoint_distribution_permission"])
            self.assertFalse(source["legal_reviewed"])


if __name__ == "__main__":
    unittest.main()
