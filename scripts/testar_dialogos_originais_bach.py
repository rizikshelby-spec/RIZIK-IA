#!/usr/bin/env python3
"""Testes estruturais e de quarentena da contribuição original BACH PT-BR."""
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
    def test_dataset_has_at_least_500_valid_jsonl_records(self):
        content = DATA.read_text(encoding="utf-8")
        self.assertTrue(content.endswith("\n"))
        self.assertGreaterEqual(len(rows()), 500)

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
        ids = [row["example_id"] for row in parsed]
        prompts = [" ".join(row["user"].casefold().split()) for row in parsed]
        self.assertEqual(len(ids), len(set(ids)))
        self.assertEqual(len(prompts), len(set(prompts)))

    def test_categories_are_balanced(self):
        parsed = rows()
        counts = {category: sum(row["category"] == category for row in parsed) for category in TOPICS}
        self.assertEqual(set(counts), TOPICS)
        self.assertLessEqual(max(counts.values()) - min(counts.values()), 1)

    def test_manifest_records_origin_and_keeps_rights_quarantined(self):
        manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
        self.assertEqual(len(manifest["sources"]), 1)
        source = manifest["sources"][0]
        self.assertEqual(source["id"], SOURCE_ID)
        self.assertEqual(source["source_type"], "assistant_generated_original_text")
        self.assertIn("projeto BACH", source["created_for"])
        self.assertFalse(source["training_permission"])
        self.assertFalse(source["commercial_use_allowed"])
        self.assertFalse(source["checkpoint_distribution_allowed"])
        self.assertFalse(source["legal_reviewed"])
        self.assertFalse(source["independent_reviews_complete"])
        self.assertFalse(source["owner_decision"]["training_permission"])
        self.assertFalse(source["owner_decision"]["commercial_use_allowed"])
        self.assertIsNone(source["owner_decision"]["reviewer_identity"])
        self.assertIsNone(source["reviews"]["content_review"])
        self.assertIsNone(source["reviews"]["independent_rights_review"])
        self.assertIsNone(source["reviews"]["commercial_review"])

    def test_manifest_sha256_matches_exact_dataset_bytes(self):
        manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
        source = manifest["sources"][0]
        actual = hashlib.sha256(DATA.read_bytes()).hexdigest()
        self.assertEqual(source["dataset_sha256"], actual)
        self.assertEqual(source["record_count"], len(rows()))

if __name__ == "__main__":
    unittest.main(verbosity=2)
