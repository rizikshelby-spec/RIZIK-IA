#!/usr/bin/env python3
"""Regressões para diversidade das janelas EOS e loss separada por classe."""
from __future__ import annotations

import unittest
import torch

from motor_generativo import eos_window_coverage, evaluate_eos_loss, BACHGPT


class TestMetricasEOS(unittest.TestCase):
    def test_conta_janelas_distintas_por_posicao_de_eos(self):
        # EOS em 10 e 30, contexto 4: starts 6..9 e 26..29.
        data = torch.tensor([1,2,3,4,5,6,7,8,9,10,99,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,99,31,32,33,34,35])
        result = eos_window_coverage(data, 99, 4)
        self.assertEqual(result["eos_token_count"], 2)
        self.assertEqual(result["unique_valid_eos_window_starts"], 8)
        self.assertEqual(result["eos_window_start_positions"], [6,7,8,9,26,27,28,29])

    def test_loss_separada_reporta_contagens(self):
        torch.manual_seed(9)
        model = BACHGPT(vocab_size=12, context=8, width=16, layers=1, heads=2, dropout=0)
        data = torch.tensor(([1,2,3,11,4,5,6,7,8,9,11,2,3,4,5,6,7,8,9,10] * 4), dtype=torch.long)
        metrics = evaluate_eos_loss(model, data, 8, "cpu", 11, max_batches=8)
        self.assertGreater(metrics["eos_target_count_evaluated"], 0)
        self.assertGreater(metrics["non_eos_target_count_evaluated"], 0)
        self.assertIsNotNone(metrics["eos_cross_entropy"])
        self.assertIsNotNone(metrics["non_eos_cross_entropy"])\n        self.assertIsNotNone(metrics["mean_eos_probability_on_eos_targets"])\n        self.assertIsNotNone(metrics["mean_eos_probability_on_non_eos_targets"])\n        self.assertGreaterEqual(metrics["mean_eos_probability_on_non_eos_targets"], 0.0)\n        self.assertLessEqual(metrics["mean_eos_probability_on_non_eos_targets"], 1.0)


if __name__ == "__main__":
    unittest.main()
