import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch, Mock
import torch


from treinar_conversas import (
    SFT_MIN_TRAIN_ASSISTANT_TOKENS,
    audit_sft_readiness,
    encode_conversation,
    split_conversations,
    select_validation_preview_rows,
    evaluate_masked_loss,
)


def make_row(index, split):
    source = "oasst1" if index % 2 == 0 else "oasst2"
    return {
        "user": f"Pergunta {split} {index}",
        "assistant": f"Resposta explicativa {split} {index}",
        "messages": [
            {"role": "user", "content": f"Pergunta {split} {index}"},
            {"role": "assistant", "content": f"Resposta explicativa {split} {index}"},
        ],
        "source_id": source,
        "category": f"categoria-{index % 5}",
        "families": {
            "origin": f"{split}:origin:{index}",
            "authorship": f"{split}:author:{index}",
            "task": f"{split}:task:{index}",
            "structure": f"{split}:structure:{index}",
        },
    }


def write_frozen_cases(path):
    path.write_text(
        "".join(
            json.dumps({"id": f"pt-{i:03d}", "prompt": f"Prompt congelado único {i}"}) + "\n"
            for i in range(31)
        ),
        encoding="utf-8",
    )


class FakeTokenizer:
    eos_token_id = 2047

    def encode(self, text):
        return [ord(char) % 256 for char in text]


