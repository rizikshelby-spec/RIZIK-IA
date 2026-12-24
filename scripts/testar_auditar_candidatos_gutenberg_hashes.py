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
    def test_only_hash_pinned_quarantined_sources_enter_audit(self):
        record = {
            "source_id": "PG-12345",
            "status": "triage_only_hash_pinned_diagnostic_only",
            "source_sha256": "a" * 64,
            "body_sha256": "b" * 64,
            "training_permission": False,
            "commercial_use_allowed": False,
            "imported": False,
            "split": None,
        }
        self.assertEqual(load_discoveries({"additional_discoveries_quarantined": [record] * 5})[0], record)
        with self.assertRaises(ValueError):
            load_discoveries({"additional_discoveries_not_downloaded": [record] * 5})
        bad = dict(record, training_permission=True)
        with self.assertRaises(ValueError):
            load_discoveries({"additional_discoveries_quarantined": [bad] * 5})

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
