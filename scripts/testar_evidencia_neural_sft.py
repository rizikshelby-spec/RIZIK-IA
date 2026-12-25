import hashlib
import json
import tempfile
import unittest
from pathlib import Path

from scripts.validar_evidencia_neural_sft import validate


def sha(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


class NeuralUpdateEvidenceTests(unittest.TestCase):
    def _candidate(self, root: Path, *, updated=True, improved=True, steps=15):
        root.mkdir(parents=True, exist_ok=True)
        checkpoint = root / "bach_core.pt"
        tokenizer = root / "tokenizer.json"
        manifest_path = root / "manifest.json"
        integrity_path = root / "integrity.json"
        checkpoint.write_bytes(b"candidate-checkpoint-weights")
        tokenizer.write_bytes(b"candidate-byte-bpe-tokenizer")
        base_checkpoint_sha = "a" * 64
        base_tokenizer_sha = "b" * 64
        dataset_sha = "c" * 64
        source_sha = "d" * 64
        update = {
            "schema_version": 1,
            "status": "weights_updated_validation_improved" if updated and improved else "neural_update_not_proven",
            "weights_updated": updated,
            "learning_signal_verified": bool(updated and improved),
            "optimizer_steps": steps,
            "base_checkpoint_sha256": base_checkpoint_sha,
            "base_tokenizer_sha256": base_tokenizer_sha,
            "checkpoint_sha256": sha(checkpoint),
            "tokenizer_sha256": sha(tokenizer),
            "base_state_dict_sha256": "e" * 64,
            "initial_state_dict_sha256": "e" * 64,
            "candidate_state_dict_sha256": "f" * 64 if updated else "e" * 64,
            "parameters_total": 100,
            "parameters_changed": 8 if updated else 0,
            "parameters_changed_fraction": 0.08 if updated else 0.0,
            "tensors_changed": 3 if updated else 0,
            "parameter_delta_l2": 0.125 if updated else 0.0,
            "validation_improved": improved,
            "base_validation_loss": 2.4,
            "candidate_validation_loss": 2.1 if improved else 2.4,
        }
        manifest = {
            "dataset_sha256": dataset_sha,
            "source_manifest_sha256": source_sha,
            "neural_update": update,
        }
        manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        integrity = {
            "checkpoint_sha256": sha(checkpoint),
            "tokenizer_sha256": sha(tokenizer),
            "manifest_sha256": sha(manifest_path),
            "base_checkpoint_sha256": base_checkpoint_sha,
            "base_tokenizer_sha256": base_tokenizer_sha,
            "training_dataset_sha256": dataset_sha,
            "source_manifest_sha256": source_sha,
            "neural_update": update,
        }
        integrity_path.write_text(json.dumps(integrity, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        return checkpoint, tokenizer, manifest_path, integrity_path

    def test_accepts_changed_weights_with_improved_validation_and_exact_hashes(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp) / "candidate"
            self._candidate(root)
            result = validate(root)
            self.assertEqual(result["status"], "neural_update_verified_pending_independent_generalization")
            self.assertEqual(result["optimizer_steps"], 15)
            self.assertEqual(result["parameters_changed"], 8)
            self.assertFalse(result["generalization_approved"])
            self.assertFalse(result["publication_approved"])

    def test_blocks_unchanged_weights_even_when_checkpoint_was_saved(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp) / "candidate"
            self._candidate(root, updated=False)
            with self.assertRaisesRegex(ValueError, "contagem de parâmetros alterados"):
                validate(root)

    def test_blocks_no_optimizer_steps(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp) / "candidate"
            self._candidate(root, steps=0)
            with self.assertRaisesRegex(ValueError, "passo real do otimizador"):
                validate(root)

    def test_blocks_without_validation_improvement(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp) / "candidate"
            self._candidate(root, improved=False)
            with self.assertRaisesRegex(ValueError, "loss de validação não melhorou"):
                validate(root)

    def test_blocks_base_state_hash_mismatch(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp) / "candidate"
            _, _, manifest_path, integrity_path = self._candidate(root)
            manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
            manifest["neural_update"]["base_state_dict_sha256"] = "0" * 64
            manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + chr(10), encoding="utf-8")
            integrity = json.loads(integrity_path.read_text(encoding="utf-8"))
            integrity["manifest_sha256"] = sha(manifest_path)
            integrity["neural_update"] = manifest["neural_update"]
            integrity_path.write_text(json.dumps(integrity, ensure_ascii=False, indent=2) + chr(10), encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "state_dict inicial diverge"):
                validate(root)

    def test_blocks_checkpoint_hash_mismatch(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp) / "candidate"
            checkpoint, _, _, _ = self._candidate(root)
            checkpoint.write_bytes(b"tampered-checkpoint")
            with self.assertRaisesRegex(ValueError, "checkpoint não corresponde"):
                validate(root)

    def test_blocks_tampered_onnx_when_integrity_records_its_hash(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp) / "candidate"
            checkpoint, tokenizer, manifest, integrity_path = self._candidate(root)
            onnx = root / "bach_core.onnx"
            onnx.write_bytes(b"validated-onnx")
            integrity = json.loads(integrity_path.read_text(encoding="utf-8"))
            integrity["onnx_sha256"] = sha(onnx)
            integrity_path.write_text(json.dumps(integrity, indent=2) + chr(10), encoding="utf-8")
            onnx.write_bytes(b"tampered-onnx")
            with self.assertRaisesRegex(ValueError, "ONNX diverge"):
                validate(root)

    def test_blocks_manifest_hash_mismatch(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp) / "candidate"
            _, _, manifest, _ = self._candidate(root)
            manifest.write_text(manifest.read_text(encoding="utf-8") + " ", encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "manifesto não corresponde"):
                validate(root)


if __name__ == "__main__":
    unittest.main()
