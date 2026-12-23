import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PLAN = ROOT / "corpus_conversas" / "contribuicoes_humanas" / "plano_coleta_v1.json"

class HumanDialogueCollectionPlanTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = json.loads(PLAN.read_text(encoding="utf-8"))

    def test_plan_is_not_misrepresented_as_collected_data(self):
        self.assertEqual(self.data["status"], "planning_only_no_conversations_collected")
        self.assertEqual(self.data["benchmark_firewall"]["frozen_cases_count"], 31)
        self.assertTrue(self.data["benchmark_firewall"]["use_only_after_training_for_independent_final_evaluation"])

    def test_cohort_math_supports_two_stage_holdouts(self):
        targets = self.data["collection_targets"]
        self.assertEqual(targets["assistant_author_cohorts_total"], 20)
        self.assertEqual(targets["train_cohorts"] + targets["validation_cohorts"] + targets["test_cohorts"], 20)
        self.assertEqual(targets["conversations_per_cohort"], 60)
        self.assertEqual(targets["conversations_total"], 1200)
        self.assertEqual(targets["external_train_candidates"], 960)
        self.assertEqual(targets["external_validation_candidates"], 120)
        self.assertEqual(targets["external_test_candidates"], 120)
        self.assertGreaterEqual(targets["expected_internal_train_conversations"], targets["minimum_internal_train_conversations"])

    def test_family_keys_are_not_broad_category_or_structure_labels(self):
        rules = self.data["author_isolation"]
        self.assertTrue(rules["cohorts_must_be_disjoint_across_splits"])
        self.assertIn("broad category such as mathematics or programming", rules["never_use_as_family_id"])
        self.assertIn("generic structure such as two-turn or multi-turn", rules["never_use_as_family_id"])
        self.assertIn("one collection batch ID shared by all conversations", rules["never_use_as_family_id"])

    def test_all_contributors_and_independent_reviews_are_required(self):
        requirements = self.data["review_requirements"]
        self.assertTrue(requirements["all_participants_explicitly_consent"])
        self.assertFalse(requirements["machine_generated_or_machine_translated_content_allowed"])
        self.assertFalse(requirements["private_or_third_party_exports_allowed"])
        self.assertTrue(requirements["all_reviews_must_be_approved"])
        self.assertEqual(len(requirements["independent_reviews"]), 4)
        self.assertGreaterEqual(self.data["quality_rubric"]["minimum_per_dimension"], 4)

    def test_ten_categories_are_required_for_each_cohort(self):
        self.assertEqual(len(self.data["categories"]), 10)
        self.assertEqual(self.data["collection_targets"]["minimum_categories_per_cohort"], 10)

if __name__ == "__main__":
    unittest.main()
