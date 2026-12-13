import base64,gzip,json,tempfile,unittest,math
from pathlib import Path
from scripts.compactar_indice_rag import compact_index

class CompactTests(unittest.TestCase):
 def fixture(self):
  model={"algorithm":"bach-skipgram-negative-sampling-v1","dimension":2,
   "vocabulary":["<pad>","<unk>","planta"],"vectors":[[0,0],[0,0],[1,.5]]}
  return {"schema_version":3,"algorithm":"bm25-neural-hash-hybrid-v1",
   "embedding_model":model,"vector_document_frequency":{"a":2,"b":1,"c":1,"d":1},"documents":[
    {"vector":{"a":.5,"b":.4,"c":.3},"neural_vector":[.8,.6],"text":"planta"},
    {"vector":{"a":.2,"d":.1},"neural_vector":[],"text":"solo"}]}
 def test_compacts_and_quantizes_v3(self):
  with tempfile.TemporaryDirectory() as td:
   root=Path(td);src=root/"in.json";dst=root/"out.json.gz"
   src.write_text(json.dumps(self.fixture()),encoding="utf-8")
   result=compact_index(src,dst,max_features=2)
   with gzip.open(dst,"rt",encoding="utf-8") as f:data=json.load(f)
   self.assertEqual(data["schema_version"],4)
   self.assertEqual(data["algorithm"],"bm25-neural-compact-v1")
   self.assertEqual(len(data["documents"][0]["vector"]),2)
   self.assertAlmostEqual(sum(v*v for v in data["documents"][0]["vector"].values()),1,places=5)
   self.assertEqual(data["documents"][0]["neural_vector"],[102,76])
   self.assertEqual(data["vector_document_frequency"],{"a":2,"b":1,"c":1,"d":1})
   raw=base64.b64decode(data["embedding_model"]["vectors_base64"])
   self.assertEqual(len(raw),6)
   self.assertEqual(result["documents"],2)
 def test_accepts_and_preserves_v4(self):
  with tempfile.TemporaryDirectory() as td:
   root=Path(td);src=root/"in.json";dst=root/"out.json.gz"
   model={"algorithm":"bach-skipgram-negative-sampling-v1","dimension":2,
    "vocabulary":["<pad>","<unk>","planta"],"encoding":"int8-base64","scale":127,
    "vectors_base64":base64.b64encode(bytes([0,0,0,0,127,64])).decode()}
   data={"schema_version":4,"algorithm":"bm25-neural-compact-v1","embedding_model":model,
    "vector_document_frequency":{"x":1},"documents":[{"vector":{"x":.6,"y":.8},"neural_vector":[127,0]}]}
   src.write_text(json.dumps(data),encoding="utf-8")
   compact_index(src,dst,max_features=1)
   with gzip.open(dst,"rt",encoding="utf-8") as f:out=json.load(f)
   self.assertEqual(out["embedding_model"],model)
   self.assertEqual(out["vector_document_frequency"],{"x":1})
   self.assertEqual(out["documents"][0]["vector"],{"y":1.0})
 def test_rejects_wrong_schema(self):
  with tempfile.TemporaryDirectory() as td:
   root=Path(td);src=root/"in.json";src.write_text(json.dumps({"schema_version":2}),encoding="utf-8")
   with self.assertRaisesRegex(ValueError,"schema v3 ou v4"):compact_index(src,root/"out.gz")
if __name__=="__main__":unittest.main()
