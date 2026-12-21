import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
REVIEW_PATH = ROOT / "artifacts" / "bach-core" / "provenance-review.json"
MODEL_PATH = ROOT / "artifacts" / "bach-core" / "manifest.json"
CHAT_STATUS_PATH = ROOT / "artifacts" / "bach-chat" / "status.json"


class CheckpointProvenanceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.review = json.loads(REVIEW_PATH.read_text(encoding="utf-8"))
        cls.model = json.loads(MODEL_PATH.read_text(encoding="utf-8"))
        cls.chat_status = json.loads(CHAT_STATUS_PATH.read_text(encoding="utf-8"))

    def test_historical_base_checkpoint_is_quarantined(self):
        self.assertEqual(
            self.review["status"],
            "provenance_quarantined_pending_rights_review",
        )
        self.assertTrue(self.review["training_started"])
        self.assertFalse(self.review["publication_approved"])
        self.assertFalse(self.review["approved_for_retraining"])
        self.assertEqual(self.review["source_documents"], 15)
        self.assertEqual(self.review["training_run_id"], 49145442121)
        self.assertEqual(self.review["corpus_preparation_run_id"], 49145330127)

    def test_original_manifest_and_quarantine_overlay_match(self):
        expected = self.review["model"]
        for key in (
            "architecture",
            "tokenizer_type",
            "parameters",
            "documents",
            "train_documents",
            "validation_documents",
            "test_documents",
            "vocab_size",
            "context",
            "width",
            "layers",
            "heads",
            "best_validation_loss",
            "test_loss",
        ):
            self.assertEqual(expected[key], self.model[key], key)
        self.assertEqual(expected["architecture"], "BACHGPT-byte-bpe-decoder-v1")

    def test_old_positive_flags_are_not_treated_as_independent_evidence(self):
        old = self.review["old_manifest_permissions"]
        self.assertEqual(old["license"], "Public-Domain-Verified")
        self.assertTrue(old["training_permission"])
        self.assertTrue(old["commercial_use_allowed"])
        self.assertTrue(old["legal_reviewed"])
        self.assertFalse(old["permission_reference_present"])
        self.assertFalse(old["rights_review_present"])
        self.assertFalse(old["content_review_present"])
        self.assertFalse(old["commercial_use_review_present"])
        self.assertEqual(
            self.review["later_repository_attestation"],
            "user_attestation_recorded_pending_independent_evidence",
        )

    def test_chat_model_remains_unpublished(self):
        self.assertFalse(self.chat_status["published"])
        self.assertIsNone(self.chat_status["model_onnx_sha256"])


if __name__ == "__main__":
    unittest.main()
