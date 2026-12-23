#!/usr/bin/env python3
"""Regressão da cobertura do último token nas janelas next-token."""
from __future__ import annotations

import unittest
from unittest.mock import patch

import torch

from motor_generativo import batches, evaluation_starts


class TestCoberturaUltimoToken(unittest.TestCase):
    def test_batch_pode_usar_ultimo_token_como_alvo(self):
        data = torch.arange(12, dtype=torch.long)
        context = 4
        last_start = len(data) - context - 1
        with patch("motor_generativo.torch.randint", return_value=torch.tensor([last_start])):
            x, y = batches(data, batch=1, context=context, device="cpu")
        self.assertEqual(x.tolist(), [[7, 8, 9, 10]])
        self.assertEqual(y.tolist(), [[8, 9, 10, 11]])
        self.assertEqual(int(y[0, -1]), int(data[-1]))

    def test_avaliacao_inclui_janela_alinhada_ao_fim(self):
        data_length, context = 100, 10
        starts = evaluation_starts(data_length, context, max_batches=64)
        self.assertEqual(starts[-1], data_length - context - 1)

    def test_avaliacao_limitada_preserva_janela_final(self):
        starts = evaluation_starts(100, 10, max_batches=3)
        self.assertEqual(len(starts), 3)
        self.assertEqual(starts[-1], 89)


if __name__ == "__main__":
    unittest.main()
