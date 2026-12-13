import unittest
from avaliacao.audio.avaliar_asr import avaliar as avaliar_asr
from avaliacao.visao.avaliar_visao import avaliar as avaliar_visao

class PercepcaoTests(unittest.TestCase):
    def test_asr_exact_reference_has_zero_error(self):
        r=avaliar_asr([{"id":"a1","reference":"Olá, tudo bem?","hypothesis":"Olá tudo bem"}])
        self.assertEqual(r["wer"],0)
        self.assertEqual(r["cer"],0)

    def test_asr_detects_word_substitution(self):
        r=avaliar_asr([{"id":"a1","reference":"a casa azul","hypothesis":"a casa verde"}])
        self.assertGreater(r["wer"],0)

    def test_asr_rejects_empty_or_duplicate_cases(self):
        with self.assertRaises(ValueError): avaliar_asr([])
        with self.assertRaises(ValueError): avaliar_asr([{"id":"x","reference":"oi","hypothesis":"oi"},{"id":"x","reference":"oi","hypothesis":"oi"}])

    def test_vision_requires_human_review_and_hash(self):
        row={"id":"v1","image_sha256":"abc","caption":"um cão no parque","human_review":{"reviewer":"revisor","reviewed_at_utc":"2026-12-13T00:00:00Z","factuality":2,"coverage":2,"hallucination":0}}
        self.assertTrue(avaliar_visao([row])["passed"])
        row["human_review"].pop("reviewer")
        with self.assertRaises(ValueError): avaliar_visao([row])

    def test_vision_rejects_hallucination_heavy_caption(self):
        row={"id":"v1","image_sha256":"abc","caption":"um cão no parque","human_review":{"reviewer":"revisor","reviewed_at_utc":"2026-12-13T00:00:00Z","factuality":0,"coverage":1,"hallucination":2}}
        self.assertFalse(avaliar_visao([row])["passed"])

if __name__=="__main__":unittest.main()
