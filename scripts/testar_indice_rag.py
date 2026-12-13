import json, tempfile, unittest
from pathlib import Path
from construir_indice_rag import build, tokenize, chunks

class TestIndiceRAG(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory();self.root=Path(self.tmp.name)
  self.data=self.root/"corpus";self.data.mkdir()
  text=("A fotossíntese é o processo pelo qual plantas convertem luz em energia química. "
        "A clorofila absorve energia luminosa e participa das reações da fotossíntese. ")*15
  (self.data/"biologia.txt").write_text(text,encoding="utf-8")
  self.manifest=self.root/"fontes.json"
  self.manifest.write_text(json.dumps({"schema_version":1,"sources":[{
   "id":"SRC-1","title":"Texto de biologia","author":"Autoria própria",
   "license":"Original-Author","review_note":"Material próprio autorizado para teste.",
   "permission_reference":"declaração de teste","training_permission":True,
   "commercial_use_allowed":True,"legal_reviewed":True}],
   "documents":[{"path":"biologia.txt","source_id":"SRC-1"}]}),encoding="utf-8")
 def tearDown(self):self.tmp.cleanup()
 def test_tokenize_portugues(self):self.assertIn("fotossíntese",tokenize("FOTOSSÍNTESE"))
 def test_chunks_overlap(self):
  parts=chunks("palavra "*500,size=200,overlap=30)
  self.assertGreater(len(parts),1)
 def test_build_index_preserves_source(self):
  out=self.root/"index.json";build(self.data,self.manifest,out,size=300,overlap=40)
  index=json.loads(out.read_text(encoding="utf-8"))
  self.assertGreater(index["document_count"],0)
  self.assertEqual(index["documents"][0]["source_id"],"SRC-1")
  self.assertTrue(index["documents"][0]["text"])
 def test_invalid_manifest_rejected(self):
  bad=self.root/"bad.json";bad.write_text('{"schema_version":1,"sources":[],"documents":[]}',encoding="utf-8")
  with self.assertRaises(ValueError):build(self.data,bad,self.root/"bad-index.json")
if __name__=="__main__":unittest.main()
