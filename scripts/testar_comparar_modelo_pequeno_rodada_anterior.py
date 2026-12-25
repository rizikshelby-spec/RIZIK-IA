import json, tempfile, unittest
from pathlib import Path
from scripts.comparar_modelo_pequeno_rodada_anterior import compare

class ModelComparisonTests(unittest.TestCase):
    def _file(self, root, name, rows):
        p=root/name
        p.write_text("".join(json.dumps(x,ensure_ascii=False)+"\n" for x in rows),encoding="utf-8")
        return p
    def test_requires_same_200_prompt_hashes_and_only_reports_measurements(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td); h="a"*64
            small=self._file(root,"small.jsonl",[{"eval_id":str(i),"prompt_sha256":h,"output":"Resposta pequena"} for i in range(200)])
            prev=self._file(root,"prev.jsonl",[{"eval_id":str(i),"prompt_sha256":h,"output":"Resposta anterior"} for i in range(200)])
            report=compare(small,prev)
            self.assertEqual(report["evaluation_count"],200)
            self.assertTrue(report["same_prompt_hashes"])
            self.assertTrue(report["evaluation_is_measurement_only"])
            self.assertIsNone(report["human_semantic_score"])
            self.assertFalse(report["training_permission"])
    def test_rejects_different_prompt_hashes(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td)
            small=self._file(root,"small.jsonl",[{"eval_id":"1","prompt_sha256":"a"*64,"output":"A"}])
            prev=self._file(root,"prev.jsonl",[{"eval_id":"1","prompt_sha256":"b"*64,"output":"B"}])
            with self.assertRaises(ValueError): compare(small,prev,expected_n=1)

if __name__ == "__main__": unittest.main()
