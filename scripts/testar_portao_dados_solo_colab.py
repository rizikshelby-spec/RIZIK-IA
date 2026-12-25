import hashlib
import json
import tempfile
import unittest
from pathlib import Path

from scripts.portao_dados_solo_colab import filter_manifest


def make_source(root: Path, source_id="ok", payload=b"texto autorizado"):
    rel = f"{source_id}.txt"
    path = root / rel
    path.write_bytes(payload)
    return {
        "id": source_id,
        "path": rel,
        "sha256": hashlib.sha256(payload).hexdigest(),
        "license": {
            "name": "Apache-2.0",
            "verified": True,
            "evidence_url": "https://www.apache.org/licenses/LICENSE-2.0",
        },
        "obligations": ["Manter aviso Apache-2.0"],
        "commercial_use_allowed": True,
        "uses": ["sft"],
        "status": "approved",
        "quality_status": "approved",
        "quarantine": False,
        "rejected": False,
    }


class SoloDataGateTests(unittest.TestCase):
    def test_verified_commercial_source_is_allowed_without_review_slots(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            source = make_source(root)
            report = filter_manifest({"sources": [source]}, root)
            self.assertEqual(report["allowed_count"], 1)
            self.assertEqual(report["blocked_count"], 0)
            self.assertNotIn("reviewer_pseudonym", source)

    def test_one_blocked_source_does_not_block_other_verified_source(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            good = make_source(root, "good")
            bad = make_source(root, "bad")
            bad["license"]["verified"] = False
            report = filter_manifest({"sources": [good, bad]}, root)
            self.assertEqual([x["source_id"] for x in report["allowed"]], ["good"])
            self.assertEqual(report["blocked_count"], 1)
            self.assertIn("licença apenas declarada ou sem comprovação verificável", report["blocked"][0]["reasons"])
            self.assertTrue(report["training_may_proceed_with_allowed_sources"])

    def test_license_claim_without_evidence_is_blocked(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            source = make_source(root)
            source["license"] = "Apache-2.0"
            source.pop("license_evidence_url", None)
            report = filter_manifest({"sources": [source]}, root)
            self.assertEqual(report["blocked_count"], 1)
            self.assertIn("licença apenas declarada ou sem comprovação verificável", report["blocked"][0]["reasons"])


    def test_singular_obligation_field_is_accepted_for_solo_sft_source(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            source = make_source(root)
            source.pop("obligations", None)
            source["obligation"] = "Manter aviso Apache-2.0."
            report = filter_manifest({"sources": [source]}, root)
            self.assertEqual(report["allowed_count"], 1)
            self.assertEqual(report["allowed"][0]["obligations"], ["Manter aviso Apache-2.0."])

    def test_pr350_manifest_fields_license_evidence_and_attribution_obligations(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            source = make_source(root)
            source["license"] = "Apache-2.0"
            source["license_evidence_url"] = "https://www.apache.org/licenses/LICENSE-2.0"
            source["legal_reviewed"] = True
            source.pop("obligations")
            source["attribution_obligations"] = ["Manter aviso Apache-2.0"]
            report = filter_manifest({"sources": [source]}, root)
            self.assertEqual(report["allowed_count"], 1)

    def test_noncommercial_source_is_blocked(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            source = make_source(root)
            source["commercial_use_allowed"] = False
            report = filter_manifest({"sources": [source]}, root)
            self.assertIn("uso comercial não autorizado ou não comprovado", report["blocked"][0]["reasons"])

    def test_hash_mismatch_is_blocked(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            source = make_source(root)
            (root / source["path"]).write_text("conteúdo adulterado", encoding="utf-8")
            report = filter_manifest({"sources": [source]}, root)
            self.assertIn("SHA-256 divergente do manifesto", report["blocked"][0]["reasons"])


    def test_explicit_training_permission_false_is_blocked(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            source = make_source(root)
            source["training_permission"] = False
            report = filter_manifest({"sources": [source]}, root)
            self.assertIn("treinamento explicitamente não autorizado no manifesto", report["blocked"][0]["reasons"])

    def test_quarantine_is_blocked(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            source = make_source(root)
            source["quarantine"] = True
            report = filter_manifest({"sources": [source]}, root)
            self.assertIn("fonte em quarentena/pendente", report["blocked"][0]["reasons"])

    def test_rejected_material_is_blocked(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            source = make_source(root)
            source["rejected"] = True
            report = filter_manifest({"sources": [source]}, root)
            self.assertIn("material reprovado por qualidade", report["blocked"][0]["reasons"])

    def test_frozen_cases_are_blocked(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            source = make_source(root)
            source["path"] = "avaliacao/casos.jsonl"
            report = filter_manifest({"sources": [source]}, root)
            self.assertIn("caso congelado/31 casos: exclusão obrigatória", report["blocked"][0]["reasons"])

    def test_missing_license_obligations_or_use_is_blocked(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            source = make_source(root)
            source["obligations"] = []
            source["uses"] = []
            report = filter_manifest({"sources": [source]}, root)
            reasons = report["blocked"][0]["reasons"]
            self.assertIn("obrigações da licença ausentes", reasons)
            self.assertIn("uso de pré-treino/SFT não autorizado no manifesto; conhecimento com fonte não é treino", reasons)

    def test_historical_zero_review_record_is_preserved_not_fabricated(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            source = make_source(root)
            historical = {
                "documents": 44,
                "review_slots": 132,
                "completed_opinions": 0,
                "independent_reviews_claimed": False,
            }
            report = filter_manifest({"sources": [source], "historical_review_record": historical}, root)
            self.assertEqual(report["historical_review_record"], historical)
            self.assertEqual(report["allowed_count"], 1)

    def test_historical_record_cannot_claim_solo_check_as_independent_review(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            with self.assertRaisesRegex(ValueError, "verificação solo"):
                filter_manifest({"sources": [], "historical_review_record": {
                    "documents": 44, "review_slots": 132, "completed_opinions": 0,
                    "independent_reviews_claimed": True,
                }}, root)


    def test_knowledge_only_source_is_not_used_for_training(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            source = make_source(root)
            source["uses"] = ["knowledge_with_source"]
            report = filter_manifest({"sources": [source]}, root)
            self.assertEqual(report["blocked_count"], 1)
            self.assertTrue(any("conhecimento com fonte não é treino" in reason for reason in report["blocked"][0]["reasons"]))

    def test_solo_owner_check_is_not_required_or_called_independent(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            source = make_source(root)
            source["solo_check"] = {"performed_by": "project_owner", "decision": "checked"}
            report = filter_manifest({"sources": [source]}, root)
            self.assertEqual(report["allowed_count"], 1)
            self.assertNotIn("independent_review", report["allowed"][0])

    def test_duplicate_source_id_is_blocked_without_blocking_other_source(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            good = make_source(root, "good")
            duplicate = make_source(root, "good")
            report = filter_manifest({"sources": [good, duplicate]}, root)
            self.assertEqual(report["allowed_count"], 1)
            self.assertEqual(report["blocked_count"], 1)


if __name__ == "__main__":
    unittest.main()
