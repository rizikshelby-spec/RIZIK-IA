import csv
import hashlib
import tempfile
import unittest
from pathlib import Path

from scripts.importar_common_voice_ptbr_texto import (
    import_common_voice,
    sentence_rejection_reason,
)


def write_fixture(path: Path) -> str:
    fields = [
        "client_id", "path", "sentence", "up_votes", "down_votes",
        "age", "gender", "accents", "variant", "locale", "segment",
    ]
    with path.open("w", encoding="utf-8", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=fields, delimiter="\t")
        writer.writeheader()
        for index in range(130):
            writer.writerow({
                "client_id": f"private-speaker-{index}",
                "path": f"private-audio-{index}.mp3",
                "sentence": f"Esta é uma frase brasileira de teste com a palavra {chr(97 + index // 26)}{chr(97 + index % 26)}.",
                "up_votes": "2",
                "down_votes": "0",
                "age": "twenties",
                "gender": "female",
                "accents": "southern",
                "variant": "pt-BR",
                "locale": "pt",
                "segment": "",
            })
            writer.writerow({
                "client_id": f"speaker-pt-{index}",
                "path": f"audio-pt-{index}.mp3",
                "sentence": f"Esta é uma sentença de português europeu número {index}.",
                "up_votes": "2",
                "down_votes": "0",
                "age": "thirties",
                "gender": "male",
                "accents": "",
                "variant": "pt-PT",
                "locale": "pt",
                "segment": "",
            })
        writer.writerow({
            "client_id": "private-bad",
            "path": "bad.mp3",
            "sentence": "Esta frase contém o número 123 e deve ser rejeitada.",
            "up_votes": "0", "down_votes": "0", "age": "", "gender": "",
            "accents": "", "variant": "pt-BR", "locale": "pt", "segment": "",
        })
    return hashlib.sha256(path.read_bytes()).hexdigest()


class CommonVoicePtBrTextTests(unittest.TestCase):
    def test_only_ptbr_sentences_are_written_and_speaker_fields_are_discarded(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            source = root / "validated.tsv"
            digest = write_fixture(source)
            result = import_common_voice(source, root / "out", digest)
            text = (root / "out" / "common_voice_ptbr_27.0.txt").read_text(encoding="utf-8")
            saved = (root / "out" / "fontes.json").read_text(encoding="utf-8")
            self.assertEqual(result["ptbr_sentences_written"], 130)
            self.assertNotIn("português europeu", text)
            self.assertNotIn("private-speaker", text)
            self.assertNotIn("client_id", saved)
            self.assertNotIn("audio", saved)
            self.assertFalse(result["audio_exported"])
            self.assertFalse(result["speaker_ids_exported"])
            self.assertEqual(result["license"], "CC0-1.0")

    def test_requires_exact_sha256(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            source = root / "validated.tsv"
            digest = write_fixture(source)
            with self.assertRaisesRegex(ValueError, "SHA-256 divergente"):
                import_common_voice(source, root / "out", "0" * 64)

    def test_fails_closed_when_variant_column_is_missing(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            source = root / "unverifiable.tsv"
            source.write_text("sentence\tlocale\nOlá, como vai?\tpt\n", encoding="utf-8")
            digest = hashlib.sha256(source.read_bytes()).hexdigest()
            with self.assertRaisesRegex(ValueError, "faltam colunas"):
                import_common_voice(source, root / "out", digest)

    def test_filters_sentences_that_break_common_voice_collection_rules(self):
        cases = {
            "Esta é uma frase simples e válida.": None,
            "Esta frase possui o número 42.": "contains_digit",
            "Esta frase tem quinze palavras e não deve entrar no corpus porque é comprida demais.": "15_words_or_more",
            "😀": "contains_disallowed_character",
        }
        for value, expected in cases.items():
            with self.subTest(value=value):
                self.assertEqual(sentence_rejection_reason(value), expected)


if __name__ == "__main__":
    unittest.main()
