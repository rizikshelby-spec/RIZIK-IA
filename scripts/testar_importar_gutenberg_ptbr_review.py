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
        + "*** END OF THE PROJECT GUTENBERG EBOOK TESTE ***\r\n"
    ).encode("utf-8")


class GutenbergReviewImporterTests(unittest.TestCase):
    def test_regex_patterns_compile_and_match_gutenberg_markers(self):
        self.assertIsNotNone(importer.START_RE.search("*** START OF THE PROJECT GUTENBERG EBOOK TESTE ***"))
        self.assertIsNotNone(importer.END_RE.search("*** END OF THE PROJECT GUTENBERG EBOOK TESTE ***"))
        self.assertIsNotNone(importer.FIGURE_RE.match("[Figura 12]"))
        self.assertIsNotNone(importer.FIGURE_RE.match("[Ilustração: prancha]"))
        self.assertIsNotNone(importer.FIGURE_RE.match("[Illustration 3]"))

    def test_clean_payload_normalizes_newlines_and_removes_figure_markers(self):
        text, stats = importer.clean_payload(sample_payload(), "99999")
        self.assertIn("Esta é uma frase longa em português brasileiro", text)
        self.assertNotIn("[Figura 1]", text)
        self.assertNotIn("[Ilustração removida]", text)
        self.assertEqual(stats["figure_markers_removed"], 2)
        self.assertNotIn("\r", text)
        self.assertTrue(text.endswith("\n"))

    def test_clean_payload_rejects_invalid_unicode_nul_and_missing_markers(self):
        with self.assertRaisesRegex(ValueError, "caractere inválido"):
            importer.clean_payload(b"\xef\xbb\xbftexto \xef\xbf\xbd", "1")
        with self.assertRaisesRegex(ValueError, "caractere inválido"):
            importer.clean_payload(b"texto\x00", "1")
        with self.assertRaisesRegex(ValueError, "marcadores START/END"):
            importer.clean_payload(b"texto sem marcadores", "1")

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
