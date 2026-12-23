import json, tempfile, unittest
from pathlib import Path
from scripts.validar_revisao_gutenberg_diversidade import validate

MANIFEST=Path("data/gutenberg_candidates/review-2026-12-23.json")

class GutenbergDiversityReviewTests(unittest.TestCase):
    def test_review_is_valid_but_not_approved(self):
        r=validate(MANIFEST)
        self.assertEqual(r["candidate_works"],14)
        self.assertEqual(r["proposed_train_clean_characters"],2777465)
        self.assertEqual(r["proposed_train_author_count"],7)
        self.assertFalse(r["training_started"])

    def test_training_permission_cannot_be_enabled(self):
        d=json.loads(MANIFEST.read_text(encoding="utf-8")); d["legal_screening"]["training_permission"]=True
        with tempfile.TemporaryDirectory() as td:
            p=Path(td)/"review.json"; p.write_text(json.dumps(d),encoding="utf-8")
            with self.assertRaises(PermissionError): validate(p)

    def test_candidate_cannot_enter_active_corpus(self):
        d=json.loads(MANIFEST.read_text(encoding="utf-8")); d["safety_state"]["candidate_texts_added_to_active_corpus"]=True
        with tempfile.TemporaryDirectory() as td:
            p=Path(td)/"review.json"; p.write_text(json.dumps(d),encoding="utf-8")
            with self.assertRaises(PermissionError): validate(p)

    def test_validation_and_test_must_be_unseen_authors(self):
        d=json.loads(MANIFEST.read_text(encoding="utf-8")); d["proposed_splits"]["test"][0]["author"]="Raul Pompéia"
        with tempfile.TemporaryDirectory() as td:
            p=Path(td)/"review.json"; p.write_text(json.dumps(d),encoding="utf-8")
            with self.assertRaisesRegex(ValueError,"autorias inéditas"): validate(p)

    def test_guarany_volumes_stay_together_in_hold(self):
        d=json.loads(MANIFEST.read_text(encoding="utf-8")); d["proposed_splits"]["hold"].pop()
        with tempfile.TemporaryDirectory() as td:
            p=Path(td)/"review.json"; p.write_text(json.dumps(d),encoding="utf-8")
            with self.assertRaises(ValueError): validate(p)

if __name__=="__main__": unittest.main()
