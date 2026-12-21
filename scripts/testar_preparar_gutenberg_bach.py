import copy
import json
import tempfile
import unittest
from pathlib import Path

from scripts.preparar_gutenberg_bach import (
    EXPECTED_HELDOUT,
    read_registry,
    validate_approved_batch,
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
