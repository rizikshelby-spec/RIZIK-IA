import copy
import json
import tempfile
import unittest
import urllib.error
from unittest.mock import patch
from pathlib import Path

from scripts.preparar_gutenberg_bach import (
    EXPECTED_HELDOUT,
    read_registry,
    validate_approved_batch,
    resolve_source_revision,
    download_clean_text,
    build_source_record,
    prepare_corpus,
)


ROOT = Path(__file__).resolve().parents[1]


class PrepareBachGutenbergTests(unittest.TestCase):
    def setUp(self):
        self.manifest = json.loads(
            (ROOT / "data/gutenberg_approved/manifest-2026-12-15.json").read_text(encoding="utf-8")
        )
        self.registry = read_registry(ROOT / "data/gutenberg_approved/rights_registry.tsv")

    def test_download_retries_transient_503_with_backoff(self):
        class Response:
            status = 200
            def __enter__(self):
                return self
            def __exit__(self, *_args):
                return False
            def read(self, limit):
                return b"Texto autorizado " * 40

        transient = urllib.error.HTTPError(
            "https://raw.githubusercontent.com/example/repo/file",
            503,
            "Backend.max_conn reached",
            hdrs=None,
            fp=None,
        )
        with patch("scripts.preparar_gutenberg_bach.urllib.request.urlopen", side_effect=[transient, Response()]) as urlopen:
            with patch("scripts.preparar_gutenberg_bach.time.sleep") as sleep:
                payload, url = download_clean_text("55797", "example/repo", "a" * 40)
        self.assertGreaterEqual(len(payload), 500)
        self.assertIn("/55797-clean.txt", url)
        self.assertEqual(urlopen.call_count, 2)
        sleep.assert_called_once_with(1)

    def test_download_does_not_retry_permanent_404(self):
        permanent = urllib.error.HTTPError(
            "https://raw.githubusercontent.com/example/repo/file",
            404,
            "Not Found",
            hdrs=None,
            fp=None,
        )
        with patch("scripts.preparar_gutenberg_bach.urllib.request.urlopen", side_effect=permanent) as urlopen:
            with patch("scripts.preparar_gutenberg_bach.time.sleep") as sleep:
                with self.assertRaisesRegex(RuntimeError, "Could not retrieve pinned Gutenberg work"):
                    download_clean_text("55797", "example/repo", "a" * 40)
        self.assertEqual(urlopen.call_count, 1)
        sleep.assert_not_called()

    def test_exact_owner_approved_batch_has_ten_train_and_two_whole_work_holdouts(self):
        works = validate_approved_batch(self.manifest, self.registry)
        self.assertEqual(len(works), 12)
        self.assertEqual(sum(row["split"] == "train" for row in works), 10)
        self.assertEqual(
            {str(row["ebook_id"]) for row in works if row["split"] in {"validation", "test"}},
            EXPECTED_HELDOUT,
        )

    def test_source_record_preserves_blank_independent_reviews_as_blocked_metadata(self):
        work = validate_approved_batch(self.manifest, self.registry)[0]
        source = build_source_record(
            work,
            self.registry[f"gutenberg-{work['ebook_id']}"],
            self.manifest["evidence"],
        )
        self.assertEqual(source["content_review"]["decision"], "")
        self.assertFalse(source["content_review"]["independent_from_project_owner"])
        self.assertFalse(source["content_review"]["privacy_reviewed"])
        self.assertEqual(source["content_review"]["document_sha256"], "")
        self.assertEqual(source["independent_rights_review"]["document_sha256"], "")
        self.assertEqual(source["commercial_review"]["document_sha256"], "")
        self.assertFalse(source["commercial_review"]["checkpoint_distribution_permitted"])

    def test_expanded_batch_accepts_new_work_only_with_matching_review_record(self):
        manifest = copy.deepcopy(self.manifest)
        registry = copy.deepcopy(self.registry)
        work = copy.deepcopy(manifest["works"][0])
        work.update({
            "ebook_id": "77777",
            "title": "Obra adicional de teste",
            "author": "Autor de teste",
            "publication_year": "1890",
            "source_url": "https://www.gutenberg.org/ebooks/77777",
            "split": "train",
            "chars": 1500,
            "clean_sha256": "a" * 64,
        })
        manifest["works"].append(work)
        record = copy.deepcopy(registry["gutenberg-55752"])
        record.update({
            "filename": "gutenberg-77777",
            "work_title": work["title"],
            "author": work["author"],
            "publication_year": work["publication_year"],
            "source_url": work["source_url"],
            "rights_note": "Fixture de teste: registro de direitos completo usado apenas para comprovar a validação de novos itens aprovados.",
        })
        registry["gutenberg-77777"] = record

        approved = validate_approved_batch(manifest, registry)
        self.assertEqual(len(approved), 13)
        self.assertEqual(sum(item["split"] == "train" for item in approved), 11)

    def test_expanded_batch_rejects_new_work_without_registry_approval(self):
        manifest = copy.deepcopy(self.manifest)
        work = copy.deepcopy(manifest["works"][0])
        work.update({
            "ebook_id": "77778",
            "title": "Obra ainda não aprovada",
            "author": "Autor não revisado",
            "publication_year": "1891",
            "source_url": "https://www.gutenberg.org/ebooks/77778",
            "split": "train",
            "chars": 1500,
            "clean_sha256": "b" * 64,
        })
        manifest["works"].append(work)
        with self.assertRaisesRegex(PermissionError, "reviewed rights registry"):
            validate_approved_batch(manifest, self.registry)

    def test_source_revision_uses_full_pinned_commit_from_manifest(self):
        repository, commit = resolve_source_revision({
            "source_repository": "rizikloop-creator/HARUNEXA",
            "source_commit": "a" * 40,
        })
        self.assertEqual(repository, "rizikloop-creator/HARUNEXA")
        self.assertEqual(commit, "a" * 40)

    def test_source_revision_rejects_unapproved_repository_or_branch_reference(self):
        with self.assertRaisesRegex(PermissionError, "reviewed HARUNEXA"):
            resolve_source_revision({
                "source_repository": "unknown-owner/unknown-repo",
                "source_commit": "a" * 40,
            })
        with self.assertRaisesRegex(PermissionError, "full pinned"):
            resolve_source_revision({
                "source_repository": "rizikloop-creator/HARUNEXA",
                "source_commit": "main",
            })

    def test_prepared_provenance_contains_pre_tokenizer_gate_metadata(self):
        manifest = copy.deepcopy(self.manifest)
        payloads = {}
        for work in manifest["works"]:
            ebook_id = str(work["ebook_id"])
            payload = (f"Texto autorizado de teste da obra {ebook_id}. " * 40).encode("utf-8")
            payloads[ebook_id] = payload
            work["clean_sha256"] = __import__("hashlib").sha256(payload).hexdigest()
            work["chars"] = len(payload.decode("utf-8"))

        def downloader(ebook_id, _repository, _commit):
            return payloads[ebook_id], f"https://example.test/{ebook_id}"

        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            manifest_path = root / "manifest.json"
            registry_path = root / "rights_registry.tsv"
            output_dir = root / "prepared"
            manifest_path.write_text(json.dumps(manifest), encoding="utf-8")
            registry_path.write_text(
                (ROOT / "data/gutenberg_approved/rights_registry.tsv").read_text(encoding="utf-8"),
                encoding="utf-8",
            )
            prepared_report = prepare_corpus(manifest_path, registry_path, output_dir, downloader=downloader)
            self.assertEqual(
                prepared_report["status"],
                "OWNER_APPROVED_BATCH_PREPARED_PENDING_INDEPENDENT_REVIEWS",
            )
            provenance = json.loads((output_dir / "fontes.json").read_text(encoding="utf-8"))

        self.assertIs(provenance["whole_document_splits_preserved"], True)
        self.assertEqual(len(provenance["documents"]), len(manifest["works"]))
        from scripts.preflight_strict_pretraining import audit_source_rights_before_tokenizer
        report = audit_source_rights_before_tokenizer(output_dir, output_dir / "fontes.json")
        self.assertEqual(report["status"], "blocked")
        self.assertFalse(report["tokenizer_training_started"])
        self.assertFalse(report["optimizer_started"])
        self.assertTrue(any("não está aprovado" in item for item in report["blockers"]))
        self.assertTrue(any("Autores literários distintos no treino" in item for item in report["blockers"]))
        self.assertTrue(any("Validation sem autoria literária inédita" in item for item in report["blockers"]))
        self.assertTrue(any("Test sem autoria literária inédita" in item for item in report["blockers"]))
        for document in provenance["documents"]:
            self.assertEqual(document["content_family"], "literature")
            self.assertTrue(document["author"])
            self.assertEqual(
                set(document["families"]),
                {"origin", "authorship", "task", "structure"},
            )
            self.assertTrue(all(document["families"].values()))

    def test_registry_with_revoked_checkpoint_permission_is_blocked(self):
        registry = copy.deepcopy(self.registry)
        registry["gutenberg-55752"]["checkpoint_distribution_permission"] = "no"
        with self.assertRaisesRegex(PermissionError, "checkpoint_distribution_permission"):
            validate_approved_batch(self.manifest, registry)

    def test_changed_whole_work_holdout_is_blocked(self):
        manifest = copy.deepcopy(self.manifest)
        manifest["held_out_whole_works"] = ["55752", "67935"]
        with self.assertRaisesRegex(PermissionError, "holdouts"):
            validate_approved_batch(manifest, self.registry)

    def test_duplicate_or_missing_registry_record_is_blocked(self):
        registry = dict(self.registry)
        registry.pop("gutenberg-55752")
        with self.assertRaisesRegex(PermissionError, "reviewed rights registry"):
            validate_approved_batch(self.manifest, registry)


if __name__ == "__main__":
    unittest.main()
