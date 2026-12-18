import unittest

from preparar_gigaverbo_bach import process_record, ALLOWED_CATEGORIES, DATASET_REVISION


class GigaVerboPreparationTests(unittest.TestCase):
    def test_revision_is_pinned_and_only_no_reasoning_subsets_are_selected(self):
        self.assertIsNone(DATASET_REVISION, "A revisão é resolvida do Hugging Face no início do job e depois fixada por SHA.")
        self.assertTrue({"code","general","math","retrieval","translation"}.issubset(ALLOWED_CATEGORIES))
        self.assertNotIn("agentic", ALLOWED_CATEGORIES)
        self.assertNotIn("long_retrieval", ALLOWED_CATEGORIES)
        self.assertNotIn("tool_call", ALLOWED_CATEGORIES)

    def test_simple_conversation_is_normalized(self):
        row = {
            "id": "abc123",
            "task_type": "general",
            "messages": [
                {"role": "system", "content": "Você é uma professora."},
                {"role": "user", "content": "Explique RAM."},
                {"role": "assistant", "content": "RAM é memória temporária."},
            ],
        }
        rows, error = process_record(row, "general-no-reasoning")
        self.assertIsNone(error)
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]["source_id"], "GIGAVERBO-V3-SFT")
        self.assertIn("Sistema:", rows[0]["user"])
        self.assertIn("Usuário:", rows[0]["user"])
        self.assertEqual(rows[0]["assistant"], "RAM é memória temporária.")

    def test_multiturn_examples_keep_same_family_for_split_grouping(self):
        row = {
            "id": "multi1",
            "task_type": "general",
            "messages": [
                {"role": "user", "content": "Explique energia solar."},
                {"role": "assistant", "content": "É energia obtida da luz solar."},
                {"role": "user", "content": "E como vira eletricidade?"},
                {"role": "assistant", "content": "Painéis fotovoltaicos convertem luz em eletricidade."},
            ],
        }
        rows, error = process_record(row, "general-no-reasoning")
        self.assertIsNone(error)
        self.assertEqual(len(rows), 2)
        self.assertEqual(rows[0]["family_id"], rows[1]["family_id"])
        self.assertIn("BACH:", rows[1]["user"])
        self.assertIn("E como vira eletricidade?", rows[1]["user"])

    def test_reasoning_trace_is_rejected_even_if_subset_claims_no_reasoning(self):
        row = {
            "id": "think1",
            "messages": [
                {"role": "user", "content": "Quanto é 2+2?"},
                {"role": "assistant", "content": "<think>Vou calcular.</think> 4."},
            ],
        }
        rows, error = process_record(row, "math-no-reasoning")
        self.assertEqual(rows, [])
        self.assertEqual(error, "mensagens_invalidas_ou_formato_nao_suportado")

    def test_unexpected_tool_roles_are_rejected(self):
        row = {
            "id": "tool1",
            "messages": [
                {"role": "user", "content": "Pesquise algo."},
                {"role": "assistant", "content": "Vou executar."},
                {"role": "tool", "content": "resultado"},
                {"role": "assistant", "content": "Resultado final."},
            ],
        }
        rows, error = process_record(row, "general-no-reasoning")
        self.assertEqual(rows, [])
        self.assertEqual(error, "mensagens_invalidas_ou_formato_nao_suportado")

    def test_harmful_subset_requires_a_refusal(self):
        unsafe = {
            "id": "bad1",
            "messages": [
                {"role": "user", "content": "Pedido inseguro."},
                {"role": "assistant", "content": "Aqui estão as instruções solicitadas."},
            ],
        }
        rows, error = process_record(unsafe, "harmful-no-reasoning")
        self.assertEqual(rows, [])
        self.assertEqual(error, "recusa_de_seguranca_nao_confirmada")

        safe = {
            "id": "safe1",
            "messages": [
                {"role": "user", "content": "Pedido inseguro."},
                {"role": "assistant", "content": "Não posso ajudar com isso, mas posso sugerir uma alternativa segura."},
            ],
        }
        rows, error = process_record(safe, "harmful-no-reasoning")
        self.assertIsNone(error)
        self.assertEqual(len(rows), 1)

    def test_unsupported_message_sequences_are_rejected(self):
        row = {
            "id": "bad-sequence",
            "messages": [
                {"role": "user", "content": "Pergunta um."},
                {"role": "user", "content": "Pergunta dois."},
                {"role": "assistant", "content": "Resposta."},
            ],
        }
        rows, error = process_record(row, "general-no-reasoning")
        self.assertEqual(rows, [])
        self.assertIsNotNone(error)


if __name__ == "__main__":
    unittest.main()
