import json
import tempfile
import unittest
from pathlib import Path

from scripts.diagnosticar_benchmark_31 import load_cases, summarize


class DiagnosticBenchmark31Tests(unittest.TestCase):
    def test_missing_duplicate_cap_eos_and_automatic_gate(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            cases = root / "casos.jsonl"
            cases.write_text(
                json.dumps({"id": "a", "category": "matematica"}) + "\n" +
                json.dumps({"id": "b", "category": "portugues"}) + "\n",
                encoding="utf-8",
            )
            report = root / "report.json"
            report.write_text(json.dumps({
                "status": "completed", "max_new_tokens": 10,
                "results": [
                    {"id": "a", "response": "texto", "generated_tokens": 10, "eos_reached": False},
                    {"id": "a", "response": "duplicada", "generated_tokens": 2, "eos_reached": True},
                ],
                "quality_gate": {"passed": False, "cases_passed": 0, "cases_total": 2},
                "automatic_quality": {"cases": [{"id": "a", "passed": False}]},
            }), encoding="utf-8")
            categories, ids = load_cases(cases)
            result = summarize(report, categories, ids)
            self.assertEqual(result["missing_case_ids"], ["b"])
            self.assertEqual(result["duplicate_result_ids"], ["a"])
            self.assertEqual(result["diagnostics"]["hit_generation_cap"], 1)
            self.assertEqual(result["diagnostics"]["no_eos"], 1)
            self.assertEqual(result["diagnostics"]["automatic_cases_failed"], 1)

    def test_empty_or_duplicate_benchmark_ids_are_rejected(self):
        with tempfile.TemporaryDirectory() as tmp:
            cases = Path(tmp) / "casos.jsonl"
            cases.write_text(
                json.dumps({"id": "a", "category": "x"}) + "\n" +
                json.dumps({"id": "a", "category": "y"}) + "\n",
                encoding="utf-8",
            )
            with self.assertRaises(ValueError):
                load_cases(cases)


if __name__ == "__main__":
    unittest.main()
