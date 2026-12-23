import copy
import json
import tempfile
import unittest
from pathlib import Path

from scripts.preparar_gutenberg_bach import (
    EXPECTED_HELDOUT,
    read_registry,
    build_source_record,
    validate_approved_batch,
    resolve_source_revision,
)


ROOT = Path(__file__).resolve().parents[1]


class PrepareBachGutenbergTests(unittest.TestCase):
    def setUp(self):
        self.manifest = json.loads(
            (ROOT / "data/gutenberg_approved/manifest-2026-12-15.json").read_text(encoding="utf-8")
        )
        self.registry = read_registry(ROOT / "data/gutenberg_approved/rights_registry.tsv")

    def test_exact_owner_approved_batch_has_ten_train_and_two_whole_work_holdouts(self):
        works = validate_approved_batch(self.manifest, self.registry)
        self.assertEqual(len(works), 12)
        self.assertEqual(sum(row["split"] == "train" for row in works), 10)
        self.assertEqual(
            {str(row["ebook_id"]) for row in works if row["split"] in {"validation", "test"}},
            EXPECTED_HELDOUT,
        )

    def test_owner_approval_does_not_create_independent_reviews(self):
        work = self.manifest["works"][0]
        source = build_source_record(
            work,
            self.registry[f"gutenberg-{work['ebook_id']}"],
            self.manifest["evidence"],
        )
        self.assertEqual(source["review_status"], "owner_confirmed_item_level_rights_review")
        self.assertEqual(source["reviewed_document_sha256"], work["clean_sha256"])
        self.assertEqual(source["content_review"]["decision"], "")
        self.assertEqual(source["independent_rights_review"]["decision"], "")
        self.assertEqual(source["commercial_review"]["decision"], "")
        self.assertFalse(source["content_review"]["independent_from_project_owner"])
        self.assertFalse(source["independent_rights_review"]["rights_verified"])
        self.assertFalse(source["commercial_review"]["checkpoint_distribution_permitted"])
        self.assertEqual(source["content_review"]["document_sha256"], "")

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
