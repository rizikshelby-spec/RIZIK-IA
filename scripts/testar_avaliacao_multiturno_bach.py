import hashlib,json,unittest,re
from pathlib import Path
R=Path(__file__).resolve().parents[1]
E=R/"avaliacao/bach_ptbr_200/perguntas.jsonl"; EM=R/"avaliacao/bach_ptbr_200/manifesto.json"
M=R/"corpus_conversas/bach_multiturno_ptbr_300/conversas.jsonl"; MM=R/"corpus_conversas/bach_multiturno_ptbr_300/manifesto.json"
C={"saudacao","apresentacao","sentimentos","estudo","matematica","receita","brasil","ciencia","dia_a_dia","capacidades_bach"}
def read(p): return [json.loads(x) for x in p.read_text(encoding="utf-8").splitlines() if x.strip()]
class TestBachEvalMultiTurn(unittest.TestCase):
 def test_200_evaluation_cases_balanced_and_unique(self):
  a=read(E); self.assertEqual(len(a),200); self.assertEqual(len({x["id"] for x in a}),200); self.assertEqual(len({x["question"] for x in a}),200)
  self.assertEqual({c:sum(x["category"]==c for x in a) for c in C},{c:20 for c in C})
 def test_evaluation_is_isolated_and_rubric_present(self):
  a=read(E)
  for x in a:
   self.assertTrue(x["expected_answer"]); self.assertTrue(x["acceptance_criteria"]); self.assertEqual(x["split"],"evaluation_only"); self.assertFalse(x["frozen_cases_used"])
  m=json.loads(EM.read_text()); self.assertTrue(m["not_for_training"]); self.assertFalse(m["training_permission"]); self.assertFalse(m["rag_permission"]); self.assertFalse(m["embedding_permission"])
 def test_300_multiturn_conversations_keep_context(self):
  a=read(M); self.assertEqual(len(a),300); self.assertEqual(len({x["conversation_id"] for x in a}),300)\n  self.assertEqual({c:sum(x["category"]==c for x in a) for c in C},{c:30 for c in C})
  for x in a:
   self.assertGreaterEqual(x["conversation_turns"],3); self.assertLessEqual(x["conversation_turns"],6); self.assertEqual(len(x["messages"]),2*x["conversation_turns"])
   self.assertEqual([m["role"] for m in x["messages"]],["user","assistant"]*x["conversation_turns"])
   self.assertTrue(all(m["content"].strip() for m in x["messages"])); self.assertTrue(x["quarantine"]); self.assertFalse(x["training_enabled"])\n   self.assertEqual(x["provenance"],"assistant_generated_original_text"); self.assertEqual(x["created_for"],"BACH AI"); self.assertEqual(x["license"],"Apache-2.0")
   self.assertIn(x["scenario"],x["messages"][0]["content"]); self.assertIn(x["scenario"],x["messages"][-1]["content"])
 def test_dialogue_naturalness_has_varied_openings_and_response_lengths(self):
  a=read(M); first=[x["messages"][1]["content"] for x in a]
  self.assertGreaterEqual(len(set(first)),10)
  lengths=[len(m["content"].split()) for x in a for m in x["messages"] if m["role"]=="assistant"]
  self.assertGreater(max(lengths)-min(lengths),15)
  self.assertGreaterEqual(len({x["conversation_turns"] for x in a}),4)
  for x in a:
   self.assertNotIn("Quero uma orientação curta, prática e adequada ao contexto", " ".join(m["content"] for m in x["messages"]))
 def test_hashes_and_license_match_manifests(self):
  for p,mp in [(E,EM),(M,MM)]:
   m=json.loads(mp.read_text()); self.assertEqual(m["sha256"],hashlib.sha256(p.read_bytes()).hexdigest()); self.assertEqual(m["license"],"Apache-2.0")
 def test_eval_and_multiturn_paths_are_disjoint(self):
  self.assertNotEqual(E.resolve(),M.resolve()); self.assertNotIn("avaliacao/bach_ptbr_200",str(M)); self.assertNotIn("corpus_conversas/bach_multiturno_ptbr_300",str(E))
if __name__=="__main__": unittest.main(verbosity=2)
