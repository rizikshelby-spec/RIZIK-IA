import hashlib
import json
import tempfile
import unittest
from pathlib import Path

from scripts.auditar_coortes_coleta_humana import audit_collection, _lexical_similarity_candidates, _structural_similarity_candidates


ROOT = Path(__file__).resolve().parents[1]
PLAN = json.loads((ROOT / "corpus_conversas" / "contribuicoes_humanas" / "plano_coleta_v2.json").read_text(encoding="utf-8"))


def make_registry(assignments=None):
    assignments = assignments or {}
    cohorts = []
    for split, count in (("train", 24), ("validation", 3), ("test", 3)):
        for index in range(1, count + 1):
            cohort_id = f"cohort-{split}-{index:03d}"
            assigned = assignments.get(cohort_id)
            cohorts.append({
                "cohort_id": cohort_id,
                "outer_split": split,
                "split_reserved_before_collection": True,
                "status": "collecting" if assigned else "reserved_unassigned",
                "assistant_target_author_pseudonym": assigned["assistant"] if assigned else None,
                "prompt_author_pseudonyms": assigned["prompts"] if assigned else [],
                "expected_conversations": 60,
                "expected_prompt_authors": 3,
                "expected_conversations_per_prompt_author": 20,
                "category_quotas": {category: 6 for category in PLAN["categories"]},
                "families_namespace": {
                    "origin": f"{cohort_id}:conversation:",
                    "authorship": f"{cohort_id}:assistant:",
                    "task": f"{cohort_id}:task:",
                    "structure": f"{cohort_id}:structure:"
                }
            })
    return {
        "schema_version": 1,
        "registry_id": "BACH-PTBR-COHORT-REGISTRY-TEST",
        "status": "collection_in_progress",
        "plan_id": PLAN["plan_id"],
        "language": "pt-BR",
        "cohorts": cohorts
    }


def make_conversation(conversation_id, cohort_id, prompt_author, assistant_author, category=None):
    messages = [
        {"role": "user", "content": "Explique um conceito original de forma clara."},
        {"role": "assistant", "content": "Vou explicar o conceito em etapas, com um exemplo simples."}
    ]
    category = category or PLAN["categories"][0]
    return {
        "conversation_id": conversation_id,
        "cohort_id": cohort_id,
        "source_id": f"SRC-{conversation_id}",
        "category": category,
        "language": "pt-BR",
        "messages": messages,
        "message_authorship": {
            "user_prompt_author_pseudonym": prompt_author,
            "assistant_target_author_pseudonym": assistant_author,
            "assistant_target_human_authored": True,
            "assistant_target_not_ai_generated": True
        },
        "families": {
            "origin": conversation_id,
            "authorship": assistant_author,
            "task": f"{cohort_id}:task:card-001",
            "structure": f"{cohort_id}:structure:turns-001"
        }
    }


