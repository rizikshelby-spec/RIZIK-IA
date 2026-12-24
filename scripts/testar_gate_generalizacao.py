import hashlib
import json
import tempfile
import unittest
from pathlib import Path

from scripts.validar_gate_generalizacao import validate


def valid_report():
    tasks = []
    categories = [
        "comprehension",
        "mathematics_logic",
        "portuguese",
        "generalization",
    ]
    for index, category in enumerate(categories, 1):
        tasks.append({
            "id": f"NEW-{index}",
            "category": category,
            "passed": True,
            "source": "independent",
            "derived_from_benchmark31": False,
        })
    return {
        "schema_version": 1,
        "ci": {"workflow": "Validar BACH AI", "run_id": "12345", "commit_sha": "a" * 40, "ref": "refs/heads/main"},
        "suite": "bach-independent-generalization-v1",
        "status": "passed",
        "tasks_total": len(tasks),
        "tasks_passed": len(tasks),
        "tasks": tasks,
        "benchmark31_excluded": True,
        "holdout31_used": False,
        "training_started": False,
        "weights_modified": False,
        "publication_approved": False,
        "neural_generalization": {
            "passed": True,
            "model_role": "candidate_neural_evidence_only",
            "checkpoint_sha256": "a" * 64,
            "tokenizer_sha256": "b" * 64,
            "onnx_sha256": "c" * 64,
            "manifest_sha256": "d" * 64,
            "model_architecture": "BACHGPT-test-v2",
            "tasks_total": 23,
            "tasks_passed": 20,
            "eos_rate": 1.0,
            "published": False,
            "quality_gate_passed": False,
            "human_review_approved": False,
            "weights_changed": True,
            "integrity_verified": True,
            "learning_signal_verified": True,
            "validation_improved": True,
            "optimizer_steps": 735,
            "benchmark31_excluded": True,
            "tasks": [
                {"id": f"NEURAL-{index:02d}", "content_passed": index <= 20, "eos_reached": True, "passed": index <= 20, "source": "independent", "derived_from_benchmark31": False}
                for index in range(1, 24)
            ],
        },
    }


