import hashlib
import tempfile
import unittest
from pathlib import Path

from scripts.validar_consentimento_bach import (
    ConsentValidationError,
    validate_record,
)

ROLES = [
    "content_quality",
    "rights_and_license",
    "commercial_and_checkpoint_scope",
    "privacy_and_pii",
]
PERMISSION_KEYS = [
    "transcription_and_storage",
    "generative_model_training",
    "sft_finetuning",
    "commercial_operation",
    "adaptation",
    "derived_checkpoint_distribution",
]


def make_record(status="pending", all_permissions=False):
    participants = []
    for pid in ("person-a", "person-b"):
        participants.append({
            "pseudonymous_id": pid,
            "adult_attested": True,
            "consent_granted": True,
            "consent_date": "2026-12-23",
            "consent_version": "consent-v1",
            "private_evidence_ref": f"vault-consent-{pid}",
            "permissions": {key: all_permissions for key in PERMISSION_KEYS},
            "contribution_rights": {
                "grant_version": "rights-grant-v1",
                "private_grant_ref": f"vault-rights-{pid}",
                "grant_signed": all_permissions,
                "text_reproduction_and_storage": all_permissions,
                "text_adaptation_and_formatting": all_permissions,
                "generative_model_training": all_permissions,
                "sft_finetuning": all_permissions,
                "commercial_model_operation": all_permissions,
                "derived_checkpoint_distribution": all_permissions,
            },
            "withdrawal_limit_acknowledged": True,
        })
    reviewers = []
    for index, role in enumerate(ROLES, 1):
        approved = status == "approved"
        reviewers.append({
            "reviewer_pseudonym": f"reviewer-{index}",
            "role": role,
            "decision": "approved" if approved else "pending",
            "review_date": "2026-12-23" if approved else None,
            "rationale_ref": f"review-case-{index}",
            "independent_from_contributors": True,
            "independent_from_project_owner": True,
         })
    return {
        "schema_version": 2,
        "conversation_id": "conversation-001",
        "cohort_id": "cohort-train-001",
        "source_id": "BACH-HUMAN-CONSENT-001",
        "content_sha256": hashlib.sha256(b"redacted-test-content").hexdigest(),
        "language": "pt-BR",
        "origin": {
            "originally_human_authored": True,
            "ai_generated": False,
            "machine_translated": False,
            "private_or_third_party_export": False,
            "collected_with_all_participants_permission": True,
        },
        "participants": participants,
        "message_authorship": {
            "user_prompt_author_pseudonym": "person-a",
            "assistant_target_author_pseudonym": "person-b",
            "assistant_target_human_authored": True,
            "assistant_target_not_ai_generated": True,
        },
        "reviewers": reviewers,
        "status": status,
        "training_permission": status == "approved",
        "commercial_use_allowed": status == "approved",
        "checkpoint_distribution_permission": status == "approved",
        "withdrawal_policy_ref": "policy-withdrawal-v1",
        "attribution_policy_ref": "policy-attribution-v1",
    }


