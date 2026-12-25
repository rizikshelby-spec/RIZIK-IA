import json, tempfile, unittest
from pathlib import Path
from scripts.auditar_qualidade_dialogos_ptbr import audit

class AuditQualityTests(unittest.TestCase):
    def test_counts_opening_repetition_without_claiming_semantics(self):
        with tempfile.TemporaryDirectory() as td:
            path=Path(td)/"dialogs.jsonl"
            rows=[
                {"user":"Oi","assistant":"Vamos por partes e explico."},
                {"user":"Olá","assistant":"Vamos por partes e mostro."},
                {"user":"Bom dia","assistant":"Uma forma simples de entender."},
            ]
            path.write_text("".join(json.dumps(x,ensure_ascii=False)+"\n" for x in rows),encoding="utf-8")
            report=audit(path)
            self.assertEqual(report["records"],3)
            self.assertEqual(report["unique_questions"],3)
            self.assertEqual(report["opening_3_word_unique"],2)
            self.assertFalse(report["semantic_quality_assessed"])
            self.assertFalse(report["training_authorized_by_this_report"])

    def test_manifest_permission_stays_false(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td); data=root/"dialogs.jsonl"; manifest=root/"fontes.json"
            raw=(json.dumps({"user":"Oi","assistant":"Olá."},ensure_ascii=False)+"\n").encode()
            data.write_bytes(raw)
            manifest.write_text(json.dumps({"sources":[{"id":"S1","license":"Apache-2.0","training_permission":False,"commercial_use_allowed":False,"independent_reviews_complete":False,"dataset_sha256":__import__("hashlib").sha256(raw).hexdigest()}]}),encoding="utf-8")
            report=audit(data,manifest)
            self.assertTrue(report["manifest"]["sha256_matches"])
            self.assertFalse(report["manifest"]["training_permission"])
            self.assertFalse(report["manifest"]["commercial_use_allowed"])

if __name__ == "__main__": unittest.main()
