import hashlib
import json
import tempfile
import unittest
from pathlib import Path

from scripts.gerar_fila_revisao_dataseek import generate_review_queue


class DataseekReviewQueueTests(unittest.TestCase):
    def _write_doc(self, root, source_id, doc_id, text):
        rel = Path("textos") / source_id.lower() / f"{doc_id}.txt"
        path = root / "pretraining_text" / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        raw = text.encode("utf-8")
        path.write_bytes(raw)
        return {
            "path": rel.as_posix(),
            "source_id": source_id,
            "document_id": doc_id,
            "title": doc_id,
            "category": "pretraining",
            "source_dataset": "dataset/example",
            "source_revision": "a" * 40,
            "upstream_source": "Fonte original",
            "original_family": f"family:{doc_id}",
            "families": {"origin": f"origin:{doc_id}"},
            "sha256": hashlib.sha256(raw).hexdigest(),
            "chunk_count": 2,
        }

    def test_generates_deterministic_stratified_queue_and_never_approves(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            (root / "pretraining_text").mkdir()
            docs = []
            for source in ("BOOKS", "DOU"):
                for i in range(4):
                    docs.append(self._write_doc(
                        root, source, f"doc-{i}",
                        ("Texto português para revisão de direitos e dados pessoais. " * 40) + str(i)
                    ))
            manifest = {
                "status": "quarantined_pending_human_review",
                "training_permission": False,
                "documents": docs,
            }
            (root / "pretraining_text" / "fontes.json").write_text(
                json.dumps(manifest), encoding="utf-8"
            )

            output = root / "fila.jsonl"
            report1 = generate_review_queue(root, output, per_source=2, excerpt_chars=300)
            rows1 = [json.loads(line) for line in output.read_text(encoding="utf-8").splitlines()]
            report2 = generate_review_queue(root, output, per_source=2, excerpt_chars=300)
            rows2 = [json.loads(line) for line in output.read_text(encoding="utf-8").splitlines()]

            self.assertEqual(report1, report2)
            self.assertEqual(report1["review_items"], 4)
            self.assertEqual(report1["sources"]["BOOKS"]["documents_sampled"], 2)
            self.assertEqual(report1["sources"]["DOU"]["documents_sampled"], 2)
            self.assertEqual([r["review_id"] for r in rows1], [r["review_id"] for r in rows2])
            self.assertTrue(all(r["review"]["approved_for_training"] is False for r in rows1))
            self.assertTrue(all(r["review"]["rights_status"] == "" for r in rows1))
            self.assertTrue(all(r["sample_text_included"] is False for r in rows1))
            self.assertTrue(all("sample_text" not in r for r in rows1))
            self.assertTrue(all(len(r["sample_text_sha256"]) == 64 for r in rows1))
            self.assertFalse(report1["raw_text_included"])
            self.assertFalse(report1["training_permission"])
            self.assertFalse(report1["training_started"])

    def test_rejects_manifest_without_quarantine(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            (root / "pretraining_text").mkdir()
            (root / "pretraining_text" / "fontes.json").write_text(
                json.dumps({"status": "approved_for_training", "training_permission": True, "documents": []}),
                encoding="utf-8",
            )
            with self.assertRaisesRegex(ValueError, "quarentena"):
                generate_review_queue(root, root / "queue.jsonl")

    def test_rejects_modified_document_hash(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            (root / "pretraining_text").mkdir()
            doc = self._write_doc(root, "BOOKS", "doc-1", "Texto original " * 100)
            (root / "pretraining_text" / "fontes.json").write_text(
                json.dumps({
                    "status": "quarantined_pending_human_review",
                    "training_permission": False,
                    "documents": [doc],
                }),
                encoding="utf-8",
            )
            (root / "pretraining_text" / doc["path"]).write_text(
                "Texto adulterado " * 100, encoding="utf-8"
            )
            with self.assertRaisesRegex(ValueError, "SHA-256"):
                generate_review_queue(root, root / "queue.jsonl")


if __name__ == "__main__":
    unittest.main()
