import tempfile, unittest
from pathlib import Path
import torch
from motor_generativo import CharTokenizer, BACHGPT

class MotorGenerativoTests(unittest.TestCase):
    def test_tokenizer_roundtrip(self):
        text="BACH é uma IA própria.\n"
        tok=CharTokenizer(list(text))
        self.assertEqual(tok.decode(tok.encode(text)),text)
    def test_forward_and_loss(self):
        model=BACHGPT(vocab_size=32,context=16,width=32,layers=2,heads=4,dropout=0)
        x=torch.randint(0,32,(2,12)); y=torch.randint(0,32,(2,12))
        logits,loss=model(x,y)
        self.assertEqual(tuple(logits.shape),(2,12,32))
        self.assertTrue(torch.isfinite(loss).item())
    def test_generation_length(self):
        model=BACHGPT(vocab_size=20,context=8,width=16,layers=1,heads=2,dropout=0)
        out=model.generate(torch.zeros((1,3),dtype=torch.long),max_new_tokens=4,top_k=5)
        self.assertEqual(tuple(out.shape),(1,7))
if __name__=="__main__": unittest.main()
