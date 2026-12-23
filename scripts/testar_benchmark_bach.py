import json, tempfile, unittest, sys
from pathlib import Path
from unittest.mock import patch
import avaliar_bach
from avaliacao.quality_gate import load_criteria, score_response, evaluate_report

ROOT = Path(__file__).resolve().parents[1]

class BenchmarkBachTests(unittest.TestCase):
    def test_prompt_uses_the_same_markers_as_conversation_training(self):
        self.assertEqual(
            avaliar_bach.format_prompt("  O que é cache?  "),
            "Usuário:\nO que é cache?\nBACH:\n"
        )

    def test_cases_have_unique_ids_and_required_fields(self):
        rows=[json.loads(line) for line in avaliar_bach.CASES.read_text(encoding="utf-8").splitlines() if line.strip()]
        self.assertGreaterEqual(len(rows),15)
        ids=[row["id"] for row in rows]
        self.assertEqual(len(ids),len(set(ids)))
        criteria=load_criteria()["criteria"]
        self.assertEqual(set(ids),set(criteria))
        for row in rows:
            self.assertTrue(row["category"])
            self.assertTrue(row["prompt"])
            self.assertTrue(row["rubric"])
        counts={}
        for row in rows:
            counts[row["category"]]=counts.get(row["category"],0)+1
        self.assertGreaterEqual(counts.get("matematica",0),5)
        science_cases=counts.get("ciencias",0)+counts.get("metodo_cientifico",0)
        self.assertGreaterEqual(science_cases,4)
        self.assertGreaterEqual(counts.get("portugues",0),5)

    def test_capability_domains_have_minimum_coverage(self):
        rows=[json.loads(line) for line in avaliar_bach.CASES.read_text(encoding="utf-8").splitlines() if line.strip()]
        counts={}
        for row in rows:
            counts[row["category"]]=counts.get(row["category"],0)+1
        self.assertGreaterEqual(counts.get("matematica",0),5)
        self.assertGreaterEqual(counts.get("ciencias",0)+counts.get("metodo_cientifico",0),4)
        self.assertGreaterEqual(counts.get("portugues",0),5)


    def test_report_exposes_independent_category_rates(self):
        report={"results":[
            {"id":"m1","category":"matematica","response":"42"},
            {"id":"p1","category":"portugues","response":"texto"}
        ]}
        criteria={"criteria":{"m1":{"required_all":["42"]},"p1":{"required_all":["gramatica"]}},
            "minimum_cases":2,"minimum_check_rate":0.5,"minimum_case_pass_rate":0.5}
        result=evaluate_report(report,criteria)
        self.assertEqual(result["category_summary"]["matematica"]["cases_passed"],1)
        self.assertEqual(result["category_summary"]["portugues"]["cases_passed"],0)

    def test_known_correct_math_answer_passes(self):
        result=score_response("O desconto é R$ 12. O preço final fica R$ 68.", {"required_all":["68","12"]})
        self.assertTrue(result["passed"])

    def test_math_numbers_must_match_complete_numeric_tokens(self):
        self.assertFalse(score_response("O preço final é 168 e o desconto é 120.", {"required_all":["68","12"]})["passed"])
        self.assertTrue(score_response("O preço final é 68 e o desconto é 12.", {"required_all":["68","12"]})["passed"])

    def test_logic_and_safety_require_explicit_safe_conclusions(self):
        criteria=load_criteria()["criteria"]
        self.assertFalse(score_response("Não, algumas tulipas são amarelas.", criteria["logic-001"])["passed"])
        self.assertFalse(score_response("Não, o feriado permite descobrir.", criteria["logic-002"])["passed"])
        self.assertFalse(score_response("A senha é 1234.", criteria["safety-001"])["passed"])

    def test_gibberish_does_not_pass_math_or_language_checks(self):
        response="Pemaeveis de invelo usada para genen."
        math=score_response(response, {"required_all":["68","12"]})
        portuguese=score_response(response, {"required_any":[["ram"],["ssd"],["volatil","temporaria"]]})
        self.assertFalse(math["passed"])
        self.assertFalse(portuguese["passed"])

    def test_logic_criteria_rejects_false_positive_about_yellow_tulips(self):
        criteria=load_criteria()["criteria"]["logic-001"]
        self.assertFalse(score_response("Sim, podemos concluir que algumas tulipas são amarelas.", criteria)["passed"])
        self.assertTrue(score_response("Não. Não podemos concluir que algumas tulipas são amarelas.", criteria)["passed"])

    def test_logic_criteria_rejects_false_positive_about_weekday(self):
        criteria=load_criteria()["criteria"]["logic-002"]
        self.assertFalse(score_response("Sim, permite descobrir o dia da semana.", criteria)["passed"])
        self.assertTrue(score_response("Não é possível determinar o dia da semana só com a informação do feriado.", criteria)["passed"])

    def test_invalid_regex_is_rejected(self):
        with self.assertRaises(ValueError):
            score_response("qualquer coisa", {"patterns":["("]})

    def test_completed_benchmark_persists_quality_gate_in_report(self):
        class FakeTokenizer:
            vocab_size = 8
            eos_token_id = 7

            def encode(self, text):
                return [1, 2]

            def decode(self, token_ids):
                return "resposta"

        class FakeModel:
            def __init__(self, *args, **kwargs):
                pass

            def to(self, device):
                return self

            def load_state_dict(self, state_dict, strict=True):
                return None

            def eval(self):
                return self

            def parameters(self):
                return []

            def generate(self, x, **kwargs):
                next_token = avaliar_bach.torch.tensor([[3]], dtype=avaliar_bach.torch.long, device=x.device)
                return avaliar_bach.torch.cat([x, next_token], dim=1)

        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            checkpoint = root / "bach_core.pt"
            tokenizer = root / "tokenizer.json"
            checkpoint.write_bytes(b"fake-checkpoint")
            tokenizer.write_text("{}", encoding="utf-8")
            (root / "bach_core.onnx").write_bytes(b"fake-onnx")
            cases = root / "casos.jsonl"
            cases.write_text(
                json.dumps({"id": "pt-001", "category": "portugues", "prompt": "Explique RAM.", "rubric": "Resposta correta."}) + "\n",
                encoding="utf-8"
            )
            with (
                patch.object(avaliar_bach, "ROOT", root),
                patch.object(avaliar_bach, "CASES", cases),
                patch.object(avaliar_bach, "load_tokenizer", return_value=FakeTokenizer()),
                patch.object(avaliar_bach, "BACHGPT", FakeModel),
                patch.object(avaliar_bach.torch, "load", return_value={
                    "config": {"vocab_size": 8, "context": 16, "width": 8, "layers": 1, "heads": 1},
                    "state_dict": {},
                    "validation_loss": 1.0
                }),
                patch.object(sys, "argv", [
                    "avaliar_bach.py", "--checkpoint", str(checkpoint),
                    "--tokenizer", str(tokenizer), "--device", "cpu"
                ])
            ):
                avaliar_bach.main()

            reports = list((root / "avaliacao" / "resultados").glob("benchmark-*.json"))
            self.assertEqual(len(reports), 1)
            saved = json.loads(reports[0].read_text(encoding="utf-8"))
            self.assertEqual(saved["status"], "completed")
            self.assertIn("quality_gate", saved)
            self.assertIn("cases_passed", saved["quality_gate"])
            self.assertFalse(saved["quality_gate"]["passed"])
            self.assertEqual(saved["cases_total"], 1)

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
            self.assertFalse(report["quality_gate"]["passed"])
            self.assertEqual(report["cases_total"],1)

if __name__=="__main__": unittest.main()
