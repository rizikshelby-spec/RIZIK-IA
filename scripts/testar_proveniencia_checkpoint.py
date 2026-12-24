import hashlib
import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
V1_ROOT = ROOT / "artifacts" / "bach-core-v1-quarantined"
V1_REVIEW_PATH = V1_ROOT / "provenance-review.json"
V1_MODEL_PATH = V1_ROOT / "manifest.json"
V1_STATUS_PATH = V1_ROOT / "experimental-status.json"
V2_ROOT = ROOT / "artifacts" / "bach-core"
V2_REVIEW_PATH = V2_ROOT / "provenance-review.json"
V2_MODEL_PATH = V2_ROOT / "manifest.json"
V2_STATUS_PATH = V2_ROOT / "experimental-status.json"
CHAT_STATUS_PATH = ROOT / "artifacts" / "bach-chat" / "status.json"
V2_ONNX_PATH = V2_ROOT / "bach_core.onnx"
V2_PREPARATION_PATH = V2_ROOT / "oasst-preparation.json"


class CheckpointProvenanceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.v1_review = json.loads(V1_REVIEW_PATH.read_text(encoding="utf-8"))
        cls.v1_model = json.loads(V1_MODEL_PATH.read_text(encoding="utf-8"))
        cls.v1_status = json.loads(V1_STATUS_PATH.read_text(encoding="utf-8"))
        cls.v2_review = json.loads(V2_REVIEW_PATH.read_text(encoding="utf-8"))
        cls.v2_model = json.loads(V2_MODEL_PATH.read_text(encoding="utf-8"))
        cls.v2_status = json.loads(V2_STATUS_PATH.read_text(encoding="utf-8"))
        cls.chat_status = json.loads(CHAT_STATUS_PATH.read_text(encoding="utf-8"))

    def test_historical_base_checkpoint_is_quarantined(self):
        self.assertEqual(
            self.v1_review["status"],
            "provenance_quarantined_pending_rights_review",
        )
        self.assertTrue(self.v1_review["training_started"])
        self.assertFalse(self.v1_review["publication_approved"])
        self.assertFalse(self.v1_review["approved_for_retraining"])
        self.assertEqual(self.v1_review["source_documents"], 15)
        self.assertEqual(self.v1_review["training_run_id"], 49145442121)
        self.assertEqual(self.v1_review["corpus_preparation_run_id"], 49145330127)
        self.assertFalse(self.v1_status["enabled"])
        self.assertEqual(self.v1_status["mode"], "quarantined-historical")

    def test_original_manifest_and_quarantine_overlay_match(self):
        expected = self.v1_review["model"]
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
            self.assertEqual(expected[key], self.v1_model[key], key)
        self.assertEqual(self.v1_model["architecture"], "BACHGPT-byte-bpe-decoder-v1")

    def test_old_positive_flags_are_not_treated_as_independent_evidence(self):
        old = self.v1_review["old_manifest_permissions"]
        self.assertEqual(old["license"], "Public-Domain-Verified")
        self.assertTrue(old["training_permission"])
        self.assertTrue(old["commercial_use_allowed"])
        self.assertTrue(old["legal_reviewed"])
        self.assertFalse(old["permission_reference_present"])
        self.assertFalse(old["rights_review_present"])
        self.assertFalse(old["content_review_present"])
        self.assertFalse(old["commercial_use_review_present"])
        self.assertEqual(
            self.v1_review["later_repository_attestation"],
            "user_attestation_recorded_pending_independent_evidence",
        )

    def test_current_v2_base_is_experimental_only_not_conversational(self):
        self.assertEqual(self.v2_review["status"], "owner_authorized_experimental_base_only")
        self.assertEqual(self.v2_model["architecture"], "BACHGPT-byte-bpe-decoder-v2")
        self.assertEqual(self.v2_review["model"]["architecture"], self.v2_model["architecture"])
        self.assertTrue(self.v2_model["trained_from_scratch"])
        self.assertEqual(self.v2_model["parameters"], 2215296)
        self.assertFalse(self.v2_review["publication_approved"])
        self.assertFalse(self.v2_review["conversational_sft_approved"])
        self.assertTrue(self.v2_status["enabled"])
        self.assertEqual(self.v2_status["mode"], "pretrained-base-experimental")
        self.assertFalse(self.v2_status["production_approved"])
        self.assertFalse(self.v2_status["public_chat_model_published"])


    def test_current_v2_checkpoint_hash_and_source_lineage_are_reproducible(self):
        actual_onnx_sha256 = hashlib.sha256(V2_ONNX_PATH.read_bytes()).hexdigest()
        preparation = json.loads(V2_PREPARATION_PATH.read_text(encoding="utf-8"))

        self.assertEqual(self.v2_model["onnx_sha256"], actual_onnx_sha256)
        self.assertEqual(self.v2_status["onnx_sha256"], actual_onnx_sha256)
        self.assertEqual(self.v2_review["model"]["onnx_sha256"], actual_onnx_sha256)

        self.assertEqual(self.v2_status["training_run_id"], self.v2_review["training_run_id"])
        self.assertEqual(self.v2_status["source_artifact_id"], self.v2_review["source_artifact_id"])
        self.assertEqual(self.v2_status["source_artifact_sha256"], self.v2_review["source_artifact_sha256"])
        self.assertEqual(
            preparation["source_manifest_sha256"],
            self.v2_review["source_manifest_sha256"],
        )
        self.assertEqual(preparation["status"], "prepared_and_validated")
        self.assertEqual(preparation["pretraining_documents"], self.v2_model["documents"])
        self.assertEqual(preparation["pretraining_corpus_validation"]["documents"], self.v2_model["documents"])
        self.assertEqual(preparation["sft_corpus_validation"]["conversations"], 624)
        self.assertTrue(preparation["no_external_holdout_in_training"])

    def test_chat_model_remains_unpublished(self):
        self.assertFalse(self.chat_status["published"])
        self.assertIsNone(self.chat_status["model_onnx_sha256"])


if __name__ == "__main__":
    unittest.main()
