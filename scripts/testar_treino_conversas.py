import tempfile, unittest, json
from pathlib import Path
import torch
from motor_generativo import CharTokenizer, BACHGPT
from tokenizador_bpe import ByteBPETokenizer
from treinar_conversas import split_conversations, encode_conversation, load_conversations, load_base_model

class ConversationalTrainingTests(unittest.TestCase):
    def setUp(self):
        self.rows=[{"user":f"pergunta {i}","assistant":f"resposta BACH {i}"} for i in range(30)]
    def test_split_is_disjoint_and_complete(self):
        a=split_conversations(self.rows,123)
        b=split_conversations(self.rows,123)
        self.assertEqual(a,b)
        sets=[{x["user"] for x in part} for part in a]
        self.assertEqual(sum(map(len,sets)),30)
        self.assertTrue(sets[0].isdisjoint(sets[1]))
        self.assertTrue(sets[0].isdisjoint(sets[2]))
        self.assertTrue(sets[1].isdisjoint(sets[2]))
    def test_same_question_never_leaks_between_splits(self):
        rows=self.rows+[{"user":"pergunta 0","assistant":"segunda resposta"}]
        parts=split_conversations(rows,42)
        owners={}
        for label,part in enumerate(parts):
            for row in part:
                key=" ".join(row["user"].casefold().split())
                if key in owners:
                    self.assertEqual(owners[key],label,"a mesma pergunta apareceu em mais de um conjunto")
                else:
                    owners[key]=label
        self.assertEqual(sum(len(part) for part in parts),31)
    def test_duplicate_pairs_are_removed(self):
        with tempfile.TemporaryDirectory() as td:
            p=Path(td)/"dupes.jsonl"
            rows=self.rows+[self.rows[0]]
            p.write_text(chr(10).join(json.dumps(x,ensure_ascii=False) for x in rows),encoding="utf-8")
            self.assertEqual(len(load_conversations(p)),30)
    def test_loss_mask_only_covers_assistant(self):
        text="".join(x["user"]+x["assistant"] for x in self.rows)
        tok=CharTokenizer(list(text))
        x,y,mask=encode_conversation(self.rows[0],tok,128)
        self.assertEqual(len(x),128); self.assertEqual(len(y),128); self.assertEqual(len(mask),128)
        self.assertGreater(sum(mask),0)
        self.assertLess(sum(mask),len(mask))
        prefix_len=len("Usuário:\n"+self.rows[0]["user"]+"\nBACH:\n")
        self.assertEqual(sum(mask[:prefix_len-1]),0,"a pergunta do usuário não pode receber loss")
        self.assertEqual(sum(mask),len(self.rows[0]["assistant"])+1)
    def test_long_prompt_keeps_response_trainable(self):
        row={"user":"u"*500,"assistant":"resposta final"}
        tok=CharTokenizer(list(row["user"]+row["assistant"]+"Usuário:BACH"))
        x,y,mask=encode_conversation(row,tok,64)
        self.assertEqual(len(x),64)
        self.assertGreater(sum(mask),0)
    def test_response_is_prioritized_over_long_prompt(self):
        row={"user":"pergunta longa "*80,"assistant":"Resposta completa deve permanecer."}
        tok=CharTokenizer(list(row["user"]+row["assistant"]+"Usuário:BACH"))
        x,y,mask=encode_conversation(row,tok,64)
        self.assertEqual(len(x),64)
        self.assertEqual(sum(mask),len(row["assistant"])+1)
    def test_response_longer_than_context_is_rejected_not_silently_truncated(self):
        row={"user":"pergunta curta","assistant":"R"*100}
        tok=CharTokenizer(list(row["user"]+row["assistant"]+"Usuário:BACH"))
        with self.assertRaisesRegex(ValueError,"excede o contexto"):
            encode_conversation(row,tok,32)

    def test_same_family_never_leaks_between_splits(self):
        rows=[
            {"user":"pergunta A","assistant":"resposta 1","family_id":"fam-a"},
            {"user":"pergunta A segunda etapa","assistant":"resposta 2","family_id":"fam-a"},
            {"user":"pergunta B","assistant":"resposta B","family_id":"fam-b"},
            {"user":"pergunta C","assistant":"resposta C","family_id":"fam-c"},
            {"user":"pergunta D","assistant":"resposta D","family_id":"fam-d"},
            {"user":"pergunta E","assistant":"resposta E","family_id":"fam-e"},
            {"user":"pergunta F","assistant":"resposta F","family_id":"fam-f"},
            {"user":"pergunta G","assistant":"resposta G","family_id":"fam-g"},
            {"user":"pergunta H","assistant":"resposta H","family_id":"fam-h"},
            {"user":"pergunta I","assistant":"resposta I","family_id":"fam-i"},
        ]
        parts=split_conversations(rows,987)
        owner={}
        for index,part in enumerate(parts):
            for row in part:
                family=row["family_id"]
                if family in owner:
                    self.assertEqual(owner[family],index)
                else:
                    owner[family]=index
        self.assertEqual(owner["fam-a"],next(i for i,p in enumerate(parts) if any(r["family_id"]=="fam-a" for r in p)))
    def test_jsonl_validation(self):
        with tempfile.TemporaryDirectory() as td:
            p=Path(td)/"data.jsonl"
            p.write_text("\n".join(json.dumps(x,ensure_ascii=False) for x in self.rows),encoding="utf-8")
            self.assertEqual(len(load_conversations(p)),30)
            p.write_text('{"user":"oi"}',encoding="utf-8")
            with self.assertRaises(ValueError): load_conversations(p)

    def test_base_checkpoint_and_tokenizer_are_loaded_together(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td)
            tok=ByteBPETokenizer.train(["texto de teste da BACH"],vocab_size=280)
            cfg={"vocab_size":tok.vocab_size,"context":32,"width":16,"layers":1,"heads":2}
            original=BACHGPT(**cfg)
            torch.save({"state_dict":original.state_dict(),"config":cfg},root/"bach_core.pt")
            tok.save(root/"tokenizer.json")
            loaded,loaded_tok,loaded_cfg,hashes=load_base_model(root,"cpu")
            self.assertEqual(loaded_cfg,cfg)
            self.assertEqual(loaded_tok.vocab_size,tok.vocab_size)
            self.assertTrue(hashes["base_checkpoint_sha256"])
            for key,value in original.state_dict().items():
                self.assertTrue(torch.equal(value,loaded.state_dict()[key]),key)
    def test_context_can_expand_without_discarding_base_weights(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td)
            tok=ByteBPETokenizer.train(["texto de teste da BACH"],vocab_size=280)
            cfg={"vocab_size":tok.vocab_size,"context":32,"width":16,"layers":1,"heads":2}
            original=BACHGPT(**cfg)
            torch.save({"state_dict":original.state_dict(),"config":cfg},root/"bach_core.pt")
            tok.save(root/"tokenizer.json")
            expanded,_,expanded_cfg,hashes=load_base_model(root,"cpu",64)
            self.assertEqual(expanded_cfg["context"],64)
            self.assertEqual(tuple(expanded.position.weight.shape),(64,16))
            self.assertEqual(hashes["base_context"],32)
            self.assertEqual(hashes["context_extension_method"],"linear_position_interpolation")
            self.assertTrue(torch.equal(expanded.token.weight,original.token.weight))
            self.assertTrue(torch.allclose(expanded.position.weight[[0,-1]],original.position.weight[[0,-1]],atol=1e-6))

    def test_context_extension_rejects_shrinking_and_oversized_values(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td)
            tok=ByteBPETokenizer.train(["texto de teste da BACH"],vocab_size=280)
            cfg={"vocab_size":tok.vocab_size,"context":32,"width":16,"layers":1,"heads":2}
            torch.save({"state_dict":BACHGPT(**cfg).state_dict(),"config":cfg},root/"bach_core.pt")
            tok.save(root/"tokenizer.json")
            with self.assertRaises(ValueError): load_base_model(root,"cpu",16)
            with self.assertRaises(ValueError): load_base_model(root,"cpu",4096)

    def test_base_model_rejects_missing_artifacts(self):
        with tempfile.TemporaryDirectory() as td:
            with self.assertRaises(ValueError): load_base_model(td,"cpu")

if __name__=="__main__": unittest.main()
