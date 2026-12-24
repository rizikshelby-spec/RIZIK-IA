import tempfile
import unittest
from pathlib import Path

from scripts.selecionar_candidato_neural import select


def report(variant: str, passed: int, eos_rate: float = 1.0):
    tasks = []
    for index in range(1, 24):
        content = index <= passed
        tasks.append({
            "id": f"n{index:02d}",
            "content_passed": content,
            "eos_reached": True,
            "passed": content,
            "source": "independent-neural-inference",
            "derived_from_benchmark31": False,
        })
    return {
        "status": "passed",
        "candidate_training_run_id": "12345",
        "benchmark31_excluded": True,
        "neural_generalization": {
            "passed": True,
            "tasks_total": 23,
            "tasks_passed": passed,
            "eos_rate": eos_rate,
            "benchmark31_excluded": True,
            "checkpoint_sha256": variant * 64 if len(variant) == 1 else "a" * 64,
            "tokenizer_sha256": "b" * 64,
            "manifest_sha256": "c" * 64,
            "tasks": tasks,
        },
    }


def manifest(loss: float):
    return {"test_loss": loss, "best_validation_loss": loss + 0.1}


class CandidateSelectionTests(unittest.TestCase):
    def test_selects_candidate_with_more_neural_tasks_passed(self):
        result = select(report("a", 20), report("d", 21), manifest(3.0), manifest(3.5), "12345")
        self.assertEqual(result["selected_candidate_variant"], "weighted")
        self.assertEqual(result["candidate_selection"]["selected"]["tasks_passed"], 21)
        self.assertFalse(result["candidate_selection"]["benchmark31_executed"])

    def test_uses_eos_then_test_loss_as_tiebreakers(self):
        result = select(report("a", 20, 0.95), report("d", 20, 1.0), manifest(3.0), manifest(4.0), "12345")
        self.assertEqual(result["selected_candidate_variant"], "weighted")
        result = select(report("a", 20, 1.0), report("d", 20, 1.0), manifest(2.0), manifest(3.0), "12345")
        self.assertEqual(result["selected_candidate_variant"], "control")

    def test_rejects_when_neither_candidate_reaches_20_of_23(self):
        with self.assertRaisesRegex(ValueError, "Nenhum candidato atingiu 20/23"):
            select(report("a", 19), report("d", 18), manifest(3.0), manifest(3.5), "12345")

    def test_rejects_wrong_training_run_id(self):
        r = report("a", 20)
        r["candidate_training_run_id"] = "99999"
        with self.assertRaisesRegex(ValueError, "não corresponde ao run"):
            select(r, report("d", 19), manifest(3.0), manifest(3.5), "12345")

    def test_rejects_eos_below_half(self):
        with self.assertRaisesRegex(ValueError, "EOS abaixo de 50"):
            select(report("a", 20, 0.40), report("d", 19), manifest(3.0), manifest(3.5), "12345")


if __name__ == "__main__":
    unittest.main()
