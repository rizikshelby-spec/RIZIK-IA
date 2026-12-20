import hashlib
import json
import tempfile
import unittest
from pathlib import Path

from scripts.agrupar_dataseek_pretraining import build_grouped_corpus, _clean_text
from validar_corpus import validate_text_corpus


def text_sample(prefix):
    return (prefix + " O texto em português brasileiro contém informações sobre a história, "
            "a sociedade, a administração pública e a cultura do país. ") * 8


class GroupDataseekPretrainingTests(unittest.TestCase):
    def _source(self, source_id, title, url):
        return {
            "id": source_id,
            "title": title,
            "author": "Dataseek Team",
            "url": url,
            "license": "CC0-1.0",
            "license_url": "https://creativecommons.org/publicdomain/zero/1.0/",
            "training_permission": False,
            "commercial_use_allowed": False,
            "legal_reviewed": False,
            "review_note": "Candidato em quarentena, pendente de revisão humana.",
            "source_dataset": url,
            "source_dataset_revision": "a" * 40,
        }

    def _write_jsonl(self, path, rows):
        path.write_text(
            "".join(json.dumps(row, ensure_ascii=False) + "\n" for row in rows),
            encoding="utf-8",
        )

    def test_groups_pages_of_same_book_and_chunks_of_same_dou_matter(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            incoming = root / "incoming"
            incoming.mkdir()
            books = [
                {
                    "source_id": "DATASEEK-PTBR-BOOKS-PUBLICOS",
                    "document_id": "books:book-a.pdf:2",
                    "text": text_sample("Segunda parte do livro"),
                    "content_sha256": hashlib.sha256(_clean_text(text_sample("Segunda parte do livro")).encode()).hexdigest(),
                    "metadata": {"filename": "book-a.pdf", "row_id": 2, "book_type": "literatura"},
                },
                {
                    "source_id": "DATASEEK-PTBR-BOOKS-PUBLICOS",
                    "document_id": "books:book-a.pdf:1",
                    "text": text_sample("Primeira parte do livro"),
                    "content_sha256": hashlib.sha256(_clean_text(text_sample("Primeira parte do livro")).encode()).hexdigest(),
                    "metadata": {"filename": "book-a.pdf", "row_id": 1, "book_type": "literatura"},
                },
            ]
            dou_text_a = text_sample("Artigo principal da matéria")
            dou_text_b = text_sample("Continuação da matéria")
            dou = [
                {
                    "source_id": "DATASEEK-PTBR-DOU",
                    "document_id": "dou:123:2",
                    "text": dou_text_b,
                    "content_sha256": hashlib.sha256(_clean_text(dou_text_b).encode()).hexdigest(),
                    "metadata": {"id_materia": "123", "article_id": "2", "pub_name": "DO1", "pub_date": "2025-01-01"},
                },
                {
                    "source_id": "DATASEEK-PTBR-DOU",
                    "document_id": "dou:123:1",
                    "text": dou_text_a,
                    "content_sha256": hashlib.sha256(_clean_text(dou_text_a).encode()).hexdigest(),
                    "metadata": {"id_materia": "123", "article_id": "1", "pub_name": "DO1", "pub_date": "2025-01-01"},
                },
            ]
            self._write_jsonl(incoming / "books.jsonl", books)
            self._write_jsonl(incoming / "dou.jsonl", dou)
            (incoming / "fontes.json").write_text(
                json.dumps({
                    "schema_version": 1,
                    "sources": [
                        self._source("DATASEEK-PTBR-BOOKS-PUBLICOS", "Livros", "https://huggingface.co/datasets/dataseek/ptbr-books-publicos"),
                        self._source("DATASEEK-PTBR-DOU", "DOU", "https://huggingface.co/datasets/dataseek/ptbr-dou"),
                    ],
                }, ensure_ascii=False),
                encoding="utf-8",
            )

            out = root / "grouped"
            report = build_grouped_corpus(incoming, out)

            self.assertEqual(report["input_rows"], {"books": 2, "dou": 2})
            self.assertEqual(report["documents_total"], 2)
            self.assertEqual(report["grouped_documents"], {"books": 1, "dou": 1})
            self.assertEqual(report["accepted_text_chunks"], {"books": 2, "dou": 2})

            manifest = json.loads((out / "fontes.json").read_text(encoding="utf-8"))
            self.assertEqual(len(manifest["documents"]), 2)
            self.assertFalse(manifest["training_permission"])
            self.assertTrue(all(source["training_permission"] is False for source in manifest["sources"]))

            for document in manifest["documents"]:
                file_path = out / document["path"]
                raw = file_path.read_bytes()
                self.assertEqual(hashlib.sha256(raw).hexdigest(), document["sha256"])
                self.assertEqual(document["chunk_count"], 2)
                self.assertTrue(document["families"]["origin"])
                self.assertTrue(document["families"]["authorship"])
                self.assertTrue(document["families"]["task"])
                self.assertTrue(document["families"]["structure"])

            with self.assertRaisesRegex(ValueError, "training_permission"):
                validate_text_corpus(out, out / "fontes.json")

    def test_duplicate_chunks_are_removed_globally(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            incoming = root / "incoming"
            incoming.mkdir()
            shared = text_sample("Trecho repetido em dois registros")
            books = [
                {
                    "source_id": "DATASEEK-PTBR-BOOKS-PUBLICOS",
                    "document_id": f"books:book-{index}.pdf:{index}",
                    "text": shared,
                    "content_sha256": hashlib.sha256(_clean_text(shared).encode()).hexdigest(),
                    "metadata": {"filename": f"book-{index}.pdf", "row_id": index, "book_type": "literatura"},
                }
                for index in (1, 2)
            ]
            self._write_jsonl(incoming / "books.jsonl", books)
            self._write_jsonl(incoming / "dou.jsonl", [])
            (incoming / "fontes.json").write_text(
                json.dumps({
                    "schema_version": 1,
                    "sources": [
                        self._source("DATASEEK-PTBR-BOOKS-PUBLICOS", "Livros", "https://huggingface.co/datasets/dataseek/ptbr-books-publicos"),
                        self._source("DATASEEK-PTBR-DOU", "DOU", "https://huggingface.co/datasets/dataseek/ptbr-dou"),
                    ],
                }),
                encoding="utf-8",
            )
            report = build_grouped_corpus(incoming, root / "grouped")
            self.assertEqual(report["documents_total"], 1)
            self.assertEqual(report["duplicate_chunks_removed"], {"books": 1})

    def test_missing_or_mismatched_source_ids_are_rejected(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            incoming = root / "incoming"
            incoming.mkdir()
            body = text_sample("Texto sem origem válida")
            self._write_jsonl(incoming / "books.jsonl", [{
                "source_id": "UNKNOWN",
                "document_id": "book:unknown",
                "text": body,
                "content_sha256": hashlib.sha256(_clean_text(body).encode()).hexdigest(),
                "metadata": {"filename": "unknown.pdf", "row_id": 1},
            }])
            self._write_jsonl(incoming / "dou.jsonl", [])
            (incoming / "fontes.json").write_text(
                json.dumps({"schema_version": 1, "sources": [self._source(
                    "DATASEEK-PTBR-BOOKS-PUBLICOS", "Livros",
                    "https://huggingface.co/datasets/dataseek/ptbr-books-publicos"
                )]}),
                encoding="utf-8",
            )
            with self.assertRaisesRegex(ValueError, "source_id"):
                build_grouped_corpus(incoming, root / "grouped")


if __name__ == "__main__":
    unittest.main()
