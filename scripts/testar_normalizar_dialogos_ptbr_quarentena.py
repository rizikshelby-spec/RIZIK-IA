import json, tempfile, unittest, hashlib
from pathlib import Path
from scripts.normalizar_dialogos_ptbr_quarentena import transform, clean_answer

class NormalizeDialogsTests(unittest.TestCase):
    def test_replaces_boilerplate_with_varied_openings_and_preserves_core(self):
        self.assertEqual(clean_answer("Claro! A resposta é 42. Se quiser, posso detalhar um exemplo.",0), "Na prática, A resposta é 42. Se quiser, posso detalhar um exemplo.")
        self.assertEqual(clean_answer("Vamos por partes. Primeiro, confira a conta.",1), "Em resumo, Primeiro, confira a conta.")
        self.assertEqual(clean_answer("Uma forma simples de entender é esta: A água ferve a 100 °C.",2), "Vale olhar assim: A água ferve a 100 °C.")
        self.assertEqual(clean_answer("O importante é adaptar isso à situação concreta."), "O importante é adaptar isso à situação concreta.")
    def test_preserves_metadata_and_records_hash(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td); src=root/"in.jsonl"; dst=root/"out.jsonl"
            row={"user":"Como faço?","assistant":"Claro! Faça assim: misture os ingredientes.","example_id":"BACH-PTBR-001","category":"receita"}
            raw=(json.dumps(row,ensure_ascii=False)+"\n").encode()
            src.write_bytes(raw)
            report=transform(src,dst)
            got=json.loads(dst.read_text(encoding="utf-8"))
            self.assertEqual(got["user"],row["user"])
            self.assertEqual(got["example_id"],"BACH-PTBR-001")
            self.assertTrue(got["assistant"].endswith("Faça assim: misture os ingredientes."))
            self.assertEqual(report["source_sha256"],hashlib.sha256(raw).hexdigest())
            self.assertEqual(report["candidate_sha256"],hashlib.sha256(dst.read_bytes()).hexdigest())
            self.assertTrue(report["quarantine"])
            self.assertFalse(report["training_authorized_by_transform"])
if __name__ == "__main__": unittest.main()
