import hashlib, json, tempfile, unittest
from pathlib import Path
from scripts.auditar_diversidade_pretraining import audit_pretraining_corpus

def write_corpus(root):
    sources=[]; documents=[]
    rows=[
      ("Autora Um","train","novel"),("Autor Dois","train","poetry"),
      ("Autora Três","train","short_story_collection"),("Autor Quatro","train","essay"),
      ("Autor de Validação","validation","novel"),("Autora de Teste","test","poetry")]
    for i,(author,split,genre) in enumerate(rows):
        sid=f"book-{i}"; raw=(f"Texto longo de {author} com linguagem original, diversidade sintática e conteúdo literário. "*70).encode()
        path=root/f"{sid}.txt"; path.write_bytes(raw)
        sources.append({"id":sid,"title":f"Obra {i}","author":author,"license":"Public-Domain-Reviewed-Brazil",
          "review_note":"Revisão item a item registrada para fixture de teste.","training_permission":True,
          "commercial_use_allowed":True,"legal_reviewed":True,"content_family":"literature","genre":genre})
        documents.append({"path":path.name,"source_id":sid,"sha256":hashlib.sha256(raw).hexdigest(),
          "split":split,"author":author,"content_family":"literature","genre":genre})
    (root/"fontes.json").write_text(json.dumps({"schema_version":1,"sources":sources,"documents":documents}),encoding="utf-8")
    (root/"token-budget.json").write_text(json.dumps({"splits":{"train":{"tokens_including_eos":2000}}}),encoding="utf-8")

class PretrainingDiversityAuditTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory(); self.root=Path(self.temp.name)/"corpus"; self.root.mkdir(); write_corpus(self.root)
    def tearDown(self): self.temp.cleanup()
    def test_diverse_corpus_passes(self):
        report=audit_pretraining_corpus(self.root,self.root/"token-budget.json",target_parameters=100)
        self.assertEqual(report["status"],"passed"); self.assertEqual(report["train_literary_author_count"],4)
        self.assertEqual(report["validation_unseen_literary_authors"],["autor de validação"])
        self.assertEqual(report["test_unseen_literary_authors"],["autora de teste"])
        self.assertEqual(report["train_tokens_per_parameter"],20.0); self.assertFalse(report["checkpoints_modified"])
    def test_insufficient_scale_is_blocked(self):
        report=audit_pretraining_corpus(self.root,self.root/"token-budget.json",target_parameters=1000)
        self.assertEqual(report["status"],"blocked"); self.assertTrue(any("Escala insuficiente" in x for x in report["blockers"]))
    def test_unapproved_source_is_rejected(self):
        p=self.root/"fontes.json"; m=json.loads(p.read_text()); m["sources"][0]["training_permission"]=False; p.write_text(json.dumps(m))
        with self.assertRaisesRegex(PermissionError,"training_permission"): audit_pretraining_corpus(self.root,self.root/"token-budget.json",target_parameters=100)
    def test_duplicate_content_is_blocked(self):
        p=self.root/"fontes.json"; m=json.loads(p.read_text()); second=self.root/m["documents"][1]["path"]
        first=self.root/m["documents"][0]["path"]; second.write_bytes(first.read_bytes())
        m["documents"][1]["sha256"]=hashlib.sha256(first.read_bytes()).hexdigest(); p.write_text(json.dumps(m))
        report=audit_pretraining_corpus(self.root,self.root/"token-budget.json",target_parameters=100)
        self.assertEqual(report["status"],"blocked"); self.assertTrue(report["duplicate_content"])

if __name__=="__main__": unittest.main()
