import hashlib,json,tempfile,unittest
from pathlib import Path
from validar_corpus import validate_text_corpus,validate_conversation_corpus
def src(): return {"id":"S1","title":"Texto original","author":"Equipe","license":"Original-Author","training_permission":True,"commercial_use_allowed":True,"legal_reviewed":True,"review_note":"Autoria e permissão revisadas.","permission_reference":"Autorização interna."}
class Tests(unittest.TestCase):
 def test_text_manifest_and_coverage(self):
  with tempfile.TemporaryDirectory() as td:
   root=Path(td)
   for n in "abc": (root/f"{n}.txt").write_text("X"*600,encoding="utf-8")
   m={"schema_version":1,"sources":[src()],"documents":[{"path":f"{n}.txt","source_id":"S1","sha256":hashlib.sha256(("X"*600).encode()).hexdigest()} for n in "abc"]}
   p=root/"fontes.json";p.write_text(json.dumps(m),encoding="utf-8")
   self.assertEqual(validate_text_corpus(root,p)["documents"],3)
   (root/"d.txt").write_text("Y"*600,encoding="utf-8")
   with self.assertRaisesRegex(ValueError,"sem origem"): validate_text_corpus(root,p)
 def test_rejects_changed_document_hash(self):
  with tempfile.TemporaryDirectory() as td:
   root=Path(td);body="A"*600;(root/"a.txt").write_text(body,encoding="utf-8")
   m={"schema_version":1,"sources":[src()],"documents":[{"path":"a.txt","source_id":"S1","sha256":hashlib.sha256(body.encode()).hexdigest()}]}
   p=root/"fontes.json";p.write_text(json.dumps(m),encoding="utf-8")
   (root/"a.txt").write_text("B"*600,encoding="utf-8")
   with self.assertRaisesRegex(ValueError,"SHA-256 não corresponde"): validate_text_corpus(root,p)
 def test_rejects_noncommercial_license(self):
  with tempfile.TemporaryDirectory() as td:
   root=Path(td);s=src();s["license"]="CC-BY-NC-4.0";p=root/"fontes.json"
   p.write_text(json.dumps({"schema_version":1,"sources":[s],"documents":[]}),encoding="utf-8")
   with self.assertRaisesRegex(ValueError,"não permitida"): validate_text_corpus(root,p)
 def test_cc_by_requires_exact_license_url(self):
  with tempfile.TemporaryDirectory() as td:
   root=Path(td);s=src();s["license"]="CC-BY-4.0"
   p=root/"fontes.json";p.write_text(json.dumps({"schema_version":1,"sources":[s],"documents":[]}),encoding="utf-8")
   from validar_corpus import read_manifest
   with self.assertRaisesRegex(ValueError,"license_url"): read_manifest(p)
   s["license_url"]="https://creativecommons.org/licenses/by/4.0/"
   p.write_text(json.dumps({"schema_version":1,"sources":[s],"documents":[]}),encoding="utf-8")
   self.assertIn("S1",read_manifest(p)[1])
 def test_conversation_source_id(self):
  with tempfile.TemporaryDirectory() as td:
   root=Path(td);d=root/"conversas.jsonl";m=root/"fontes.json"
   rows=[{"user":f"Q{i}","assistant":f"A{i}","source_id":"S1"} for i in range(10)]
   d.write_text("\n".join(json.dumps(x) for x in rows),encoding="utf-8")
   m.write_text(json.dumps({"schema_version":1,"sources":[src()]}),encoding="utf-8")
   self.assertEqual(validate_conversation_corpus(d,m)["conversations"],10)
   rows[0].pop("source_id");d.write_text("\n".join(json.dumps(x) for x in rows),encoding="utf-8")
   with self.assertRaisesRegex(ValueError,"source_id"): validate_conversation_corpus(d,m)
 def test_ai_generated_original_is_training_only_and_not_commercial(self):
  with tempfile.TemporaryDirectory() as td:
   root=Path(td);s=src()
   s.update({"license":"AI-Generated-Original","training_permission":True,"commercial_use_allowed":False,"legal_reviewed":False,"permission_reference":"Criado nesta sessão a pedido do proprietário."})
   p=root/"fontes.json";p.write_text(json.dumps({"schema_version":1,"sources":[s]}),encoding="utf-8")
   from validar_corpus import read_manifest
   self.assertIn("S1",read_manifest(p)[1])
   s["commercial_use_allowed"]=True
   p.write_text(json.dumps({"schema_version":1,"sources":[s]}),encoding="utf-8")
   with self.assertRaisesRegex(ValueError,"bloqueado para uso comercial"): read_manifest(p)

 def test_apache_dataset_allows_internal_pilot_but_blocks_commercial(self):
  with tempfile.TemporaryDirectory() as td:
   root=Path(td);d=root/"conversas.jsonl";m=root/"fontes.json"
   rows=[{"user":f"Q{i}","assistant":f"A{i}","source_id":"GV3",
          "sample_id":f"sample-{i}","family_id":f"{i:024x}",
          "subset":"general-no-reasoning",
          "quality_status":"upstream_llm_filtered_not_human_reviewed"} for i in range(10)]
   raw="\n".join(json.dumps(x,ensure_ascii=False) for x in rows)+"\n"
   d.write_text(raw,encoding="utf-8")
   source={"id":"GV3","title":"GigaVerbo-v3 SFT","author":"Polyglot",
      "url":"https://huggingface.co/datasets/Polygl0t/gigaverbo-v3-sft",
      "license":"Apache-2.0","license_url":"https://www.apache.org/licenses/LICENSE-2.0",
      "revision":"ef89c537554c59325974e2a73767fe5cb1460564",
      "training_permission":True,"commercial_use_allowed":False,"legal_reviewed":False,
      "research_only":True,"review_note":"Piloto experimental; respostas sintéticas sem revisão humana.",
      "permission_reference":"Licença declarada no cartão oficial; piloto experimental interno.",
      "subsets":["general-no-reasoning"],"dataset_sha256":hashlib.sha256(raw.encode()).hexdigest()}
   m.write_text(json.dumps({"schema_version":1,"sources":[source]}),encoding="utf-8")
   self.assertEqual(validate_conversation_corpus(d,m)["conversations"],10)
   source["commercial_use_allowed"]=True
   m.write_text(json.dumps({"schema_version":1,"sources":[source]}),encoding="utf-8")
   from validar_corpus import read_manifest
   with self.assertRaisesRegex(ValueError,"uso comercial/publicação permanecem bloqueados"):
    read_manifest(m)

 def test_apache_dataset_hash_mismatch_is_rejected(self):
  with tempfile.TemporaryDirectory() as td:
   root=Path(td);d=root/"conversas.jsonl";m=root/"fontes.json"
   rows=[{"user":f"Q{i}","assistant":f"A{i}","source_id":"GV3",
          "sample_id":f"sample-{i}","family_id":f"{i:024x}",
          "subset":"general-no-reasoning",
          "quality_status":"upstream_llm_filtered_not_human_reviewed"} for i in range(10)]
   raw="\n".join(json.dumps(x) for x in rows)+"\n"
   d.write_text(raw,encoding="utf-8")
   source={"id":"GV3","title":"GigaVerbo-v3 SFT","author":"Polyglot",
      "url":"https://huggingface.co/datasets/Polygl0t/gigaverbo-v3-sft",
      "license":"Apache-2.0","license_url":"https://www.apache.org/licenses/LICENSE-2.0",
      "revision":"ef89c537554c59325974e2a73767fe5cb1460564",
      "training_permission":True,"commercial_use_allowed":False,"legal_reviewed":False,
      "research_only":True,"review_note":"Piloto experimental; respostas sintéticas sem revisão humana.",
      "permission_reference":"Licença declarada no cartão oficial; piloto experimental interno.",
      "subsets":["general-no-reasoning"],"dataset_sha256":"0"*64}
   m.write_text(json.dumps({"schema_version":1,"sources":[source]}),encoding="utf-8")
   with self.assertRaisesRegex(ValueError,"SHA-256 não corresponde"):
    validate_conversation_corpus(d,m)

if __name__=="__main__": unittest.main()
