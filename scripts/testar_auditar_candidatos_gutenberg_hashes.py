import unittest

from scripts.auditar_candidatos_gutenberg_hashes import (
    body_tokens,
    compare_records,
    extract_metadata_and_body,
    load_discoveries,
    normalize,
    shingles,
)


class GutenbergAuditTests(unittest.TestCase):
    def make_quarantine_manifest(self):
        policy = {
            "import_started": False,
            "training_permission": False,
            "commercial_use_allowed": False,
            "checkpoint_distribution_permission": False,
            "legal_reviewed": False,
            "independent_reviews_complete": False,
            "training_started": False,
            "sft_started": False,
            "checkpoint_modified": False,
            "document_sha256": None,
            "train_split": None,
            "validation_split": None,
            "test_split": None,
        }
        records = []
        for ebook_id in ("12345", "12346", "12347", "12348", "12349"):
            records.append({
                "source_id": f"PG-{ebook_id}",
                "title": f"Obra {ebook_id}",
                "author": "Autora de Teste",
                "ebook_url": f"https://www.gutenberg.org/ebooks/{ebook_id}",
                "status": "triage_only_hash_pinned_diagnostic_only",
                "source_sha256": "a" * 64,
                "body_sha256": "b" * 64,
                "training_permission": False,
                "commercial_use_allowed": False,
                "checkpoint_distribution_permission": False,
                "independent_reviews_complete": False,
                "imported": False,
                "split": None,
            })
        return {
            "status": "quarantine_only_all_permissions_false",
            "policy": policy,
            "additional_discoveries_quarantined": records,
        }

    def test_only_hash_pinned_quarantined_sources_enter_audit(self):
        manifest = self.make_quarantine_manifest()
        self.assertEqual(len(load_discoveries(manifest)), 5)
        with self.assertRaises(ValueError):
            load_discoveries({"additional_discoveries_not_downloaded": manifest["additional_discoveries_quarantined"]})

    def test_quarantine_policy_rejects_missing_or_positive_global_flags(self):
        for field, value in (
            ("checkpoint_distribution_permission", True),
            ("sft_started", True),
            ("independent_reviews_complete", True),
        ):
            with self.subTest(field=field):
                manifest = self.make_quarantine_manifest()
                manifest["policy"][field] = value
                with self.assertRaisesRegex(ValueError, field):
                    load_discoveries(manifest)

        manifest = self.make_quarantine_manifest()
        del manifest["policy"]["checkpoint_distribution_permission"]
        with self.assertRaisesRegex(ValueError, "checkpoint_distribution_permission"):
            load_discoveries(manifest)

    def test_candidate_must_remain_unapproved_unimported_and_unsplit(self):
        for field, value in (
            ("checkpoint_distribution_permission", True),
            ("independent_reviews_complete", True),
            ("imported", True),
            ("split", "train"),
        ):
            with self.subTest(field=field):
                manifest = self.make_quarantine_manifest()
                manifest["additional_discoveries_quarantined"][0][field] = value
                with self.assertRaisesRegex(ValueError, field if field != "split" else "split"):
                    load_discoveries(manifest)

    def test_candidate_identity_and_catalog_url_are_validated(self):
        for field, value in (
            ("source_id", "BAD-12345"),
            ("ebook_url", "https://example.com/12345"),
        ):
            with self.subTest(field=field):
                manifest = self.make_quarantine_manifest()
                manifest["additional_discoveries_quarantined"][0][field] = value
                with self.assertRaises(ValueError):
                    load_discoveries(manifest)

    def test_extracts_metadata_body_and_ebook_id(self):
        text = (
            "Title: Obra de Teste\n"
            "Author: Autora Exemplo\n"
            "Release date: 2020 [eBook #12345]\n"
            "*** START OF THE PROJECT GUTENBERG EBOOK TESTE ***\n"
            "Texto original com palavras únicas.\n"
            "*** END OF THE PROJECT GUTENBERG EBOOK TESTE ***\n"
            "rodapé de licença\n"
        )
        title, author, body = extract_metadata_and_body(text.encode("utf-8"), "12345")
        self.assertEqual(title, "Obra de Teste")
        self.assertEqual(author, "Autora Exemplo")
        self.assertEqual(body, "Texto original com palavras únicas.\n")
        self.assertNotIn("rodapé", body)

    def test_rejects_wrong_ebook_id(self):
        text = (
            "Title: Teste\nAuthor: Pessoa\nRelease date: [eBook #22222]\n"
            "*** START OF THE PROJECT GUTENBERG EBOOK TESTE ***\n"
            "corpo\n"
            "*** END OF THE PROJECT GUTENBERG EBOOK TESTE ***\n"
        )
        with self.assertRaises(ValueError):
            extract_metadata_and_body(text.encode(), "11111")

    def test_normalization_removes_accents_for_comparison(self):
        self.assertEqual(normalize("Entre as Nymphéas"), normalize("Entre as Nympheas"))

    def test_author_family_uses_canonical_catalog_name_not_header_alias(self):
        left = {
            "source_id": "PG-1",
            "author": "Affonso Celso de Assis Figueiredo",
            "author_family_key": normalize("Affonso Celso de Assis Figueiredo"),
            "_shingles": [["texto", "de", "teste", "para", "comparar", "autor", "familia"]],
        }
        right = {
            "source_id": "PG-2",
            "author": "Affonso Celso de Assis Figueiredo",
            "source_author_metadata": "conde de Affonso Celso de Assis Figueiredo Affonso Celso",
            "author_family_key": normalize("Affonso Celso de Assis Figueiredo"),
            "_shingles": [["texto", "de", "teste", "para", "comparar", "autor", "familia"]],
        }
        self.assertTrue(compare_records(left, right)["same_author_family"])

    def test_overlap_detects_identical_segments(self):
        a_tokens = body_tokens("um dois tres quatro cinco seis sete oito nove dez onze doze")
        b_tokens = body_tokens("texto diferente um dois tres quatro cinco seis sete oito nove dez onze doze")
        left = {"source_id": "PG-1", "author": "Autor", "_shingles": [list(x) for x in sorted(shingles(a_tokens))]}
        right = {"source_id": "PG-2", "author": "Autor", "_shingles": [list(x) for x in sorted(shingles(b_tokens))]}
        result = compare_records(left, right)
        self.assertTrue(result["same_author_family"])
        self.assertTrue(result["duplicate_signal"])
        self.assertGreater(result["containment_of_smaller_7gram_set"], 0.0)


if __name__ == "__main__":
    unittest.main()