class IndependentGeneralizationGateTests(unittest.TestCase):
    def _write(self, root: Path, report: dict):
        path = root / "generalization.json"
        path.write_text(json.dumps(report, ensure_ascii=False), encoding="utf-8")
        digest = hashlib.sha256(path.read_bytes()).hexdigest()
        return path, digest

    def test_accepts_complete_independent_report_with_matching_hash(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            path, digest = self._write(root, valid_report())
            old_cwd = Path.cwd()
            try:
                import os
                os.chdir(root)
                result = validate(path.name, digest, "12345")
            finally:
                os.chdir(old_cwd)
            self.assertEqual(result["status"], "passed")
            self.assertEqual(result["tasks_total"], 4)
            self.assertTrue(result["benchmark31_excluded"])
            self.assertFalse(result["training_started"])

    def test_rejects_report_if_hash_does_not_match(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            path, _ = self._write(root, valid_report())
            old_cwd = Path.cwd()
            try:
                import os
                os.chdir(root)
                with self.assertRaisesRegex(ValueError, "SHA-256"):
                    validate(path.name, "0" * 64, "12345")
            finally:
                os.chdir(old_cwd)

    def test_rejects_if_frozen_31_cases_were_used(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            report = valid_report()
            report["benchmark31_excluded"] = False
            path, digest = self._write(root, report)
            old_cwd = Path.cwd()
            try:
                import os
                os.chdir(root)
                with self.assertRaisesRegex(ValueError, "31 casos congelados"):
                    validate(path.name, digest, "12345")
            finally:
                os.chdir(old_cwd)

    def test_rejects_training_or_weight_changes_in_generalization_report(self):
        for field in ("training_started", "weights_modified", "publication_approved"):
            with self.subTest(field=field), tempfile.TemporaryDirectory() as temp:
                root = Path(temp)
                report = valid_report()
                report[field] = True
                path, digest = self._write(root, report)
                old_cwd = Path.cwd()
                try:
                    import os
                    os.chdir(root)
                    with self.assertRaisesRegex(ValueError, field):
                        validate(path.name, digest, "12345")
                finally:
                    os.chdir(old_cwd)

    def test_rejects_failed_or_missing_generalization_categories(self):
        cases = []
        failed = valid_report()
        failed["tasks"][0]["passed"] = False
        cases.append((failed, "Tarefa independente reprovada"))
        missing = valid_report()
        missing["tasks"] = [task for task in missing["tasks"] if task["category"] != "portuguese"]
        missing["tasks_total"] = len(missing["tasks"])
        missing["tasks_passed"] = len(missing["tasks"])
        cases.append((missing, "Faltam categorias"))
        for report, message in cases:
            with self.subTest(message=message), tempfile.TemporaryDirectory() as temp:
                root = Path(temp)
                path, digest = self._write(root, report)
                old_cwd = Path.cwd()
                try:
                    import os
                    os.chdir(root)
                    with self.assertRaisesRegex(ValueError, message):
                        validate(path.name, digest, "12345")
                finally:
                    os.chdir(old_cwd)

    def test_rejects_pull_request_report_even_if_other_fields_look_valid(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            report = valid_report()
            report["ci"]["ref"] = "refs/pull/12/merge"
            path, digest = self._write(root, report)
            old_cwd = Path.cwd()
            try:
                import os
                os.chdir(root)
                with self.assertRaisesRegex(ValueError, "precisa vir da main"):
                    validate(path.name, digest, "12345")
            finally:
                os.chdir(old_cwd)

    def test_rejects_commit_sha_not_matching_official_run(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            path, digest = self._write(root, valid_report())
            old_cwd = Path.cwd()
            try:
                import os
                os.chdir(root)
                with self.assertRaisesRegex(ValueError, "não corresponde ao commit"):
                    validate(path.name, digest, "12345", "b" * 40)
            finally:
                os.chdir(old_cwd)

    def test_rejects_report_from_a_different_workflow_run(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            report = valid_report()
            report["ci"]["run_id"] = "99999"
            path, digest = self._write(root, report)
            old_cwd = Path.cwd()
            try:
                import os
                os.chdir(root)
                with self.assertRaisesRegex(ValueError, "run_id do relatório"):
                    validate(path.name, digest, "12345")
            finally:
                os.chdir(old_cwd)

    def test_rejects_missing_or_false_neural_learning_evidence(self):
        cases = [
            ("weights_changed", False, "weights_changed precisa ser true"),
            ("integrity_verified", False, "integrity_verified precisa ser true"),
            ("learning_signal_verified", False, "learning_signal_verified precisa ser true"),
            ("validation_improved", False, "validation_improved precisa ser true"),
            ("optimizer_steps", 0, "optimizer_steps precisa comprovar passos reais"),
            ("eos_rate", 0.0, "taxa de EOS"),
        ]
        for field, value, message in cases:
            with self.subTest(field=field), tempfile.TemporaryDirectory() as temp:
                root = Path(temp)
                report = valid_report()
                report["neural_generalization"][field] = value
                path, digest = self._write(root, report)
                old_cwd = Path.cwd()
                try:
                    import os
                    os.chdir(root)
                    with self.assertRaisesRegex(ValueError, message):
                        validate(path.name, digest, "12345")
                finally:
                    os.chdir(old_cwd)

    def test_rejects_runtime_only_report_without_neural_generalization(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            report = valid_report()
            report.pop("neural_generalization")
            path, digest = self._write(root, report)
            old_cwd = Path.cwd()
            try:
                import os
                os.chdir(root)
                with self.assertRaisesRegex(ValueError, "Generalização neural real"):
                    validate(path.name, digest, "12345")
            finally:
                os.chdir(old_cwd)

    def test_rejects_neural_evidence_without_exact_tokenizer_manifest_and_architecture(self):
        for field in ("tokenizer_sha256", "manifest_sha256", "model_architecture"):
            with self.subTest(field=field), tempfile.TemporaryDirectory() as temp:
                root = Path(temp)
                report = valid_report()
                report["neural_generalization"].pop(field)
                path, digest = self._write(root, report)
                old_cwd = Path.cwd()
                try:
                    import os
                    os.chdir(root)
                    with self.assertRaisesRegex(ValueError, field.split("_")[0] if field != "model_architecture" else "arquitetura"):
                        validate(path.name, digest, "12345")
                finally:
                    os.chdir(old_cwd)

    def test_accepts_exactly_20_of_23_neural_tasks(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            report = valid_report()
            self.assertEqual(report["neural_generalization"]["tasks_total"], 23)
            self.assertEqual(report["neural_generalization"]["tasks_passed"], 20)
            path, digest = self._write(root, report)
            old_cwd = Path.cwd()
            try:
                import os
                os.chdir(root)
                result = validate(path.name, digest, "12345")
            finally:
                os.chdir(old_cwd)
            self.assertEqual(result["status"], "passed")
            self.assertEqual(result["neural_tasks_passed"], 20)

    def test_rejects_19_of_23_neural_tasks(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            report = valid_report()
            report["neural_generalization"]["tasks"][19]["content_passed"] = False
            report["neural_generalization"]["tasks"][19]["passed"] = False
            report["neural_generalization"]["tasks_passed"] = 19
            path, digest = self._write(root, report)
            old_cwd = Path.cwd()
            try:
                import os
                os.chdir(root)
                with self.assertRaisesRegex(ValueError, "pelo menos 20/23"):
                    validate(path.name, digest, "12345")
            finally:
                os.chdir(old_cwd)

    def test_rejects_incomplete_neural_suite_even_if_20_pass(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            report = valid_report()
            report["neural_generalization"]["tasks"] = report["neural_generalization"]["tasks"][:-1]
            report["neural_generalization"]["tasks_total"] = 22
            path, digest = self._write(root, report)
            old_cwd = Path.cwd()
            try:
                import os
                os.chdir(root)
                with self.assertRaisesRegex(ValueError, "exatamente 23"):
                    validate(path.name, digest, "12345")
            finally:
                os.chdir(old_cwd)

    def test_rejects_neural_eos_rate_that_disagrees_with_task_results(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            report = valid_report()
            report["neural_generalization"]["eos_rate"] = 0.50
            path, digest = self._write(root, report)
            old_cwd = Path.cwd()
            try:
                import os
                os.chdir(root)
                with self.assertRaisesRegex(ValueError, "Taxa EOS declarada"):
                    validate(path.name, digest, "12345")
            finally:
                os.chdir(old_cwd)

    def test_rejects_neural_pass_flag_inconsistent_with_content_and_eos(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            report = valid_report()
            report["neural_generalization"]["tasks"][0]["content_passed"] = False
            path, digest = self._write(root, report)
            old_cwd = Path.cwd()
            try:
                import os
                os.chdir(root)
                with self.assertRaisesRegex(ValueError, "diverge de conteúdo/EOS"):
                    validate(path.name, digest, "12345")
            finally:
                os.chdir(old_cwd)

    def test_rejects_neural_holdout_leakage(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            report = valid_report()
            report["neural_generalization"]["tasks"][0]["derived_from_benchmark31"] = True
            path, digest = self._write(root, report)
            old_cwd = Path.cwd()
            try:
                import os
                os.chdir(root)
                with self.assertRaisesRegex(ValueError, "deriva dos 31"):
                    validate(path.name, digest, "12345")
            finally:
                os.chdir(old_cwd)

    def test_rejects_paths_outside_repository_root(self):
        with self.assertRaisesRegex(ValueError, "não pode sair"):
            validate("../outside.json", "0" * 64, "12345")


if __name__ == "__main__":
    unittest.main()
