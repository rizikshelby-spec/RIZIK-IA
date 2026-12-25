import csv
import hashlib
import json
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
QUEUE = ROOT / "data" / "independent_reviews" / "queue-44-documents-132-slots-2026-12-25.json"
HANDOFF = ROOT / "data" / "independent_reviews" / "bach-review-queue-44-documents-132-slots.csv"

class IndependentReviewQueueTests(unittest.TestCase):
    def test_queue_has_44_documents_and_132_pending_slots(self):
        data = json.loads(QUEUE.read_text(encoding="utf-8"))
        self.assertEqual(data["status"], "pending_human_review_not_training_authorized")
        self.assertEqual(data["document_count"], 44)
        self.assertEqual(data["review_roles_per_document"], 3)
        self.assertEqual(data["review_slot_count"], 132)
        self.assertEqual(data["completed_review_slots"], 0)
        self.assertEqual(data["pending_review_slots"], 132)
        self.assertEqual(sum(data["source_counts"].values()), 44)
        self.assertEqual(data["source_counts"], {
            "current_pretraining_corpus": 23,
            "gutenberg_candidate_14": 14,
            "gutenberg_supplemental_5": 5,
            "oasst_upstream_archives": 2,
        })

    def test_three_roles_and_exact_hash_binding_are_required(self):
        data = json.loads(QUEUE.read_text(encoding="utf-8"))
        roles = {item["id"] for item in data["review_roles"]}
        self.assertEqual(roles, {"content_review", "independent_rights_review", "commercial_review"})
        self.assertTrue(data["policy"]["three_distinct_reviewers_per_document"])
        self.assertTrue(data["policy"]["independent_from_project_owner_required"])
        self.assertTrue(data["policy"]["reviewed_document_sha256_must_equal_expected_review_sha256"])
        handoff = data["review_queue_handoff"]
        self.assertEqual(handoff["rows"], 132)
        self.assertEqual(handoff["unique_documents"], 44)
        self.assertRegex(handoff["sha256"], r"^[0-9a-f]{64}$")


    def test_reconstructed_handoff_has_132_slots_and_exact_manifest_hash(self):
        data = json.loads(QUEUE.read_text(encoding="utf-8"))
        raw = HANDOFF.read_bytes()
        digest = hashlib.sha256(raw).hexdigest()
        self.assertEqual(digest, data["review_queue_handoff"]["sha256"])
        with HANDOFF.open(encoding="utf-8", newline="") as handle:
            rows = list(csv.DictReader(handle))
        self.assertEqual(len(rows), 132)
        self.assertEqual(len({row["source_id"] for row in rows}), 44)
        expected_roles = {"content_review", "independent_rights_review", "commercial_review"}
        by_document = {}
        for row in rows:
            by_document.setdefault(row["source_id"], []).append(row)
            self.assertEqual(row["training_permission"], "false")
            self.assertEqual(row["commercial_use_allowed"], "false")
            self.assertEqual(row["checkpoint_distribution_permission"], "false")
            self.assertEqual(row["reviewer_pseudonym"], "")
            self.assertEqual(row["decision"], "")
            self.assertEqual(row["review_date"], "")
            self.assertEqual(row["evidence_ref"], "")
            self.assertEqual(row["reviewed_document_sha256"], "")
        self.assertEqual(len(by_document), 44)
        for document_rows in by_document.values():
            self.assertEqual({row["review_role"] for row in document_rows}, expected_roles)
            self.assertEqual(len(document_rows), 3)
        missing_hash_rows = [row for row in rows if not row["expected_review_sha256"]]
        self.assertEqual(len(missing_hash_rows), 0)
        official_rows = [row for row in rows if row["source_type"] == "official_act"]
        self.assertEqual(len(official_rows), 33)
        self.assertTrue(all(re.fullmatch(r"[0-9a-f]{64}", row["expected_review_sha256"]) for row in official_rows))
        self.assertTrue(all(row["status"] == "pending_independent_review" for row in official_rows))
        self.assertTrue(all(row["reviewed_document_sha256"] == "" for row in official_rows))
        self.assertEqual(data["preflight"]["source_hash_capture_pending_documents"], 0)
        self.assertEqual(data["source_hash_capture"]["captured_official_documents"], 11)
        self.assertEqual(data["source_hash_capture"]["human_review_slots_completed"], 0)

    def test_all_permissions_stay_closed_and_31_cases_excluded(self):
        data = json.loads(QUEUE.read_text(encoding="utf-8"))
        for key in ("training_permission", "commercial_use_allowed", "checkpoint_distribution_permission"):
            self.assertIs(data["policy"][key], False)
        self.assertFalse(data["policy"]["pretraining_started"])
        self.assertFalse(data["policy"]["sft_started"])
        self.assertFalse(data["policy"]["checkpoint_modified"])
        self.assertTrue(data["policy"]["benchmark_31_excluded"])

    def test_strict_preflight_is_not_misrepresented_as_passed(self):
        data = json.loads(QUEUE.read_text(encoding="utf-8"))
        preflight = data["preflight"]
        self.assertEqual(preflight["status"], "blocked_pending_independent_reviews_scale_author_diversity")
        self.assertEqual(preflight["current_training_tokens"], 1676586)
        self.assertEqual(preflight["current_parameter_count"], 2215296)
        self.assertEqual(preflight["minimum_tokens_per_parameter"], 20.0)
        self.assertEqual(preflight["required_training_tokens"], 44305920)
        self.assertEqual(preflight["training_authors_currently"], 2)
        self.assertEqual(preflight["minimum_training_authors"], 4)
        self.assertTrue(preflight["unseen_author_validation_required"])
        self.assertTrue(preflight["unseen_author_test_required"])

if __name__ == "__main__":
    unittest.main()
