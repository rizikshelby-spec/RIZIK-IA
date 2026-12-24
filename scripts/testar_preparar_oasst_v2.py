import hashlib
import json
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch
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


def approved_source_manifest_for_test():
    """Fixture sintético de teste; nunca usado pela importação real."""
    manifest = make_source_manifest()
    for index, source in enumerate(manifest["sources"], 1):
        digest = source["dataset_file_sha256"]
        source["training_permission"] = True
        source["commercial_use_allowed"] = True
        source["legal_reviewed"] = True
        source["review_status"] = "approved_test_fixture_only"
        source["reviewed_document_sha256"] = digest
        source["content_review"] = {
            "reviewer_pseudonym": f"test-content-{index}",
            "decision": "approved",
            "review_date": "2026-12-23",
            "evidence_ref": f"test-content-evidence-{index}",
            "independent_from_project_owner": True,
            "document_sha256": digest,
            "edition_integrity_verified": True,
            "third_party_materials_reviewed": True,
            "privacy_reviewed": True,
        }
        source["independent_rights_review"] = {
            "reviewer_pseudonym": f"test-rights-{index}",
            "decision": "approved",
            "review_date": "2026-12-23",
            "evidence_ref": f"test-rights-evidence-{index}",
            "independent_from_project_owner": True,
            "document_sha256": digest,
            "jurisdiction_brazil": True,
            "rights_verified": True,
            "training_permitted": True,
            "adaptation_permitted": True,
        }
        source["commercial_review"] = {
            "reviewer_pseudonym": f"test-commercial-{index}",
            "decision": "approved",
            "review_date": "2026-12-23",
            "evidence_ref": f"test-commercial-evidence-{index}",
            "independent_from_project_owner": True,
            "document_sha256": digest,
            "model_training_permitted": True,
            "commercial_use_permitted": True,
            "checkpoint_distribution_permitted": True,
        }
    manifest.update({
        "status": "approved_test_fixture_only",
        "training_permission": True,
        "commercial_use_allowed": True,
        "legal_reviewed": True,
        "independent_reviews_complete": True,
    })
    return manifest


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
                json.dumps(approved_source_manifest_for_test(), ensure_ascii=False),
                encoding="utf-8"
            )
            (candidate / "conversas.jsonl").write_text(
                "".join(json.dumps(row, ensure_ascii=False) + "\n" for row in fixture_rows(240)),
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
            self.assertEqual(report["pretraining_documents"], 0)
            self.assertEqual(report["pretraining_status"], "blocked_same_oasst_source_reserved_for_sft_only")
            self.assertEqual(report["preference_data"]["preference_examples_added"], 0)
            self.assertEqual(report["status"], "prepared_and_validated")
            self.assertGreaterEqual(report["partition_summary"]["validation"]["conversations"], 26)
            self.assertGreaterEqual(report["partition_summary"]["test"]["conversations"], 26)
            self.assertEqual(report["minimum_external_holdout_conversations"], 26)
            self.assertGreaterEqual(report["partition_summary"]["validation"]["families"]["authorship"], 3)
            self.assertGreaterEqual(report["partition_summary"]["test"]["families"]["authorship"], 3)
            self.assertFalse((output / "corpus").exists())

    def test_human_rank_zero_preference_adds_only_chosen_answer_and_deduplicates(self):
        with tempfile.TemporaryDirectory() as td:
            candidate=Path(td)/"candidate"
            candidate.mkdir()
            conversations=fixture_rows(30)
            candidate_manifest=approved_source_manifest_for_test()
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


    def test_insufficient_authorship_families_write_blocked_report_without_holdouts(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            candidate = root / "candidate"
            candidate.mkdir()
            rows = fixture_rows(60)
            for row in rows:
                row["families"]["authorship"] = "one-assistant-author"
            (candidate / "fontes.json").write_text(
                json.dumps(approved_source_manifest_for_test(), ensure_ascii=False),
                encoding="utf-8"
            )
            (candidate / "conversas.jsonl").write_text(
                "".join(json.dumps(row, ensure_ascii=False) + chr(10) for row in rows),
                encoding="utf-8"
            )
            output = root / "prepared"
            report = prepare(candidate, output, seed=20261223)
            self.assertEqual(report["status"], "blocked_insufficient_author_clusters")
            self.assertEqual(report["independent_family_counts"]["authorship"], 1)
            self.assertFalse(report["training_started"])
            self.assertFalse(report["sft_started"])
            self.assertTrue(report["no_external_holdout_in_training"])
            self.assertTrue((output / "preparacao.json").is_file())
            self.assertFalse((output / "sft").exists())
            self.assertFalse((output / "holdout").exists())

    def test_tiny_train_partition_is_blocked_before_sft_or_holdout_creation(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            candidate = root / "candidate"
            candidate.mkdir()
            rows = fixture_rows(24)
            for index, row in enumerate(rows):
                row["families"] = {
                    "origin": f"origin-{index}",
                    "authorship": f"author-{index}",
                    "task": f"task-{index}",
                    "structure": f"structure-{index}",
                }
            (candidate / "fontes.json").write_text(
                json.dumps(approved_source_manifest_for_test(), ensure_ascii=False),
                encoding="utf-8"
            )
            (candidate / "conversas.jsonl").write_text(
                "".join(json.dumps(row, ensure_ascii=False) + chr(10) for row in rows),
                encoding="utf-8"
            )
            output = root / "prepared"
            with patch(
                "scripts.preparar_oasst_v2.split_conversations",
                return_value=(rows[:4], rows[4:14], rows[14:24]),
            ):
                report = prepare(candidate, output, seed=20261223)
            self.assertEqual(report["status"], "blocked_train_partition_not_viable")
            self.assertEqual(report["partition_summary"]["train"]["conversations"], 4)
            self.assertEqual(report["partition_summary"]["validation"]["conversations"], 10)
            self.assertEqual(report["partition_summary"]["test"]["conversations"], 10)
            self.assertFalse(report["training_started"])
            self.assertFalse(report["sft_started"])
            self.assertTrue((output / "preparacao.json").is_file())
            self.assertFalse((output / "sft").exists())
            self.assertFalse((output / "holdout").exists())

    def test_tiny_external_holdouts_are_blocked_before_sft_or_holdout_creation(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            candidate = root / "candidate"
            candidate.mkdir()
            rows = fixture_rows(12)
            for index, row in enumerate(rows):
                family = f"independent-group-{index}"
                row["families"] = {
                    "origin": f"origin-{family}",
                    "authorship": f"author-{family}",
                    "task": f"task-{family}",
                    "structure": f"structure-{family}",
                }
            (candidate / "fontes.json").write_text(
                json.dumps(approved_source_manifest_for_test(), ensure_ascii=False),
                encoding="utf-8"
            )
            (candidate / "conversas.jsonl").write_text(
                "".join(json.dumps(row, ensure_ascii=False) + chr(10) for row in rows),
                encoding="utf-8"
            )
            output = root / "prepared"
            report = prepare(candidate, output, seed=20261223)
            self.assertIn(
                report["status"],
                {"blocked_insufficient_author_clusters", "blocked_external_holdout_too_small"},
            )
            self.assertTrue(report["training_blockers"])
            if report["status"] == "blocked_external_holdout_too_small":
                self.assertLess(report["partition_summary"]["validation"]["conversations"], 26)
                self.assertLess(report["partition_summary"]["test"]["conversations"], 26)
            self.assertFalse(report["training_started"])
            self.assertFalse(report["sft_started"])
            self.assertTrue((output / "preparacao.json").is_file())
            self.assertFalse((output / "sft").exists())
            self.assertFalse((output / "holdout").exists())

    def test_external_holdouts_need_three_independent_authorship_families(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            candidate = root / "candidate"
            candidate.mkdir()
            rows = fixture_rows(30)
            for index, row in enumerate(rows):
                if index < 10:
                    author = f"train-author-{index}"
                elif index < 20:
                    author = f"validation-author-{index % 2}"
                else:
                    author = f"test-author-{index % 2}"
                row["families"] = {
                    "origin": f"origin-{index}",
                    "authorship": author,
                    "task": f"task-{index}",
                    "structure": f"structure-{index}",
                }
            (candidate / "fontes.json").write_text(
                json.dumps(approved_source_manifest_for_test(), ensure_ascii=False),
                encoding="utf-8"
            )
            (candidate / "conversas.jsonl").write_text(
                "".join(json.dumps(row, ensure_ascii=False) + chr(10) for row in rows),
                encoding="utf-8"
            )
            output = root / "prepared"
            with patch(
                "scripts.preparar_oasst_v2.split_conversations",
                return_value=(rows[:10], rows[10:20], rows[20:30]),
            ):
                report = prepare(candidate, output, seed=20261223)
            self.assertEqual(report["status"], "blocked_external_holdout_too_small")
            self.assertEqual(report["partition_summary"]["validation"]["conversations"], 10)
            self.assertEqual(report["partition_summary"]["test"]["conversations"], 10)
            self.assertEqual(report["partition_summary"]["validation"]["families"]["authorship"], 2)
            self.assertEqual(report["partition_summary"]["test"]["families"]["authorship"], 2)
            self.assertTrue(any("famílias de autoria" in blocker for blocker in report["training_blockers"]))
            self.assertFalse(report["training_started"])
            self.assertFalse(report["sft_started"])
            self.assertFalse((output / "sft").exists())
            self.assertFalse((output / "holdout").exists())

    def test_temporary_reconstruction_labels_never_count_as_authorship_families(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            candidate = root / "candidate"
            candidate.mkdir()
            rows = fixture_rows(60)
            for index, row in enumerate(rows):
                row["families"]["authorship"] = f"openassistant:unselected-tree:{index}"
            (candidate / "fontes.json").write_text(
                json.dumps(approved_source_manifest_for_test(), ensure_ascii=False),
                encoding="utf-8"
            )
            (candidate / "conversas.jsonl").write_text(
                "".join(json.dumps(row, ensure_ascii=False) + chr(10) for row in rows),
                encoding="utf-8"
            )
            output = root / "prepared"
            report = prepare(candidate, output, seed=20261223)
            self.assertEqual(report["status"], "blocked_insufficient_author_clusters")
            self.assertEqual(report["independent_family_counts"]["authorship"], 0)
            self.assertEqual(report["unselected_reconstruction_rows"], 60)
            self.assertTrue(any("rótulos temporários" in item for item in report["training_blockers"]))
            self.assertFalse(report["training_started"])
            self.assertFalse(report["sft_started"])
            self.assertFalse((output / "sft").exists())
            self.assertFalse((output / "holdout").exists())

    def test_25_conversations_in_a_holdout_block_sft_before_any_split_files(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            candidate = root / "candidate"
            candidate.mkdir()
            rows = fixture_rows(80)
            for index, row in enumerate(rows):
                row["families"] = {
                    "origin": f"origin-{index}",
                    "authorship": f"author-{index}",
                    "task": f"task-{index}",
                    "structure": f"structure-{index}",
                }
            (candidate / "fontes.json").write_text(
                json.dumps(approved_source_manifest_for_test(), ensure_ascii=False),
                encoding="utf-8"
            )
            (candidate / "conversas.jsonl").write_text(
                "".join(json.dumps(row, ensure_ascii=False) + "\\n" for row in rows),
                encoding="utf-8"
            )
            output = root / "prepared"
            with patch(
                "scripts.preparar_oasst_v2.split_conversations",
                return_value=(rows[:28], rows[28:53], rows[53:80]),
            ):
                report = prepare(candidate, output, seed=20261223)
            self.assertEqual(report["status"], "blocked_external_holdout_too_small")
            self.assertEqual(report["minimum_holdout_conversations"], 26)
            self.assertEqual(report["partition_summary"]["validation"]["conversations"], 25)
            self.assertEqual(report["partition_summary"]["test"]["conversations"], 27)
            self.assertTrue(report["training_blockers"])
            self.assertTrue(any("mínimo operacional 26" in item for item in report["training_blockers"]))
            self.assertFalse(report["training_started"])
            self.assertFalse(report["sft_started"])
            self.assertTrue((output / "preparacao.json").is_file())
            self.assertFalse((output / "sft").exists())
            self.assertFalse((output / "holdout").exists())

    def test_rejects_dataset_without_license_approval(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            candidate = root / "candidate"
            candidate.mkdir()
            manifest = make_source_manifest()
            (candidate / "fontes.json").write_text(json.dumps(manifest), encoding="utf-8")
            (candidate / "conversas.jsonl").write_text(
                "".join(json.dumps(row) + "\n" for row in fixture_rows()),
                encoding="utf-8"
            )
            report = prepare(candidate, root / "prepared")
            self.assertEqual(report["status"], "blocked_source_rights_review_pending")
            self.assertFalse(report["training_started"])
            self.assertFalse(report["sft_started"])
            self.assertTrue(report["training_blockers"])
            self.assertTrue((root / "prepared" / "preparacao.json").is_file())
            self.assertFalse((root / "prepared" / "sft").exists())
            self.assertFalse((root / "prepared" / "holdout").exists())


if __name__ == "__main__":
    unittest.main()
