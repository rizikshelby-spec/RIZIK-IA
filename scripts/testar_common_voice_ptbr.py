import csv
import json
import tempfile
import unittest
from pathlib import Path

from scripts.auditar_common_voice_ptbr import prepare_candidate


def write_tsv(path: Path, fields: list[str], rows: list[dict[str, str]]) -> None:
    with path.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=fields, delimiter="\t")
        writer.writeheader()
        writer.writerows(rows)


def clip(sentence_id: str, sentence: str, *, variant="pt-BR", locale="pt", up=3, down=0):
    return {
        "sentence_id": sentence_id,
        "sentence": sentence,
        "variant": variant,
        "locale": locale,
        "up_votes": str(up),
        "down_votes": str(down),
        "client_id": "must-never-be-exported",
        "path": "must-never-be-exported.mp3",
        "age": "thirties",
        "gender": "unspecified",
        "accents": "not-exported",
    }


def validated(sentence_id: str, sentence: str, *, source="https://example.org/source", variant="pt-BR"):
    return {
        "sentence_id": sentence_id,
        "sentence": sentence,
        "variant": variant,
        "source": source,
        "sentence_domain": "general",
    }


class CommonVoicePTBRCandidateTests(unittest.TestCase):
    def build_input(self, root: Path):
        root.mkdir()
        clip_fields = list(clip("x", "Texto").keys())
        text_fields = ["sentence_id", "sentence", "variant", "source", "sentence_domain"]
        write_tsv(root / "train.tsv", clip_fields, [
            clip("s1", "Uma frase natural em português brasileiro."),
            clip("s2", "Este texto é do português europeu.", variant="pt-PT"),
            clip("s3", "Contato pessoa@example.org para retorno."),
            clip("s4", "Sentença com votos insuficientes.", up=1),
            clip("s5", "Uma frase marcada pelos revisores."),
        ])
        write_tsv(root / "dev.tsv", clip_fields, [
            clip("s6", "Outra frase brasileira para validação."),
            clip("s7", "UMA FRASE NATURAL EM PORTUGUÊS BRASILEIRO."),
        ])
        write_tsv(root / "test.tsv", clip_fields, [
            clip("s8", "Uma frase independente para teste."),
        ])
        write_tsv(root / "reported.tsv", ["sentence_id", "reason"], [
            {"sentence_id": "s5", "reason": "other"},
        ])
        write_tsv(root / "validated_sentences.tsv", text_fields, [
            validated("s1", "Uma frase natural em português brasileiro."),
            validated("s2", "Este texto é do português europeu.", variant="pt-PT"),
            validated("s3", "Contato pessoa@example.org para retorno."),
            validated("s4", "Sentença com votos insuficientes."),
            validated("s5", "Uma frase marcada pelos revisores."),
            validated("s6", "Outra frase brasileira para validação."),
            validated("s7", "UMA FRASE NATURAL EM PORTUGUÊS BRASILEIRO."),
            validated("s8", "Uma frase independente para teste."),
        ])

    def test_filters_to_validated_ptbr_text_and_never_exports_speaker_or_audio_fields(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td) / "input"
            self.build_input(root)
            output = Path(td) / "candidate"
            report = prepare_candidate(root, output, dataset_card_url="https://mozilladatacollective.com/datasets/example-card-id")

            self.assertEqual(report["status"], "candidate_prepared_pending_human_review")
            self.assertEqual(
                report["statistics"]["accepted_unique_sentences"],
                {"train": 1, "validation": 1, "test": 1},
            )
            self.assertGreater(report["statistics"]["rejected_by_reason"]["reported_sentence"], 0)
            self.assertEqual(report["statistics"]["rejected_by_reason"]["possible_personal_data"], 1)
            self.assertFalse(report["training_permission"])
            self.assertFalse(report["commercial_use_allowed"])
            self.assertFalse(report["legal_reviewed"])
            self.assertFalse(report["training_started"])
            self.assertFalse(report["sft_started"])

            train = [
                json.loads(line)
                for line in (output / "train.jsonl").read_text(encoding="utf-8").splitlines()
                if line.strip()
            ]
            self.assertEqual(train[0]["sentence_id"], "s1")
            for item in train:
                self.assertTrue({"sentence_id", "text", "source", "sentence_domain", "text_sha256"} <= set(item))
                for forbidden in ("client_id", "path", "age", "gender", "accents", "audio"):
                    self.assertNotIn(forbidden, item)
            manifest = json.loads((output / "manifest.json").read_text(encoding="utf-8"))
            self.assertFalse(manifest["privacy_controls"]["audio_imported"])
            self.assertFalse(manifest["privacy_controls"]["speaker_identifiers_exported"])
            self.assertFalse(manifest["privacy_controls"]["demographic_fields_exported"])

    def test_source_family_reused_across_splits_is_reported_as_leakage(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td) / "input"
            self.build_input(root)
            output = Path(td) / "candidate"
            report = prepare_candidate(
                root,
                output,
                dataset_card_url="https://mozilladatacollective.com/datasets/example-card-id",
            )
            stats = report["statistics"]
            self.assertEqual(stats["accepted_unique_sentences"], {"train": 1, "validation": 1, "test": 1})
            self.assertEqual(stats["cross_split_source_family_count"], 1)
            self.assertFalse(stats["source_split_independence_passed"])
            self.assertEqual(
                stats["cross_split_source_family_hashes"],
                {
                    next(iter(stats["cross_split_source_family_hashes"])): ["test", "train", "validation"]
                },
            )
            manifest = json.loads((output / "manifest.json").read_text(encoding="utf-8"))
            self.assertEqual(manifest["cross_split_source_family_count"], 1)
            self.assertFalse(manifest["source_split_independence_passed"])
            self.assertFalse(manifest["training_permission"])

    def test_distinct_source_families_across_splits_have_no_source_overlap(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td) / "input"
            self.build_input(root)
            source_by_id = {
                "s1": "https://example.org/train-work",
                "s6": "https://example.org/validation-work",
                "s8": "https://example.org/test-work",
            }
            path = root / "validated_sentences.tsv"
            fields = ["sentence_id", "sentence", "variant", "source", "sentence_domain"]
            rows = [
                validated("s1", "Uma frase natural em português brasileiro.", source=source_by_id["s1"]),
                validated("s6", "Outra frase brasileira para validação.", source=source_by_id["s6"]),
                validated("s8", "Uma frase independente para teste.", source=source_by_id["s8"]),
            ]
            write_tsv(path, fields, rows)
            output = Path(td) / "candidate"
            report = prepare_candidate(
                root,
                output,
                dataset_card_url="https://mozilladatacollective.com/datasets/example-card-id",
            )
            self.assertTrue(report["statistics"]["source_split_independence_passed"])
            self.assertEqual(report["statistics"]["cross_split_source_family_count"], 0)

    def test_duplicate_text_is_not_repeated_across_train_validation_test(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td) / "input"
            self.build_input(root)
            # Replace validation sentence with a normalized duplicate of train.
            dev = [
                clip("s1b", "UMA FRASE NATURAL EM PORTUGUÊS BRASILEIRO.")
            ]
            write_tsv(root / "dev.tsv", list(dev[0].keys()), dev)
            write_tsv(
                root / "validated_sentences.tsv",
                ["sentence_id", "sentence", "variant", "source", "sentence_domain"],
                [
                    # Validation appears first in the table, but train must win.
                    validated("s1b", "UMA FRASE NATURAL EM PORTUGUÊS BRASILEIRO."),
                    validated("s1", "Uma frase natural em português brasileiro."),
                    validated("s8", "Uma frase independente para teste."),
                ],
            )
            output = Path(td) / "candidate"
            report = prepare_candidate(root, output, dataset_card_url="https://mozilladatacollective.com/datasets/example-card-id")
            self.assertEqual(report["statistics"]["accepted_unique_sentences"]["train"], 1)
            self.assertEqual(report["statistics"]["accepted_unique_sentences"]["validation"], 0)
            self.assertGreater(report["statistics"]["rejected_by_reason"]["duplicate_across_or_within_splits"], 0)

    def test_sentence_without_source_is_not_accepted_for_training_candidate(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td) / "input"
            self.build_input(root)
            write_tsv(
                root / "validated_sentences.tsv",
                ["sentence_id", "sentence", "variant", "source", "sentence_domain"],
                [validated("s1", "Uma frase natural em português brasileiro.", source="")],
            )
            output = Path(td) / "candidate"
            report = prepare_candidate(
                root, output, dataset_card_url="https://mozilladatacollective.com/datasets/example-card-id"
            )
            self.assertEqual(report["statistics"]["accepted_unique_sentences"]["train"], 0)
            self.assertEqual(report["statistics"]["rejected_by_reason"]["missing_sentence_source"], 1)

    def test_duplicate_sentence_id_inside_clip_split_is_blocked(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td) / "input"
            self.build_input(root)
            train = [
                clip("duplicate-id", "Primeira frase de exemplo."),
                clip("duplicate-id", "Outra frase com o mesmo id."),
            ]
            write_tsv(root / "train.tsv", list(train[0].keys()), train)
            output = Path(td) / "candidate"
            with self.assertRaisesRegex(ValueError, "sentence_id duplicado"):
                prepare_candidate(
                    root, output, dataset_card_url="https://mozilladatacollective.com/datasets/example-card-id"
                )

    def test_duplicate_sentence_id_in_validated_text_table_is_blocked(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td) / "input"
            self.build_input(root)
            write_tsv(
                root / "validated_sentences.tsv",
                ["sentence_id", "sentence", "variant", "source", "sentence_domain"],
                [
                    validated("s1", "Uma frase natural em português brasileiro."),
                    validated("s1", "Uma segunda frase com id repetido."),
                ],
            )
            output = Path(td) / "candidate"
            with self.assertRaisesRegex(ValueError, "duplicado em validated_sentences"):
                prepare_candidate(
                    root, output, dataset_card_url="https://mozilladatacollective.com/datasets/example-card-id"
                )

    def test_same_sentence_id_in_two_splits_is_blocked(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td) / "input"
            self.build_input(root)
            dev = [clip("s1", "Outra frase com id repetido.")]
            write_tsv(root / "dev.tsv", list(dev[0].keys()), dev)
            output = Path(td) / "candidate"
            with self.assertRaisesRegex(ValueError, "mais de um split"):
                prepare_candidate(root, output, dataset_card_url="https://mozilladatacollective.com/datasets/example-card-id")

    def test_missing_reported_file_or_card_url_fails_closed(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td) / "input"
            self.build_input(root)
            (root / "reported.tsv").unlink()
            with self.assertRaisesRegex(FileNotFoundError, "reported.tsv"):
                prepare_candidate(root, Path(td) / "candidate", dataset_card_url="https://mozilladatacollective.com/datasets/example-card-id")

        with tempfile.TemporaryDirectory() as td:
            root = Path(td) / "input"
            self.build_input(root)
            with self.assertRaisesRegex(ValueError, "cartão exato"):
                prepare_candidate(root, Path(td) / "candidate", dataset_card_url="https://example.org/not-an-mdc-card")

    def test_output_cannot_be_written_inside_source_package(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td) / "input"
            self.build_input(root)
            with self.assertRaisesRegex(ValueError, "fora do diretório original"):
                prepare_candidate(root, root / "candidate", dataset_card_url="https://mozilladatacollective.com/datasets/example-card-id")


    def test_existing_empty_output_directory_is_rejected(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td) / "input"
            self.build_input(root)
            output = Path(td) / "candidate"
            output.mkdir()
            with self.assertRaisesRegex(FileExistsError, "já existe"):
                prepare_candidate(root, output, dataset_card_url="https://mozilladatacollective.com/datasets/example-card-id")
            self.assertEqual(list(output.iterdir()), [])

if __name__ == "__main__":
    unittest.main()
