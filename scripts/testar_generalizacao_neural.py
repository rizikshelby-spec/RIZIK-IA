import unittest

from scripts.avaliar_generalizacao_neural import score


class NeuralGeneralizationScoringTests(unittest.TestCase):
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


if __name__ == "__main__":
    unittest.main()
