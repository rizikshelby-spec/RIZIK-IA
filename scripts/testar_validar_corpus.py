import json,tempfile,unittest
from pathlib import Path
from validar_corpus import validate_text_corpus,validate_conversation_corpus
def src(): return {"id":"S1","title":"Texto original","author":"Equipe","license":"Original-Author","training_permission":True,"commercial_use_allowed":True,"legal_reviewed":True,"review_note":"Autoria e permissão revisadas.","permission_reference":"Autorização interna."}
class Tests(unittest.TestCase):
 def test_text_manifest_and_coverage(self):
  with tempfile.TemporaryDirectory() as td:
   root=Path(td)
   for n in "abc": (root/f"{n}.txt").write_text("X"*600,encoding="utf-8")
   m={"schema_version":1,"sources":[src()],"documents":[{"path":f"{n}.txt","source_id":"S1"} for n in "abc"]}
   p=root/"fontes.json";p.write_text(json.dumps(m),encoding="utf-8")
   self.assertEqual(validate_text_corpus(root,p)["documents"],3)
   (root/"d.txt").write_text("Y"*600,encoding="utf-8")
   with self.assertRaisesRegex(ValueError,"sem origem"): validate_text_corpus(root,p)
 def test_rejects_noncommercial_license(self):
  with tempfile.TemporaryDirectory() as td:
   root=Path(td);s=src();s["license"]="CC-BY-NC-4.0";p=root/"fontes.json"
   p.write_text(json.dumps({"schema_version":1,"sources":[s],"documents":[]}),encoding="utf-8")
   with self.assertRaisesRegex(ValueError,"não permitida"): validate_text_corpus(root,p)
 def test_conversation_source_id(self):
  with tempfile.TemporaryDirectory() as td:
   root=Path(td);d=root/"conversas.jsonl";m=root/"fontes.json"
   rows=[{"user":f"Q{i}","assistant":f"A{i}","source_id":"S1"} for i in range(10)]
   d.write_text("\n".join(json.dumps(x) for x in rows),encoding="utf-8")
   m.write_text(json.dumps({"schema_version":1,"sources":[src()]}),encoding="utf-8")
   self.assertEqual(validate_conversation_corpus(d,m)["conversations"],10)
   rows[0].pop("source_id");d.write_text("\n".join(json.dumps(x) for x in rows),encoding="utf-8")
   with self.assertRaisesRegex(ValueError,"source_id"): validate_conversation_corpus(d,m)
if __name__=="__main__": unittest.main()
