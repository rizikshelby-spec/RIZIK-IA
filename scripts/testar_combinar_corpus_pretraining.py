import hashlib
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from scripts.combinar_corpus_pretraining import combine_corpora
from validar_corpus import validate_text_corpus


def write_fixture(root: Path, corpus_id: str, prefix: str):
    root.mkdir(parents=True)
    (root / "textos").mkdir()
    sources = []
    documents = []
    for index, split in enumerate(
        ["train", "train", "train", "validation", "test"], start=1
    ):
        source_id = f"{prefix}-{index}"
        text = (
            f"Documento {index} do corpus {corpus_id}. "
            + ("Texto autorizado em português para teste de combinação. " * 30)
            + "\n"
        )
        relative = f"textos/{source_id}.txt"
        raw = text.encode("utf-8")
        (root / relative).write_bytes(raw)
        sources.append({
            "id": source_id,
            "title": f"Texto autorizado {index}",
            "author": "Responsável oficial",
            "license": "Custom-Authorized",
            "license_url": "",
            "url": f"https://example.org/{source_id}",
            "review_note": "Permissão individual documentada para teste automatizado, sem conteúdo real.",
            "permission_reference": "fixture-authorized-corpus-test",
            "training_permission": True,
            "commercial_use_allowed": True,
            "legal_reviewed": True,
        })
        documents.append({
            "path": relative,
            "source_id": source_id,
            "sha256": hashlib.sha256(raw).hexdigest(),
            "split": split,
            "characters": len(text),
        })
    manifest = {
        "schema_version": 1,
        "corpus_id": corpus_id,
        "sources": sources,
        "documents": documents,
        "excluded_acts": ["Lei 11.340/2006"] if prefix == "legal" else [],
    }
    (root / "fontes.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8"
    )


class CombinePretrainingCorpusTests(unittest.TestCase):
    def test_cli_resolves_repository_modules_from_external_working_directory(self):
        script = Path(__file__).resolve().with_name("combinar_corpus_pretraining.py")
        with tempfile.TemporaryDirectory() as cwd:
            result = subprocess.run(
                [sys.executable, str(script), "--help"],
                cwd=cwd,
                capture_output=True,
                text=True,
                check=False,
            )
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("--gutenberg-dir", result.stdout)

    def test_combines_independently_validated_sources_and_preserves_whole_work_splits(self):
        with tempfile.TemporaryDirectory() as td:
            base = Path(td)
            gutenberg = base / "gutenberg"
            legislation = base / "legislation"
            output = base / "combined"
            write_fixture(gutenberg, "bach-gutenberg-fixture", "book")
            write_fixture(legislation, "official-legislation-fixture", "legal")

            report = combine_corpora(gutenberg, legislation, output)
            self.assertEqual(report["total_documents"], 10)
            self.assertEqual(report["total_sources"], 10)
            self.assertEqual(report["document_counts"], {
                "test": 2, "train": 6, "validation": 2
            })
            self.assertTrue(report["all_text_hashes_verified"])
            self.assertTrue(report["whole_document_splits_preserved"])
            self.assertFalse(report["training_started"])
            self.assertFalse(report["active_corpus_modified"])
            self.assertFalse(report["checkpoint_modified"])
            self.assertIn("Lei 11.340/2006", report["excluded_acts"])

            validation = validate_text_corpus(output, output / "fontes.json")
            self.assertEqual(validation["documents"], 10)
            manifest = json.loads((output / "fontes.json").read_text(encoding="utf-8"))
            self.assertEqual(len(manifest["sources"]), 10)
            self.assertEqual(len({item["source_id"] for item in manifest["documents"]}), 10)
            for item in manifest["documents"]:
                self.assertTrue((output / item["path"]).is_file())
                self.assertIn(item["split"], {"train", "validation", "test"})
                self.assertIn("origin", item["families"])

    def test_duplicate_source_ids_across_inputs_are_rejected(self):
        with tempfile.TemporaryDirectory() as td:
            base = Path(td)
            gutenberg = base / "gutenberg"
            legislation = base / "legislation"
            output = base / "combined"
            write_fixture(gutenberg, "bach-gutenberg-fixture", "same")
            write_fixture(legislation, "official-legislation-fixture", "same")
            with self.assertRaisesRegex(ValueError, "ID de fonte duplicado"):
                combine_corpora(gutenberg, legislation, output)

    def test_source_without_training_permission_is_rejected(self):
        with tempfile.TemporaryDirectory() as td:
            base = Path(td)
            gutenberg = base / "gutenberg"
            legislation = base / "legislation"
            output = base / "combined"
            write_fixture(gutenberg, "bach-gutenberg-fixture", "book")
            write_fixture(legislation, "official-legislation-fixture", "legal")
            manifest_path = legislation / "fontes.json"
            manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
            manifest["sources"][0]["training_permission"] = False
            manifest_path.write_text(json.dumps(manifest), encoding="utf-8")
            # The strict corpus validator rejects the source manifest before
            # combination; its public contract uses ValueError for invalid manifests.
            with self.assertRaisesRegex(ValueError, "training_permission"):
                combine_corpora(gutenberg, legislation, output)


if __name__ == "__main__":
    unittest.main()
