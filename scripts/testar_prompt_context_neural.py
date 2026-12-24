import unittest

from scripts.avaliar_generalizacao_neural import build_prompt_ids
from scripts.diagnosticar_transformer_independente import prompt_ids, prompt_ids_with_budget


class ByteLikeTokenizer:
    eos_token_id = 999

    def encode(self, text):
        return list(str(text).encode("utf-8"))


class NeuralPromptBudgetTests(unittest.TestCase):
    def setUp(self):
        self.tokenizer = ByteLikeTokenizer()

    def test_23_task_evaluator_keeps_segmented_boundaries_for_short_prompt(self):
        task = ("NEURAL-TEST", "comprehension", "Pergunta curta?")
        ids, budget, raw_count = build_prompt_ids(task, self.tokenizer, 220, 96)
        expected = (
            self.tokenizer.encode("Usuário:\n")
            + self.tokenizer.encode("Pergunta curta?\n")
            + self.tokenizer.encode("BACH:\n")
        )
        self.assertEqual(ids, expected)
        self.assertEqual(raw_count, len(expected))
        self.assertFalse(budget["prompt_truncated"])
        self.assertEqual(budget["max_new_tokens"], 96)

    def test_23_task_evaluator_reserves_reply_and_uses_head_tail_cut(self):
        task = ("NEURAL-LONG", "comprehension", "pergunta " * 80)
        ids, budget, raw_count = build_prompt_ids(task, self.tokenizer, 64, 48)
        full = (
            self.tokenizer.encode("Usuário:\n")
            + self.tokenizer.encode(task[2].strip() + "\n")
            + self.tokenizer.encode("BACH:\n")
        )
        self.assertEqual(raw_count, len(full))
        self.assertTrue(budget["prompt_truncated"])
        self.assertEqual(len(ids), budget["prompt_budget"])
        self.assertLessEqual(len(ids) + budget["max_new_tokens"], 64)
        self.assertEqual(budget["max_new_tokens"], 8)
        head = max(1, int(budget["prompt_budget"] * 0.35))
        expected = full[:head] + full[-(budget["prompt_budget"] - head):]
        self.assertEqual(ids, expected)

    def test_truncation_budget_of_one_returns_exactly_one_token(self):
        from treinar_conversas import truncate_prompt_ids
        self.assertEqual(truncate_prompt_ids([10, 20, 30], 1), [10])

    def test_truncation_budget_of_two_returns_exactly_two_tokens(self):
        from treinar_conversas import truncate_prompt_ids
        self.assertEqual(truncate_prompt_ids([10, 20, 30, 40], 2), [10, 40])

    def test_20_task_evaluator_matches_sft_segments_eos_and_runtime_budget(self):
        task = (
            "new-memory-test",
            "continuity",
            "pergunta " * 80,
            ["memoria"],
            [("user", "x" * 80), ("assistant", "y" * 80)],
        )
        ids, budget, raw_count = prompt_ids_with_budget(task, self.tokenizer, 64, 48)
        full = (
            self.tokenizer.encode("Usuário:\n")
            + self.tokenizer.encode("x" * 80 + "\n")
            + self.tokenizer.encode("BACH:\n")
            + self.tokenizer.encode("y" * 80 + "\n")
            + [self.tokenizer.eos_token_id]
            + self.tokenizer.encode("Usuário:\n")
            + self.tokenizer.encode(task[2].strip() + "\n")
            + self.tokenizer.encode("BACH:\n")
        )
        self.assertEqual(raw_count, len(full))
        self.assertEqual(ids, prompt_ids(task, self.tokenizer, 64, 48))
        self.assertTrue(budget["prompt_truncated"])
        self.assertEqual(len(ids) + budget["max_new_tokens"], 64)
        self.assertEqual(budget["max_new_tokens"], 8)


if __name__ == "__main__":
    unittest.main()