def make_consent(row):
    prompt_author = row["message_authorship"]["user_prompt_author_pseudonym"]
    assistant_author = row["message_authorship"]["assistant_target_author_pseudonym"]
    participants = []
    for pid in (prompt_author, assistant_author):
        participants.append({
            "pseudonymous_id": pid,
            "adult_attested": True,
            "consent_granted": True,
            "consent_date": "2026-12-24",
            "consent_version": "consent-v2",
            "private_evidence_ref": f"vault-consent-{pid}",
            "permissions": {
                "transcription_and_storage": False,
                "generative_model_training": False,
                "sft_finetuning": False,
                "commercial_operation": False,
                "adaptation": False,
                "derived_checkpoint_distribution": False
            },
            "contribution_rights": {
                "grant_version": "rights-v2",
                "private_grant_ref": f"vault-rights-{pid}",
                "grant_signed": False,
                "text_reproduction_and_storage": False,
                "text_adaptation_and_formatting": False,
                "generative_model_training": False,
                "sft_finetuning": False,
                "commercial_model_operation": False,
                "derived_checkpoint_distribution": False
            },
            "withdrawal_limit_acknowledged": True
        })
    reviewers = []
    for i, role in enumerate(("content_quality", "rights_and_license", "commercial_and_checkpoint_scope", "privacy_and_pii"), 1):
        reviewers.append({
            "reviewer_pseudonym": f"reviewer-{row['conversation_id']}-{i}",
            "role": role,
            "decision": "pending",
            "review_date": None,
            "rationale_ref": f"review-ref-{row['conversation_id']}-{i}",
            "independent_from_contributors": True,
            "independent_from_project_owner": True
        })
    payload = json.dumps(row["messages"], ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    return {
        "schema_version": 2,
        "conversation_id": row["conversation_id"],
        "cohort_id": row["cohort_id"],
        "source_id": row["source_id"],
        "content_sha256": hashlib.sha256(payload).hexdigest(),
        "language": "pt-BR",
        "origin": {
            "originally_human_authored": True,
            "ai_generated": False,
            "machine_translated": False,
            "private_or_third_party_export": False,
            "collected_with_all_participants_permission": True
        },
        "participants": participants,
        "message_authorship": row["message_authorship"],
        "reviewers": reviewers,
        "status": "pending",
        "training_permission": False,
        "commercial_use_allowed": False,
        "checkpoint_distribution_permission": False,
        "withdrawal_policy_ref": "withdrawal-policy-v2",
        "attribution_policy_ref": "attribution-policy-v2"
    }


def run_audit(root, rows, records, registry=None, **kwargs):
    root.mkdir(parents=True, exist_ok=True)
    conversations_path = root / "conversas.jsonl"
    consents_path = root / "consentimentos.jsonl"
    registry_path = root / "registro_coortes.json"
    conversations_path.write_text("".join(json.dumps(x, ensure_ascii=False) + "\n" for x in rows), encoding="utf-8")
    consents_path.write_text("".join(json.dumps(x, ensure_ascii=False) + "\n" for x in records), encoding="utf-8")
    registry_path.write_text(json.dumps(registry or make_registry({
        "cohort-train-001": {"assistant": "assistant-author-001", "prompts": ["prompt-author-001", "prompt-author-002", "prompt-author-003"]}
    }), ensure_ascii=False), encoding="utf-8")
    return audit_collection(conversations_path, consents_path, registry_path, **kwargs)


class HumanCohortAuditTests(unittest.TestCase):
    def test_structural_queue_flags_same_shape_with_different_text_for_review(self):
        first = make_conversation("conversation-shape-a", "cohort-train-001", "prompt-a", "assistant-a")
        second = make_conversation("conversation-shape-b", "cohort-train-002", "prompt-b", "assistant-b")
        first["messages"][0]["content"] = "Explique a fotossintese com exemplos práticos e linguagem acessível."
        first["messages"][1]["content"] = "A fotossintese transforma luz em energia química nas plantas verdes."
        second["messages"][0]["content"] = "Descreva a gravidade com exemplos cotidianos e linguagem acessível."
        second["messages"][1]["content"] = "A gravidade atrai corpos com massa e influencia seus movimentos."
        candidates = _structural_similarity_candidates({
            "conversation-shape-a": first,
            "conversation-shape-b": second,
        })
        self.assertEqual(len(candidates), 1)
        self.assertEqual(candidates[0]["conversation_id_a"], "conversation-shape-a")
        self.assertEqual(candidates[0]["interpretation"], "coarse_structure_match_not_semantic_duplicate")
        self.assertTrue(candidates[0]["review_required"])

    def test_structural_queue_does_not_claim_semantic_duplication(self):
        first = make_conversation("conversation-struct-a", "cohort-train-001", "prompt-a", "assistant-a")
        second = make_conversation("conversation-struct-b", "cohort-train-002", "prompt-b", "assistant-b")
        candidates = _structural_similarity_candidates({
            "conversation-struct-a": first,
            "conversation-struct-b": second,
        })
        self.assertEqual(len(candidates), 1)
        self.assertIn("not_semantic_duplicate", candidates[0]["interpretation"])
        self.assertEqual(candidates[0]["interpretation"], "coarse_structure_match_not_semantic_duplicate")

    def test_lexical_overlap_queue_flags_near_copy_for_human_review_only(self):
        base = make_conversation("conversation-a", "cohort-train-001", "prompt-author-a", "assistant-author-a")
        near_copy = make_conversation("conversation-b", "cohort-train-002", "prompt-author-b", "assistant-author-b")
        base["messages"][0]["content"] = "Explique como funciona a fotossintese nas plantas usando exemplos claros e etapas simples."
        near_copy["messages"][0]["content"] = "Explique como funciona a fotossintese nas plantas usando exemplos claros e etapas diferentes."
        candidates = _lexical_similarity_candidates({"conversation-a": base, "conversation-b": near_copy})
        self.assertEqual(len(candidates), 1)
        self.assertEqual(candidates[0]["conversation_id_a"], "conversation-a")
        self.assertTrue(candidates[0]["review_required"])
        self.assertEqual(candidates[0]["interpretation"], "lexical_overlap_candidate_not_semantic_duplicate")

    def test_lexical_overlap_queue_does_not_block_audit(self):
        first = make_conversation("conversation-001", "cohort-train-001", "prompt-author-001", "assistant-author-001")
        second = make_conversation("conversation-002", "cohort-train-002", "prompt-author-002", "assistant-author-002")
        first["messages"][0]["content"] = "Explique como funciona a fotossintese nas plantas usando exemplos claros e etapas simples."
        second["messages"][0]["content"] = "Descreva os fundamentos da programacao funcional com exemplos completamente distintos."
        first["messages"][1]["content"] = "A clorofila captura radiacao solar para a fotossintese."
        second["messages"][1]["content"] = "Funcoes puras evitam estado compartilhado em programas."
        records = [make_consent(first), make_consent(second)]
        registry = make_registry({
            "cohort-train-001": {"assistant": "assistant-author-001", "prompts": ["prompt-author-001", "prompt-a2", "prompt-a3"]},
            "cohort-train-002": {"assistant": "assistant-author-002", "prompts": ["prompt-author-002", "prompt-b2", "prompt-b3"]}
        })
        with tempfile.TemporaryDirectory() as tmp:
            report = run_audit(Path(tmp), [first, second], records, registry)
        self.assertEqual(report["lexical_similarity_review_queue"], [])
        self.assertFalse(report["training_eligible"])
        self.assertEqual(report["status"], "collection_partial_audit_passed")

    def test_family_concentration_metrics_count_reused_ids_within_cohort(self):
        first = make_conversation("conversation-family-a", "cohort-train-001", "prompt-a", "assistant-a")
        second = make_conversation("conversation-family-b", "cohort-train-001", "prompt-b", "assistant-a")
        second["families"]["task"] = first["families"]["task"]
        second["families"]["structure"] = first["families"]["structure"]
        second["messages"][0]["content"] = "Explique um conceito original de forma clara, usando outro exemplo."
        second["messages"][1]["content"] = "A explicação apresenta uma ideia diferente com etapas e exemplo."
        records = [make_consent(first), make_consent(second)]
        registry = make_registry({
            "cohort-train-001": {"assistant": "assistant-a", "prompts": ["prompt-a", "prompt-b", "prompt-c"]}
        })
        with tempfile.TemporaryDirectory() as tmp:
            report = run_audit(Path(tmp), [first, second], records, registry)
        self.assertEqual(report["summary"]["task_family_max_conversations"], 2)
        self.assertEqual(report["summary"]["structure_family_max_conversations"], 2)
        self.assertEqual(report["summary"]["task_family_category_spread"]["cohort-train-001|cohort-train-001:task:card-001"], 1)
        self.assertEqual(report["summary"]["structure_family_category_spread"]["cohort-train-001|cohort-train-001:structure:turns-001"], 1)

    def test_partial_collection_passes_audit_but_never_becomes_training_eligible(self):
        row = make_conversation("conversation-001", "cohort-train-001", "prompt-author-001", "assistant-author-001")
        consent = make_consent(row)
        with tempfile.TemporaryDirectory() as tmp:
            report = run_audit(Path(tmp), [row], [consent])
        self.assertEqual(report["status"], "collection_partial_audit_passed")
        self.assertFalse(report["training_eligible"])
        self.assertEqual(report["summary"]["conversations"], 1)
        self.assertEqual(report["summary"]["pending_consent_records"], 1)
        self.assertEqual(report["summary"]["unique_task_family_ids_observed"], 1)
        self.assertEqual(report["summary"]["unique_structure_family_ids_observed"], 1)
        self.assertEqual(report["summary"]["task_family_id_counts_by_cohort"]["cohort-train-001"], 1)
        self.assertEqual(report["summary"]["structure_family_id_counts_by_cohort"]["cohort-train-001"], 1)
        self.assertEqual(report["summary"]["unique_prompt_authors_observed"], 1)
        self.assertEqual(report["summary"]["unique_assistant_authors_observed"], 1)
        self.assertEqual(report["summary"]["unique_contributors_observed"], 2)

    def test_pending_records_are_blocked_when_approval_is_required(self):
        row = make_conversation("conversation-001", "cohort-train-001", "prompt-author-001", "assistant-author-001")
        consent = make_consent(row)
        with tempfile.TemporaryDirectory() as tmp:
            report = run_audit(Path(tmp), [row], [consent], require_approved=True)
        self.assertTrue(any("ainda não aprovados" in x for x in report["blockers"]))

    def test_consent_and_conversation_must_match_cohort(self):
        row = make_conversation("conversation-001", "cohort-train-001", "prompt-author-001", "assistant-author-001")
        consent = make_consent(row)
        consent["cohort_id"] = "cohort-validation-001"
        with tempfile.TemporaryDirectory() as tmp:
            report = run_audit(Path(tmp), [row], [consent])
        self.assertTrue(any("cohort_id diverge" in x for x in report["blockers"]))

    def test_prompt_author_cannot_be_reused_across_cohorts(self):
        first = make_conversation("conversation-001", "cohort-train-001", "prompt-author-shared", "assistant-author-001")
        second = make_conversation("conversation-002", "cohort-validation-001", "prompt-author-shared", "assistant-author-002")
        records = [make_consent(first), make_consent(second)]
        registry = make_registry({
            "cohort-train-001": {"assistant": "assistant-author-001", "prompts": ["prompt-author-shared", "prompt-a2", "prompt-a3"]},
            "cohort-validation-001": {"assistant": "assistant-author-002", "prompts": ["prompt-author-shared", "prompt-b2", "prompt-b3"]}
        })
        with tempfile.TemporaryDirectory() as tmp:
            report = run_audit(Path(tmp), [first, second], records, registry)
        self.assertTrue(any("Participante reutilizado entre coortes" in x for x in report["blockers"]))

    def test_registry_rejects_author_reuse_before_any_conversation_is_received(self):
        registry = make_registry({
            "cohort-train-001": {"assistant": "assistant-shared", "prompts": ["prompt-a1", "prompt-a2", "prompt-a3"]},
            "cohort-validation-001": {"assistant": "assistant-shared", "prompts": ["prompt-b1", "prompt-b2", "prompt-b3"]}
        })
        with tempfile.TemporaryDirectory() as tmp:
            report = run_audit(Path(tmp), [], [], registry)
        self.assertTrue(any("Registro reserva participante em mais de uma coorte" in x for x in report["blockers"]))

    def test_normalized_messages_cannot_be_duplicated_across_splits(self):
        first = make_conversation("conversation-001", "cohort-train-001", "prompt-author-a1", "assistant-author-a1")
        second = make_conversation("conversation-002", "cohort-validation-001", "prompt-author-b1", "assistant-author-b1")
        second["messages"][0]["content"] = "  EXPLIQUE UM CONCEITO ORIGINAL DE FORMA CLARA.  "
        records = [make_consent(first), make_consent(second)]
        registry = make_registry({
            "cohort-train-001": {"assistant": "assistant-author-a1", "prompts": ["prompt-author-a1", "prompt-author-a2", "prompt-author-a3"]},
            "cohort-validation-001": {"assistant": "assistant-author-b1", "prompts": ["prompt-author-b1", "prompt-author-b2", "prompt-author-b3"]}
        })
        records[1]["content_sha256"] = hashlib.sha256(
            json.dumps(second["messages"], ensure_ascii=False, separators=(",", ":")).encode("utf-8")
        ).hexdigest()
        with tempfile.TemporaryDirectory() as tmp:
            report = run_audit(Path(tmp), [first, second], records, registry)
        self.assertTrue(any("mensagem user normalizada duplicada entre splits" in x for x in report["blockers"]))

    def test_complete_normalized_conversation_duplicate_is_blocked_within_same_split(self):
        first = make_conversation("conversation-001", "cohort-train-001", "prompt-author-a1", "assistant-author-a1")
        second = make_conversation("conversation-002", "cohort-train-002", "prompt-author-b1", "assistant-author-b1")
        records = [make_consent(first), make_consent(second)]
        registry = make_registry({
            "cohort-train-001": {"assistant": "assistant-author-a1", "prompts": ["prompt-author-a1", "prompt-author-a2", "prompt-author-a3"]},
            "cohort-train-002": {"assistant": "assistant-author-b1", "prompts": ["prompt-author-b1", "prompt-author-b2", "prompt-author-b3"]}
        })
        with tempfile.TemporaryDirectory() as tmp:
            report = run_audit(Path(tmp), [first, second], records, registry)
        self.assertTrue(any("conversa completa normalizada duplicada" in x for x in report["blockers"]))

    def test_empty_task_or_structure_family_suffix_is_blocked(self):
        row = make_conversation("conversation-001", "cohort-train-001", "prompt-author-001", "assistant-author-001")
        row["families"]["task"] = "cohort-train-001:task:"
        row["families"]["structure"] = "cohort-train-001:structure:   "
        consent = make_consent(row)
        with tempfile.TemporaryDirectory() as tmp:
            report = run_audit(Path(tmp), [row], [consent])
        self.assertTrue(any("task family precisa ter ID não vazio" in x for x in report["blockers"]))
        self.assertTrue(any("structure family precisa ter ID não vazio" in x for x in report["blockers"]))

    def test_malformed_family_namespace_is_blocked_without_crashing(self):
        row = make_conversation("conversation-001", "cohort-train-001", "prompt-author-001", "assistant-author-001")
        consent = make_consent(row)
        registry = make_registry({
            "cohort-train-001": {"assistant": "assistant-author-001", "prompts": ["prompt-author-001", "prompt-author-002", "prompt-author-003"]}
        })
        registry["cohorts"][0]["families_namespace"] = []
        with tempfile.TemporaryDirectory() as tmp:
            report = run_audit(Path(tmp), [row], [consent], registry)
        self.assertTrue(any("families_namespace ausente ou inválido" in x for x in report["blockers"]))
        self.assertEqual(report["status"], "blocked")

    def test_all_declared_family_namespaces_must_match_the_cohort(self):
        row = make_conversation("conversation-001", "cohort-train-001", "prompt-author-001", "assistant-author-001")
        consent = make_consent(row)
        registry = make_registry({
            "cohort-train-001": {"assistant": "assistant-author-001", "prompts": ["prompt-author-001", "prompt-author-002", "prompt-author-003"]}
        })
        registry["cohorts"][0]["families_namespace"]["origin"] = "cohort-validation-001:conversation:"
        registry["cohorts"][0]["families_namespace"]["authorship"] = ""
        with tempfile.TemporaryDirectory() as tmp:
            report = run_audit(Path(tmp), [row], [consent], registry)
        self.assertTrue(any("namespace origin ausente, inválido" in x for x in report["blockers"]))
        self.assertTrue(any("namespace authorship ausente, inválido" in x for x in report["blockers"]))

    def test_task_and_structure_families_must_be_namespaced_to_cohort(self):
        row = make_conversation("conversation-001", "cohort-train-001", "prompt-author-001", "assistant-author-001")
        row["families"]["task"] = "cohort-validation-001:task:shared"
        row["families"]["structure"] = "cohort-validation-001:structure:shared"
        consent = make_consent(row)
        with tempfile.TemporaryDirectory() as tmp:
            report = run_audit(Path(tmp), [row], [consent])
        self.assertEqual(report["status"], "blocked")
        self.assertTrue(any(
            "task family" in item.lower() and "namespace exclusivo da coorte" in item.lower()
            for item in report["blockers"]
        ))
        self.assertTrue(any(
            "structure family" in item.lower() and "namespace exclusivo da coorte" in item.lower()
            for item in report["blockers"]
        ))

    def test_partial_data_cannot_pass_strict_complete_gate(self):
        row = make_conversation("conversation-001", "cohort-train-001", "prompt-author-001", "assistant-author-001")
        consent = make_consent(row)
        with tempfile.TemporaryDirectory() as tmp:
            report = run_audit(Path(tmp), [row], [consent], strict_complete=True)
        self.assertEqual(report["status"], "blocked")
        self.assertTrue(any("coorte incompleta" in x for x in report["blockers"]))

    def test_canonical_message_hash_must_match_consent(self):
        row = make_conversation("conversation-001", "cohort-train-001", "prompt-author-001", "assistant-author-001")
        consent = make_consent(row)
        consent["content_sha256"] = "0" * 64
        with tempfile.TemporaryDirectory() as tmp:
            report = run_audit(Path(tmp), [row], [consent])
        self.assertTrue(any("SHA-256 não corresponde" in x for x in report["blockers"]))


    def test_registry_cohort_id_must_match_declared_split(self):
        registry = make_registry()
        registry["cohorts"][0]["cohort_id"] = "cohort-validation-999"
        with tempfile.TemporaryDirectory() as tmp:
            report = run_audit(Path(tmp), [], [], registry)
        self.assertTrue(any("não corresponde ao outer_split" in x for x in report["blockers"]))

    def test_every_cohort_must_be_reserved_before_collection(self):
        registry = make_registry()
        registry["cohorts"][0]["split_reserved_before_collection"] = False
        with tempfile.TemporaryDirectory() as tmp:
            report = run_audit(Path(tmp), [], [], registry)
        self.assertTrue(any("reservado antes da coleta" in x for x in report["blockers"]))

    def test_registry_rejects_unknown_cohort_status(self):
        registry = make_registry()
        registry["cohorts"][0]["status"] = "approved"
        with tempfile.TemporaryDirectory() as tmp:
            report = run_audit(Path(tmp), [], [], registry)
        self.assertTrue(any("status de coorte inválido" in x for x in report["blockers"]))


if __name__ == "__main__":
    unittest.main()
