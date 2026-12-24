import json
import unittest
from pathlib import Path

QUEUE = Path("data/gutenberg_candidates/diversity-expansion-queue-2026-12-23.json")
CANONICAL = Path("data/gutenberg_candidates/author-splits-canonical-2026-12-23.json")


class GutenbergDiversityExpansionQueueTests(unittest.TestCase):
    def test_queue_is_quarantined_and_does_not_change_canonical_split(self):
        data = json.loads(QUEUE.read_text(encoding="utf-8"))
        canonical = json.loads(CANONICAL.read_text(encoding="utf-8"))
        self.assertEqual(data["status"], "candidate_queue_quarantined_pending_item_level_review")
        self.assertEqual(canonical["status"], "single_proposal_quarantined_pending_human_rights_review")
        self.assertEqual(data["gate"]["active_corpus_modified"], False)
        self.assertEqual(data["gate"]["pretraining_started"], False)
        self.assertEqual(data["gate"]["sft_started"], False)
        self.assertEqual(data["gate"]["weights_modified"], False)
        self.assertEqual(data["gate"]["checkpoints_modified"], False)
        self.assertEqual(data["gate"]["publication_approved"], False)

    def test_five_new_authors_are_distinct_from_current_train_and_holdouts(self):
        data = json.loads(QUEUE.read_text(encoding="utf-8"))
        baseline = set(data["baseline_and_current_proposal_authors"]["approved_training"])
        proposed = set(data["baseline_and_current_proposal_authors"]["proposed_pretraining"])
        holdouts = (
            set(data["baseline_and_current_proposal_authors"]["proposed_validation"])
            | set(data["baseline_and_current_proposal_authors"]["proposed_test"])
        )
        authors = [item["author"] for item in data["queue"]]
        self.assertEqual(len(authors), 5)
        self.assertEqual(len(set(authors)), 5)
        self.assertTrue(set(authors).isdisjoint(baseline | proposed | holdouts))

    def test_each_candidate_remains_unapproved_without_received_hashes(self):
        data = json.loads(QUEUE.read_text(encoding="utf-8"))
        for item in data["queue"]:
            permissions = item["permissions"]
            self.assertFalse(permissions["training_permission"])
            self.assertFalse(permissions["commercial_use_allowed"])
            self.assertFalse(permissions["checkpoint_distribution_permission"])
            self.assertFalse(permissions["legal_reviewed"])
            hashes = item["file_hashes"]
            self.assertIsNone(hashes["official_source_file_sha256"])
            self.assertIsNone(hashes["cleaned_text_sha256"])
            self.assertIsNone(item["projected_clean_characters"])

    def test_brazilian_term_dates_follow_article_41_formula_only_as_triage(self):
        data = json.loads(QUEUE.read_text(encoding="utf-8"))
        for item in data["queue"]:
            expected = f"{int(item['death_year']) + 71}-01-01"
            self.assertEqual(item["estimated_brazil_public_domain_start"], expected)
            self.assertTrue(item["source_url"].startswith("https://www.gutenberg.org/ebooks/"))

    def test_diversity_gate_is_not_claimed_as_passed(self):
        data = json.loads(QUEUE.read_text(encoding="utf-8"))
        self.assertFalse(data["gate"]["character_concentration_recalculated"])
        self.assertIn("não comprova", data["gate"]["note"].lower())


if __name__ == "__main__":
    unittest.main()
