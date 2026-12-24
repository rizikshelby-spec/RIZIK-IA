import json, tempfile, unittest, sys
from pathlib import Path
from unittest.mock import patch
import avaliar_bach
from avaliacao.quality_gate import load_criteria, score_response, evaluate_report, normalize_lines
from tokenizador_bpe import ByteBPETokenizer

ROOT = Path(__file__).resolve().parents[1]

class BenchmarkBachTests(unittest.TestCase):
    def test_quality_normalization_preserves_letter_t_and_tabs(self):
        value = "function\\tsomar(a, b) {\\r\\n  return a + b;\\r\\n}\\rconsole.assert(somar(2, 3) === 5);"
        expected = "function somar(a, b) {\\n return a + b;\\n}\\nconsole.assert(somar(2, 3) === 5);"
        self.assertEqual(normalize_lines(value), expected)

    def test_quality_patterns_can_match_code_keywords_without_corrupting_t(self):
        response = "function somar(a, b) {\\n  return a + b;\\n}\\nconsole.assert(somar(2, 3) === 5);"
        rules = {"patterns": [
            r"function\\s+somar\\s*\\(",
            r"\\breturn\\b",
            r"console\\.assert"
        ]}
        self.assertTrue(score_response(response, rules)["passed"])

    def test_prompt_uses_the_same_markers_as_conversation_training(self):
        self.assertEqual(
            avaliar_bach.format_prompt("  O que é cache?  "),
            "Usuário:\nO que é cache?\nBACH:\n"
        )

    def test_bpe_benchmark_prompt_uses_the_same_segment_boundaries_as_sft(self):
        # Merge deliberado entre o newline do marcador e a primeira letra do conteúdo.
        tokens=[bytes([i]) for i in range(256)]+[b"\nO"]
        tok=ByteBPETokenizer(tokens,[(10,79)],ByteBPETokenizer.TYPE)
        question="Oi"
        expected=(tok.encode("Usuário:\n")+tok.encode(question+"\n")+tok.encode("BACH:\n"))
        self.assertEqual(avaliar_bach.encode_prompt_ids(question,tok),expected)
        self.assertNotEqual(expected,tok.encode(avaliar_bach.format_prompt(question)),
                            "o teste precisa detectar a diferença entre tokenização segmentada e tokenização integral")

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
