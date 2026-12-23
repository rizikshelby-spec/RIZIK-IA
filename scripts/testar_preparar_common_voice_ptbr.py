import csv
import hashlib
import io
import json
import tarfile
import tempfile
import unittest
from pathlib import Path

from scripts.preparar_common_voice_ptbr import prepare_archive, read_archive


def make_tsv(rows):
    output = io.StringIO()
    writer = csv.DictWriter(
        output,
        delimiter="\t",
        fieldnames=["client_id", "path", "sentence_id", "sentence", "up_votes", "down_votes", "age", "gender", "accents"],
    )
    writer.writeheader()
    for item in rows:
        writer.writerow(item)
    return output.getvalue().encode("utf-8")


def add_tar_file(archive, name, content):
    info = tarfile.TarInfo(name)
    info.size = len(content)
    archive.addfile(info, io.BytesIO(content))


class CommonVoiceTextPreparationTests(unittest.TestCase):
    def make_archive(self, path):
        long = "A comunidade brasileira participa de iniciativas públicas de leitura e aprendizagem. "
        with tarfile.open(path, "w:gz") as archive:
            add_tar_file(archive, "validated/train.tsv", make_tsv([
                {"client_id": "DO_NOT_KEEP_1", "path": "audio/1.mp3", "sentence_id": "1", "sentence": long, "up_votes": "2", "down_votes": "0", "age": "twenties", "gender": "x", "accents": "private text"},
                {"client_id": "DO_NOT_KEEP_2", "path": "audio/2.mp3", "sentence_id": "2", "sentence": "Contato pessoa@example.org para retorno imediato.", "up_votes": "1", "down_votes": "0", "age": "thirties", "gender": "y", "accents": "private"},
                {"client_id": "DO_NOT_KEEP_3", "path": "audio/3.mp3", "sentence_id": "3", "sentence": "Esta frase não foi validada pela comunidade.", "up_votes": "0", "down_votes": "0", "age": "", "gender": "", "accents": ""},
            ]))
            add_tar_file(archive, "validated/dev.tsv", make_tsv([
                {"client_id": "DO_NOT_KEEP_4", "path": "audio/4.mp3", "sentence_id": "4", "sentence": long, "up_votes": "1", "down_votes": "0", "age": "", "gender": "", "accents": ""},
                {"client_id": "DO_NOT_KEEP_5", "path": "audio/5.mp3", "sentence_id": "5", "sentence": "Outra frase válida para a divisão de validação, com conteúdo informativo.", "up_votes": "1", "down_votes": "0", "age": "", "gender": "", "accents": ""},
            ]))
            add_tar_file(archive, "validated/test.tsv", make_tsv([
                {"client_id": "DO_NOT_KEEP_6", "path": "audio/6.mp3", "sentence_id": "6", "sentence": long, "up_votes": "1", "down_votes": "0", "age": "", "gender": "", "accents": ""},
                {"client_id": "DO_NOT_KEEP_7", "path": "audio/7.mp3", "sentence_id": "7", "sentence": "A avaliação independente permanece separada do conjunto de treinamento.", "up_votes": "1", "down_votes": "0", "age": "", "gender": "", "accents": ""},
            ]))
            # Audio is present in the archive but is intentionally never extracted.
            add_tar_file(archive, "validated/clips/fake.mp3", b"audio-bytes-not-exported")

    def test_filters_pii_and_unvalidated_rows_without_retaining_personal_metadata(self):
        with tempfile.TemporaryDirectory() as td:
            archive = Path(td) / "common-voice.tar.gz"
            self.make_archive(archive)
            rows, rejected = read_archive(archive)
            self.assertEqual(rejected["possible_pii"], 1)
            self.assertEqual(rejected["not_validated_by_source_votes"], 1)
            self.assertTrue(all(set(item) == {"sentence_id", "sentence", "split", "source_line"} for item in rows))
            self.assertNotIn("DO_NOT_KEEP", str(rows))
            self.assertNotIn("private", str(rows))

    def test_deduplication_keeps_cross_split_duplicate_only_in_test(self):
        with tempfile.TemporaryDirectory() as td:
            archive = Path(td) / "common-voice.tar.gz"
            output = Path(td) / "out"
            self.make_archive(archive)
            report = prepare_archive(archive, output)
            self.assertEqual(report["accepted_sentences_by_split"]["train"], 0)
            self.assertEqual(report["accepted_sentences_by_split"]["validation"], 1)
            self.assertEqual(report["accepted_sentences_by_split"]["test"], 2)
            manifest = json.loads((output / "fontes.json").read_text(encoding="utf-8"))
            self.assertFalse(manifest["sources"][0]["training_permission"])
            self.assertFalse(manifest["training_started"])
            saved = (output / "textos/common-voice-ptbr-26-test.txt").read_text(encoding="utf-8")
            self.assertIn("avaliação independente", saved)
            self.assertNotIn("DO_NOT_KEEP", saved)
            self.assertNotIn("audio-bytes", saved)

    def test_expected_archive_hash_is_checked(self):
        with tempfile.TemporaryDirectory() as td:
            archive = Path(td) / "common-voice.tar.gz"
            self.make_archive(archive)
            with self.assertRaisesRegex(ValueError, "SHA-256"):
                prepare_archive(archive, Path(td) / "out", expected_sha256="0" * 64)

    def test_missing_split_is_rejected(self):
        with tempfile.TemporaryDirectory() as td:
            archive = Path(td) / "common-voice.tar.gz"
            with tarfile.open(archive, "w:gz") as target:
                add_tar_file(target, "validated/train.tsv", make_tsv([]))
                add_tar_file(target, "validated/dev.tsv", make_tsv([]))
            with self.assertRaisesRegex(ValueError, "TSVs obrigatórios"):
                read_archive(archive)


if __name__ == "__main__":
    unittest.main()
