import unittest
from avaliacao.audio.avaliar_asr import avaliar as avaliar_asr
from avaliacao.visao.avaliar_visao import avaliar as avaliar_visao
from avaliacao.visao.avaliar_deteccao import avaliar as avaliar_deteccao

HASH="a"*64
REV="b"*40
def audio_row(ident="a1",reference="Olá, tudo bem?",hypothesis="Olá tudo bem",condition="limpo"):
    return {"id":ident,"reference":reference,"hypothesis":hypothesis,"audio_sha256":HASH,
        "model_id":"BACH-ASR-PTBR","model_revision":REV,"source_origin":"gravação própria autorizada",
        "reference_reviewers":["revisor-01","revisor-02"],"condition":condition}
def vision_row(ident="v1",factuality=2,coverage=2,hallucination=0):
    return {"id":ident,"image_sha256":HASH,"source_origin":"imagem criada pela equipe BACH",
        "caption":"um cão no parque","human_reviews":[
            {"reviewer":"revisor-01","reviewed_at_utc":"2026-12-13T00:00:00Z","factuality":factuality,"coverage":coverage,"hallucination":hallucination},
            {"reviewer":"revisor-02","reviewed_at_utc":"2026-12-13T00:01:00Z","factuality":factuality,"coverage":coverage,"hallucination":hallucination}
        ]}
class PercepcaoTests(unittest.TestCase):
    def test_asr_exact_reference_has_zero_error(self):
        r=avaliar_asr([audio_row()])
        self.assertEqual(r["wer"],0);self.assertEqual(r["cer"],0)
        self.assertEqual(r["strata"]["limpo"]["cases"],1)
    def test_asr_detects_word_substitution(self):
        r=avaliar_asr([audio_row(reference="a casa azul",hypothesis="a casa verde")])
        self.assertGreater(r["wer"],0)
    def test_asr_rejects_empty_or_duplicate_cases(self):
        with self.assertRaises(ValueError):avaliar_asr([])
        with self.assertRaises(ValueError):avaliar_asr([audio_row("x"),audio_row("x")])
    def test_asr_requires_provenance_and_two_reference_reviewers(self):
        row=audio_row();row["reference_reviewers"]=["uma pessoa"]
        with self.assertRaises(ValueError):avaliar_asr([row])
        row=audio_row();row["audio_sha256"]="xyz"
        with self.assertRaises(ValueError):avaliar_asr([row])
    def test_asr_does_not_mix_model_revisions(self):
        a=audio_row();b=audio_row("a2");b["model_revision"]="0"*40
        with self.assertRaises(ValueError):avaliar_asr([a,b])
    def test_vision_requires_two_blind_reviews_and_hash(self):
        self.assertTrue(avaliar_visao([vision_row()])["passed"])
        row=vision_row();row["human_reviews"]=row["human_reviews"][:1]
        with self.assertRaises(ValueError):avaliar_visao([row])
        row=vision_row();row["image_sha256"]="abc"
        with self.assertRaises(ValueError):avaliar_visao([row])
    def test_vision_rejects_duplicate_reviewers(self):
        row=vision_row();row["human_reviews"][1]["reviewer"]="revisor-01"
        with self.assertRaises(ValueError):avaliar_visao([row])
    def test_vision_rejects_hallucination_heavy_caption(self):
        self.assertFalse(avaliar_visao([vision_row(factuality=0,coverage=1,hallucination=2)])["passed"])

    def test_detection_perfect_boxes_have_map50_one(self):
        row={"id":"d1","image_sha256":HASH,"source_license":"CC0","source_origin":"caixas sintéticas criadas no teste, autorizadas apenas para avaliação do código",
            "ground_truth":[{"label":"cat","box":{"xmin":0,"ymin":0,"xmax":10,"ymax":10}}],
            "predictions":[{"label":"cat","score":0.99,"box":{"xmin":0,"ymin":0,"xmax":10,"ymax":10}}]}
        result=avaliar_deteccao([row])
        self.assertEqual(result["map50"],1.0)
        self.assertTrue(result["passed"])
    def test_detection_false_positive_reduces_map(self):
        row={"id":"d1","image_sha256":HASH,"source_license":"CC0","source_origin":"caixas sintéticas criadas no teste, autorizadas apenas para avaliação do código",
            "ground_truth":[{"label":"cat","box":{"xmin":0,"ymin":0,"xmax":10,"ymax":10}}],
            "predictions":[
                {"label":"cat","score":0.99,"box":{"xmin":20,"ymin":20,"xmax":30,"ymax":30}},
                {"label":"cat","score":0.80,"box":{"xmin":0,"ymin":0,"xmax":10,"ymax":10}}]}
        result=avaliar_deteccao([row])
        self.assertLess(result["map50"],1.0)
    def test_detection_rejects_missing_annotations(self):
        row={"id":"d1","image_sha256":HASH,"source_license":"CC0","source_origin":"caixas sintéticas criadas no teste, autorizadas apenas para avaliação do código","ground_truth":[],"predictions":[]}
        with self.assertRaises(ValueError):avaliar_deteccao([row])

if __name__=="__main__":unittest.main()
