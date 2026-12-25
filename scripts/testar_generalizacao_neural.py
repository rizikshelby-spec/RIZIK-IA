import copy
import unittest

import torch

from pathlib import Path

from scripts.avaliar_generalizacao_neural import compare_model_weights, mark_candidate_unavailable, score


class NeuralGeneralizationScoringTests(unittest.TestCase):
    def test_tensor_comparison_rejects_identical_weights(self):
        base = torch.nn.Linear(3, 2)
        candidate = copy.deepcopy(base)
        comparison = compare_model_weights(base, candidate)
        self.assertFalse(comparison["weights_changed"])
        self.assertEqual(comparison["changed_tensors"], 0)
        self.assertEqual(comparison["changed_values"], 0)

    def test_tensor_comparison_detects_real_parameter_changes(self):
        base = torch.nn.Linear(3, 2)
        candidate = copy.deepcopy(base)
        with torch.no_grad():
            candidate.weight[0, 0] += 0.125
            candidate.bias[1] -= 0.25
        comparison = compare_model_weights(base, candidate)
        self.assertTrue(comparison["weights_changed"])
        self.assertEqual(comparison["changed_tensors"], 2)
        self.assertEqual(comparison["changed_values"], 2)
        self.assertAlmostEqual(comparison["max_abs_delta"], 0.25, delta=1e-6)

    def test_tensor_comparison_rejects_incompatible_architecture(self):
        base = torch.nn.Linear(3, 2)
        candidate = torch.nn.Linear(4, 2)
        with self.assertRaisesRegex(ValueError, "chaves|Shape"):
            compare_model_weights(base, candidate)

    def test_simple_facts_and_math(self):
        cases = [
            ("NEURAL-001", "Há 5 cadernos na caixa azul."),
            ("NEURAL-002", "Ela reabriu em maio."),
            ("NEURAL-003", "Carla chegou por último."),
            ("NEURAL-007", "45"),
            ("NEURAL-008", "Restaram 16 peças."),
            ("NEURAL-009", "36"),
            ("NEURAL-010", "A flor é amarela."),
            ("NEURAL-014", "Às 12h estava mais quente."),
            ("NEURAL-015", "A diferença é de 14 reais."),
            ("NEURAL-017", "Chegou às 12h."),
            ("NEURAL-019", "A figura tem quatro lados."),
            ("NEURAL-020", "O preço final é 60 reais."),
            ("NEURAL-022", "A temperatura diminuiu."),
        ]
        for task_id, response in cases:
            with self.subTest(task_id=task_id):
                self.assertTrue(score(task_id, response)["content_passed"])

    def test_instruction_and_language_constraints(self):
        cases = [
            ("NEURAL-004", "A água evapora. Depois ocorre a condensação e a chuva."),
            ("NEURAL-005", "1. Verifique os pneus.\n2. Teste os freios.\n3. Use capacete."),
            ("NEURAL-006", "Azul."),
            ("NEURAL-011", "O alarme deve tocar."),
            ("NEURAL-012", "As meninas chegaram cedo na escola."),
            ("NEURAL-013", "A pesquisa usou um método claro e apresentou o resultado."),
            ("NEURAL-016", "A equipe coletou amostras, comparou os resultados e publicou um relatório."),
            ("NEURAL-018", "Melhora a saúde do coração.\nAjuda o sono e o humor."),
            ("NEURAL-021", "Nós vamos chegar amanhã."),
            ("NEURAL-023", "1. Energia solar.\n2. Energia eólica."),
        ]
        for task_id, response in cases:
            with self.subTest(task_id=task_id):
                self.assertTrue(score(task_id, response)["content_passed"])

    def test_rejects_wrong_answers_and_bad_formats(self):
        cases = [
            ("NEURAL-001", "Há 3 livros na caixa vermelha."),
            ("NEURAL-006", "O céu é azul e bonito."),
            ("NEURAL-007", "46"),
            ("NEURAL-012", "As menina chegou cedo."),
            ("NEURAL-018", "Caminhar faz bem à saúde, melhora o coração e o sono."),
            ("NEURAL-023", "1. Energia solar.\n2. Energia solar."),
        ]
        for task_id, response in cases:
            with self.subTest(task_id=task_id):
                self.assertFalse(score(task_id, response)["content_passed"])



    def test_missing_authorized_candidate_is_reported_without_neural_inference(self):
        report = {
            "status": "passed",
            "tasks_total": 23,
            "tasks_passed": 23,
            "benchmark31_excluded": True,
            "holdout31_used": False,
        }
        result = mark_candidate_unavailable(
            report, "Nenhum run SFT próprio validado foi selecionado."
        )
        self.assertEqual(result["status"], "blocked_neural_generalization")
        self.assertEqual(
            result["neural_generalization"]["status"],
            "blocked_no_authorized_candidate",
        )
        self.assertEqual(result["neural_generalization"]["tasks_total"], 0)
        self.assertEqual(result["neural_generalization"]["tasks"], [])
        self.assertFalse(result["neural_generalization"]["integrity_verified"])
        self.assertEqual(result["neural_generalization"]["optimizer_steps"], 0)
        self.assertFalse(result["neural_generalization"]["weights_changed"])
        self.assertFalse(result["neural_generalization"]["training_started"])
        self.assertFalse(result["publication_approved"])
        self.assertEqual(result["tasks_passed"], 23)

    def test_main_validation_workflow_has_no_legacy_oasst_fallback(self):
        workflow = (
            Path(__file__).resolve().parents[1]
            / ".github"
            / "workflows"
            / "validar-bach.yml"
        ).read_text(encoding="utf-8")
        self.assertNotIn("50815117936", workflow)
        self.assertNotIn("bachgpt-v2-oasst-candidate", workflow)
        self.assertIn("--candidate-unavailable", workflow)


    def test_oasst_dependent_workflows_are_disabled_until_rights_approval(self):
        root = Path(__file__).resolve().parents[1] / ".github" / "workflows"
        jobs = {
            "ativar-bachgpt-v2-experimental.yml": "ativar-base",
            "diagnosticar-transformer-independente.yml": "diagnostic",
            "avaliar-bachgpt-bpe-fixed-baseline.yml": "fixed-bpe-baseline",
            "treinar-bachgpt-small-scale-ptbr.yml": "compare-small-models",
            "treinar-bachgpt-oasst-v2.yml": "treinar-validar-ativar",
            "treinar-bachgpt-v2-sft-eos.yml": "sft-eos-experiment",
            "treinar-bachgpt-gutenberg-v1.yml": "prepare-train-evaluate",
        }
        for filename, job in jobs.items():
            with self.subTest(workflow=filename, job=job):
                lines = (root / filename).read_text(encoding="utf-8").splitlines()
                index = lines.index(f"  {job}:")
                job_block = []
                for line in lines[index + 1:]:
                    if line.startswith("  ") and not line.startswith("    ") and line.endswith(":"):
                        break
                    job_block.append(line)
                job_conditions = [line for line in job_block if line.startswith("    if:")]
                self.assertEqual(
                    len(job_conditions),
                    1,
                    f"{filename}:{job} deve ter exatamente uma condição if.",
                )
                self.assertTrue(
                    job_conditions[0].strip().startswith("if: ${{ false }}"),
                    f"{filename}:{job} precisa permanecer bloqueado até aprovação.",
                )


    def test_safe_pretraining_workflow_runs_strict_preflight_before_optimizer(self):
        workflow = (
            Path(__file__).resolve().parents[1]
            / ".github"
            / "workflows"
            / "treinar-bachgpt-base.yml"
        ).read_text(encoding="utf-8")
        preflight = "python scripts/preflight_strict_pretraining.py --data-dir corpus"
        training = "python motor_generativo.py --data-dir corpus"
        self.assertIn(preflight, workflow)
        self.assertIn(training, workflow)
        self.assertLess(
            workflow.index(preflight),
            workflow.index(training),
            "o preflight estrito precisa ser executado antes de qualquer passo do otimizador",
        )
        self.assertIn("assert report[\"status\"]==\"combined_candidate_pending_strict_preflight\"", workflow)
        self.assertIn("assert report[\"training_started\"] is False", workflow)
        self.assertIn("Preflight estrito — direitos independentes, escala e diversidade", workflow)

if __name__ == "__main__":
    unittest.main()
