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
        self.assertEqual(tracker["window_draws"], 8)
        self.assertIn(5, tracker["eos_hit_unique_starts"])
        self.assertGreaterEqual(tracker["eos_hit_window_draws"], 4)
        self.assertTrue(tracker["eos_hit_unique_starts"].issubset(tracker["unique_window_starts"]))

    def test_amostragem_uniforme_conta_eos_sorteado_e_ignora_janela_nao_usada(self):
        data = torch.tensor([1, 2, 3, 4, 5, 6, 7, 8, 9, 99], dtype=torch.long)
        tracker = {}
        real_randint = torch.randint

        def fake_randint(low, high, size):
            self.assertEqual((low, high), (0, 6))
            self.assertEqual(tuple(size), (3,))
            return torch.tensor([0, 5, 5], dtype=torch.long)

        torch.randint = fake_randint
        try:
            batches(
                data, batch=3, context=4, device="cpu",
                eos_token_id=99, eos_fraction=0.0,
                sampling_tracker=tracker,
            )
        finally:
            torch.randint = real_randint
        self.assertEqual(tracker["window_draws"], 3)
        self.assertEqual(tracker["unique_window_starts"], {0, 5})
        self.assertEqual(tracker["eos_hit_unique_starts"], {5})
        self.assertEqual(tracker["eos_hit_window_draws"], 2)
        self.assertEqual(tracker.get("eos_reserved_window_draws", 0), 0)

    def test_cobertura_usada_nao_conta_janela_apenas_elegivel(self):
        from motor_generativo import summarize_drawn_eos_windows

        summary = summarize_drawn_eos_windows(
            {
                "window_draws": 3,
                "unique_window_starts": {0, 5},
                "eos_hit_window_draws": 2,
                "eos_hit_unique_starts": {5},
            },
            eligible_eos_windows=4,
        )
        self.assertEqual(summary["sampled_unique_window_starts_actual"], 2)
        self.assertEqual(summary["sampled_unique_eos_window_starts_actual"], 1)
        self.assertEqual(summary["sampled_repeated_window_draws_actual"], 1)
        self.assertEqual(summary["eos_unique_windows_actually_used_coverage"], 0.25)
        self.assertTrue(summary["eos_sampling_counts_draws_not_eligibility"])
        self.assertIsNone(summarize_drawn_eos_windows(
            {"window_draws": 0, "unique_window_starts": set(), "eos_hit_window_draws": 0, "eos_hit_unique_starts": set()},
            0,
        )["eos_unique_windows_actually_used_coverage"])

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
