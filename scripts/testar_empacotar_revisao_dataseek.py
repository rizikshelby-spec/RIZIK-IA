import json
import tempfile
import unittest
from pathlib import Path

from scripts.empacotar_revisao_dataseek_metadados import package_metadata_only


class DataseekMetadataBundleTests(unittest.TestCase):
    def test_bundle_contains_metadata_but_no_source_text_files(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            corpus = root / "corpus"
            pretraining = corpus / "pretraining_text"
            pretraining.mkdir(parents=True)
            texts = pretraining / "textos"
            texts.mkdir()
            (texts / "book.txt").write_text("Texto reservado que não pode ir ao artefato público.", encoding="utf-8")
            manifest = {
                "schema_version": 1,
                "status": "quarantined_pending_human_review",
                "training_permission": False,
                "sources": [{
                    "id": "S1",
                    "title": "Fonte",
                    "license": "CC0-1.0",
                    "training_permission": False,
                    "commercial_use_allowed": False,
                    "legal_reviewed": False,
                }],
                "documents": [{
                    "source_id": "S1",
                    "document_id": "DOC1",
                    "path": "textos/book.txt",
                    "sha256": "a" * 64,
                    "title": "Livro",
                    "source_metadata": {"private_text": "não deve copiar"},
                    "families": {"origin": "book:1"},
                }],
            }
            (pretraining / "fontes.json").write_text(json.dumps(manifest), encoding="utf-8")
            (pretraining / "relatorio_agrupamento.json").write_text(
                json.dumps({"documents_total": 1, "training_permission": False}),
                encoding="utf-8",
            )
            (corpus / "relatorio_importacao.json").write_text(
                json.dumps({"documents_accepted_total": 1, "training_permission": False}),
                encoding="utf-8",
            )
            (corpus / "fila_revisao.jsonl").write_text(
                json.dumps({
                    "review_id": "review:S1:DOC1",
                    "document_id": "DOC1",
                    "sample_text_included": False,
                    "sample_text_sha256": "b" * 64,
                    "review": {"approved_for_training": False},
                }) + "\n",
                encoding="utf-8",
            )
            (corpus / "fila_revisao.report.json").write_text(
                json.dumps({"review_items": 1, "raw_text_included": False}),
                encoding="utf-8",
            )

            output = root / "review_bundle"
            report = package_metadata_only(corpus, output)
            self.assertEqual(report["documents"], 1)
            self.assertFalse(report["raw_text_included"])
            self.assertFalse(report["training_permission"])
            self.assertEqual([p.name for p in output.rglob("*.txt")], ["LEIA-ME.txt"])
            self.assertFalse(list(output.rglob("*.parquet")))
            self.assertFalse(list(output.rglob("*.pdf")))
            safe_manifest = json.loads((output / "fontes.json").read_text(encoding="utf-8"))
            self.assertNotIn("source_metadata", safe_manifest["documents"][0])
            self.assertFalse(safe_manifest["training_permission"])
            self.assertEqual(
                safe_manifest["human_review_attestation"]["status"],
                "user_reports_reviewed",
            )
            self.assertFalse(
                safe_manifest["human_review_attestation"]["item_level_decisions_recorded"]
            )
            self.assertFalse(
                safe_manifest["human_review_attestation"]["training_permission_granted"]
            )
            self.assertIn("conteúdo integral", (output / "LEIA-ME.txt").read_text(encoding="utf-8").casefold())

    def test_bundle_rejects_queue_that_contains_raw_text(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            pretraining = root / "corpus" / "pretraining_text"
            pretraining.mkdir(parents=True)
            (pretraining / "fontes.json").write_text(
                json.dumps({
                    "status": "quarantined_pending_human_review",
                    "training_permission": False,
                    "sources": [],
                    "documents": [],
                }),
                encoding="utf-8",
            )
            (root / "corpus" / "fila_revisao.jsonl").write_text(
                json.dumps({"sample_text": "texto sensível", "document_id": "DOC"}) + "\n",
                encoding="utf-8",
            )
            with self.assertRaisesRegex(ValueError, "texto bruto"):
                package_metadata_only(root / "corpus", root / "bundle")


if __name__ == "__main__":
    unittest.main()
