import json
import tempfile
import unittest
from pathlib import Path

from scripts.auditar_diversidade_sft import audit_file, audit_rows


def make_rows(count_per_category=25, categories=("dialogo", "matematica", "ciencias", "programacao", "portugues")):
    rows = []
    for category in categories:
        for index in range(count_per_category):
            rows.append({
                "messages": [
                    {"role": "user", "content": f"Pergunta {category} {index}: explique este caso com detalhes."},
                    {"role": "assistant", "content": (
                        f"Explicação {category} exemplo {index} apresenta um raciocínio "
                        f"distinto, claro e completo para esta situação."
                    )},
                ],
                "source_id": "OASST-TEST",
                "category": category,
                "families": {
                    "origin": f"tree-{category}-{index}",
                    "authorship": f"author-{index}",
                    "task": f"task-{category}-{index}",
                    "structure": f"path-{category}-{index}",
                },
            })
    return rows


class SFTDiversityAuditTests(unittest.TestCase):
    def test_diverse_corpus_passes_without_changing_records(self):
        rows = make_rows()
        report = audit_rows(rows)
        self.assertTrue(report["can_train"], report["blockers"])
        self.assertEqual(report["conversation_count"], len(rows))
        self.assertEqual(report["records_removed"], 0)
        self.assertEqual(report["records_duplicated"], 0)
        self.assertFalse(report["source_dataset_mutated"])

    def test_repetitive_answers_block_training_and_preserve_all_rows(self):
        rows = make_rows()
        target = [row for row in rows if row["category"] == "dialogo"][:10]
        for row in target:
            row["messages"][-1]["content"] = "A resposta é sempre a mesma."
        report = audit_rows(rows)
        self.assertFalse(report["can_train"])
        self.assertTrue(any(item.startswith("dialogo:") for item in report["blockers"]))
        self.assertEqual(report["conversation_count"], len(rows))
        self.assertEqual(report["records_removed"], 0)

    def test_missing_provenance_is_rejected(self):
        rows = make_rows()
        del rows[0]["families"]["origin"]
        with self.assertRaisesRegex(ValueError, "families.origin ausente"):
            audit_rows(rows)

    def test_file_hash_and_json_report_are_preserved(self):
        rows = make_rows()
        with tempfile.TemporaryDirectory() as td:
            data = Path(td) / "sft.jsonl"
            report_path = Path(td) / "audit.json"
            data.write_text(
                "".join(json.dumps(row, ensure_ascii=False) + "\n" for row in rows),
                encoding="utf-8",
            )
            before = data.read_bytes()
            report = audit_file(data, report_path)
            self.assertEqual(data.read_bytes(), before)
            saved = json.loads(report_path.read_text(encoding="utf-8"))
            self.assertEqual(saved["dataset_sha256"], report["dataset_sha256"])
            self.assertEqual(saved["conversation_count"], len(rows))


if __name__ == "__main__":
    unittest.main()
