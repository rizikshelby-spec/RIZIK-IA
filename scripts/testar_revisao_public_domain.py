import csv, json, tempfile, unittest
from pathlib import Path
from scripts.aplicar_revisao_public_domain import build_approved

class ReviewTests(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory();self.root=Path(self.tmp.name)
  self.manifest=self.root/"fontes.json";self.csv=self.root/"decisoes.csv"
  self.manifest.write_text(json.dumps({"documents":[{"source_id":"A","sha256":"abc"}]}),encoding="utf-8")
 def tearDown(self): self.tmp.cleanup()
 def write(self, rights="approved_public_domain", personal="clear", third="clear", sha="abc"):
  with self.csv.open("w",encoding="utf-8",newline="") as f:
   w=csv.DictWriter(f,fieldnames=["source_id","document_sha256","rights_status","reviewer","review_date","personal_data_status","third_party_status","notes"]);w.writeheader()
   w.writerow({"source_id":"A","document_sha256":sha,"rights_status":rights,"reviewer":"Reviewer","review_date":"2026-12-20","personal_data_status":personal,"third_party_status":third,"notes":"Verificação documental registrada."})
 def test_approved_item_generates_manifest(self):
  self.write(); result=build_approved(self.manifest,self.csv,self.root/"out")
  self.assertTrue(result["training_permission"]);self.assertTrue((self.root/"out"/"fontes.json").is_file())
 def test_missing_decision_is_blocked(self):
  self.csv.write_text("source_id,document_sha256,rights_status,reviewer,review_date,personal_data_status,third_party_status,notes\n",encoding="utf-8")
  with self.assertRaises(ValueError): build_approved(self.manifest,self.csv,self.root/"out")
 def test_hash_mismatch_is_blocked(self):
  self.write(sha="bad")
  with self.assertRaises(ValueError): build_approved(self.manifest,self.csv,self.root/"out")
 def test_personal_data_flag_blocks(self):
  self.write(personal="needs_review")
  with self.assertRaises(ValueError): build_approved(self.manifest,self.csv,self.root/"out")
if __name__=="__main__": unittest.main()
