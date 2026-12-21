#!/usr/bin/env python3
"""Testes da amostragem deliberada de janelas com EOS."""
from __future__ import annotations

import unittest
import torch

from motor_generativo import batches


class TestAmostragemEOS(unittest.TestCase):
    def test_fraction_reserva_janelas_com_eos_no_alvo(self):
        data = torch.tensor([1, 2, 3, 4, 5, 6, 7, 8, 9, 99], dtype=torch.long)
        torch.manual_seed(17)
        _, targets = batches(
            data, batch=8, context=4, device="cpu",
            eos_token_id=99, eos_fraction=0.25,
        )
        eos_windows = int(targets.eq(99).any(dim=1).sum().item())
        self.assertGreaterEqual(eos_windows, 2)

    def test_registra_sorteios_e_janelas_unicas_realmente_usadas(self):
        data = torch.tensor([1, 2, 3, 4, 5, 6, 7, 8, 9, 99], dtype=torch.long)
        tracker = {"eos_reserved_window_draws": 0, "eos_reserved_unique_starts": set()}
        torch.manual_seed(23)
        batches(
            data, batch=8, context=4, device="cpu",
            eos_token_id=99, eos_fraction=0.5,
            sampling_tracker=tracker,
        )
        self.assertEqual(tracker["eos_reserved_window_draws"], 4)
        self.assertEqual(tracker["eos_reserved_unique_starts"], {5})

    def test_fraction_zero_preserva_caminho_uniforme(self):
        data = torch.arange(20, dtype=torch.long)
        x, y = batches(data, batch=3, context=5, device="cpu")
        self.assertEqual(tuple(x.shape), (3, 5))
        self.assertEqual(tuple(y.shape), (3, 5))

    def test_fraction_positiva_exige_token_eos(self):
        data = torch.arange(20, dtype=torch.long)
        with self.assertRaisesRegex(ValueError, "eos_token_id"):
            batches(data, 2, 5, "cpu", eos_fraction=0.2)

    def test_fraction_positiva_exige_eos_alcancavel(self):
        data = torch.arange(20, dtype=torch.long)
        with self.assertRaisesRegex(ValueError, "Nenhuma janela"):
            batches(data, 2, 5, "cpu", eos_token_id=99, eos_fraction=0.2)

    def test_fraction_invalida_e_rejeitada(self):
        data = torch.arange(20, dtype=torch.long)
        with self.assertRaisesRegex(ValueError, "entre 0 e 1"):
            batches(data, 2, 5, "cpu", eos_token_id=19, eos_fraction=1.1)


if __name__ == "__main__":
    unittest.main()
