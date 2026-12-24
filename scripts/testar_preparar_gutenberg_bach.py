import copy
import json
import tempfile
import unittest
import urllib.error
from unittest.mock import patch
from pathlib import Path

from scripts.preparar_gutenberg_bach import (
    EXPECTED_HELDOUT,
    PREPARATION_STATUS,
    read_registry,
    validate_approved_batch,
    resolve_source_revision,
    download_clean_text,
    build_source_record,
)


ROOT = Path(__file__).resolve().parents[1]


class PrepareBachGutenbergTests(unittest.TestCase):
    def setUp(self):
        self.manifest = json.loads(
            (ROOT / "data/gutenberg_approved/manifest-2026-12-15.json").read_text(encoding="utf-8")
        )
        self.registry = read_registry(ROOT / "data/gutenberg_approved/rights_registry.tsv")

    def make_independently_reviewed_registry(self, manifest=None, registry=None):
        manifest = manifest or self.manifest
        result = copy.deepcopy(registry if registry is not None else self.registry)
        work_by_id = {str(work["ebook_id"]): work for work in manifest["works"]}
        specs = {
            "content": ("reviewer-content", ("edition_integrity_verified", "third_party_materials_reviewed", "privacy_reviewed")),
            "rights": ("reviewer-rights", ("jurisdiction_brazil", "rights_verified", "training_permitted", "adaptation_permitted")),
            "commercial": ("reviewer-commercial", ("model_training_permitted", "commercial_use_permitted", "checkpoint_distribution_permitted")),
        }
        for ebook_id, work in work_by_id.items():
            record = result[f"gutenberg-{ebook_id}"]
            digest = work["clean_sha256"]
            for prefix, (reviewer, scope_fields) in specs.items():
                record[f"{prefix}_reviewer_pseudonym"] = reviewer
                record[f"{prefix}_decision"] = "approve"
                record[f"{prefix}_review_date"] = "2026-12-24"
                record[f"{prefix}_evidence_ref"] = f"test-evidence-{prefix}"
                record[f"{prefix}_independent_from_project_owner"] = "yes"
                record[f"{prefix}_document_sha256"] = digest
                for field in scope_fields:
                    record[f"{prefix}_{field}"] = "yes"
        return result

    def test_legacy_owner_only_registry_is_blocked(self):
        with self.assertRaisesRegex(PermissionError, "independent content reviewer is missing"):
            validate_approved_batch(self.manifest, self.registry)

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
        reviewed = self.make_independently_reviewed_registry()
        works = validate_approved_batch(self.manifest, reviewed)
        self.assertEqual(len(works), 12)
        self.assertEqual(sum(row["split"] == "train" for row in works), 10)
        work = works[0]
        source = build_source_record(
            work,
            reviewed[f"gutenberg-{work['ebook_id']}"],
            self.manifest["evidence"],
        )
        self.assertEqual(source["review_status"], "three_independent_item_level_reviews_approved")
        self.assertEqual(source["content_review"]["document_sha256"], work["clean_sha256"])
        self.assertEqual(source["independent_rights_review"]["document_sha256"], work["clean_sha256"])
        self.assertEqual(source["commercial_review"]["document_sha256"], work["clean_sha256"])
        self.assertTrue(source["content_review"]["independent_from_project_owner"])
        self.assertEqual(
            {str(row["ebook_id"]) for row in works if row["split"] in {"validation", "test"}},
            EXPECTED_HELDOUT,
        )

    def test_source_record_keeps_independent_reviews_pending_without_fabricating_hashes(self):
        reviewed = self.make_independently_reviewed_registry()
        work = validate_approved_batch(self.manifest, reviewed)[0]
        record = reviewed[f"gutenberg-{work['ebook_id']}"]
        source = build_source_record(work, record, self.manifest["evidence"])
        self.assertEqual(source["review_status"], "three_independent_item_level_reviews_approved")
        self.assertEqual(source["independent_review_verification"], "validated_by_preparer_against_exact_text_sha256")
        self.assertFalse(source["training_authorized_by_preparer"])
        self.assertFalse(source["sft_authorized_by_preparer"])
        self.assertTrue(source["strict_preflight_required"])
        self.assertEqual(PREPARATION_STATUS, "CANDIDATE_PREPARED_PENDING_STRICT_PREFLIGHT")
        self.assertEqual(source["content_review"]["document_sha256"], work["clean_sha256"])
        self.assertTrue(source["content_review"]["independent_from_project_owner"])
        self.assertTrue(source["independent_rights_review"]["rights_verified"])
        self.assertTrue(source["commercial_review"]["checkpoint_distribution_permitted"])

    def test_expanded_batch_accepts_new_work_only_with_matching_review_record(self):
        manifest = copy.deepcopy(self.manifest)
        registry = self.make_independently_reviewed_registry(manifest, self.registry)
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
        for prefix in ("content", "rights", "commercial"):
            record[f"{prefix}_document_sha256"] = work["clean_sha256"]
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
            validate_approved_batch(manifest, self.make_independently_reviewed_registry())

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

    def test_registry_with_revoked_checkpoint_permission_is_blocked(self):
        registry = self.make_independently_reviewed_registry()
        registry["gutenberg-55752"]["checkpoint_distribution_permission"] = "no"
        with self.assertRaisesRegex(PermissionError, "checkpoint_distribution_permission"):
            validate_approved_batch(self.manifest, registry)

    def test_changed_whole_work_holdout_is_blocked(self):
        manifest = copy.deepcopy(self.manifest)
        manifest["held_out_whole_works"] = ["55752", "67935"]
        with self.assertRaisesRegex(PermissionError, "holdouts"):
            validate_approved_batch(manifest, self.make_independently_reviewed_registry())

    def test_duplicate_or_missing_registry_record_is_blocked(self):
        registry = self.make_independently_reviewed_registry()
        registry.pop("gutenberg-55752")
        with self.assertRaisesRegex(PermissionError, "reviewed rights registry"):
            validate_approved_batch(self.manifest, registry)


if __name__ == "__main__":
    unittest.main()
