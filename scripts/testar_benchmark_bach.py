import json, tempfile, unittest, sys
from pathlib import Path
from unittest.mock import patch
import avaliar_bach

class BenchmarkBachTests(unittest.TestCase):
    def test_prompt_uses_the_same_markers_as_conversation_training(self):
        self.assertEqual(
            avaliar_bach.format_prompt("  O que é cache?  "),
            "Usuário:\\nO que é cache?\\nBACH:\\n"
        )

    def test_cases_have_unique_ids_and_required_fields(self):
        rows=[json.loads(line) for line in avaliar_bach.CASES.read_text(encoding="utf-8").splitlines() if line.strip()]
        self.assertGreaterEqual(len(rows),15)
        ids=[row["id"] for row in rows]
        self.assertEqual(len(ids),len(set(ids)))
        for row in rows:
            self.assertTrue(row["category"])
            self.assertTrue(row["prompt"])
            self.assertTrue(row["rubric"])

    def test_missing_checkpoint_is_reported_as_skipped(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td)
            cases=root/"casos.jsonl"
            cases.write_text(json.dumps({"id":"x","category":"teste","prompt":"Oi","rubric":"Resposta curta"})+"\n",encoding="utf-8")
            with patch.object(avaliar_bach,"ROOT",root), patch.object(avaliar_bach,"CASES",cases), patch.object(sys,"argv",["avaliar_bach.py","--checkpoint",str(root/"ausente.pt"),"--tokenizer",str(root/"ausente.json")]):
                avaliar_bach.main()
            reports=list((root/"avaliacao"/"resultados").glob("benchmark-*.json"))
            self.assertEqual(len(reports),1)
            report=json.loads(reports[0].read_text(encoding="utf-8"))
            self.assertEqual(report["status"],"skipped_no_checkpoint")
            self.assertEqual(report["cases_total"],1)

if __name__=="__main__": unittest.main()
