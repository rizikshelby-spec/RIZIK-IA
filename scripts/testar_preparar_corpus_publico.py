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
        self.assertTrue(url.endswith("/pg123.txt"))

    def test_reject_missing_markers(self):
        raw = ("Texto sem marcadores. " * 400).encode("utf-8")
        with patch("preparar_corpus_publico.urllib.request.urlopen", return_value=FakeResponse(raw)):
            with self.assertRaisesRegex(ValueError, "Marcadores de início/fim"):
                download_text({"ebook_id": 123, "title": "Teste"})

if __name__ == "__main__":
    unittest.main()