class SFTReadinessRegressionTests(unittest.TestCase):
    def test_validation_uses_same_eos_weight_as_training(self):
        model = Mock()
        model.training = True
        loss = torch.tensor(9.0)
        count = torch.tensor(2.5)
        with patch("treinar_conversas.batch_examples", return_value=("x", "y", "mask")), \
             patch("treinar_conversas.masked_loss_components", return_value=(loss, count)) as objective:
            result = evaluate_masked_loss(
                model, [object()], 1, "cpu", eos_token_id=2047, eos_loss_weight=4.5
            )

        self.assertAlmostEqual(result, 3.6, places=6)
        objective.assert_called_once_with(model, "x", "y", "mask", 2047, 4.5)
        model.train.assert_called_once_with(True)

    def test_validation_restores_training_mode_when_evaluation_raises(self):
        model = Mock()
        model.training = True
        with (
            patch("treinar_conversas.batch_examples", return_value=("x", "y", "mask")),
            patch("treinar_conversas.masked_loss_components", side_effect=RuntimeError("falha simulada")),
        ):
            with self.assertRaisesRegex(RuntimeError, "falha simulada"):
                evaluate_masked_loss(
                    model, [object()], 1, "cpu", eos_token_id=2047, eos_loss_weight=4.5
                )

        model.eval.assert_called_once_with()
        model.train.assert_called_once_with(True)

    def test_validation_previews_skip_repeated_latest_user_prompts(self):
        rows = [
            {"messages": [
                {"role": "user", "content": "Contexto A"},
                {"role": "assistant", "content": "Resposta A"},
                {"role": "user", "content": "  Qual é a capital do Brasil? "},
                {"role": "assistant", "content": "Brasília"},
            ]},
            {"messages": [
                {"role": "user", "content": "Contexto B"},
                {"role": "assistant", "content": "Resposta B"},
                {"role": "user", "content": "qual é a capital do brasil?"},
                {"role": "assistant", "content": "Brasília também"},
            ]},
            {"messages": [
                {"role": "user", "content": "Explique fotossíntese"},
                {"role": "assistant", "content": "Processo das plantas"},
            ]},
        ]
        selected = select_validation_preview_rows(rows, 5)
        self.assertEqual([index for index, _ in selected], [0, 2])

    def test_validation_preview_selection_handles_zero_and_malformed_rows(self):
        rows = [
            None,
            {"messages": [None, {"role": "user", "content": "Pergunta válida"}]},
        ]
        self.assertEqual(select_validation_preview_rows(rows, 0), [])
        selected = select_validation_preview_rows(rows, 1)
        self.assertEqual([index for index, _ in selected], [1])

    def test_historical_scale_is_blocked_before_optimizer(self):
        train = [make_row(i, "train") for i in range(263)]
        validation = [make_row(i, "validation") for i in range(26)]
        test = [make_row(i, "test") for i in range(26)]
        windows = [([0], [0], [1] * 141237)]
        with tempfile.TemporaryDirectory() as td:
            frozen = Path(td) / "casos.jsonl"
            write_frozen_cases(frozen)
            report = audit_sft_readiness(train, validation, test, windows, frozen)

        self.assertEqual(report["status"], "blocked")
        self.assertIn(
            "Conversas internas de treino: 263; mínimo 500.",
            report["blockers"],
        )
        self.assertIn(
            f"Tokens-alvo assistant: 141237; mínimo {SFT_MIN_TRAIN_ASSISTANT_TOKENS}.",
            report["blockers"],
        )
        self.assertFalse(report["training_started"])
        self.assertFalse(report["optimizer_created"])
        self.assertFalse(report["checkpoint_modified"])

    def test_minimum_scale_and_disjoint_families_can_pass(self):
        train = [make_row(i, "train") for i in range(500)]
        validation = [make_row(i, "validation") for i in range(26)]
        test = [make_row(i, "test") for i in range(26)]
        windows = [([0], [0], [1] * 1000) for _ in range(500)]
        with tempfile.TemporaryDirectory() as td:
            frozen = Path(td) / "casos.jsonl"
            write_frozen_cases(frozen)
            report = audit_sft_readiness(train, validation, test, windows, frozen)

        self.assertEqual(report["status"], "passed", report["blockers"])
        self.assertEqual(report["train_assistant_tokens"], 500000)
        self.assertEqual(report["frozen_case_count"], 31)
        self.assertEqual(report["frozen_prompt_collisions"], 0)

    def test_family_overlap_and_frozen_prompt_collision_are_blocked(self):
        train = [make_row(i, "train") for i in range(500)]
        validation = [make_row(i, "validation") for i in range(26)]
        test = [make_row(i, "test") for i in range(26)]
        validation[0]["families"]["authorship"] = train[0]["families"]["authorship"]
        train[0]["messages"][0]["content"] = "Prompt congelado único 0"
        windows = [([0], [0], [1] * 1000) for _ in range(500)]
        with tempfile.TemporaryDirectory() as td:
            frozen = Path(td) / "casos.jsonl"
            write_frozen_cases(frozen)
            report = audit_sft_readiness(train, validation, test, windows, frozen)

        self.assertEqual(report["status"], "blocked")
        self.assertTrue(any("Famílias de proveniência atravessam" in x for x in report["blockers"]))
        self.assertTrue(any("Colisões exatas com prompts" in x for x in report["blockers"]))

    def test_repeated_user_turns_with_different_histories_stay_in_one_split(self):
        rows = [make_row(i, "all") for i in range(80)]
        rows[0]["messages"] = [
            {"role": "user", "content": "Contexto anterior A"},
            {"role": "assistant", "content": "Resposta A"},
            {"role": "user", "content": "Pergunta repetida entre conversas"},
            {"role": "assistant", "content": "Resposta final A"},
        ]
        rows[0]["user"] = "Contexto anterior A\\nPergunta repetida entre conversas"
        rows[1]["messages"] = [
            {"role": "user", "content": "Contexto anterior B"},
            {"role": "assistant", "content": "Resposta B"},
            {"role": "user", "content": "Pergunta repetida entre conversas"},
            {"role": "assistant", "content": "Resposta final B"},
        ]
        rows[1]["user"] = "Contexto anterior B\\nPergunta repetida entre conversas"

        train, validation, test = split_conversations(rows, seed=20261224)
        split_by_origin = {}
        for split_name, partition in (
            ("train", train),
            ("validation", validation),
            ("test", test),
        ):
            for row in partition:
                split_by_origin[row["families"]["origin"]] = split_name

        self.assertEqual(
            split_by_origin[rows[0]["families"]["origin"]],
            split_by_origin[rows[1]["families"]["origin"]],
        )
        self.assertEqual(len(train) + len(validation) + len(test), len(rows))

    def test_assistant_eos_is_trainable_but_user_eos_is_not(self):
        row = {
            "messages": [
                {"role": "user", "content": "Oi"},
                {"role": "assistant", "content": "Olá"},
            ]
        }
        windows = encode_conversation(row, FakeTokenizer(), context=220)
        targets = [token for _, target, mask in windows for token, enabled in zip(target, mask) if enabled]
        self.assertIn(2047, targets)
        self.assertEqual(targets.count(2047), 1)


if __name__ == "__main__":
    unittest.main()
