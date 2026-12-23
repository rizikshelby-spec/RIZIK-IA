import hashlib
import json
import tempfile
import unittest
from pathlib import Path

from scripts.auditar_dialogos_humanos_ptbr import (
    DialogueAuditError,
    SOURCE_ID,
    LICENSE,
    LICENSE_URL,
    validate_records,
)


def h(value: str) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


def record(index: int, split: str) -> dict:
    user_ref = f"anon-user-{index:04d}"
    assistant_ref = f"anon-assist-{index:04d}"
    reviewer_ref = f"anon-review-{index:04d}"
    return {
        "conversation_id": f"dialogue-{index}",
        "family_id": f"task-family-{index}",
        "source_id": SOURCE_ID,
        "language": "pt-BR",
        "generation_origin": "human_original",
        "human_authored": True,
        "synthetic": False,
        "contains_benchmark_material": False,
        "benchmark_case_ids": [],
        "split": split,
        "messages": [
            {"role": "user", "author_ref": user_ref, "content": f"Como organizo uma horta pequena em casa número {index}?"},
            {"role": "assistant", "author_ref": assistant_ref, "content": f"Comece escolhendo vasos com boa drenagem e luz adequada para a horta {index}."},
        ],
        "contributors": [
            {
                "contributor_ref": user_ref,
                "age_18_or_over": True,
                "roles": ["user"],
                "license": LICENSE,
                "license_url": LICENSE_URL,
                "consent_reference": f"private-consent:user:{index}",
                "consent_sha256": h(f"user-consent-{index}"),
                "consented_at": "2026-12-22",
                "scopes": {
                    "training": True,
                    "commercial_use": True,
                    "adaptation": True,
                    "checkpoint_distribution": True,
                },
            },
            {
                "contributor_ref": assistant_ref,
                "age_18_or_over": True,
                "roles": ["assistant"],
                "license": LICENSE,
                "license_url": LICENSE_URL,
                "consent_reference": f"private-consent:assistant:{index}",
                "consent_sha256": h(f"assistant-consent-{index}"),
                "consented_at": "2026-12-22",
                "scopes": {
                    "training": True,
                    "commercial_use": True,
                    "adaptation": True,
                    "checkpoint_distribution": True,
                },
            },
        ],
        "review": {
            "status": "approved",
            "reviewer_ref": reviewer_ref,
            "reviewed_at": "2026-12-23",
            "human_authorship_verified": True,
            "rights_reviewed": True,
            "privacy_reviewed": True,
            "third_party_material_absent": True,
        },
        "personal_data_reviewed": True,
    }


class HumanPtbrDialogueAuditTests(unittest.TestCase):
    def valid_batch(self):
        return [
            record(1, "train"),
            record(2, "validation"),
            record(3, "test"),
        ]

    def test_valid_human_batch_remains_candidate_and_never_starts_training(self):
        report = validate_records(self.valid_batch())
        self.assertEqual(report["status"], "validated_candidate_only")
        self.assertEqual(report["conversations"], 3)
        self.assertEqual(report["split_counts"], {"test": 1, "train": 1, "validation": 1})
        self.assertFalse(report["training_permission"])
        self.assertFalse(report["sft_started"])
        self.assertFalse(report["training_started"])

    def test_missing_commercial_consent_is_blocked(self):
        rows = self.valid_batch()
        rows[0]["contributors"][0]["scopes"]["commercial_use"] = False
        with self.assertRaisesRegex(DialogueAuditError, "commercial_use"):
            validate_records(rows)

    def test_synthetic_or_model_generated_content_is_blocked(self):
        rows = self.valid_batch()
        rows[1]["generation_origin"] = "llm_generated"
        with self.assertRaisesRegex(DialogueAuditError, "human_original"):
            validate_records(rows)

    def test_contributor_cannot_leak_across_splits(self):
        rows = self.valid_batch()
        shared = rows[0]["contributors"][0]["contributor_ref"]
        rows[1]["messages"][0]["author_ref"] = shared
        rows[1]["contributors"][0]["contributor_ref"] = shared
        with self.assertRaisesRegex(DialogueAuditError, "mais de uma partição"):
            validate_records(rows)

    def test_minors_are_not_accepted_in_initial_intake(self):
        rows = self.valid_batch()
        rows[0]["contributors"][0]["age_18_or_over"] = False
        with self.assertRaisesRegex(DialogueAuditError, "menores de 18"):
            validate_records(rows)

    def test_duplicate_long_prompt_is_blocked_even_with_different_answers(self):
        rows = self.valid_batch()
        rows[1]["messages"][0]["content"] = rows[0]["messages"][0]["content"]
        with self.assertRaisesRegex(DialogueAuditError, "prompt longo duplicado"):
            validate_records(rows)

    def test_pii_is_blocked(self):
        rows = self.valid_batch()
        rows[0]["messages"][0]["content"] = "Meu email é pessoa@example.com e preciso de ajuda."
        with self.assertRaisesRegex(DialogueAuditError, "possível e-mail"):
            validate_records(rows)

    def test_missing_independent_review_is_blocked(self):
        rows = self.valid_batch()
        rows[2]["review"]["reviewer_ref"] = rows[2]["contributors"][0]["contributor_ref"]
        with self.assertRaisesRegex(DialogueAuditError, "não pode ser autor"):
            validate_records(rows)

    def test_benchmark_cases_cannot_enter_dialogue_corpus(self):
        rows = self.valid_batch()
        rows[0]["benchmark_case_ids"] = ["case-01"]
        with self.assertRaisesRegex(DialogueAuditError, "IDs de benchmark"):
            validate_records(rows)

    def test_duplicate_conversation_is_blocked(self):
        rows = self.valid_batch()
        rows[2]["conversation_id"] = rows[1]["conversation_id"]
        with self.assertRaisesRegex(DialogueAuditError, "duplicado"):
            validate_records(rows)

    def test_family_cannot_cross_splits(self):
        rows = self.valid_batch()
        rows[1]["family_id"] = rows[0]["family_id"]
        with self.assertRaisesRegex(DialogueAuditError, "family_id cruza"):
            validate_records(rows)


if __name__ == "__main__":
    unittest.main()
