import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PLAN = ROOT / "corpus_conversas" / "contribuicoes_humanas" / "plano_coleta_v2.json"


class HumanCollectionPlanTests(unittest.TestCase):
    def setUp(self):
        self.plan = json.loads(PLAN.read_text(encoding="utf-8"))

    def test_v2_target_is_1800_conversations_and_30_independent_cohorts(self):
        targets = self.plan["collection_targets"]
        self.assertEqual(self.plan["schema_version"], 2)
        self.assertEqual(targets["assistant_author_cohorts_total"], 30)
        self.assertEqual(targets["train_cohorts"], 24)
        self.assertEqual(targets["validation_cohorts"], 3)
        self.assertEqual(targets["test_cohorts"], 3)
        self.assertEqual(targets["conversations_per_cohort"], 60)
        self.assertEqual(targets["conversations_total"], 1800)
        self.assertEqual(targets["train_cohorts"] + targets["validation_cohorts"] + targets["test_cohorts"], targets["assistant_author_cohorts_total"])

    def test_cohort_author_and_category_quotas_are_consistent(self):
        targets = self.plan["collection_targets"]
        categories = self.plan["categories"]
        self.assertEqual(len(categories), 10)
        self.assertEqual(targets["minimum_categories_per_cohort"], 10)
        self.assertEqual(targets["conversations_per_category_per_cohort"], 6)
        self.assertEqual(len(categories) * targets["conversations_per_category_per_cohort"], 60)
        self.assertEqual(targets["prompt_authors_per_assistant_cohort"], 3)
        self.assertEqual(targets["conversations_per_prompt_author"], 20)
        self.assertEqual(targets["assistant_authors_total"], 30)
        self.assertEqual(targets["prompt_authors_total"], 90)
        self.assertEqual(targets["unique_contributors_total"], 120)

    def test_nested_split_projection_has_internal_scale_margin(self):
        targets = self.plan["collection_targets"]
        self.assertEqual(targets["external_train_candidates"], 1440)
        self.assertEqual(targets["external_validation_candidates"], 180)
        self.assertEqual(targets["external_test_candidates"], 180)
        self.assertEqual(targets["expected_internal_train_cohorts_after_second_split"], 20)
        self.assertEqual(targets["expected_internal_train_conversations"], 1200)
        self.assertEqual(targets["minimum_internal_train_conversations"], 500)
        self.assertEqual(targets["minimum_assistant_target_tokens"], 500000)
        self.assertEqual(targets["target_assistant_target_tokens"], 900000)
        self.assertEqual(targets["target_mean_assistant_tokens_per_internal_train_conversation"], 750)
        self.assertGreater(targets["target_assistant_target_tokens"], targets["minimum_assistant_target_tokens"])

    def test_no_synthetic_data_or_frozen_benchmark_contamination(self):
        self.assertFalse(self.plan["review_requirements"]["machine_generated_or_machine_translated_content_allowed"])
        self.assertFalse(self.plan["review_requirements"]["ai_rewriting_or_polishing_allowed"])
        firewall = self.plan["benchmark_firewall"]
        self.assertFalse(firewall["use_for_collection_prompts"])
        self.assertFalse(firewall["use_for_training_or_rag"])
        self.assertFalse(firewall["inspect_or_copy_answers"])
        self.assertEqual(firewall["frozen_cases_count"], 31)

    def test_data_consent_and_author_rights_are_distinct_required_gates(self):
        reviews = self.plan["review_requirements"]
        self.assertTrue(reviews["separate_author_rights_grant_required"])
        self.assertIn("generative_model_training", reviews["required_data_processing_permissions"])
        self.assertIn("derived_checkpoint_distribution", reviews["required_author_rights_scopes"])
        self.assertIn("rights_and_license", reviews["independent_reviews"])

    def test_separate_rights_grant_template_is_present_and_not_ready_to_sign(self):
        grant_path = ROOT / "corpus_conversas" / "contribuicoes_humanas" / "CONCESSAO_DIREITOS_AUTORAIS_RASCUNHO.md"
        text = grant_path.read_text(encoding="utf-8")
        self.assertIn("não aprovado para assinatura", text)
        self.assertIn("Checkpoint derivado", text)
        self.assertIn("Direitos morais", text)
        self.assertIn("revisão jurídica", text)
        self.assertIn("[VALOR / GRATUITA / OUTRA CONDIÇÃO", text)

    def test_registry_reserves_all_outer_cohorts_before_collection(self):
        registry_path = ROOT / "corpus_conversas" / "contribuicoes_humanas" / "registro_coortes_v2.json"
        registry = json.loads(registry_path.read_text(encoding="utf-8"))
        self.assertEqual(registry["status"], "reserved_before_collection_no_authors_assigned")
        self.assertEqual(len(registry["cohorts"]), 30)
        splits = {}
        for cohort in registry["cohorts"]:
            splits[cohort["outer_split"]] = splits.get(cohort["outer_split"], 0) + 1
            self.assertEqual(cohort["status"], "reserved_unassigned")
            self.assertIsNone(cohort["assistant_target_author_pseudonym"])
            self.assertEqual(cohort["prompt_author_pseudonyms"], [])
            self.assertEqual(cohort["expected_conversations"], 60)
            self.assertEqual(set(cohort["category_quotas"]), set(self.plan["categories"]))
            self.assertTrue(cohort["split_reserved_before_collection"])
        self.assertEqual(splits, {"train": 24, "validation": 3, "test": 3})
        self.assertEqual(self.plan["cohort_registry_path"], "corpus_conversas/contribuicoes_humanas/registro_coortes_v2.json")
        self.assertTrue(self.plan["execution_gates"]["global_cohort_audit_required_before_preflight"])

    def test_plan_never_claims_collection_or_approval(self):
        self.assertEqual(self.plan["status"], "planning_only_no_conversations_collected_no_outreach_or_purchase_authorized")
        self.assertTrue(self.plan["execution_gates"]["owner_budget_approval_required_before_paid_collection"])
        self.assertTrue(self.plan["execution_gates"]["legal_review_required_before_using_consent_or_rights_templates"])


if __name__ == "__main__":
    unittest.main()
