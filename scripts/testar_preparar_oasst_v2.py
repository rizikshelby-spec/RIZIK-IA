import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from scripts.importar_oasst_ptbr import make_source_manifest
from scripts.preparar_oasst_v2 import prepare


def fixture_rows(count=60):
    rows = []
    for index in range(count):
        source_id = (
            "OPENASSISTANT-OASST1-PTBR"
            if index % 2 == 0
            else "OPENASSISTANT-OASST2-PTBR"
        )
        topic = "Python e programação" if index % 2 == 0 else "matemática e porcentagem"
        rows.append({
            "messages": [
                {"role": "user", "content": f"Pergunta {index}: explique {topic}. " + ("Contexto adicional. " * 24)},
                {"role": "assistant", "content": f"Resposta {index}: aqui está uma explicação de {topic}. " + ("Detalhe explicativo. " * 24)}
            ],
            "source_id": source_id,
            "source_record_ids": [f"record-{index}-u", f"record-{index}-a"],
            "category": "programacao" if index % 2 == 0 else "matematica",
            "families": {
                "origin": f"tree-{source_id}-{index // 3}",
                "authorship": f"tree-{source_id}-{index // 3}",
                "task": f"task-{source_id}-{index // 3}",
                "structure": f"path-{source_id}-{index // 3}"
            }
        })
    return rows


class PrepareOASSTV2Tests(unittest.TestCase):
    def test_cli_resolves_project_modules_when_run_as_script(self):
        script = Path(__file__).resolve().with_name("preparar_oasst_v2.py")
        with tempfile.TemporaryDirectory() as cwd:
            result = subprocess.run(
                [sys.executable, str(script), "--help"],
                cwd=cwd,
                capture_output=True,
                text=True,
                check=False,
            )
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("--candidate-dir", result.stdout)

    def test_split_is_disjoint_and_only_train_enters_base_and_sft(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            candidate = root / "candidate"
            candidate.mkdir()
            (candidate / "fontes.json").write_text(
                json.dumps(make_source_manifest(), ensure_ascii=False),
                encoding="utf-8"
            )
            (candidate / "conversas.jsonl").write_text(
                "".join(json.dumps(row, ensure_ascii=False) + "\n" for row in fixture_rows()),
                encoding="utf-8"
            )

            output = root / "prepared"
            report = prepare(candidate, output, seed=20261221, chunk_conversations=4)

            sft_rows = [
                json.loads(line)
                for line in (output / "sft" / "conversas.jsonl").read_text(encoding="utf-8").splitlines()
            ]
            validation_rows = [
                json.loads(line)
                for line in (output / "holdout" / "validation.jsonl").read_text(encoding="utf-8").splitlines()
            ]
            test_rows = [
                json.loads(line)
                for line in (output / "holdout" / "test.jsonl").read_text(encoding="utf-8").splitlines()
            ]

            train_prompts = {tuple(m["content"] for m in row["messages"] if m["role"] == "user") for row in sft_rows}
            val_prompts = {tuple(m["content"] for m in row["messages"] if m["role"] == "user") for row in validation_rows}
            test_prompts = {tuple(m["content"] for m in row["messages"] if m["role"] == "user") for row in test_rows}
            self.assertTrue(train_prompts.isdisjoint(val_prompts))
            self.assertTrue(train_prompts.isdisjoint(test_prompts))
            self.assertTrue(val_prompts.isdisjoint(test_prompts))
            # Nenhuma família de origem/autoria/tarefa/estrutura pode cruzar splits.
            for field in ("origin", "authorship", "task", "structure"):
                train_family = {row["families"][field] for row in sft_rows}
                val_family = {row["families"][field] for row in validation_rows}
                test_family = {row["families"][field] for row in test_rows}
                self.assertTrue(train_family.isdisjoint(val_family), field)
                self.assertTrue(train_family.isdisjoint(test_family), field)
                self.assertTrue(val_family.isdisjoint(test_family), field)
            self.assertEqual(
                len(sft_rows) + len(validation_rows) + len(test_rows),
                report["input_conversations"]
            )
            self.assertTrue(report["no_external_holdout_in_training"])
            self.assertGreaterEqual(report["pretraining_documents"], 3)
            self.assertGreater(report["pretraining_characters"], 500)
            sft_manifest_hash = __import__("hashlib").sha256(
                (output / "sft" / "fontes.json").read_bytes()
            ).hexdigest()
            self.assertEqual(report["sft_source_manifest_sha256"], sft_manifest_hash)
            original_manifest_hash = __import__("hashlib").sha256(
                (candidate / "fontes.json").read_bytes()
            ).hexdigest()
            self.assertEqual(report["source_manifest_sha256"], original_manifest_hash)
            self.assertEqual(report["status"], "prepared_and_validated")

            corpus_manifest = json.loads(
                (output / "corpus" / "fontes.json").read_text(encoding="utf-8")
            )
            self.assertEqual(len(corpus_manifest["documents"]), report["pretraining_documents"])
            self.assertTrue(all(item["sha256"] for item in corpus_manifest["documents"]))
            family_owners = {}
            for doc_index, item in enumerate(corpus_manifest["documents"]):
                for family_id in item["family_ids"]:
                    self.assertNotIn(
                        family_id,
                        family_owners,
                        "uma mesma árvore não pode aparecer em dois documentos de pré-treino",
                    )
                    family_owners[family_id] = doc_index
            self.assertEqual(
                sum(item["conversations"] for item in corpus_manifest["documents"]),
                len(sft_rows),
                "a contagem do texto de pré-treino deve preservar todas as conversas train",
            )

    def test_rejects_dataset_without_license_approval(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            candidate = root / "candidate"
            candidate.mkdir()
            manifest = make_source_manifest()
            manifest["sources"][0]["training_permission"] = False
            (candidate / "fontes.json").write_text(json.dumps(manifest), encoding="utf-8")
            (candidate / "conversas.jsonl").write_text(
                "".join(json.dumps(row) + "\n" for row in fixture_rows()),
                encoding="utf-8"
            )
            with self.assertRaisesRegex(ValueError, "sem permissão de treino"):
                prepare(candidate, root / "prepared")


if __name__ == "__main__":
    unittest.main()
