import hashlib, json, tempfile, unittest
from pathlib import Path
from construir_indice_rag import build, tokenize, chunks
from vetorizador_local import features, fnv1a, build_vector_data
class TestIndiceRAG(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory();self.root=Path(self.tmp.name);self.data=self.root/"corpus";self.data.mkdir()
  text=("A fotossíntese é o processo pelo qual plantas convertem luz em energia química. A clorofila absorve energia luminosa e participa das reações da fotossíntese. ")*15
  self.manifest=self.root/"fontes.json"
  documents=[]
  for name in ("biologia.txt","biologia-2.txt","biologia-3.txt"):
   body=text+" Complemento de teste "+name
   (self.data/name).write_text(body,encoding="utf-8")
   documents.append({"path":name,"source_id":"SRC-1","sha256":hashlib.sha256(body.encode("utf-8")).hexdigest()})
  self.manifest.write_text(json.dumps({"schema_version":1,"sources":[{"id":"SRC-1","title":"Texto de biologia","author":"Autoria própria","license":"Original-Author","url":"https://example.org/biologia.txt","review_note":"Material próprio autorizado para teste.","permission_reference":"declaração de teste","training_permission":True,"commercial_use_allowed":True,"legal_reviewed":True}],"documents":documents}),encoding="utf-8")
 def tearDown(self):self.tmp.cleanup()
 def test_tokenize_portugues(self):self.assertIn("fotossíntese",tokenize("FOTOSSÍNTESE"))
 def test_chunks_overlap(self):self.assertGreater(len(chunks("palavra "*500,size=200,overlap=30)),1)
 def test_hash_is_stable(self):self.assertEqual(fnv1a("café"),fnv1a("café"));self.assertNotEqual(fnv1a("cafe"),fnv1a("café"))
 def test_character_features_help_spelling_variants(self):self.assertTrue(set(features("fotossíntese"))&set(features("fotossintese")))
 def test_vector_is_normalized(self):
  vectors,df=build_vector_data(["planta verde","planta verde","motor próprio"])
  self.assertAlmostEqual(sum(v*v for v in vectors[0].values()),1,places=5);self.assertTrue(df)
 def test_build_index_has_hybrid_vectors(self):
  out=self.root/"index.json";build(self.data,self.manifest,out,size=300,overlap=40);index=json.loads(out.read_text(encoding="utf-8"))
  self.assertEqual(index["schema_version"],2);self.assertEqual(index["algorithm"],"bm25-hash-vector-v1")
  self.assertGreater(index["document_count"],0);self.assertEqual(index["documents"][0]["source_id"],"SRC-1")
  self.assertTrue(index["documents"][0]["vector"]);self.assertTrue(index["vector_document_frequency"]);self.assertEqual(index["documents"][0]["source_url"],"https://example.org/biologia.txt")
  self.assertTrue(index["documents"][0]["source_training_permission"])
  self.assertTrue(index["documents"][0]["source_commercial_use_allowed"])
  self.assertTrue(index["documents"][0]["source_legal_reviewed"])
  self.assertIn("autorizado",index["documents"][0]["source_review_note"])
  self.assertTrue(index["documents"][0]["source_permission_reference"])
 def test_build_index_with_trained_neural_embeddings(self):
  model={"algorithm":"bach-skipgram-negative-sampling-v1","trained_from_scratch":True,"dimension":3,
         "vocabulary":["<pad>","<unk>","fotossíntese","plantas"],"vectors":[[0,0,0],[0,0,0],[1,0,0],[0,1,0]]}
  mp=self.root/"embeddings.json";mp.write_text(json.dumps(model),encoding="utf-8")
  out=self.root/"index-neural.json";build(self.data,self.manifest,out,size=300,overlap=40,embeddings_path=mp)
  index=json.loads(out.read_text(encoding="utf-8"))
  self.assertEqual(index["schema_version"],4)
  self.assertEqual(index["algorithm"],"bm25-neural-compact-v1")
  self.assertEqual(index["embedding_model"]["dimension"],3)
  self.assertEqual(index["embedding_model"]["encoding"],"int8-base64")
  self.assertNotIn("vectors",index["embedding_model"])
  self.assertLessEqual(max(len(row["vector"]) for row in index["documents"]),160)
  self.assertTrue(all(all(isinstance(v,int) for v in row["neural_vector"]) for row in index["documents"] if row["neural_vector"]))
  self.assertTrue(any(row["neural_vector"] for row in index["documents"]))
 def test_rejects_untrained_or_unrecognized_embedding_model(self):
  mp=self.root/"bad-embeddings.json";mp.write_text(json.dumps({"algorithm":"unknown","trained_from_scratch":False}),encoding="utf-8")
  with self.assertRaises(ValueError):build(self.data,self.manifest,self.root/"bad.json",embeddings_path=mp)
 def test_rejects_invalid_embedding_matrix_values_and_vocabulary(self):
  base={"algorithm":"bach-skipgram-negative-sampling-v1","trained_from_scratch":True,"dimension":2,
        "vocabulary":["<pad>","<unk>","planta"],"vectors":[[0,0],[0,0],[1,0]]}
  invalid=[]
  bad=json.loads(json.dumps(base));bad["vectors"][2][0]=float("nan");invalid.append(bad)
  bad=json.loads(json.dumps(base));bad["vocabulary"][2]="<unk>";invalid.append(bad)
  bad=json.loads(json.dumps(base));bad["vectors"][2]=[1];invalid.append(bad)
  bad=json.loads(json.dumps(base));bad["vocabulary"][0]="zero";invalid.append(bad)
  for i,model in enumerate(invalid):
   mp=self.root/f"invalid-{i}.json";mp.write_text(json.dumps(model),encoding="utf-8")
   with self.subTest(case=i),self.assertRaises(ValueError):
    build(self.data,self.manifest,self.root/f"invalid-{i}-index.json",embeddings_path=mp)
 def test_invalid_manifest_rejected(self):
  bad=self.root/"bad.json";bad.write_text('{"schema_version":1,"sources":[],"documents":[]}',encoding="utf-8")
  with self.assertRaises(ValueError):build(self.data,bad,self.root/"bad-index.json")
if __name__=="__main__":unittest.main()
