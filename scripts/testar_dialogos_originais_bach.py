#!/usr/bin/env python3
"""Testes estruturais, de hash e quarentena da contribuição BACH PT-BR."""
import hashlib
import json
import unittest
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / "corpus_conversas" / "contribuicoes_bach_originais_ptbr_2026-12-25"
DATA = DATA_DIR / "conversas.jsonl"
MANIFEST = DATA_DIR / "fontes.json"
SOURCE_ID = "BACH-ORIGINAL-PTBR-2026-12-25-001"
TOPICS = {"saudacao", "apresentacao", "sentimentos", "estudo", "matematica", "receita", "brasil", "ciencia", "dia_a_dia", "capacidades_bach"}
def rows():
    return [json.loads(line) for line in DATA.read_text(encoding="utf-8").splitlines() if line.strip()]
class OriginalBachDialogsTests(unittest.TestCase):
    def test_dataset_has_500_valid_jsonl_records(self):
        content = DATA.read_text(encoding="utf-8")
        self.assertTrue(content.endswith("\n"))
        self.assertEqual(len(rows()), 500)
    def test_pairs_are_short_and_have_required_provenance(self):
        for row in rows():
            self.assertTrue(row["user"].strip())
            self.assertTrue(row["assistant"].strip())
            self.assertLessEqual(len(row["assistant"].split()), 90)
            self.assertEqual(row["source_id"], SOURCE_ID)
            self.assertIn(row["category"], TOPICS)
            self.assertEqual(set(row["families"]), {"origin", "authorship", "task", "structure"})
            self.assertTrue(row["example_id"].startswith("BACH-PTBR-"))
    def test_questions_and_ids_are_unique(self):
        parsed = rows()
        self.assertEqual(len({row["example_id"] for row in parsed}), 500)
        self.assertEqual(len({" ".join(row["user"].casefold().split()) for row in parsed}), 500)
    def test_categories_are_balanced(self):
        parsed = rows()
        counts = {category: sum(row["category"] == category for row in parsed) for category in TOPICS}
        self.assertEqual(set(counts), TOPICS)
        self.assertEqual(set(counts.values()), {50})
    def test_manifest_records_owner_license_and_quarantine(self):
        source = json.loads(MANIFEST.read_text(encoding="utf-8"))["sources"][0]
        self.assertEqual(source["id"], SOURCE_ID)
        self.assertEqual(source["license"], "Apache-2.0")
        self.assertEqual(source["proposed_license"], "Apache-2.0")
        self.assertEqual(source["license_status"], "owner_confirmed_in_PR_345_comment_2026-12-25")
        self.assertIn("PR #345", source["owner_decision"]["recorded_in"])
        self.assertEqual(source["owner_decision"]["comment_url"], "https://github.com/rizikshelby-spec/RIZIK-IA/pull/345#issuecomment-8059866450")
        self.assertEqual(source["owner_decision"]["confirmed_license"], "Apache-2.0")
        self.assertIn("confirmou expressamente", source["license_note"])
        self.assertFalse(source["training_permission"])
        self.assertFalse(source["commercial_use_allowed"])
        self.assertFalse(source["checkpoint_distribution_allowed"])
        self.assertFalse(source["legal_reviewed"])
        self.assertFalse(source["independent_reviews_complete"])
        self.assertIsNone(source["owner_decision"]["reviewer_identity"])
        self.assertTrue(all(value is None for value in source["reviews"].values()))
    def test_manifest_sha256_matches_exact_dataset_bytes(self):
        source = json.loads(MANIFEST.read_text(encoding="utf-8"))["sources"][0]
        self.assertEqual(source["dataset_sha256"], hashlib.sha256(DATA.read_bytes()).hexdigest())
        self.assertEqual(source["record_count"], len(rows()))
if __name__ == "__main__":
    unittest.main(verbosity=2)
