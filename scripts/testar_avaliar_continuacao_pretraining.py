#!/usr/bin/env python3
from __future__ import annotations

import hashlib
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import torch

from scripts.avaliar_continuacao_pretraining import continuation_samples, prepare_splits


class FakeTokenizer:
    eos_token_id = 9

    @staticmethod
    def decode(ids):
        return " ".join(str(token) for token in ids)


class FakeModel:
    def generate(self, prefix, **kwargs):
        suffix = torch.tensor([[3, 4, 9]], dtype=torch.long, device=prefix.device)
        return torch.cat((prefix, suffix), dim=1)


class TestAvaliacaoContinuacaoPretraining(unittest.TestCase):
    def test_prepare_splits_respects_approved_whole_work_manifest(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            docs = [
                ("a.txt", "A" * 600, "train"),
                ("b.txt", "B" * 620, "train"),
                ("c.txt", "C" * 640, "train"),
                ("d.txt", "D" * 660, "validation"),
                ("e.txt", "E" * 680, "test"),
            ]
            rows = []
            for filename, body, split in docs:
                payload = (body + "\n").encode("utf-8")
                (root / filename).write_bytes(payload)
                rows.append({
                    "path": filename,
                    "split": split,
                    "sha256": hashlib.sha256(payload).hexdigest(),
                })
            (root / "fontes.json").write_text(
                json.dumps({"documents": rows}), encoding="utf-8"
            )
            train, validation, test, corpus_sha = prepare_splits(root, seed=23)
            self.assertEqual(len(train), 3)
            self.assertEqual(len(validation), 1)
            self.assertEqual(len(test), 1)
            self.assertEqual(len(corpus_sha), 64)
            self.assertEqual({Path(path).name for path, _ in validation}, {"d.txt"})
            self.assertEqual({Path(path).name for path, _ in test}, {"e.txt"})

    def test_continuation_samples_uses_heldout_prefix_and_detects_eos(self):
        tokens = torch.arange(1, 2001, dtype=torch.long)
        results = continuation_samples(
            FakeModel(),
            FakeTokenizer(),
            tokens,
            context=32,
            device="cpu",
            max_new_tokens=3,
            seed=101,
        )
        self.assertEqual(len(results), 3)
        self.assertTrue(all(item["eos_reached"] for item in results))
        self.assertTrue(all(item["generated_tokens"] == 3 for item in results))
        self.assertTrue(all(item["human_review_required"] for item in results))
        self.assertEqual(len({item["test_token_position"] for item in results}), 3)


if __name__ == "__main__":
    unittest.main()
