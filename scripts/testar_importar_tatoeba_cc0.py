import csv
import io
import json
import tarfile
import tempfile
import unittest
from pathlib import Path

from scripts.importar_tatoeba_cc0 import (
    ARCHIVES,
    CC0_LICENSE,
    SOURCE_ID,
    author_family,
    download_archives,
    validate_official_redirect,
    prepare_rows,
    read_archive_rows,
    sha256_file,
    validate_snapshot_metadata,
    write_candidate,
)


def metadata():
    rows = []
    for index, filename in enumerate(ARCHIVES.values()):
        rows.append({
            "filename": filename,
            "url": "https://downloads.tatoeba.org/exports/" + filename,
            "last_modified": f"Sat, 19 Dec 2026 06:{index:02d}:00 GMT",
            "size_bytes": 128 + index,
            "sha256": (str(index + 1) * 64),
        })
    return rows


def snapshot():
    return validate_snapshot_metadata(metadata())


class TatoebaCC0QuarantineTests(unittest.TestCase):
    def test_only_original_cc0_por_sentences_with_matching_author_are_retained(self):
        cc0 = [
            ["1", "por", "Bom dia, Brasil!", "2026-12-19"],
            ["2", "por", "Base desconhecida.", "2026-12-19"],
            ["3", "por", "Frase traduzida.", "2026-12-19"],
            ["4", "por", "Contato pessoa@example.com", "2026-12-19"],
            ["5", "eng", "Hello world.", "2026-12-19"],
            ["6", "por", "Frase sem autor.", "2026-12-19"],
            ["7", "por", "Texto divergente.", "2026-12-19"],
        ]
        base = [
            ["1", "0"],
            ["2", r"\N"],
            ["3", "900"],
            ["4", "0"],
            ["6", "0"],
            ["7", "0"],
        ]
        detailed = [
            ["1", "por", "Bom dia, Brasil!", "alice", "2025-01-01", "2026-12-19"],
            ["2", "por", "Base desconhecida.", "bob", "2025-01-01", "2026-12-19"],
            ["3", "por", "Frase traduzida.", "carol", "2025-01-01", "2026-12-19"],
            ["4", "por", "Contato pessoa@example.com", "dave", "2025-01-01", "2026-12-19"],
            ["6", "por", "Frase sem autor.", r"\N", "2025-01-01", "2026-12-19"],
            ["7", "por", "Outro texto.", "erin", "2025-01-01", "2026-12-19"],
        ]
        records, report = prepare_rows(cc0, base, detailed, snapshot())
        self.assertEqual(len(records), 1)
        item = records[0]
        self.assertEqual(item["sentence_id"], "1")
        self.assertEqual(item["text"], "Bom dia, Brasil!")
        self.assertEqual(item["license"], CC0_LICENSE)
        self.assertEqual(item["source_id"], SOURCE_ID)
        self.assertEqual(item["originality"], "base=0")
        self.assertEqual(item["author_family"], author_family("alice"))
        self.assertNotIn("username", item)
        self.assertEqual(item["regional_variant"], "unknown")
        self.assertFalse(item["pretraining_eligible"])
        self.assertFalse(item["sft_eligible"])
        self.assertIsNone(item["split"])
        self.assertEqual(report["rejected"]["unknown_base_excluded"], 1)
        self.assertEqual(report["rejected"]["translation_excluded"], 1)
        self.assertEqual(report["rejected"]["possible_pii"], 1)
        self.assertEqual(report["rejected"]["missing_author"], 1)
        self.assertEqual(report["rejected"]["cc0_detailed_text_mismatch"], 1)
        self.assertFalse(report["training_permission"])
        self.assertFalse(report["commercial_use_allowed"])
        self.assertEqual(report["companion_metadata_license"], "CC-BY-2.0-France")
        self.assertEqual(report["metadata_attribution_status"], "pending_human_review")
        self.assertFalse(report["metadata_attribution_preserved"])
        self.assertFalse(report["legal_reviewed"])
        self.assertFalse(report["training_started"])
        self.assertFalse(report["weights_modified"])

    def test_duplicate_normalized_sentences_are_all_excluded(self):
        cc0 = [
            ["10", "por", "Olá, mundo!", "2026-12-19"],
            ["11", "por", "  olá,   MUNDO!  ", "2026-12-19"],
        ]
        base = [["10", "0"], ["11", "0"]]
        detailed = [
            ["10", "por", "Olá, mundo!", "alice", "2025-01-01", "2026-12-19"],
            ["11", "por", "  olá,   MUNDO!  ", "bob", "2025-01-01", "2026-12-19"],
        ]
        records, report = prepare_rows(cc0, base, detailed, snapshot())
        self.assertEqual(records, [])
        self.assertEqual(report["rejected"]["duplicate_normalized_sentence"], 2)

    def test_missing_base_and_missing_detail_are_never_assumed_original(self):
        cc0 = [
            ["20", "por", "Sem base.", "2026-12-19"],
            ["21", "por", "Sem detalhe.", "2026-12-19"],
        ]
        base = [["21", "0"]]
        detailed = []
        records, report = prepare_rows(cc0, base, detailed, snapshot())
        self.assertEqual(records, [])
        self.assertEqual(report["rejected"]["missing_base_record"], 1)
        self.assertEqual(report["rejected"]["missing_detailed_author_record"], 1)

    def test_snapshot_requires_exact_files_hashes_and_close_last_modified(self):
        rows = metadata()
        bad = [dict(item) for item in rows]
        bad[2]["last_modified"] = "Tue, 22 Dec 2026 06:00:00 GMT"
        with self.assertRaisesRegex(ValueError, "snapshot temporal"):
            validate_snapshot_metadata(bad)
        bad = [dict(item) for item in rows]
        bad[0]["sha256"] = "not-a-hash"
        with self.assertRaisesRegex(ValueError, "SHA-256 inválido"):
            validate_snapshot_metadata(bad)
        with self.assertRaisesRegex(ValueError, "Last-Modified ausente"):
            validate_snapshot_metadata([{**item, "last_modified": ""} for item in rows])

    def test_tar_reader_streams_expected_single_tsv_member(self):
        with tempfile.TemporaryDirectory() as td:
            path = Path(td) / ARCHIVES["cc0"]
            payload = "123\tpor\tUma frase original.\t2026-12-19\n".encode("utf-8")
            info = tarfile.TarInfo(name="sentences_CC0.csv")
            info.size = len(payload)
            with tarfile.open(path, mode="w:bz2") as archive:
                archive.addfile(info, io.BytesIO(payload))
            rows = list(read_archive_rows(path, "sentences_CC0"))
            self.assertEqual(rows, [["123", "por", "Uma frase original.", "2026-12-19"]])

    def test_candidate_artifact_never_exports_usernames_or_approves_training(self):
        cc0 = [["31", "por", "Frase original útil.", "2026-12-19"]]
        base = [["31", "0"]]
        detailed = [["31", "por", "Frase original útil.", "usuario-publico", "2025-02-01", "2026-12-19"]]
        records, report = prepare_rows(cc0, base, detailed, snapshot())
        with tempfile.TemporaryDirectory() as td:
            output = Path(td) / "candidate"
            result = write_candidate(output, records, report)
            sentence_line = (output / "sentencas.jsonl").read_text(encoding="utf-8")
            manifest = json.loads((output / "fontes.json").read_text(encoding="utf-8"))
            summary = json.loads((output / "relatorio_importacao.json").read_text(encoding="utf-8"))
            self.assertNotIn("usuario-publico", sentence_line)
            self.assertIn("author_family", sentence_line)
            self.assertNotIn("messages", sentence_line)
            self.assertEqual(manifest["source"]["license"], "CC0-1.0")
            self.assertFalse(manifest["source"]["training_permission"])
            self.assertFalse(manifest["source"]["commercial_use_allowed"])
            self.assertFalse(manifest["source"]["legal_reviewed"])
            self.assertFalse(manifest["source"]["checkpoint_distribution_permission"])
            self.assertEqual(manifest["source"]["companion_metadata_license"], "CC-BY-2.0-France")
            self.assertEqual(manifest["source"]["metadata_attribution_status"], "pending_human_review")
            self.assertFalse(manifest["source"]["metadata_attribution_preserved"])
            self.assertFalse(manifest["pretraining_eligible"])
            self.assertFalse(manifest["sft_eligible"])
            self.assertFalse(manifest["training_started"])
            self.assertEqual(summary["candidate_jsonl_sha256"], sha256_file(output / "sentencas.jsonl"))
            self.assertEqual(result["accepted_candidates"], 1)


    def test_candidate_writer_refuses_existing_output_directory(self):
        cc0 = [["42", "por", "Frase original segura.", "2026-12-19"]]
        base = [["42", "0"]]
        detailed = [["42", "por", "Frase original segura.", "alice", "2025-01-01", "2026-12-19"]]
        records, report = prepare_rows(cc0, base, detailed, snapshot())
        with tempfile.TemporaryDirectory() as td:
            output = Path(td) / "existing"
            output.mkdir()
            with self.assertRaisesRegex(FileExistsError, "não sobrescrevendo"):
                write_candidate(output, records, report)
            self.assertEqual(list(output.iterdir()), [])

    def test_downloader_rejects_preexisting_directory_before_network_access(self):
        with tempfile.TemporaryDirectory() as td:
            target = Path(td) / "existing"
            target.mkdir()
            with self.assertRaisesRegex(FileExistsError, "diretório novo"):
                download_archives(target)
            self.assertEqual(list(target.iterdir()), [])

    def test_download_redirect_must_remain_on_exact_official_host_and_path(self):
        validate_official_redirect(
            "https://downloads.tatoeba.org/exports/sentences_CC0.tar.bz2",
            "sentences_CC0.tar.bz2",
        )
        for url in (
            "http://downloads.tatoeba.org/exports/sentences_CC0.tar.bz2",
            "https://example.com/exports/sentences_CC0.tar.bz2",
            "https://downloads.tatoeba.org/other/sentences_CC0.tar.bz2",
        ):
            with self.assertRaisesRegex(ValueError, "origem não oficial"):
                validate_official_redirect(url, "sentences_CC0.tar.bz2")

if __name__ == "__main__":
    unittest.main()
