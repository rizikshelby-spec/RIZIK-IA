import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from scripts.importar_oasst_ptbr import make_source_manifest
from treinar_conversas import split_conversations
from scripts.preparar_oasst_v2 import (
    build_preferred_answer_examples,
    dialogue_turn_depth_counts,
    messages_only_sha256,
    prepare,
    reclassify_categories_from_user_prompts,
)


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
            "user": f"Pergunta {index}: explique {topic}. " + ("Contexto adicional. " * 24),
            "assistant": f"Resposta {index}: aqui está uma explicação de {topic}. " + ("Detalhe explicativo. " * 24),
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
    def test_only_human_ranked_preferred_answers_are_added_and_deduplicated(self):
        with tempfile.TemporaryDirectory() as td:
            path = Path(td) / "preferencias.jsonl"
            existing = fixture_rows(6)
            first = existing[0]
            exact_duplicate = {
                "prompt": first["messages"][0]["content"],
                "chosen": first["messages"][1]["content"],
                "rejected": "Resposta alternativa não escolhida.",
                "chosen_value": 0,
                "rejected_value": 1,
                "preference_signal": "human_rank",
                "source_id": first["source_id"],
                "source_record_ids": ["u0", "a0", "a1"],
                "families": {
                    "origin": first["families"]["origin"],
                    "task": "preference-task-0",
                    "structure": "pair-0",
                },
            }
            new_pair = {
                "prompt": "Como explicar um conceito de forma simples?",
                "chosen": "Comece pela ideia principal, use um exemplo concreto e confira se a explicação responde à pergunta.",
                "rejected": "Resposta inferior que não será usada.",
                "chosen_value": 0,
                "rejected_value": 1,
                "preference_signal": "human_rank",
                "source_id": existing[1]["source_id"],
                "source_record_ids": ["u1", "a1", "a2"],
                "families": {
                    "origin": existing[1]["families"]["origin"],
                    "task": "preference-task-1",
                    "structure": "pair-1",
                },
            }
            duplicate_pair = dict(new_pair)
            duplicate_pair["families"] = {
                **new_pair["families"],
                "structure": "pair-duplicate",
            }
            non_human = {
                **new_pair,
                "preference_signal": "automatic_score",
                "source_record_ids": ["u3", "a3", "a4"],
            }
            path.write_text(
                "".join(json.dumps(item, ensure_ascii=False) + "\n"
                        for item in (exact_duplicate, new_pair, duplicate_pair, non_human)),
                encoding="utf-8",
            )
            additions, stats = build_preferred_answer_examples(
                path,
                existing,
                {"OPENASSISTANT-OASST1-PTBR", "OPENASSISTANT-OASST2-PTBR"},
            )
            self.assertEqual(len(additions), 1)
            self.assertEqual(additions[0]["messages"][1]["content"], new_pair["chosen"])
            self.assertEqual(additions[0]["user"], new_pair["prompt"])
            self.assertEqual(additions[0]["assistant"], new_pair["chosen"])
            train, validation, test = split_conversations(existing + additions, seed=11)
            self.assertEqual(len(train) + len(validation) + len(test), len(existing) + len(additions))
            self.assertNotIn(new_pair["rejected"], additions[0]["messages"][1]["content"])
            self.assertEqual(additions[0]["supervision_signal"], "human_rank_preferred_response")
            self.assertEqual(additions[0]["families"]["origin"], new_pair["families"]["origin"])
            self.assertEqual(stats["candidate_pairs"], 4)
            self.assertEqual(stats["preferred_examples_added"], 1)
            self.assertEqual(stats["skipped_existing_exchange"], 1)
            self.assertEqual(stats["skipped_duplicate_pair"], 1)
            self.assertEqual(stats["non_human_rank_skipped"], 1)
            self.assertEqual(stats["rejected_responses_used"], 0)

    def test_categories_use_user_prompts_not_assistant_topic_words(self):
        rows = [
            {
                "messages": [
                    {"role": "user", "content": "Oi, tudo bem?"},
                    {"role": "assistant", "content": "Posso explicar Python, programação e código."},
                ],
                "category": "programacao",
            },
            {
                "messages": [
                    {"role": "user", "content": "Quanto é 15% de 80?"},
                    {"role": "assistant", "content": "Vamos falar sobre Linux e software depois."},
                ],
                "category": "dialogo-geral-ptbr",
            },
        ]
        original = reclassify_categories_from_user_prompts(rows)
        self.assertEqual(original, {"dialogo-geral-ptbr": 1, "programacao": 1})
        self.assertEqual(
            [row["category"] for row in rows],
            ["dialogo-geral-ptbr", "matematica"],
        )

    def test_messages_fingerprint_ignores_derived_category_labels(self):
        rows = [
            {"messages": [{"role": "user", "content": "Olá"}, {"role": "assistant", "content": "Oi!"}],
             "category": "dialogo-geral-ptbr"},
        ]
        first = messages_only_sha256(rows)
        rows[0]["category"] = "programacao"
        self.assertEqual(first, messages_only_sha256(rows))
        self.assertEqual(len(first), 64)

    def test_turn_depth_counts_distinguish_single_and_multiturn_examples(self):
        rows = [
            {"messages": [{"role": "user", "content": "A"}, {"role": "assistant", "content": "B"}]},
            {"messages": [
                {"role": "user", "content": "A"},
                {"role": "assistant", "content": "B"},
                {"role": "user", "content": "C"},
                {"role": "assistant", "content": "D"},
            ]},
        ]
        self.assertEqual(dialogue_turn_depth_counts(rows), {"1": 1, "2": 1})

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

    def test_split_is_disjoint_and_dialogue_data_enters_sft_only(self):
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
            report = prepare(candidate, output, seed=20261221)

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
            self.assertEqual(report["sft_train_partition"], len(sft_rows))
            self.assertTrue(report["training_tracks_separate"])
            self.assertEqual(report["pretraining_documents_from_dialogue_corpus"], 0)
            self.assertEqual(report["pretraining_source_ids"], [])
            self.assertFalse(report["human_rank_preference_sft"]["file_present"])
            self.assertEqual(report["human_rank_preference_sft"]["rejected_responses_used"], 0)
            self.assertEqual(
                set(report["sft_source_ids"]),
                {"OPENASSISTANT-OASST1-PTBR", "OPENASSISTANT-OASST2-PTBR"},
            )
            self.assertEqual(report["status"], "prepared_and_validated")
            self.assertEqual(report["sft_diversity_status"], "blocked")
            self.assertEqual(report["category_policy"], "question_only_capability_taxonomy_v3")
            self.assertEqual(len(report["training_messages_sha256"]), 64)
            self.assertEqual(len(report["validation_messages_sha256"]), 64)
            self.assertEqual(len(report["test_messages_sha256"]), 64)
            self.assertEqual(
                sum(report["train_dialogue_turn_depth_counts"].values()),
                report["sft_train_partition"],
            )
            self.assertEqual(set(report["train_dialogue_turn_depth_counts"]), {"1"})
            self.assertEqual(report["train_multiturn_conversations"], 0)
            self.assertTrue((output / "diversity-audit.json").is_file())
            self.assertFalse((output / "corpus").exists())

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
