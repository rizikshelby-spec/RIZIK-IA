import hashlib
import json
import tempfile
import unittest
from pathlib import Path

from tokenizador_bpe import ByteBPETokenizer
from scripts.medir_orcamento_tokens_bach import measure_token_budget


class BACHTokenBudgetTests(unittest.TestCase):
    def make_fixture(self, root: Path):
        data = root / "corpus"
        data.mkdir()
        texts = {
            "train.txt": "  " + ("BACH aprende português brasileiro com texto autorizado. " * 100) + "\\n",
            "validation.txt": "  " + ("Validação independente em português. " * 60) + "\\n",
            "test.txt": "  " + ("Teste independente, sem contaminação. " * 60) + "\\n",
        }
        splits = {"train.txt": "train", "validation.txt": "validation", "test.txt": "test"}
        for name, text in texts.items():
            (data / name).write_text(text, encoding="utf-8")
        tokenizer = ByteBPETokenizer.train([texts["train.txt"].strip()], vocab_size=300)
        tokenizer_path = root / "tokenizer.json"
        tokenizer.save(tokenizer_path)
        documents = [
            {
                "path": name,
                "source_id": "TEST-SOURCE",
                "split": splits[name],
                "sha256": hashlib.sha256(texts[name].encode("utf-8")).hexdigest(),
            }
            for name in texts
        ]
        source_manifest = {"schema_version": 1, "documents": documents}
        manifest_path = data / "fontes.json"
        manifest_path.write_text(json.dumps(source_manifest), encoding="utf-8")
        base = {
            "architecture": "BACHGPT-byte-bpe-decoder-v2",
            "parameters": 100,
            "context": 16,
            "vocab_size": tokenizer.vocab_size,
            "tokenizer_sha256": hashlib.sha256(tokenizer_path.read_bytes()).hexdigest(),
            "split_manifest_sha256": hashlib.sha256(manifest_path.read_bytes()).hexdigest(),
            "train_documents": 1,
            "validation_documents": 1,
            "test_documents": 1,
            "train_bytes": len(texts["train.txt"].strip().encode("utf-8")),
            "validation_bytes": len(texts["validation.txt"].strip().encode("utf-8")),
            "test_bytes": len(texts["test.txt"].strip().encode("utf-8")),
            "train_document_paths": ["/tmp/train.txt"],
            "validation_document_paths": ["/tmp/validation.txt"],
            "test_document_paths": ["/tmp/test.txt"],
        }
        base_path = root / "base-manifest.json"
        base_path.write_text(json.dumps(base), encoding="utf-8")
        return data, tokenizer_path, base_path, tokenizer, texts

    def test_exact_tokens_and_exposure_metrics_are_measured_without_training(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            data, tokenizer_path, base_path, tokenizer, texts = self.make_fixture(root)
            output = root / "token-budget.json"
            report = measure_token_budget(
                data, tokenizer_path, base_path, output,
                pretraining_run_id=123, optimizer_steps=10, batch_size=2, context=16,
            )
            expected_train = len(tokenizer.encode(texts["train.txt"].strip(), add_eos=True))
            expected_val = len(tokenizer.encode(texts["validation.txt"].strip(), add_eos=True))
            expected_test = len(tokenizer.encode(texts["test.txt"].strip(), add_eos=True))
            self.assertEqual(report["split_tokens_including_eos"]["train"], expected_train)
            self.assertEqual(report["split_tokens_including_eos"]["validation"], expected_val)
            self.assertEqual(report["split_tokens_including_eos"]["test"], expected_test)
            self.assertEqual(report["train_tokens_per_parameter"], round(expected_train / 100, 8))
            self.assertEqual(report["split_bytes"]["train"], base_bytes := len(texts["train.txt"].strip().encode("utf-8")))
            self.assertEqual(report["split_bytes"]["validation"], len(texts["validation.txt"].strip().encode("utf-8")))
            self.assertEqual(report["split_bytes"]["test"], len(texts["test.txt"].strip().encode("utf-8")))
            self.assertNotEqual(report["source_file_bytes"]["train"], base_bytes)
            self.assertEqual(report["nominal_training_token_exposures"], 320)
            self.assertFalse(report["weights_modified"])
            self.assertFalse(report["training_started"])
            self.assertTrue(output.is_file())

    def test_vectorized_bpe_counter_matches_original_on_overlap_and_portuguese(self):
        from scripts.medir_orcamento_tokens_bach import count_bpe_tokens_fast

        samples = [
            "aaaaaaa",
            "abababababababa",
            "BACH é uma IA própria. Ação, coração, informação! 😎🚀",
            "aaabaaaabaaa ação coração inteligência " * 4,
            "aaaaabbbbbbaaa abcabcabcabc " * 5,
        ]
        tokenizer = ByteBPETokenizer.train(samples * 3, vocab_size=420, min_frequency=2)
        for text in samples:
            with self.subTest(text=text[:24]):
                expected = len(tokenizer.encode(text, add_eos=True))
                actual = count_bpe_tokens_fast(text, tokenizer)
                self.assertEqual(actual, expected)

    def test_hash_mismatch_blocks_measurement(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            data, tokenizer_path, base_path, _, _ = self.make_fixture(root)
            (data / "train.txt").write_text("altered after approval", encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "SHA-256 divergente"):
                measure_token_budget(
                    data, tokenizer_path, base_path, root / "out.json",
                    pretraining_run_id=123, optimizer_steps=10, batch_size=2, context=16,
                )


if __name__ == "__main__":
    unittest.main()
