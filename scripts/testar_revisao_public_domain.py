import csv
import json
import tempfile
import unittest
from pathlib import Path

from scripts.aplicar_revisao_public_domain import build_approved
from validar_corpus import read_manifest


FIELDS = [
    "source_id", "document_sha256", "rights_status", "reviewer", "review_date",
    "personal_data_status", "third_party_status", "edition_review_status",
    "jurisdiction", "rights_basis", "rights_evidence_url", "legal_reviewer",
    "legal_review_date", "legal_review_reference", "commercial_use_status",
    "commercial_reviewer", "commercial_review_date", "commercial_use_reference",
    "third_party_review_note", "notes",
]


class ReviewTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        self.manifest = self.root / "fontes.json"
        self.csv = self.root / "decisoes.csv"
        self.digest = "a" * 64
        source = {
            "id": "A", "title": "Obra de exemplo", "author": "Autora Exemplo",
            "author_death_year": 1900, "original_publication": 1880,
            "url": "https://gutenberg.pglaf.org/obra.txt",
            "license": "Public-Domain-Candidate", "sha256": self.digest, "training_permission": False,
            "commercial_use_allowed": False, "legal_reviewed": False,
            "verification_note": "Triagem preliminar; pendente de revisão humana.",
            "review_note": "Fonte candidata, ainda bloqueada.",
        }
        self.manifest.write_text(json.dumps({
            "schema_version": 1,
            "sources": [source],
            "documents": [{"path": "obra.txt", "source_id": "A", "sha256": self.digest}],
        }), encoding="utf-8")
        self.write()

    def tearDown(self):
        self.tmp.cleanup()

    def row(self, **changes):
        result = {
            "source_id": "A",
            "document_sha256": self.digest,
            "rights_status": "approved_public_domain",
            "reviewer": "Revisor de conteúdo",
            "review_date": "2026-12-20",
            "personal_data_status": "clear",
            "third_party_status": "clear",
            "edition_review_status": "clear",
            "jurisdiction": "Brasil",
            "rights_basis": (
                "A obra original foi analisada segundo a legislação brasileira aplicável, "
                "com verificação do prazo patrimonial e dos dados de autoria e publicação."
            ),
            "rights_evidence_url": "https://www.planalto.gov.br/ccivil_03/leis/l9610.htm",
            "legal_reviewer": "Revisor jurídico independente",
            "legal_review_date": "2026-12-20",
            "legal_review_reference": "PARECER-LOCAL-2026-001",
            "commercial_use_status": "approved",
            "commercial_reviewer": "Revisor comercial independente",
            "commercial_review_date": "2026-12-20",
            "commercial_use_reference": "ANALISE-COMERCIAL-2026-001",
            "third_party_review_note": (
                "Edição, tradução, notas, prefácios, imagens e demais materiais de terceiros foram inspecionados."
            ),
            "notes": "Conteúdo revisado individualmente e correspondência do hash confirmada.",
        }
        result.update(changes)
        return result

    def write(self, rows=None):
        if rows is None:
            rows = [self.row()]
        with self.csv.open("w", encoding="utf-8", newline="") as fh:
            writer = csv.DictWriter(fh, fieldnames=FIELDS)
            writer.writeheader()
            writer.writerows(rows)

    def test_approved_item_generates_downstream_compatible_manifest(self):
        result = build_approved(self.manifest, self.csv, self.root / "out")
        target = self.root / "out" / "fontes.json"
        self.assertTrue(target.is_file())
        self.assertEqual(result["status"], "approved_for_pretraining")
        self.assertTrue(result["training_permission"])
        self.assertEqual(result["sources"][0]["license"], "Public-Domain-Verified")
        self.assertTrue(result["sources"][0]["legal_reviewed"])
        self.assertTrue(result["sources"][0]["commercial_use_allowed"])
        _, sources = read_manifest(target)
        self.assertIn("A", sources)

    def test_missing_decision_is_blocked(self):
        self.write([])
        with self.assertRaisesRegex(ValueError, "decisão individual"):
            build_approved(self.manifest, self.csv, self.root / "out")

    def test_hash_mismatch_is_blocked(self):
        self.write([self.row(document_sha256="b" * 64)])
        with self.assertRaisesRegex(ValueError, "Hash divergente"):
            build_approved(self.manifest, self.csv, self.root / "out")

    def test_source_and_document_hashes_must_match(self):
        manifest = json.loads(self.manifest.read_text(encoding="utf-8"))
        manifest["sources"][0]["sha256"] = "b" * 64
        self.manifest.write_text(json.dumps(manifest), encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "Hash da fonte e do documento divergem"):
            build_approved(self.manifest, self.csv, self.root / "out")

    def test_personal_data_flag_blocks(self):
        self.write([self.row(personal_data_status="needs_review")])
        with self.assertRaisesRegex(ValueError, "personal_data_status"):
            build_approved(self.manifest, self.csv, self.root / "out")

    def test_missing_independent_legal_evidence_blocks(self):
        self.write([self.row(rights_evidence_url="")])
        with self.assertRaisesRegex(ValueError, "rights_evidence_url"):
            build_approved(self.manifest, self.csv, self.root / "out")

    def test_gutenberg_page_cannot_be_the_only_rights_evidence(self):
        self.write([self.row(rights_evidence_url="https://gutenberg.pglaf.org/obra.txt")])
        with self.assertRaisesRegex(ValueError, "independente"):
            build_approved(self.manifest, self.csv, self.root / "out")

    def test_content_reviewer_cannot_self_approve_legal_rights(self):
        self.write([self.row(legal_reviewer="Revisor de conteúdo")])
        with self.assertRaisesRegex(ValueError, "pessoa diferente"):
            build_approved(self.manifest, self.csv, self.root / "out")

    def test_commercial_use_requires_separate_attestation(self):
        self.write([self.row(commercial_use_status="pending")])
        with self.assertRaisesRegex(ValueError, "uso comercial não foi aprovado"):
            build_approved(self.manifest, self.csv, self.root / "out")

    def test_commercial_reviewer_must_be_independent(self):
        self.write([self.row(commercial_reviewer="Revisor jurídico independente")])
        with self.assertRaisesRegex(ValueError, "revisão de uso comercial"):
            build_approved(self.manifest, self.csv, self.root / "out")

    def test_duplicate_decision_is_blocked(self):
        self.write([self.row(), self.row()])
        with self.assertRaisesRegex(ValueError, "duplicado"):
            build_approved(self.manifest, self.csv, self.root / "out")

    def test_existing_output_is_never_overwritten(self):
        output = self.root / "out"
        output.mkdir()
        target = output / "fontes.json"
        target.write_text("preserve-me", encoding="utf-8")
        with self.assertRaises(FileExistsError):
            build_approved(self.manifest, self.csv, output)
        self.assertEqual(target.read_text(encoding="utf-8"), "preserve-me")


if __name__ == "__main__":
    unittest.main()
