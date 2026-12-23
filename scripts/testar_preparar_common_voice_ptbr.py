import csv
import json
import io
import tarfile
import tempfile
import unittest
from pathlib import Path

from scripts.preparar_common_voice_ptbr import prepare_archive, read_archive, sha256_file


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


def make_row(sentence_id, sentence, up="2", down="0"):
    return {
        "client_id": f"DO_NOT_KEEP_{sentence_id}",
        "path": f"audio/{sentence_id}.mp3",
        "sentence_id": str(sentence_id),
        "sentence": sentence,
        "up_votes": up,
        "down_votes": down,
        "age": "twenties",
        "gender": "private",
        "accents": "private speaker text",
    }


def add_tar_file(archive, name, content):
    info = tarfile.TarInfo(name)
    info.size = len(content)
    archive.addfile(info, io.BytesIO(content))


class CommonVoiceTextPreparationTests(unittest.TestCase):
    def make_archive(self, path):
        shared = "A comunidade brasileira participa de iniciativas públicas de leitura e aprendizagem com diferentes grupos regionais. "
        with tarfile.open(path, "w:gz") as archive:
            train = [make_row(f"tr{i}", f"Treinamento {i}: {shared} Texto único para garantir uma amostra suficientemente longa.") for i in range(6)]
            train += [
                make_row("shared-tr", shared),
                make_row("accepted-2-0", "Esta frase foi validada com duas aprovações e nenhuma rejeição, portanto permanece no conjunto.", up="2", down="0"),
                make_row("mixed-votes", "Esta frase recebeu votos positivos e negativos e deve ser rejeitada neste pacote.", up="2", down="1"),
                make_row("pii", "Contato pessoa@example.org para retorno imediato."),
                make_row("bad-vote", shared, up="0"),
            ]
            validation = [make_row("shared-dev", shared)]
            validation += [make_row(f"dv{i}", f"Validação {i}: {shared} Frase independente que permanece no conjunto de validação.") for i in range(6)]
            test = [make_row("shared-test", shared)]
            test += [make_row(f"te{i}", f"Teste {i}: {shared} Sentença independente mantida exclusivamente no holdout.") for i in range(6)]
            add_tar_file(archive, "validated/train.tsv", make_tsv(train))
            add_tar_file(archive, "validated/dev.tsv", make_tsv(validation))
            add_tar_file(archive, "validated/test.tsv", make_tsv(test))
            # Audio is present in the archive but is intentionally never extracted.
            add_tar_file(archive, "validated/clips/fake.mp3", b"audio-bytes-not-exported")

    def test_filters_pii_and_unvalidated_rows_without_retaining_personal_metadata(self):
        with tempfile.TemporaryDirectory() as td:
            archive = Path(td) / "common-voice.tar.gz"
            self.make_archive(archive)
            rows, rejected = read_archive(archive)
            self.assertEqual(rejected["possible_pii"], 1)
            self.assertEqual(rejected["not_validated_by_source_votes"], 2)
            self.assertTrue(all(set(item) == {"sentence_id", "sentence", "split", "source_line"} for item in rows))
            self.assertNotIn("DO_NOT_KEEP", str(rows))
            self.assertNotIn("private speaker", str(rows))

    def test_deduplication_keeps_cross_split_duplicate_only_in_test(self):
        with tempfile.TemporaryDirectory() as td:
            archive = Path(td) / "common-voice.tar.gz"
            output = Path(td) / "out"
            self.make_archive(archive)
            report = prepare_archive(archive, output, expected_sha256=sha256_file(archive))
            self.assertEqual(report["accepted_sentences_by_split"]["train"], 7)
            self.assertEqual(report["accepted_sentences_by_split"]["validation"], 6)
            self.assertEqual(report["accepted_sentences_by_split"]["test"], 7)
            manifest = json.loads((output / "fontes.json").read_text(encoding="utf-8"))
            self.assertFalse(manifest["sources"][0]["training_permission"])
            self.assertEqual(manifest["sources"][0]["publisher_sha256"], sha256_file(archive))
            self.assertTrue(manifest["sources"][0]["checksum_match"])
            self.assertEqual(manifest["documents"][0]["content_family"], "language-sentences")
            self.assertEqual(manifest["documents"][0]["genre"], "validated-read-sentences")
            self.assertFalse(manifest["training_started"])
            saved = (output / "textos/common-voice-ptbr-26-test.txt").read_text(encoding="utf-8")
            self.assertIn("Sentença independente", saved)
            self.assertNotIn("DO_NOT_KEEP", saved)
            self.assertNotIn("audio-bytes", saved)


    def test_same_speaker_in_two_official_splits_blocks_import(self):
        with tempfile.TemporaryDirectory() as td:
            archive = Path(td) / "common-voice-overlap.tar.gz"
            long = "Uma comunidade brasileira contribui com frases para pesquisa linguística e diversidade regional. "
            duplicate_speaker = make_row("train-1", long)
            duplicate_speaker["client_id"] = "SPEAKER_SHARED"
            dev_speaker = make_row("dev-1", long + " Outra frase de validação.", )
            dev_speaker["client_id"] = "SPEAKER_SHARED"
            test_speaker = make_row("test-1", long + " Uma sentença de teste independente.")
            test_speaker["client_id"] = "SPEAKER_TEST"
            with tarfile.open(archive, "w:gz") as target:
                add_tar_file(target, "validated/train.tsv", make_tsv([duplicate_speaker]))
                add_tar_file(target, "validated/dev.tsv", make_tsv([dev_speaker]))
                add_tar_file(target, "validated/test.tsv", make_tsv([test_speaker]))
            with self.assertRaisesRegex(ValueError, "mais de uma partição"):
                read_archive(archive)

    def test_expected_archive_hash_is_checked(self):
        with tempfile.TemporaryDirectory() as td:
            archive = Path(td) / "common-voice.tar.gz"
            self.make_archive(archive)
            with self.assertRaisesRegex(ValueError, "SHA-256 calculado.*checksum oficial"):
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
