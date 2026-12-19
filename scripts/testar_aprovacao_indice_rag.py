import json
import tempfile
import unittest
from pathlib import Path
from validar_aprovacao_indice_rag import validate

class TestApprovedRagPublication(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.root=Path(self.tmp.name)
        (self.root/"rag").mkdir()
        index={
            "schema_version":2,
            "algorithm":"bm25-hash-vector-v1",
            "documents":[{"source_id":"SRC-1","text":"Trecho aprovado para consulta local."}]
        }
        approval={
            "schema_version":1,
            "status":"approved",
            "scope":"public_rag",
            "sources":[{
                "source_id":"SRC-1","title":"Documento público revisado",
                "license":"CC BY 4.0","item_url":"https://example.org/doc",
                "review_status":"approved","legal_reviewed":True,
                "redistribution_allowed":True,"sha256":"a"*64
            }]
        }
        (self.root/"rag/index.json").write_text(json.dumps(index),encoding="utf-8")
        (self.root/"rag/approval.json").write_text(json.dumps(approval),encoding="utf-8")
    def tearDown(self):
        self.tmp.cleanup()
    def test_valid_approved_artifact(self):
        result=validate(self.root)
        self.assertEqual(result["status"],"approved_for_public_rag")
        self.assertEqual(result["sources"],1)
    def test_pending_candidate_is_blocked(self):
        approval=json.loads((self.root/"rag/approval.json").read_text())
        approval["sources"][0]["review_status"]="pending_human_legal_and_item_review"
        approval["sources"][0]["legal_reviewed"]=False
        approval["sources"][0]["redistribution_allowed"]=False
        (self.root/"rag/approval.json").write_text(json.dumps(approval),encoding="utf-8")
        with self.assertRaisesRegex(ValueError,"revisão jurídica"):
            validate(self.root)
    def test_unknown_source_is_blocked(self):
        index=json.loads((self.root/"rag/index.json").read_text())
        index["documents"][0]["source_id"]="UNAPPROVED"
        (self.root/"rag/index.json").write_text(json.dumps(index),encoding="utf-8")
        with self.assertRaisesRegex(ValueError,"não aprovada"):
            validate(self.root)
    def test_bad_hash_is_blocked(self):
        approval=json.loads((self.root/"rag/approval.json").read_text())
        approval["sources"][0]["sha256"]="bad"
        (self.root/"rag/approval.json").write_text(json.dumps(approval),encoding="utf-8")
        with self.assertRaisesRegex(ValueError,"SHA-256"):
            validate(self.root)

if __name__=="__main__":
    unittest.main()
