#!/usr/bin/env python3
from __future__ import annotations

import hashlib
import json
import tempfile
import unittest
from pathlib import Path

import torch

from scripts.avaliar_holdout_eos import (
    evaluate_records,
    load_holdout_records,
)


class FakeTokenizer:
    eos_token_id = 9
    format_type = "byte-bpe-v2"

    @staticmethod
    def encode(text, add_eos=False):
        ids = [1, 2, 3, 4]
        return ids + ([9] if add_eos else [])


class FakeModel(torch.nn.Module):
    def __init__(self):
        super().__init__()
        self.anchor = torch.nn.Parameter(torch.zeros(()))

    def forward(self, inputs):
        logits = torch.zeros(
            inputs.shape[0], inputs.shape[1], 10,
            dtype=torch.float32, device=inputs.device,
        )
        logits[..., 9] = 0.25
        return logits, None


class TestHoldoutEOS(unittest.TestCase):
    def make_fixture(self, root: Path, count: int = 30):
        split_manifest = {
            "works": [
                {"ebook_id": "train-work", "split": "train"},
                {"ebook_id": "test-work", "split": "test"},
                {"ebook_id": "validation-work", "split": "validation"},
            ]
        }
        split_path = root / "split.json"
        split_path.write_text(json.dumps(split_manifest), encoding="utf-8")
        dataset_path = root / "holdout.jsonl"
        rows = []
        for index in range(count):
            text = f"Este é um texto curto de avaliação independente número {index:02d}."
            rows.append({
                "text_id": f"text-{index:02d}",
                "source_id": f"source-{index:02d}",
                "work_id": f"work-{index:02d}",
                "text": text,
                "text_sha256": hashlib.sha256(text.encode("utf-8")).hexdigest(),
                "review_status": "approved_for_evaluation",
                "evaluation_permission": True,
                "natural_end_reviewed": True,
                "privacy_reviewed": True,
                "source_url": f"https://example.org/source/{index}",
                "rights_evidence_url": f"https://example.org/rights/{index}",
            })
        dataset_path.write_text(
            "".join(json.dumps(row, ensure_ascii=False) + "\n" for row in rows),
            encoding="utf-8",
        )
        return dataset_path, split_path, rows

    def test_30_obras_e_fontes_independentes_qualificam_holdout(self):
        with tempfile.TemporaryDirectory() as tmp:
            dataset, split, _ = self.make_fixture(Path(tmp), 30)
            records, report = load_holdout_records(dataset, split)
            self.assertEqual(len(records), 30)
            self.assertEqual(report["unique_sources"], 30)
            self.assertEqual(report["unique_works"], 30)
            self.assertTrue(report["independent_holdout_qualified"])
            self.assertEqual(report["status"], "eligible_independent_holdout")
            self.assertTrue(report["decision_thresholds_applicable"])

    def test_menos_de_30_fica_exploratorio_sem_aplicar_limites(self):
        with tempfile.TemporaryDirectory() as tmp:
            dataset, split, _ = self.make_fixture(Path(tmp), 2)
            _, report = load_holdout_records(dataset, split)
            self.assertEqual(report["status"], "exploratory_insufficient_independent_texts")
            self.assertFalse(report["decision_thresholds_applicable"])

    def test_bloqueia_vazamento_de_obra_de_treino_ou_teste(self):
        with tempfile.TemporaryDirectory() as tmp:
            dataset, split, rows = self.make_fixture(Path(tmp), 30)
            rows[0]["work_id"] = "train-work"
            dataset.write_text(
                "".join(json.dumps(row, ensure_ascii=False) + "\n" for row in rows),
                encoding="utf-8",
            )
            with self.assertRaisesRegex(ValueError, "Vazamento"):
                load_holdout_records(dataset, split)

    def test_exige_autorizacao_especifica_de_avaliacao(self):
        with tempfile.TemporaryDirectory() as tmp:
            dataset, split, rows = self.make_fixture(Path(tmp), 30)
            rows[0]["evaluation_permission"] = False
            dataset.write_text(
                "".join(json.dumps(row, ensure_ascii=False) + "\n" for row in rows),
                encoding="utf-8",
            )
            with self.assertRaisesRegex(ValueError, "evaluation_permission"):
                load_holdout_records(dataset, split)

    def test_calcula_um_eos_por_texto_e_restaura_modo_do_modelo(self):
        records = [{
            "text_id": "text-1",
            "source_id": "source-1",
            "work_id": "work-1",
            "text": "Texto de teste independente com final natural.",
        }]
        model = FakeModel()
        model.train()
        metrics = evaluate_records(
            model, FakeTokenizer(), records, context=8, device="cpu"
        )
        self.assertEqual(metrics["eos_target_count"], 1)
        self.assertEqual(metrics["non_eos_target_count"], 3)
        self.assertGreater(metrics["eos_cross_entropy"], 0)
        self.assertIsNotNone(metrics["mean_eos_probability_on_non_eos_targets"])
        self.assertTrue(model.training)


if __name__ == "__main__":
    unittest.main()
