import unittest

from scripts.auditar_sft_bach import audit_rows


class FakeTokenizer:
    eos_token_id = 256

    def encode(self, value):
        return list(str(value).encode("utf-8"))


def make_rows(count=60):
    rows = []
    for index in range(count):
        source = "SOURCE-A" if index % 2 == 0 else "SOURCE-B"
        family = f"tree-{source}-{index // 3}"
        rows.append({
            "messages": [
                {"role": "user", "content": f"Pergunta {index}: explique o tema {index % 5}."},
                {"role": "assistant", "content": f"Resposta {index}: explicação original do tema {index % 5}."},
            ],
            "source_id": source,
            "category": ["geral", "ciencia", "programacao"][index % 3],
            "families": {
                "origin": family,
                "authorship": family,
                "task": f"task-{source}-{index // 3}",
                "structure": f"path-{source}-{index // 3}",
            },
        })
    return rows


class SFTAuditTests(unittest.TestCase):
    def test_counts_conversations_turns_sources_categories_and_nested_splits(self):
        report = audit_rows(make_rows(), tokenizer=FakeTokenizer(), context=32, seed=11)
        self.assertEqual(report["input_conversations_after_dedup"], 60)
        self.assertEqual(report["overall"]["assistant_turns"], 60)
        self.assertEqual(report["overall"]["user_turns"], 60)
        self.assertEqual(set(report["overall"]["source_counts"]), {"SOURCE-A", "SOURCE-B"})
        self.assertEqual(len(report["overall"]["category_counts"]), 3)
        self.assertGreater(report["actual_sft_split"]["train"]["conversations"], 0)
        self.assertEqual(report["training_started"], False)

    def test_assistant_only_mask_covers_every_assistant_target_and_eos(self):
        report = audit_rows(make_rows(), tokenizer=FakeTokenizer(), context=32, seed=11)
        train = report["actual_sft_split"]["train"]
        self.assertEqual(train["assistant_mask_coverage"], 1.0)
        self.assertEqual(
            train["assistant_target_tokens"],
            train["assistant_target_tokens_masked"],
        )
        self.assertEqual(train["assistant_eos_targets"], train["assistant_turns"])

    def test_family_isolation_and_role_sequence_are_checked(self):
        report = audit_rows(make_rows(), tokenizer=FakeTokenizer(), context=32, seed=11)
        self.assertTrue(report["checks"]["whole_work_family_isolation"])
        self.assertTrue(report["checks"]["valid_alternating_user_assistant_turns"])
        self.assertTrue(report["checks"]["passed"])

    def test_invalid_role_order_is_reported(self):
        rows = make_rows(60)
        rows[0]["messages"] = [
            {"role": "assistant", "content": "Resposta sem pergunta"}
        ]
        report = audit_rows(rows, tokenizer=FakeTokenizer(), context=32, seed=11)
        self.assertFalse(report["checks"]["valid_alternating_user_assistant_turns"])
        self.assertEqual(len(report["whole_conversation_role_sequence_errors"]), 1)


if __name__ == "__main__":
    unittest.main()
