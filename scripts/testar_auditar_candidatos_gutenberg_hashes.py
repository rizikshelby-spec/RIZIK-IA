import unittest

from scripts.auditar_candidatos_gutenberg_hashes import (
    body_tokens,
    compare_records,
    extract_metadata_and_body,
    normalize,
    shingles,
    validate_quarantine_manifest,
)


class GutenbergAuditTests(unittest.TestCase):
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


    def make_quarantine_manifest(self):
        return {
            "status": "quarantine_only_all_permissions_false",
            "policy": {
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
            },
            "additional_discoveries_not_downloaded": [
                {
                    "source_id": f"PG-{i}",
                    "title": f"Obra {i}",
                    "author": f"Autor {i}",
                    "ebook_url": f"https://www.gutenberg.org/ebooks/{i}",
                    "status": "triage_only_no_sha_no_import",
                }
                for i in range(1, 6)
            ],
        }

    def test_quarantine_manifest_requires_all_global_permission_flags_false(self):
        manifest = self.make_quarantine_manifest()
        self.assertEqual(len(validate_quarantine_manifest(manifest)), 5)

        manifest["policy"]["checkpoint_distribution_permission"] = True
        with self.assertRaisesRegex(ValueError, "checkpoint_distribution_permission"):
            validate_quarantine_manifest(manifest)

    def test_quarantine_manifest_fails_closed_when_global_flag_is_missing(self):
        manifest = self.make_quarantine_manifest()
        del manifest["policy"]["independent_reviews_complete"]
        with self.assertRaisesRegex(ValueError, "independent_reviews_complete"):
            validate_quarantine_manifest(manifest)

    def test_quarantine_manifest_rejects_candidate_permission_import_or_split(self):
        mutations = (
            ("checkpoint_distribution_permission", True),
            ("imported", True),
            ("split", "train"),
        )
        for field, value in mutations:
            with self.subTest(field=field):
                manifest = self.make_quarantine_manifest()
                manifest["additional_discoveries_not_downloaded"][0][field] = value
                with self.assertRaises(ValueError):
                    validate_quarantine_manifest(manifest)

    def test_author_family_uses_canonical_catalog_name_not_raw_header_alias(self):
        left = {
            "source_id": "PG-1",
            "author": "Affonso Celso de Assis Figueiredo",
            "source_author_metadata": "conde de Affonso Celso de Assis Figueiredo Affonso Celso",
            "author_family_key": normalize("Affonso Celso de Assis Figueiredo"),
            "_shingles": [["texto", "de", "teste", "para", "comparar", "autor", "familia"]],
        }
        right = {
            "source_id": "PG-2",
            "author": "Affonso Celso de Assis Figueiredo",
            "source_author_metadata": "Affonso Celso de Assis Figueiredo",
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