class ConsentValidationTests(unittest.TestCase):
    def test_pending_record_is_valid_but_keeps_all_permissions_false(self):
        record = make_record("pending", all_permissions=False)
        result = validate_record(record)
        self.assertTrue(result["valid"])
        self.assertFalse(result["training_permission"])

    def test_approved_record_requires_all_participants_and_reviewers(self):
        record = make_record("approved", all_permissions=True)
        result = validate_record(record)
        self.assertTrue(result["valid"])
        self.assertEqual(result["reviewer_count"], 4)
        self.assertTrue(result["training_permission"])

    def test_message_roles_must_map_to_two_consenting_human_participants(self):
        record = make_record()
        result = validate_record(record)
        self.assertTrue(result["valid"])
        self.assertEqual(record["message_authorship"]["assistant_target_author_pseudonym"], "person-b")

    def test_assistant_target_author_must_be_a_participant(self):
        record = make_record()
        record["message_authorship"]["assistant_target_author_pseudonym"] = "unknown-person"
        with self.assertRaisesRegex(ConsentValidationError, "autor precisa ser um participante"):
            validate_record(record)

    def test_user_and_assistant_authors_must_be_distinct(self):
        record = make_record()
        record["message_authorship"]["assistant_target_author_pseudonym"] = "person-a"
        with self.assertRaisesRegex(ConsentValidationError, "participantes distintos"):
            validate_record(record)

    def test_ai_generated_assistant_targets_are_rejected(self):
        record = make_record()
        record["message_authorship"]["assistant_target_human_authored"] = False
        with self.assertRaisesRegex(ConsentValidationError, "escrito originalmente por uma pessoa"):
            validate_record(record)
        record = make_record()
        record["message_authorship"]["assistant_target_not_ai_generated"] = False
        with self.assertRaisesRegex(ConsentValidationError, "gerada por IA"):
            validate_record(record)

    def test_duplicate_reviewer_pseudonym_is_rejected(self):
        record = make_record()
        record["reviewers"][1]["reviewer_pseudonym"] = record["reviewers"][0]["reviewer_pseudonym"]
        with self.assertRaisesRegex(ConsentValidationError, "pseudônimo repetido"):
            validate_record(record)

    def test_reviewer_cannot_be_a_contributor(self):
        record = make_record()
        record["reviewers"][0]["reviewer_pseudonym"] = record["participants"][0]["pseudonymous_id"]
        with self.assertRaisesRegex(ConsentValidationError, "não pode ser participante"):
            validate_record(record)

    def test_reviewer_must_be_independent_from_project_owner(self):
        record = make_record()
        record["reviewers"][0]["independent_from_project_owner"] = False
        with self.assertRaisesRegex(ConsentValidationError, "independente do proprietário"):
            validate_record(record)

    def test_all_four_review_roles_are_required(self):
        record = make_record()
        record["reviewers"].pop()
        with self.assertRaisesRegex(ConsentValidationError, "quatro revisões"):
            validate_record(record)

    def test_conversation_without_each_participant_consent_is_rejected(self):
        record = make_record()
        record["participants"][1]["consent_granted"] = False
        with self.assertRaisesRegex(ConsentValidationError, "todo participante precisa consentir"):
            validate_record(record)

    def test_pending_record_cannot_enable_training(self):
        record = make_record()
        record["training_permission"] = True
        with self.assertRaisesRegex(ConsentValidationError, "pending/rejected"):
            validate_record(record)

    def test_approved_record_without_every_scope_is_rejected(self):
        record = make_record("approved", all_permissions=True)
        record["participants"][1]["permissions"]["derived_checkpoint_distribution"] = False
        with self.assertRaisesRegex(ConsentValidationError, "todos os escopos"):
            validate_record(record)

    def test_approved_record_requires_separate_signed_author_rights_grant(self):
        record = make_record("approved", all_permissions=True)
        record["participants"][0]["contribution_rights"]["grant_signed"] = False
        with self.assertRaisesRegex(ConsentValidationError, "concessão autoral assinada"):
            validate_record(record)

    def test_approved_record_requires_checkpoint_distribution_rights_separately(self):
        record = make_record("approved", all_permissions=True)
        record["participants"][1]["contribution_rights"]["derived_checkpoint_distribution"] = False
        with self.assertRaisesRegex(ConsentValidationError, "concessão autoral assinada"):
            validate_record(record)

    def test_pending_record_keeps_author_rights_grant_scopes_false(self):
        record = make_record("pending", all_permissions=False)
        self.assertFalse(record["participants"][0]["contribution_rights"]["grant_signed"])
        self.assertTrue(validate_record(record)["valid"])

    def test_consent_record_must_use_a_reserved_v2_cohort_id(self):
        record = make_record()
        record["cohort_id"] = "cohort-train-9999"
        with self.assertRaisesRegex(ConsentValidationError, "cohort_id inválido"):
            validate_record(record)

    def test_old_consent_schema_version_is_rejected(self):
        record = make_record()
        record["schema_version"] = 1
        with self.assertRaisesRegex(ConsentValidationError, "schema_version não suportada"):
            validate_record(record)

    def test_content_sha256_is_checked(self):
        record = make_record()
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "conversation.txt"
            path.write_text("different content", encoding="utf-8")
            with self.assertRaisesRegex(ConsentValidationError, "SHA-256"):
                validate_record(record, path)

    def test_personal_identity_fields_are_not_allowed(self):
        record = make_record()
        record["participants"][0]["email"] = "private@example.org"
        with self.assertRaisesRegex(ConsentValidationError, "campos não permitidos"):
            validate_record(record)


if __name__ == "__main__":
    unittest.main()
