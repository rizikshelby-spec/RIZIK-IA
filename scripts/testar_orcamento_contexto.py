import unittest

from treinar_conversas import plan_context_budget, truncate_prompt_ids


class ContextBudgetParityTests(unittest.TestCase):
    def test_short_prompt_keeps_requested_reply_budget(self):
        result = plan_context_budget(20, 256, 96, use_kv_cache=True)
        self.assertEqual(result, {
            "max_new_tokens": 96,
            "prompt_budget": 160,
            "prompt_truncated": False,
            "omitted_prompt_tokens": 0,
        })

    def test_long_prompt_reserves_minimum_reply_and_matches_runtime(self):
        result = plan_context_budget(400, 256, 96, use_kv_cache=True)
        self.assertEqual(result, {
            "max_new_tokens": 32,
            "prompt_budget": 224,
            "prompt_truncated": True,
            "omitted_prompt_tokens": 176,
        })

    def test_small_context_uses_same_minimum_reply_rule(self):
        result = plan_context_budget(100, 64, 48, use_kv_cache=True)
        self.assertEqual(result["max_new_tokens"], 8)
        self.assertEqual(result["prompt_budget"], 56)

    def test_non_kv_runtime_does_not_reserve_reply_space(self):
        result = plan_context_budget(90, 64, 48, use_kv_cache=False)
        self.assertEqual(result["max_new_tokens"], 48)
        self.assertEqual(result["prompt_budget"], 64)
        self.assertEqual(result["omitted_prompt_tokens"], 26)

    def test_numeric_edge_cases_match_javascript_coercion(self):
        self.assertEqual(plan_context_budget(20, float("inf"), 96)["max_new_tokens"], 96)
        self.assertEqual(plan_context_budget(20, float("-inf"), 96)["prompt_budget"], 0 if False else 1)
        self.assertEqual(plan_context_budget(20, 256, float("inf"))["max_new_tokens"], 512)
        self.assertEqual(plan_context_budget(20, 256, float("-inf"))["max_new_tokens"], 1)
        self.assertEqual(plan_context_budget(20, float("nan"), 96)["prompt_budget"], 160)
        self.assertEqual(plan_context_budget(float("nan"), 256, 96)["prompt_truncated"], False)

    def test_prompt_truncation_preserves_head_and_tail(self):
        ids = list(range(20))
        self.assertEqual(
            truncate_prompt_ids(ids, 10),
            [0, 1, 2, 13, 14, 15, 16, 17, 18, 19],
        )

    def test_prompt_shorter_than_budget_is_unchanged(self):
        ids = [11, 12, 13]
        self.assertEqual(truncate_prompt_ids(ids, 10), ids)


if __name__ == "__main__":
    unittest.main()
