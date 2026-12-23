import hashlib
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from scripts.importar_oasst_ptbr import make_source_manifest
from scripts.preparar_oasst_v2 import build_preference_sft_examples, prepare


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
            report = prepare(candidate, output, seed=20261221, chunk_conversations=4, minimum_external_holdout=1)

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
            self.assertEqual(report["pretraining_documents"], 0)
            self.assertEqual(report["pretraining_status"], "blocked_same_oasst_source_reserved_for_sft_only")
            self.assertEqual(report["preference_data"]["preference_examples_added"], 0)
            self.assertEqual(report["status"], "prepared_and_validated")
            self.assertFalse((output / "corpus").exists())

    def test_dominant_author_component_blocks_before_writing_sft(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            candidate = root / "candidate"
            candidate.mkdir()
            rows = fixture_rows(60)
            for index, row in enumerate(rows):
                row["families"]["authorship"] = (
                    "dominant-author"
                    if index < 57
                    else f"independent-author-{index}"
                )
            (candidate / "fontes.json").write_text(
                json.dumps(make_source_manifest(), ensure_ascii=False),
                encoding="utf-8"
            )
            (candidate / "conversas.jsonl").write_text(
                "".join(json.dumps(row, ensure_ascii=False) + "\n" for row in rows),
                encoding="utf-8"
            )

            output = root / "blocked"
            report = prepare(candidate, output, seed=20261221)

            self.assertEqual(report["status"], "blocked_insufficient_author_holdouts")
            self.assertEqual(report["authorship_diagnostics"]["independent_author_families"], 4)
            self.assertEqual(report["authorship_diagnostics"]["largest_author_family_rows"], 57)
            self.assertEqual(report["authorship_diagnostics"]["maximum_rows_outside_largest_author_family"], 3)
            self.assertFalse(report["sft_ready"])
            self.assertFalse(report["training_started"])
            self.assertFalse((output / "sft").exists())
            self.assertTrue((output / "preparacao.json").is_file())

    def test_insufficient_realized_external_holdouts_block_without_creating_sft(self):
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

            output = root / "blocked"
            report = prepare(candidate, output, seed=20261221, chunk_conversations=4)

            self.assertEqual(report["status"], "blocked_insufficient_realized_holdouts")
            self.assertFalse(report["sft_ready"])
            self.assertFalse(report["training_started"])
            self.assertFalse(report["quality_approval"])
            self.assertFalse(report["publication_approval"])
            self.assertGreaterEqual(report["authorship_diagnostics"]["independent_author_families"], 3)
            self.assertFalse((output / "sft").exists())
            self.assertTrue((output / "preparacao.json").is_file())

    def test_human_rank_zero_preference_adds_only_chosen_answer_and_deduplicates(self):
        with tempfile.TemporaryDirectory() as td:
            candidate=Path(td)/"candidate"
            candidate.mkdir()
            conversations=fixture_rows(30)
            candidate_manifest=make_source_manifest()
            data_path=candidate/"conversas.jsonl"
            manifest_path=candidate/"fontes.json"
            preferences_path=candidate/"preferencias.jsonl"
            data_path.write_text(
                "".join(json.dumps(row,ensure_ascii=False)+"\n" for row in conversations),
                encoding="utf-8"
            )
            manifest_path.write_text(json.dumps(candidate_manifest,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
            existing=conversations[0]["messages"]
            source_id="OPENASSISTANT-OASST1-PTBR"
            family={
                "origin":"openassistant:oasst1:tree:preference-tree",
                "authorship":"openassistant:author-cluster:opaque123",
                "task":"openassistant:oasst1:preference:preference-tree",
                "structure":"openassistant:oasst1:pair:prompt:chosen:rejected"
            }
            pairs=[
                {
                    "prompt":"Pergunta humana nova sobre porcentagem.",
                    "chosen":"Resposta humana escolhida com explicação correta.",
                    "rejected":"Resposta rejeitada não deve entrar no SFT.",
                    "source_id":source_id,
                    "preference_signal":"human_rank",
                    "chosen_value":0,
                    "rejected_value":1,
                    "families":family,
                    "source_record_ids":["oasst1:p1","oasst1:c1","oasst1:r1"]
                },
                {
                    "prompt":existing[0]["content"],
                    "chosen":existing[1]["content"],
                    "rejected":"Resposta duplicada rejeitada.",
                    "source_id":source_id,
                    "preference_signal":"human_rank",
                    "chosen_value":0,
                    "rejected_value":1,
                    "families":{**family,"structure":"openassistant:oasst1:pair:duplicate"},
                    "source_record_ids":["oasst1:p2","oasst1:c2","oasst1:r2"]
                },
                {
                    "prompt":"Pergunta sem rank humano.",
                    "chosen":"Resposta sem preferência humana explícita.",
                    "rejected":"Alternativa.",
                    "source_id":source_id,
                    "preference_signal":"human_quality",
                    "chosen_value":0.9,
                    "rejected_value":0.2,
                    "families":family,
                    "source_record_ids":["oasst1:p3","oasst1:c3","oasst1:r3"]
                }
            ]
            preferences_path.write_text(
                "".join(json.dumps(pair,ensure_ascii=False)+"\n" for pair in pairs),
                encoding="utf-8"
            )
            report={
                "training_permission":True,
                "commercial_use_allowed":True,
                "conversations_sha256":hashlib.sha256(data_path.read_bytes()).hexdigest(),
                "preferences_sha256":hashlib.sha256(preferences_path.read_bytes()).hexdigest(),
                "source_manifest_sha256":hashlib.sha256(manifest_path.read_bytes()).hexdigest()
            }
            (candidate/"relatorio_importacao.json").write_text(json.dumps(report),encoding="utf-8")
            rows,stats=build_preference_sft_examples(
                candidate,candidate_manifest["sources"],
                [{"messages":existing}]
            )
            self.assertEqual(len(rows),1)
            self.assertEqual(rows[0]["messages"][1]["content"],pairs[0]["chosen"])
            self.assertNotIn(pairs[0]["rejected"],json.dumps(rows))
            self.assertEqual(rows[0]["training_signal"],"human_rank_0")
            self.assertEqual(rows[0]["source_record_ids"],["oasst1:p1","oasst1:c1"])
            self.assertNotIn("oasst1:r1",rows[0]["source_record_ids"])
            self.assertEqual(stats["preference_examples_added"],1)
            self.assertEqual(stats["preference_examples_deduplicated"],1)
            self.assertEqual(stats["preference_examples_rejected"],1)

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
