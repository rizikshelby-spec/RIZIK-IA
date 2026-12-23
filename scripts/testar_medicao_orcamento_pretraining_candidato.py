import json
import tempfile
import unittest
from pathlib import Path

from scripts.medir_orcamento_pretraining_candidato import measure_candidate


class MeasureCandidateTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        (self.root / "train.txt").write_text(
            ("Este é um texto de treino em português brasileiro. " * 40).strip(),
            encoding="utf-8",
        )
        (self.root / "validation.txt").write_text(
            ("Texto reservado de validação em português. " * 15).strip(),
            encoding="utf-8",
        )
        (self.root / "test.txt").write_text(
            ("Texto reservado de teste em português. " * 15).strip(),
            encoding="utf-8",
        )
        import hashlib
        docs = []
        for name, split in (
            ("train.txt", "train"),
            ("validation.txt", "validation"),
            ("test.txt", "test"),
        ):
            raw = (self.root / name).read_bytes()
            docs.append({
                "path": name,
                "source_id": name,
                "split": split,
                "sha256": hashlib.sha256(raw).hexdigest(),
            })
        (self.root / "fontes.json").write_text(
            json.dumps({"schema_version": 1, "documents": docs}),
            encoding="utf-8",
        )

    def tearDown(self):
        self.temp.cleanup()

    def test_measure_uses_train_only_tokenizer_and_keeps_eos_counts(self):
        report = measure_candidate(
            self.root,
            vocab_size=300,
            target_parameters=1000,
        )
        self.assertEqual(report["status"], "measured_pretraining_candidate")
        self.assertGreater(report["splits"]["train"]["tokens_including_eos"], 0)
        self.assertGreater(report["splits"]["validation"]["tokens_including_eos"], 0)
        self.assertGreater(report["splits"]["test"]["tokens_including_eos"], 0)
        self.assertEqual(report["splits"]["train"]["documents"], 1)
        self.assertFalse(report["training_started"])
        self.assertFalse(report["weights_modified"])

    def test_manifest_hash_mismatch_is_rejected(self):
        manifest_path = self.root / "fontes.json"
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        manifest["documents"][0]["sha256"] = "0" * 64
        manifest_path.write_text(json.dumps(manifest), encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "SHA-256 divergente"):
            measure_candidate(self.root, vocab_size=300, target_parameters=1000)


if __name__ == "__main__":
    unittest.main()
