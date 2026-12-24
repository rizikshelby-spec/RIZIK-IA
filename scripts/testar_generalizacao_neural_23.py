import unittest
from scripts.avaliar_generalizacao_neural_23 import score_answer, TASKS


class NeuralGeneralizationScoringTests(unittest.TestCase):
    def test_suite_has_23_unique_tasks_and_excludes_benchmark_ids(self):
        self.assertEqual(len(TASKS), 23)
        ids = [item[0] for item in TASKS]
        self.assertEqual(len(ids), len(set(ids)))
        self.assertTrue(all(not item.startswith(("pt-0", "math-0", "logic-0")) for item in ids))

    def test_math_and_comprehension_rubrics(self):
        self.assertTrue(score_answer("n07", "45"))
        self.assertTrue(score_answer("n08", "Restaram 16 peças."))
        self.assertTrue(score_answer("n09", "36"))
        self.assertTrue(score_answer("n02", "A ponte reabriu em maio."))

    def test_instruction_and_portuguese_rubrics(self):
        self.assertTrue(score_answer("n05", "1. Conferir freios\n2. Ajustar pneus\n3. Usar capacete"))
        self.assertTrue(score_answer("n12", "As meninas chegaram cedo na escola."))
        self.assertFalse(score_answer("n05", "1. Conferir freios\n2. Ajustar pneus"))

    def test_failure_cases_are_not_auto_approved(self):
        self.assertFalse(score_answer("n07", "A conta é complicada."))
        self.assertFalse(score_answer("n13", "O método foi utilizado."))
        self.assertFalse(score_answer("n21", "Sem a tabela não tenho como calcular."))


if __name__ == "__main__":
    unittest.main()
