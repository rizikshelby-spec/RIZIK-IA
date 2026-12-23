import hashlib
import json
import tempfile
import unittest
from pathlib import Path

from scripts.auditar_corpus_combinado_pretraining import (
    annotate_manifest,
    audit_combined_bundle,
)


class CombinedPretrainingAuditTests(unittest.TestCase):
    def test_curated_taxonomy_only_accepts_known_sources(self):
        manifest = {
            "sources": [
                {"id": "gutenberg-55752", "author": "Machado de Assis"},
                {"id": "act-constituicao-1988", "author": "União Federal"},
            ],
            "documents": [
                {"path": "gutenberg/a.txt", "source_id": "gutenberg-55752", "split": "train"},
                {"path": "legislacao/a.txt", "source_id": "act-constituicao-1988", "split": "train"},
            ],
        }
        with self.assertRaisesRegex(ValueError, "IDs do pacote combinado"):
            annotate_manifest(manifest)

    def test_unknown_source_is_rejected(self):
        manifest = {
            "sources": [{"id": "unknown-source"}],
            "documents": [],
        }
        with self.assertRaisesRegex(ValueError, "taxonomia aprovada"):
            annotate_manifest(manifest)

    def test_real_audit_overlay_does_not_modify_source_manifest(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            for folder in ("gutenberg", "legislacao"):
                (root / folder).mkdir()
            source_ids = []
            docs = []
            sources = []
            # The bundle auditor requires the exact historical 23-source allowlist.
            from scripts.auditar_corpus_combinado_pretraining import (
                GUTENBERG_GENRES, OFFICIAL_LAW_IDS,
            )
            ids = [f"gutenberg-{x}" for x in GUTENBERG_GENRES] + sorted(OFFICIAL_LAW_IDS)
            for i, sid in enumerate(ids):
                family = "gutenberg" if sid.startswith("gutenberg-") else "legislacao"
                folder = root / family
                name = f"{sid}.txt"
                rel = f"{family}/{name}"
                payload = (("Texto em português " + sid + " . ") * 100).encode("utf-8")
                (folder / name).write_bytes(payload)
                split = "train" if i < 19 else ("validation" if i == 19 or i == 20 else "test")
                docs.append({
                    "path": rel,
                    "source_id": sid,
                    "split": split,
                    "sha256": hashlib.sha256(payload).hexdigest(),
                    "author": "Machado de Assis" if sid.startswith("gutenberg-") else "União",
                })
                sources.append({
                    "id": sid,
                    "author": "Machado de Assis" if sid.startswith("gutenberg-") else "União",
                    "training_permission": True,
                    "commercial_use_allowed": True,
                    "legal_reviewed": True,
                })
            manifest = {"schema_version": 1, "sources": sources, "documents": docs}
            manifest_path = root / "fontes.json"
            manifest_path.write_text(json.dumps(manifest), encoding="utf-8")
            manifest_sha = hashlib.sha256(manifest_path.read_bytes()).hexdigest()
            budget = {
                "source_manifest_sha256": manifest_sha,
                "tokenizer": {"type": "byte-bpe-v2", "vocab_size": 2048},
                "splits": {
                    "train": {"tokens_including_eos": 1_676_586},
                    "validation": {"tokens_including_eos": 120_331},
                    "test": {"tokens_including_eos": 107_843},
                },
            }
            (root / "token-budget.json").write_text(json.dumps(budget), encoding="utf-8")
            prep = {
                "status": "combined_authorized_pretraining_candidate",
                "training_started": False,
                "active_corpus_modified": False,
                "checkpoint_modified": False,
                "excluded_acts": ["Lei 11.340/2006"],
            }
            (root / "preparation-report.json").write_text(json.dumps(prep), encoding="utf-8")
            output = root / "audit.json"
            before = hashlib.sha256(manifest_path.read_bytes()).hexdigest()
            report = audit_combined_bundle(root, output)
            after = hashlib.sha256(manifest_path.read_bytes()).hexdigest()
            self.assertEqual(before, after)
            self.assertEqual(report["large_model"]["status"], "blocked")
            self.assertEqual(report["compact_model"]["status"], "blocked")
            self.assertFalse(report["summary"]["training_started"])
            self.assertTrue(output.is_file())


if __name__ == "__main__":
    unittest.main()
