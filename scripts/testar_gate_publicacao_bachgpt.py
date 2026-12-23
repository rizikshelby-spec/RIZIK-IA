import hashlib
import json
import tempfile
import unittest
from pathlib import Path

from avaliacao.publication_gate import evaluate_publication_candidate


class PublicationGateTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root=Path(self.temp.name)
        self.model=self.root/"model.onnx"
        self.tokenizer=self.root/"tokenizer.json"
        self.corpus=self.root/"conversas.jsonl"
        self.sources=self.root/"fontes.json"
        self.model.write_bytes(b"fake-onnx-for-unit-test")
        self.tokenizer.write_text("{}",encoding="utf-8")
        self.corpus.write_text(
            json.dumps({"source_id":"S1","user":"Pergunta","assistant":"Resposta"})+"\n",
            encoding="utf-8"
        )
        self.sources.write_text(json.dumps({
            "schema_version":1,
            "sources":[{
                "id":"S1","title":"Fonte autorizada","author":"Equipe",
                "license":"Original-Author","training_permission":True,
                "commercial_use_allowed":False,"legal_reviewed":False,
                "review_note":"Conteúdo de treinamento autorizado.",
                "permission_reference":"Autorização documentada."
            }]
        },ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
        model_hash=hashlib.sha256(self.model.read_bytes()).hexdigest()
        self.approval={
            "approved":True,"approved_model_sha256":model_hash,
            "reviewer":"Revisor","reviewed_at_utc":"2026-12-20T00:00:00Z","notes":"Revisado."
        }
        self.report={"status":"completed","model_onnx_sha256":model_hash,"quality_gate":{"passed":True}}
        self.manifest={
            "initialized_from_pretrained":True,
            "training_objective":"assistant-only next-token loss with explicit EOS target",
            "export_verified":True,
            "export_verification":{"status":"passed"},
            "onnx_sha256":model_hash,
            "dataset_sha256":hashlib.sha256(self.corpus.read_bytes()).hexdigest(),
            "source_manifest_sha256":hashlib.sha256(self.sources.read_bytes()).hexdigest(),
            "training_source_ids":["S1"]
        }

    def evaluate(self):
        return evaluate_publication_candidate(
            self.approval,self.report,self.manifest,
            self.model,self.tokenizer,self.corpus,self.sources
        )

    def test_candidate_passes_only_with_exact_hashes_and_current_permission(self):
        result=self.evaluate()
        self.assertTrue(result["passed"],result["reasons"])

    def test_revoked_training_permission_blocks_publication(self):
        source=json.loads(self.sources.read_text(encoding="utf-8"))
        source["sources"][0]["training_permission"]=False
        self.sources.write_text(json.dumps(source),encoding="utf-8")
        self.manifest["source_manifest_sha256"]=hashlib.sha256(self.sources.read_bytes()).hexdigest()
        result=self.evaluate()
        self.assertFalse(result["passed"])
        self.assertTrue(any("revogada" in reason for reason in result["reasons"]))

    def test_changed_corpus_blocks_stale_candidate(self):
        self.corpus.write_text(
            json.dumps({"source_id":"S1","user":"Nova pergunta","assistant":"Nova resposta"})+"\n",
            encoding="utf-8"
        )
        result=self.evaluate()
        self.assertFalse(result["passed"])
        self.assertTrue(any("corpus diferente" in reason for reason in result["reasons"]))

    def test_changed_source_manifest_blocks_stale_candidate(self):
        source=json.loads(self.sources.read_text(encoding="utf-8"))
        source["sources"][0]["review_note"]="A permissão mudou depois do treinamento."
        self.sources.write_text(json.dumps(source),encoding="utf-8")
        result=self.evaluate()
        self.assertFalse(result["passed"])
        self.assertTrue(any("manifesto de permissões mudou" in reason for reason in result["reasons"]))

    def test_missing_provenance_blocks_legacy_candidate(self):
        self.manifest.pop("source_manifest_sha256")
        self.manifest.pop("training_source_ids")
        result=self.evaluate()
        self.assertFalse(result["passed"])
        self.assertTrue(any("manifesto de permissões mudou" in reason for reason in result["reasons"]))

    def test_revoked_human_approval_blocks_publication(self):
        self.approval["approved"]=False
        result=self.evaluate()
        self.assertFalse(result["passed"])
        self.assertTrue(any("revisão humana não aprovou" in reason for reason in result["reasons"]))


if __name__=="__main__":
    unittest.main()
