import hashlib,json,tempfile,unittest
from pathlib import Path
from auditar_corpus import audit_text,audit_conversations

def source(): return {"id":"S1","title":"Original","author":"Equipe","license":"Original-Author","training_permission":True,"commercial_use_allowed":True,"legal_reviewed":True,"review_note":"Permissão revisada.","permission_reference":"Autorização interna."}
class AuditTests(unittest.TestCase):
 def test_text_audit_counts_duplicate_paragraphs(self):
  with tempfile.TemporaryDirectory() as td:
   root=Path(td)
   for name in ("a.txt","b.txt","c.txt"):
    (root/name).write_text(("Parágrafo repetido.\n"+name+" "+"X"*550),encoding="utf-8")
   m={"schema_version":1,"sources":[source()],"documents":[{"path":n,"source_id":"S1","sha256":hashlib.sha256((root/n).read_bytes()).hexdigest()} for n in ("a.txt","b.txt","c.txt")]}
   p=root/"fontes.json";p.write_text(json.dumps(m),encoding="utf-8")
   report=audit_text(root,p)
   self.assertEqual(report["documents"],3)
   self.assertEqual(report["duplicate_paragraphs"],2)
   self.assertEqual(report["duplicate_short_paragraphs"],2)
   self.assertEqual(report["duplicate_substantive_paragraphs"],0)
   self.assertEqual(report["status"],"clean")
 def test_long_duplicate_paragraph_requires_review(self):
  with tempfile.TemporaryDirectory() as td:
   root=Path(td); repeated="Conteúdo substancial repetido. "+"informação "*12
   for name in ("a.txt","b.txt","c.txt"):
    (root/name).write_text(repeated+"\n"+name+" "+"X"*550,encoding="utf-8")
   m={"schema_version":1,"sources":[source()],"documents":[{"path":n,"source_id":"S1","sha256":hashlib.sha256((root/n).read_bytes()).hexdigest()} for n in ("a.txt","b.txt","c.txt")]}
   p=root/"fontes.json";p.write_text(json.dumps(m),encoding="utf-8")
   report=audit_text(root,p)
   self.assertEqual(report["duplicate_substantive_paragraphs"],2)
   self.assertEqual(report["status"],"review_required")
 def test_conversation_audit_reports_duplicate_pairs_and_sources(self):
  with tempfile.TemporaryDirectory() as td:
   root=Path(td);data=root/"conversas.jsonl";manifest=root/"fontes.json"
   rows=[{"user":f"Pergunta {i}","assistant":f"Resposta {i}","source_id":"S1"} for i in range(10)]
   rows.append(rows[0].copy())
   data.write_text("\n".join(json.dumps(r) for r in rows),encoding="utf-8")
   manifest.write_text(json.dumps({"schema_version":1,"sources":[source()]}),encoding="utf-8")
   report=audit_conversations(data,manifest)
   self.assertEqual(report["duplicate_pairs"],1)
   self.assertEqual(report["conversations"],11)
   self.assertFalse(report["training_authorized"])
   self.assertIn("review_required",report["status"])
if __name__=="__main__": unittest.main()
