import unittest
from unittest.mock import patch
from preparar_corpus_publico import download_text

class FakeResponse:
    def __init__(self, payload):
        self.payload = payload
    def __enter__(self):
        return self
    def __exit__(self, *args):
        return False
    def read(self):
        return self.payload

class TestPrepararCorpusPublico(unittest.TestCase):
    def test_remove_gutenberg_header_and_footer(self):
        body = "Texto de domínio público. " * 300
        raw = (
            "CABEÇALHO DE LICENÇA\n"
            "*** START OF THE PROJECT GUTENBERG EBOOK TESTE ***\n"
            + body
            + "\n*** END OF THE PROJECT GUTENBERG EBOOK TESTE ***\n"
            + "RODAPÉ DE LICENÇA\n"
        ).encode("utf-8")
        with patch("preparar_corpus_publico.urllib.request.urlopen", return_value=FakeResponse(raw)):
            text, url = download_text({"ebook_id": 123, "title": "Teste"})
        self.assertIn("Texto de domínio público.", text)
        self.assertNotIn("CABEÇALHO DE LICENÇA", text)
        self.assertNotIn("RODAPÉ DE LICENÇA", text)
        self.assertTrue(url.startswith("https://gutenberg.pglaf.org/cache/epub/123/"))
        self.assertTrue(url.endswith("/pg123.txt"))

    def test_reject_missing_markers(self):
        raw = ("Texto sem marcadores. " * 400).encode("utf-8")
        with patch("preparar_corpus_publico.urllib.request.urlopen", return_value=FakeResponse(raw)):
            with self.assertRaisesRegex(ValueError, "Marcadores de início/fim"):
                download_text({"ebook_id": 123, "title": "Teste"})


    def test_generated_manifest_never_self_approves_training_or_commercial_use(self):
        import json
        import tempfile
        from pathlib import Path
        import preparar_corpus_publico as builder

        with tempfile.TemporaryDirectory() as td:
            sources = [
                {"id": f"S{i}", "title": f"Obra {i}", "author": "Autor", "author_death_year": 1900,
                 "original_publication": 1890, "subject": "literatura", "ebook_id": 100+i, "path": f"obra{i}.txt"}
                for i in range(3)
            ]
            with patch.object(builder, "CORPUS", Path(td)), \
                 patch.object(builder, "SOURCES", sources), \
                 patch.object(builder, "download_text", side_effect=[("Texto " * 1000, f"https://example.org/{i}") for i in range(3)]):
                builder.main()
            manifest = json.loads((Path(td) / "fontes.json").read_text(encoding="utf-8"))
            for source in manifest["sources"]:
                self.assertEqual(source["license"], "Public-Domain-Candidate")
                self.assertFalse(source["training_permission"])
                self.assertFalse(source["commercial_use_allowed"])
                self.assertFalse(source["legal_reviewed"])
                self.assertEqual(source["review_status"], "pending_human_legal_and_item_review")

    def test_candidate_corpus_is_separate_from_training_corpus(self):
        from preparar_corpus_publico import CORPUS
        self.assertEqual(CORPUS.name, "corpus_candidatos")
        self.assertNotEqual(CORPUS, __import__("pathlib").Path(__file__).resolve().parents[1] / "corpus")

    def test_curated_sources_have_unique_ids_and_paths(self):
        from preparar_corpus_publico import SOURCES
        ids = [item["id"] for item in SOURCES]
        paths = [item["path"] for item in SOURCES]
        self.assertEqual(len(ids), len(set(ids)))
        self.assertEqual(len(paths), len(set(paths)))
        self.assertGreaterEqual(len(SOURCES), 15)
        import preparar_corpus_publico as builder
        by_id = {item["id"]: item for item in SOURCES}
        self.assertEqual(by_id["PG-55752"]["original_publication"], 1899)
        self.assertEqual(by_id["PG-55682"]["original_publication"], 1891)
        self.assertEqual(by_id["PG-27715"]["original_publication"], 1920)
        self.assertEqual(by_id["PG-67535"]["original_publication"], 1915)
        self.assertIsNone(by_id["PG-69229"]["original_publication"])
        self.assertEqual(set(builder.SOURCE_EDITION_YEARS), set(ids))
        self.assertEqual(builder.SERIAL_PUBLICATION_YEARS["PG-55682"], 1886)
        self.assertEqual(builder.SERIAL_PUBLICATION_YEARS["PG-67535"], 1911)
        self.assertEqual(by_id["PG-55682"]["original_publication"], 1891)
        self.assertEqual(builder.SOURCE_EDITION_YEARS["PG-55682"], 1891)
        self.assertEqual(builder.SOURCE_EDITION_YEARS["PG-69187"], 1897)
        self.assertEqual(builder.SOURCE_EDITION_YEARS["PG-67740"], 1890)
        self.assertEqual(builder.SOURCE_EDITION_YEARS["PG-27715"], 1920)
        self.assertEqual(builder.SOURCE_EDITION_YEARS["PG-44540"], 1894)
        self.assertEqual(builder.SOURCE_EDITION_YEARS["PG-67724"], 1883)
        self.assertEqual(builder.SOURCE_EDITION_YEARS["PG-38496"], 1911)
        self.assertEqual(builder.SOURCE_EDITION_YEARS["PG-69229"], 1901)
        for item in SOURCES:
            self.assertGreater(item["author_death_year"], 0)
            self.assertGreater(item["ebook_id"], 0)
            self.assertTrue(item["path"].endswith(".txt"))
            self.assertTrue(item.get("subject"))
            self.assertTrue(builder.AUTHOR_DEATH_EVIDENCE.get(item["author"]), item["author"])
            self.assertIn(item["id"], builder.BIBLIOGRAPHIC_EVIDENCE)

    def test_bibliographic_evidence_is_recorded_without_granting_training(self):
        import json
        import tempfile
        from pathlib import Path
        import preparar_corpus_publico as builder

        source = dict(builder.SOURCES[0])
        with tempfile.TemporaryDirectory() as td:
            with patch.object(builder, "CORPUS", Path(td)), \
                 patch.object(builder, "SOURCES", [source]), \
                 patch.object(builder, "download_text", return_value=("Texto " * 1000, "https://example.org/source.txt")):
                builder.main()
            manifest = json.loads((Path(td) / "fontes.json").read_text(encoding="utf-8"))
            item = manifest["sources"][0]
            self.assertEqual(item["original_publication"], 1899)
            self.assertEqual(item["source_edition_year"], 1899)
            self.assertIn("academia.org.br", item["author_death_evidence_url"])
            self.assertIn("digital.bbm.usp.br", item["bibliographic_evidence_urls"][0])
            self.assertEqual(item["bibliographic_review_status"], "preliminary_verified")
            self.assertFalse(item["training_permission"])
            self.assertFalse(item["commercial_use_allowed"])
            self.assertFalse(item["legal_reviewed"])

if __name__ == "__main__":
    unittest.main()
