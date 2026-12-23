import json
import tempfile
import unittest
from pathlib import Path

from scripts.validar_splits_autoria_canonico import DEFAULT_MANIFEST, validate


class CanonicalAuthorSplitTests(unittest.TestCase):
    def test_manifest_has_one_unique_assignment_for_all_fourteen_works(self):
        report = validate(DEFAULT_MANIFEST)
        self.assertEqual(report["partition_counts"], {
            "pretrain_train": 4,
            "validation_holdout": 1,
            "test_holdout": 1,
            "hold": 8,
        })

    def test_validation_and_test_authors_are_unseen_and_disjoint(self):
        report = validate(DEFAULT_MANIFEST)
        self.assertEqual(report["validation_authors"], ["José de Alencar"])
        self.assertEqual(report["test_authors"], ["Aluísio Azevedo"])
        self.assertTrue(set(report["validation_authors"]).isdisjoint(report["training_authors_including_baseline"]))
        self.assertTrue(set(report["test_authors"]).isdisjoint(report["training_authors_including_baseline"]))

    def test_dominant_author_concentration_remains_blocked(self):
        report = validate(DEFAULT_MANIFEST)
        self.assertEqual(report["diversity_gate"], "blocked_dominant_author_share")
        self.assertGreater(report["projected_machado_share"], 0.50)

    def test_permissions_and_hashes_stay_blocked(self):
        report = validate(DEFAULT_MANIFEST)
        self.assertTrue(report["all_training_permissions_false"])
        self.assertTrue(report["candidate_archive_sha256_verified"])
        self.assertTrue(report["clean_text_hashes_reverified"])
        self.assertFalse(report["original_source_file_bytes_independently_reverified"])
        self.assertFalse(report["sft_started"])
        self.assertFalse(report["publication_approved"])

    def test_candidate_manifest_contains_clean_text_hashes_but_keeps_source_hash_caveat(self):
        data = json.loads(DEFAULT_MANIFEST.read_text(encoding="utf-8"))
        for partition in data["partitions"].values():
            for row in partition:
                hashes = row["file_hashes"]
                self.assertEqual(len(hashes["cleaned_text_sha256"]), 64)
                self.assertEqual(hashes["clean_text_hash_status"],
                    "recomputed_from_downloaded_candidate_artifact_and_matches_manifest")
                self.assertEqual(hashes["source_hash_status"],
                    "recorded_by_acquisition_workflow_not_independently_recomputed_in_this_session")

    def test_same_author_cannot_be_inserted_into_validation(self):
        data = json.loads(DEFAULT_MANIFEST.read_text(encoding="utf-8"))
        data["partitions"]["validation_holdout"][0]["author"] = "Machado de Assis"
        with tempfile.TemporaryDirectory() as td:
            path = Path(td) / "manifest.json"
            path.write_text(json.dumps(data), encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "Validation contém autoria"):
                validate(path)

    def test_hold_item_cannot_be_marked_for_training(self):
        data = json.loads(DEFAULT_MANIFEST.read_text(encoding="utf-8"))
        data["partitions"]["hold"][0]["permissions"]["training_permission"] = True
        with tempfile.TemporaryDirectory() as td:
            path = Path(td) / "manifest.json"
            path.write_text(json.dumps(data), encoding="utf-8")
            with self.assertRaises(PermissionError):
                validate(path)


if __name__ == "__main__":
    unittest.main()
