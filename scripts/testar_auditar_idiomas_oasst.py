import unittest
import subprocess
import sys
import tempfile
from pathlib import Path

from scripts.auditar_idiomas_oasst import build_report, normalize_language, summarize_languages


class LanguageAuditTests(unittest.TestCase):
    def test_cli_imports_from_an_unrelated_working_directory(self):
        script = Path(__file__).with_name("auditar_idiomas_oasst.py").resolve()
        with tempfile.TemporaryDirectory() as unrelated_cwd:
            result = subprocess.run(
                [sys.executable, str(script), "--help"],
                cwd=unrelated_cwd,
                capture_output=True,
                text=True,
                check=False,
            )
        self.assertEqual(result.returncode, 0, msg=result.stderr)
        self.assertIn("--out", result.stdout)

    def test_normalization_does_not_promote_generic_or_european_portuguese(self):
        self.assertEqual(normalize_language("pt_BR"), "pt-br")
        self.assertEqual(normalize_language("PT-br"), "pt-br")
        self.assertEqual(normalize_language("pt"), "pt")
        self.assertEqual(normalize_language("pt-PT"), "pt-pt")
        self.assertEqual(normalize_language(None), "<missing>")

    def test_summary_counts_pt_br_aliases_without_merging_other_portuguese(self):
        rows = [
            {"lang": "pt-BR", "text": "texto omitido"},
            {"lang": "pt-br", "text": "texto omitido"},
            {"lang": "pt_BR", "text": "texto omitido"},
            {"lang": "pt", "text": "texto omitido"},
            {"lang": "pt-PT", "text": "texto omitido"},
            {"lang": "en", "text": "texto omitido"},
            {"lang": None, "text": "texto omitido"},
        ]
        report = summarize_languages(rows)
        self.assertEqual(report["records"], 7)
        self.assertEqual(report["pt_br_exact_tag_records"], 1)
        self.assertEqual(report["pt_br_normalized_records"], 3)
        self.assertEqual(report["pt_br_noncanonical_aliases"], {"pt-br": 1, "pt_BR": 1})
        self.assertEqual(report["generic_pt_records"], 1)
        self.assertEqual(report["pt_pt_records"], 1)
        self.assertEqual(report["portuguese_language_tags"], {
            "pt": 1, "pt-br": 3, "pt-pt": 1
        })
        self.assertNotIn("texto omitido", str(report))

    def test_dataset_report_is_metadata_only_and_keeps_source_revisions(self):
        datasets = (
            {"slug": "oasst-test", "dataset_id": "OpenAssistant/test",
             "revision": "abc123", "sha256": "a" * 64},
        )
        fixture = [
            {"lang": "pt-BR", "text": "private body", "message_id": "private-id"},
            {"lang": "pt", "text": "private body", "message_id": "private-id-2"},
        ]
        report = build_report(datasets, loader=lambda dataset: fixture)
        self.assertEqual(report["total_records"], 2)
        self.assertEqual(report["datasets"]["oasst-test"]["revision"], "abc123")
        self.assertFalse(report["raw_text_saved"])
        self.assertFalse(report["message_ids_saved"])
        self.assertFalse(report["user_ids_saved"])
        self.assertFalse(report["training_started"])
        serialized = str(report)
        self.assertNotIn("private body", serialized)
        self.assertNotIn("private-id", serialized)


if __name__ == "__main__":
    unittest.main()
