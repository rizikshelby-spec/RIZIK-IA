import json
import tempfile
import unittest
from pathlib import Path

from scripts.preparar_expansao_autores_bach import (
    BASELINE_TRAIN_AUTHORS,
    WORKS,
    download_text,
    prepare,
)

class AuthorExpansionTests(unittest.TestCase):
    def test_download_uses_shared_cleaner_and_removes_figure_markers(self):
        import hashlib
        from unittest.mock import patch

        body = ("Texto original em português brasileiro com acentuação e frases completas.\n" * 1800)
        raw = (
            "*** START OF THE PROJECT GUTENBERG EBOOK TESTE ***\n"
            + body
            + "[Figura 1]\n[Ilustração removida]\n"
            + "*** END OF THE PROJECT GUTENBERG EBOOK TESTE ***\n"
        ).encode("utf-8")

        class Response:
            status = 200
            def __enter__(self):
                return self
            def __exit__(self, *args):
                return False
            def read(self, limit):
                return raw

        with patch("scripts.preparar_expansao_autores_bach.urllib.request.urlopen", return_value=Response()):
            text, url, stats = download_text(12345)

        self.assertIn("Texto original em português brasileiro", text)
        self.assertNotIn("[Figura 1]", text)
        self.assertNotIn("[Ilustração removida]", text)
        self.assertEqual(stats["figure_markers_removed"], 2)
        self.assertEqual(stats["clean_sha256"], hashlib.sha256(text.encode("utf-8")).hexdigest())
        self.assertTrue(url.startswith("https://www.gutenberg.org/"))

    def test_five_works_are_crosscheck_duplicates_not_incremental_expansion(self):
        self.assertEqual(len(WORKS), 5)
        self.assertEqual(len({item["source_id"] for item in WORKS}), 5)
        self.assertEqual(len({item["author"] for item in WORKS}), 5)
        self.assertEqual(
            {item["proposed_split"] for item in WORKS},
            {"crosscheck_only"},
        )
        self.assertEqual(
            {str(item["ebook_id"]) for item in WORKS},
            {"74854", "62525", "74475", "68541", "67831"},
        )

    def test_genres_are_explicit_and_add_poetry_and_short_stories(self):
        genres = {item["genre"] for item in WORKS}
        self.assertGreaterEqual(len(genres), 3)
        self.assertIn("poetry", genres)
        self.assertIn("short_stories", genres)

    def test_all_candidate_sources_keep_every_permission_false(self):
        with tempfile.TemporaryDirectory() as td:
            def downloader(ebook_id):
                return (f"Texto original {ebook_id}. " * 400, f"https://example.org/{ebook_id}.txt")
            report = prepare(td, downloader=downloader)
            manifest = json.loads((Path(td) / "fontes.json").read_text(encoding="utf-8"))
            self.assertEqual(manifest["status"], "quarantined_pending_human_review")
            self.assertFalse(manifest["training_permission"])
            self.assertFalse(manifest["training_started"])
            self.assertFalse(manifest["proposed_split_is_approved"])
            self.assertEqual(len(manifest["sources"]), 5)
            self.assertEqual(manifest["incremental_corpus_documents"], 0)
            self.assertEqual(manifest["split_assignment"], "none_crosscheck_only")
            self.assertEqual(set(manifest["overlap_with_primary_14_work_batch"]), {"74854", "62525", "74475", "68541", "67831"})
            self.assertEqual(report["incremental_corpus_documents"], 0)
            self.assertEqual(report["purpose"], "crosscheck_only_duplicate_ids_from_primary_14_work_quarantine_batch")
            for source in manifest["sources"]:
                self.assertEqual(source["license"], "Public-Domain-Candidate")
                self.assertFalse(source["training_permission"])
                self.assertFalse(source["commercial_use_allowed"])
                self.assertFalse(source["checkpoint_distribution_permission"])
                self.assertFalse(source["legal_reviewed"])
                self.assertEqual(source["review_status"], "pending_human_legal_and_exact_file_review")
            self.assertEqual(report["unique_clean_sha256"], 5)
            self.assertFalse(report["training_started"])

    def test_duplicate_content_is_blocked_before_writing_a_manifest(self):
        with tempfile.TemporaryDirectory() as td:
            def downloader(ebook_id):
                return ("Mesmo conteúdo " * 500, f"https://example.org/{ebook_id}.txt")
            with self.assertRaisesRegex(ValueError, "Conteúdo duplicado"):
                prepare(td, downloader=downloader)
            self.assertFalse((Path(td) / "fontes.json").exists())

    def test_public_domain_start_year_uses_january_first_rule(self):
        expected = {
            "Gonçalves Dias": 1935,
            "Visconde de Taunay": 1970,
            "Bernardo Guimarães": 1955,
            "Raul Pompéia": 1966,
            "José de Alencar": 1948,
        }
        actual = {item["author"]: item["public_domain_start_year"] for item in WORKS}
        self.assertEqual(actual, expected)

if __name__ == "__main__":
    unittest.main()
