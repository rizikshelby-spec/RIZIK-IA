import unittest
from collections import Counter

from scripts.importar_oasst_ptbr import (
    DATASETS,
    infer_category,
    make_source_manifest,
    rejection_reason,
    sanitize_text,
)


class OpenAssistantImportTests(unittest.TestCase):
    def test_apache_license_is_recorded_for_pinned_datasets(self):
        manifest = make_source_manifest()
        self.assertEqual(len(manifest["sources"]), 2)
        for source, dataset in zip(manifest["sources"], DATASETS):
            self.assertEqual(source["license"], "Apache-2.0")
            self.assertFalse(source["training_permission"])
            self.assertFalse(source["commercial_use_allowed"])
            self.assertFalse(source["legal_reviewed"])
            self.assertEqual(source["review_status"], "pending_three_independent_reviews_bound_to_exact_dataset_file_sha256")
            self.assertEqual(source["reviewed_document_sha256"], source["dataset_file_sha256"])
            self.assertTrue(source["training_authorization"]["approved"])
            self.assertEqual(source["dataset_revision"], dataset["revision"])
            self.assertTrue(source["license_review"]["attribution_required"])
            self.assertTrue(source["privacy_controls"]["user_ids_exported"] is False)

    def test_contacts_and_tax_identifiers_are_redacted(self):
        counters = Counter()
        raw = (
            "Envie para pessoa@example.com e telefone (11) 98765-4321; "
            "CPF 123.456.789-00. O período foi 1914-1918 e o decimal 25.6666666667."
        )
        clean = sanitize_text(raw, counters)
        self.assertNotIn("pessoa@example.com", clean)
        self.assertNotIn("98765-4321", clean)
        self.assertNotIn("123.456.789-00", clean)
        self.assertIn("1914-1918", clean)
        self.assertIn("25.6666666667", clean)
        self.assertEqual(counters["email"], 1)
        self.assertEqual(counters["telefone"], 1)
        self.assertEqual(counters["cpf"], 1)

    def test_thematic_classifier_creates_multiple_categories(self):
        programming = infer_category([{"content": "Explique uma função em Python e como depurar o código."}])
        math = infer_category([{"content": "Resolva a equação e calcule a porcentagem."}])
        general = infer_category([{"content": "Conte uma curiosidade sobre a natureza."}])
        self.assertEqual(programming, "programacao")
        self.assertEqual(math, "matematica")
        self.assertEqual(general, "dialogo-geral-ptbr")
        self.assertEqual(len({programming, math, general}), 3)

    def test_rejects_unreviewed_or_synthetic_messages(self):
        base = {
            "lang": "pt-BR",
            "deleted": False,
            "review_result": True,
            "synthetic": False,
            "tree_state": "ready_for_export",
            "role": "assistant",
            "text": "Resposta humana revisada.",
            "message_id": "message-1",
            "message_tree_id": "tree-1",
            "user_id": "author-1",
        }
        self.assertIsNone(rejection_reason(base))
        self.assertEqual(rejection_reason({**base, "synthetic": True}), "synthetic_or_unknown")
        self.assertEqual(rejection_reason({**base, "review_result": False}), "review_not_positive")
        self.assertEqual(rejection_reason({**base, "deleted": True}), "deleted_or_unknown")


if __name__ == "__main__":
    unittest.main()
