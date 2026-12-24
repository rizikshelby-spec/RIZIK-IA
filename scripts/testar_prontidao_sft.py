import hashlib
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from scripts.validar_prontidao_sft import (
    OLD_FAILED_BASE_CHECKPOINT_SHA256,
    OLD_FAILED_SFT_DATASET_SHA256,
    check_sft_readiness,
    sha256_file,
)


class FakeTokenizer:
    eos_token_id = 999

    def encode(self, text):
        return list(text.encode("utf-8"))


class SFTReadinessTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.dataset = self.root / "conversas.jsonl"
        self.sources = self.root / "fontes.json"
        self.preparation = self.root / "preparacao.json"
        self.checkpoint = self.root / "bach_core.pt"
        self.base_manifest = self.root / "base_manifest.json"
        self.base_sources = self.root / "base_fontes.json"
        self.cases = self.root / "casos.jsonl"
        self.rows = [
            {
                "source_id": "S1" if index % 2 == 0 else "S2",
                "category": f"categoria-{index}",
                "user": f"Pergunta de treinamento {index}?",
                "assistant": f"Resposta humana detalhada número {index}.",
                "families": {
                    "origin": f"origem-{index}",
                    "authorship": f"autoria-{index}",
                    "task": f"tarefa-{index}",
                    "structure": f"estrutura-{index}",
                },
                "messages": [
                    {"role": "user", "content": f"Pergunta de treinamento {index}?"},
                    {"role": "assistant", "content": f"Resposta humana detalhada número {index}."},
                ],
            }
            for index in range(5)
        ]
        self.dataset.write_text(
            "".join(json.dumps(row, ensure_ascii=False) + "\n" for row in self.rows),
            encoding="utf-8",
        )
        self.sources.write_text(json.dumps({
            "schema_version": 1,
            "sources": [
                {"id": "S1", "license": "Apache-2.0", "training_permission": True},
                {"id": "S2", "license": "Apache-2.0", "training_permission": True},
            ],
        }, ensure_ascii=False), encoding="utf-8")
        self.base_sources.write_text(json.dumps({
            "sources": [{"id": "BASE", "training_permission": True}]
        }), encoding="utf-8")
        self.checkpoint.write_bytes(b"new-base-checkpoint")
        self.base_manifest.write_text(json.dumps({
            "architecture": "BACHGPT-byte-bpe-decoder-v2",
            "tokenizer_type": "byte-bpe-v2",
            "context": 220,
            "parameters": 100,
            "train_tokens": 2100,
            "train_tokens_per_parameter": 21.0,
            "minimum_train_scale_gate_passed": True,
            "corpus_sha256": "a" * 64,
        }), encoding="utf-8")
        prep = {
            "status": "prepared_and_validated",
            "no_external_holdout_in_training": True,
            "sft_dataset_sha256": sha256_file(self.dataset),
            "source_manifest_sha256": "original-candidate-manifest-hash",
            "sft_source_manifest_sha256": sha256_file(self.sources),
            "pretrain_and_sft_train_partition": 5,
            "external_validation_holdout": 25,
            "external_test_holdout": 25,
            "categories_train": {f"categoria-{i}": 1 for i in range(5)},
        }
        self.preparation.write_text(json.dumps(prep), encoding="utf-8")
        self.cases.write_text(
            json.dumps({"id": "holdout-1", "prompt": "Pergunta que não está no treino"}) + "\n",
            encoding="utf-8",
        )
        self.tokenizer = FakeTokenizer()

    def evaluate(self, minimum_assistant_tokens=1):
        return check_sft_readiness(
            self.dataset, self.sources, self.preparation, self.tokenizer,
            self.checkpoint, self.base_manifest, self.cases,
            base_sources_path=self.base_sources,
            minimum_conversations=3,
            minimum_assistant_tokens=minimum_assistant_tokens,
            minimum_categories=3,
        )

    def test_new_data_with_scale_permissions_and_isolated_holdout_passes_preflight(self):
        result = self.evaluate()
        self.assertTrue(result["passed"], result["reasons"])
        self.assertGreater(result["assistant_target_tokens"], 0)
        self.assertEqual(result["sft_internal_train_conversations"], 3)
        self.assertEqual(result["sft_split_seed"], 20261223)
        self.assertFalse(result["quality_approval"])
        self.assertFalse(result["publication_approval"])

    def test_old_failed_base_checkpoint_is_blocked(self):
        original = sha256_file
        def fake_hash(path):
            if Path(path) == self.checkpoint:
                return OLD_FAILED_BASE_CHECKPOINT_SHA256
            return original(path)
        with patch("scripts.validar_prontidao_sft.sha256_file", side_effect=fake_hash):
            result = self.evaluate()
        self.assertFalse(result["passed"])
        self.assertTrue(any("base do SFT reprovado" in reason for reason in result["reasons"]))

    def test_old_failed_sft_dataset_hash_is_blocked(self):
        original = sha256_file
        def fake_hash(path):
            if Path(path) == self.dataset:
                return OLD_FAILED_SFT_DATASET_SHA256
            return original(path)
        with patch("scripts.validar_prontidao_sft.sha256_file", side_effect=fake_hash):
            result = self.evaluate()
        self.assertFalse(result["passed"])
        self.assertTrue(any("Dataset idêntico ao SFT reprovado" in reason for reason in result["reasons"]))

    def test_insufficient_supervised_tokens_are_blocked(self):
        result = self.evaluate(minimum_assistant_tokens=100_000)
        self.assertFalse(result["passed"])
        self.assertTrue(any("Tokens supervisionados insuficientes" in reason for reason in result["reasons"]))

    def test_missing_pretraining_scale_gate_is_blocked(self):
        manifest = json.loads(self.base_manifest.read_text(encoding="utf-8"))
        manifest["minimum_train_scale_gate_passed"] = False
        self.base_manifest.write_text(json.dumps(manifest), encoding="utf-8")
        result = self.evaluate()
        self.assertFalse(result["passed"])
        self.assertTrue(any("gate de escala" in reason for reason in result["reasons"]))

    def test_evaluation_prompt_leak_is_blocked(self):
        cases = {"id": "holdout-1", "prompt": "Pergunta de treinamento 0?"}
        self.cases.write_text(json.dumps(cases) + "\n", encoding="utf-8")
        result = self.evaluate()
        self.assertFalse(result["passed"])
        self.assertTrue(any("Holdout contaminado" in reason for reason in result["reasons"]))

    def test_revoked_training_source_is_blocked(self):
        sources = json.loads(self.sources.read_text(encoding="utf-8"))
        sources["sources"][0]["training_permission"] = False
        self.sources.write_text(json.dumps(sources), encoding="utf-8")
        prep = json.loads(self.preparation.read_text(encoding="utf-8"))
        prep["sft_source_manifest_sha256"] = sha256_file(self.sources)
        self.preparation.write_text(json.dumps(prep), encoding="utf-8")
        result = self.evaluate()
        self.assertFalse(result["passed"])
        self.assertTrue(any("Fonte sem permissão" in reason for reason in result["reasons"]))


if __name__ == "__main__":
    unittest.main()
