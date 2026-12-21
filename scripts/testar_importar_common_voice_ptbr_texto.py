import csv
import hashlib
import json
import tempfile
import unittest
from pathlib import Path

from scripts.importar_common_voice_ptbr_texto import (
    import_common_voice,
    sentence_rejection_reason,
)


FIELDS = [
    "client_id", "path", "sentence_id", "sentence", "sentence_domain",
    "up_votes", "down_votes", "age", "gender", "accents", "variant", "locale",
]


def alpha_id(number: int) -> str:
    chars = []
    for _ in range(3):
        chars.append(chr(ord("a") + number % 26))
        number //= 26
    return "".join(reversed(chars))


def write_split(path: Path, split: str, count: int, start: int = 0, include_noise: bool = False) -> str:
    with path.open("w", encoding="utf-8", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=FIELDS, delimiter="\t")
        writer.writeheader()
        for index in range(count):
            unique = alpha_id(start + index)
            writer.writerow({
                "client_id": f"speaker-private-{split}-{index}",
                "path": f"private-audio-{split}-{index}.mp3",
                "sentence_id": f"private-id-{split}-{index}",
                "sentence": f"Esta é uma frase brasileira de exemplo da partição {split} identificador {unique}.",
                "sentence_domain": "general",
                "up_votes": "2",
                "down_votes": "0",
                "age": "twenties",
                "gender": "female",
                "accents": "southern",
                "variant": "pt-BR",
                "locale": "pt",
            })
        if include_noise:
            writer.writerow({
                "client_id": "private-pt-pt",
                "path": "private-pt-pt.mp3",
                "sentence_id": "private-pt-pt",
                "sentence": "Esta sentença pertence ao português europeu.",
                "sentence_domain": "general",
                "up_votes": "2", "down_votes": "0", "age": "", "gender": "",
                "accents": "", "variant": "pt-PT", "locale": "pt",
            })
            writer.writerow({
                "client_id": "private-digit",
                "path": "private-digit.mp3",
                "sentence_id": "private-digit",
                "sentence": "Esta frase tem o número 123 e não pode entrar.",
                "sentence_domain": "general",
                "up_votes": "2", "down_votes": "0", "age": "", "gender": "",
                "accents": "", "variant": "pt-BR", "locale": "pt",
            })
    return hashlib.sha256(path.read_bytes()).hexdigest()


class CommonVoicePtBrTextTests(unittest.TestCase):
    def test_only_ptbr_text_is_written_and_original_splits_are_kept_separate(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            train = root / "train.tsv"
            dev = root / "dev.tsv"
            test = root / "test.tsv"
            hashes = {
                "train": write_split(train, "treino", 130, 0, include_noise=True),
                "dev": write_split(dev, "validacao", 25, 1000),
                "test": write_split(test, "teste", 25, 2000),
            }
            result = import_common_voice(train, dev, test, root / "out", hashes)

            train_text = (root / "out" / "common_voice_ptbr_26_train.txt").read_text(encoding="utf-8")
            dev_text = (root / "out" / "common_voice_ptbr_26_validation.txt").read_text(encoding="utf-8")
            test_text = (root / "out" / "common_voice_ptbr_26_test.txt").read_text(encoding="utf-8")
            manifest_text = (root / "out" / "fontes.json").read_text(encoding="utf-8")
            manifest = json.loads(manifest_text)

            self.assertEqual(result["ptbr_unique_sentences_by_split"], {"train": 130, "dev": 25, "test": 25})
            self.assertTrue(set(train_text.splitlines()).isdisjoint(dev_text.splitlines()))
            self.assertTrue(set(train_text.splitlines()).isdisjoint(test_text.splitlines()))
            self.assertTrue(set(dev_text.splitlines()).isdisjoint(test_text.splitlines()))
            self.assertNotIn("português europeu", train_text)
            self.assertNotIn("123", train_text)
            self.assertNotIn("private-speaker", manifest_text)
            self.assertNotIn("private-speaker", manifest_text)
            self.assertNotIn("private-pt-pt", manifest_text)
            self.assertNotIn("private-digit", manifest_text)
            self.assertNotIn("private-audio", manifest_text)
            self.assertNotIn("speaker-private", train_text)
            self.assertNotIn("private-id", dev_text)
            self.assertFalse(result["audio_exported"])
            self.assertFalse(result["speaker_ids_exported"])
            self.assertEqual(result["license"], "CC0-1.0")
            self.assertEqual(result["pretraining_files"], ["common_voice_ptbr_26_train.txt"])
            self.assertFalse(result["sft_eligible"])

    def test_requires_exact_hash_for_each_split(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            train = root / "train.tsv"
            dev = root / "dev.tsv"
            test = root / "test.tsv"
            hashes = {
                "train": write_split(train, "treino", 130, 0),
                "dev": write_split(dev, "validacao", 25, 1000),
                "test": write_split(test, "teste", 25, 2000),
            }
            hashes["dev"] = "0" * 64
            with self.assertRaisesRegex(ValueError, "SHA-256 divergente"):
                import_common_voice(train, dev, test, root / "out", hashes)

    def test_fails_closed_when_variant_or_vote_columns_are_missing(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            source = root / "unverifiable.tsv"
            source.write_text(
                "sentence\tup_votes\tdown_votes\n"
                "Olá, como vai?\t2\t0\n",
                encoding="utf-8",
            )
            digest = hashlib.sha256(source.read_bytes()).hexdigest()
            with self.assertRaisesRegex(ValueError, "faltam colunas"):
                from scripts.importar_common_voice_ptbr_texto import read_validated_split
                read_validated_split(source, digest)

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
