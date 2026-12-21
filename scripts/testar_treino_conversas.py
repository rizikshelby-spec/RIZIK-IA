import tempfile, unittest, json
from pathlib import Path
import torch
from motor_generativo import CharTokenizer, BACHGPT
from tokenizador_bpe import ByteBPETokenizer
from treinar_conversas import split_conversations, encode_conversation, load_conversations, load_base_model, build_training_provenance

def families(i):
    return {
        "origin":f"origin-{i}",
        "authorship":f"author-{i}",
        "task":f"task-{i}",
        "structure":f"structure-{i}",
    }

class ConversationalTrainingTests(unittest.TestCase):
    def setUp(self):
        self.rows=[
            {"user":f"pergunta {i}","assistant":f"resposta BACH {i}","source_id":"S1",
             "category":"conhecimento" if i%2==0 else "programacao","families":families(i)}
            for i in range(30)
        ]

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
        duplicate=dict(self.rows[0])
        duplicate["assistant"]="segunda resposta"
        rows=self.rows+[duplicate]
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

    def test_shared_user_turn_never_leaks_between_multiturn_splits(self):
        rows=[dict(row,families=dict(row["families"])) for row in self.rows]
        rows[0]["messages"]=[
            {"role":"user","content":"Contexto independente A"},
            {"role":"assistant","content":"Resposta A"},
            {"role":"user","content":"  Pergunta compartilhada  "},
            {"role":"assistant","content":"Resposta compartilhada A"},
        ]
        rows[0]["user"]="Contexto independente A\\n  Pergunta compartilhada  "
        rows[1]["messages"]=[
            {"role":"user","content":"Contexto independente B"},
            {"role":"assistant","content":"Resposta B"},
            {"role":"user","content":"pergunta compartilhada"},
            {"role":"assistant","content":"Resposta compartilhada B"},
        ]
        rows[1]["user"]="Contexto independente B\\npergunta compartilhada"
        parts=split_conversations(rows,91)
        owner={}
        for label,part in enumerate(parts):
            for row in part:
                for message in row.get("messages",[]):
                    if message.get("role")=="user":
                        key=" ".join(message["content"].casefold().split())
                        if key in owner:
                            self.assertEqual(owner[key],label,"um turno user compartilhado vazou entre conjuntos")
                        else:
                            owner[key]=label
        shared_labels=[
            label
            for label,part in enumerate(parts)
            if any(
                message.get("role")=="user"
                and " ".join(message["content"].casefold().split())=="pergunta compartilhada"
                for row in part for message in row.get("messages",[])
            )
        ]
        self.assertEqual(len(shared_labels),1,"pergunta compartilhada deve pertencer a exatamente um conjunto")

    def test_shared_assistant_turn_never_leaks_between_multiturn_splits(self):
        rows=[dict(row,families=dict(row["families"])) for row in self.rows]
        rows[0]["messages"]=[
            {"role":"user","content":"Pergunta A independente"},
            {"role":"assistant","content":"Resposta compartilhada e idêntica"},
        ]
        rows[0]["user"]="Pergunta A independente"
        rows[1]["messages"]=[
            {"role":"user","content":"Pergunta B independente"},
            {"role":"assistant","content":"  resposta compartilhada e idêntica  "},
        ]
        rows[1]["user"]="Pergunta B independente"
        parts=split_conversations(rows,92)
        owners={}
        for label,part in enumerate(parts):
            for row in part:
                for message in row.get("messages",[]):
                    if message.get("role")=="assistant":
                        key=" ".join(message["content"].casefold().split())
                        if key in owners:
                            self.assertEqual(owners[key],label,"uma resposta assistant repetida vazou entre conjuntos")
                        else:
                            owners[key]=label
        shared_labels=[
            label
            for label,part in enumerate(parts)
            if any(
                message.get("role")=="assistant"
                and " ".join(message["content"].casefold().split())=="resposta compartilhada e idêntica"
                for row in part for message in row.get("messages",[])
            )
        ]
        self.assertEqual(len(shared_labels),1,"resposta repetida deve pertencer a exatamente um conjunto")

    def test_shared_family_never_leaks_between_splits(self):
        rows=[dict(row,families=dict(row["families"])) for row in self.rows]
        rows[1]["families"]["origin"]=rows[0]["families"]["origin"]
        parts=split_conversations(rows,7)
        owner={}
        for label,part in enumerate(parts):
            for row in part:
                for field,value in row["families"].items():
                    key=(field,value)
                    if key in owner:
                        self.assertEqual(owner[key],label,f"família {key} atravessou conjuntos")
                    else:
                        owner[key]=label

    def test_one_connected_family_blocks_independent_split(self):
        rows=[dict(row,families={field:"single-source" for field in ("origin","authorship","task","structure")})
              for row in self.rows]
        with self.assertRaisesRegex(ValueError,"Isolamento independente bloqueado"):
            split_conversations(rows,42)

    def test_duplicate_pairs_are_removed_without_losing_distinct_provenance(self):
        with tempfile.TemporaryDirectory() as td:
            p=Path(td)/"dupes.jsonl"
            rows=self.rows+[dict(self.rows[0])]
            p.write_text(chr(10).join(json.dumps(x,ensure_ascii=False) for x in rows),encoding="utf-8")
            self.assertEqual(len(load_conversations(p)),30)
            variant=dict(self.rows[0],families=families(99))
            p.write_text(chr(10).join(json.dumps(x,ensure_ascii=False) for x in [self.rows[0],variant]+self.rows[1:]),encoding="utf-8")
            self.assertEqual(len(load_conversations(p)),31)

    def test_loss_mask_only_covers_assistant(self):
        text="".join(x["user"]+x["assistant"] for x in self.rows)
        tok=CharTokenizer(list(text))
        windows=encode_conversation(self.rows[0],tok,128)
        self.assertTrue(windows)
        self.assertTrue(all(len(x)==128 and len(y)==128 and len(mask)==128 for x,y,mask in windows))
        self.assertGreater(sum(sum(mask) for _,_,mask in windows),0)
        self.assertEqual(sum(sum(mask) for _,_,mask in windows),len(self.rows[0]["assistant"])+1)
        x,y,mask=windows[0]
        prefix_len=len("Usuário:\n"+self.rows[0]["user"]+"\nBACH:\n")
        self.assertEqual(sum(mask[:prefix_len-1]),0,"a pergunta do usuário não pode receber loss")

    def test_every_assistant_turn_in_multiturn_dialogue_is_supervised(self):
        row={
            "messages":[
                {"role":"user","content":"Como está o projeto?"},
                {"role":"assistant","content":"Estamos corrigindo o treinamento."},
                {"role":"user","content":"E o que estava errado?"},
                {"role":"assistant","content":"O treinamento só aprendia da última resposta."}
            ]
        }
        alphabet="".join(item["content"] for item in row["messages"])+"Usuário:BACH:\n"
        tok=CharTokenizer(list(alphabet))
        windows=encode_conversation(row,tok,32)
        expected=len("Estamos corrigindo o treinamento.\n")+len("O treinamento só aprendia da última resposta.\n")
        self.assertEqual(sum(sum(mask) for _,_,mask in windows),expected,
                         "todas as respostas assistant devem receber loss, não apenas a última")
        self.assertTrue(all(len(x)==32 and len(y)==32 and len(mask)==32 for x,y,mask in windows))

    def test_long_prompt_keeps_response_trainable(self):
        row={"user":"u"*500,"assistant":"resposta final"}
        tok=CharTokenizer(list(row["user"]+row["assistant"]+"Usuário:BACH"))
        windows=encode_conversation(row,tok,64)
        self.assertTrue(windows)
        self.assertTrue(all(len(x)==64 and len(y)==64 and len(mask)==64 for x,y,mask in windows))
        self.assertGreater(sum(sum(mask) for _,_,mask in windows),0)

    def test_response_is_prioritized_over_long_prompt(self):
        row={"user":"pergunta longa "*80,"assistant":"Resposta completa deve permanecer."}
        tok=CharTokenizer(list(row["user"]+row["assistant"]+"Usuário:BACH"))
        windows=encode_conversation(row,tok,64)
        self.assertTrue(windows)
        self.assertTrue(all(len(x)==64 and len(y)==64 and len(mask)==64 for x,y,mask in windows))
        self.assertEqual(sum(sum(mask) for _,_,mask in windows),len(row["assistant"])+1)

    def test_response_truncates_only_when_it_exceeds_context(self):
        row={"user":"pergunta curta","assistant":"R"*100}
        tok=CharTokenizer(list(row["user"]+row["assistant"]+"Usuário:BACH"))
        windows=encode_conversation(row,tok,32)
        self.assertTrue(windows)
        self.assertTrue(all(len(x)==32 and len(y)==32 and len(mask)==32 for x,y,mask in windows))
        self.assertEqual(sum(sum(mask) for _,_,mask in windows),len(row["assistant"])+1)

    def test_jsonl_validation(self):
        with tempfile.TemporaryDirectory() as td:
            p=Path(td)/"data.jsonl"
            p.write_text("\n".join(json.dumps(x,ensure_ascii=False) for x in self.rows),encoding="utf-8")
            self.assertEqual(len(load_conversations(p)),30)
            p.write_text('{"user":"oi"}',encoding="utf-8")
            with self.assertRaises(ValueError):
                load_conversations(p)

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
            with self.assertRaises(ValueError):
                load_base_model(root,"cpu",16)
            with self.assertRaises(ValueError):
                load_base_model(root,"cpu",4096)

    def test_training_provenance_binds_exact_dataset_and_source_manifest(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td)
            data=root/"conversas.jsonl"
            sources=root/"fontes.json"
            rows=[
                {"source_id":"S1","user":"Pergunta 1","assistant":"Resposta 1"},
                {"source_id":"S1","user":"Pergunta 2","assistant":"Resposta 2"}
            ]
            raw_data="\n".join(json.dumps(row,ensure_ascii=False) for row in rows)+"\n"
            raw_sources=json.dumps({
                "schema_version":1,
                "sources":[{
                    "id":"S1","title":"Conteúdo humano original","author":"Equipe",
                    "license":"Original-Author","training_permission":True,
                    "commercial_use_allowed":False,"legal_reviewed":False,
                    "review_note":"Conteúdo autorizado para experimento.",
                    "permission_reference":"Autorização documentada da equipe."
                }]
            },ensure_ascii=False,indent=2)+"\n"
            data.write_text(raw_data,encoding="utf-8")
            sources.write_text(raw_sources,encoding="utf-8")
            result=build_training_provenance(data)
            import hashlib
            self.assertEqual(result["dataset_sha256"],hashlib.sha256(data.read_bytes()).hexdigest())
            self.assertEqual(result["source_manifest_sha256"],hashlib.sha256(sources.read_bytes()).hexdigest())
            self.assertEqual(result["training_source_ids"],["S1"])
            self.assertEqual(result["training_sources"][0]["training_permission"],True)

    def test_training_provenance_blocks_revoked_or_missing_permission(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td)
            data=root/"conversas.jsonl"
            sources=root/"fontes.json"
            data.write_text(json.dumps({"source_id":"S1","user":"Pergunta","assistant":"Resposta"})+"\n",encoding="utf-8")
            sources.write_text(json.dumps({
                "schema_version":1,
                "sources":[{
                    "id":"S1","title":"Fonte bloqueada","author":"Equipe",
                    "license":"AI-Generated-Original","training_permission":False,
                    "commercial_use_allowed":False,"legal_reviewed":False,
                    "review_note":"Permissão de treinamento revogada.",
                    "permission_reference":"Registro de revisão do corpus."
                }]
            }),encoding="utf-8")
            with self.assertRaisesRegex(ValueError,"permissões revogadas"):
                build_training_provenance(data)

    def test_training_provenance_rejects_unknown_source_ids(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td)
            data=root/"conversas.jsonl"
            sources=root/"fontes.json"
            data.write_text(json.dumps({"source_id":"UNKNOWN","user":"Pergunta","assistant":"Resposta"})+"\n",encoding="utf-8")
            sources.write_text(json.dumps({"schema_version":1,"sources":[]}),encoding="utf-8")
            with self.assertRaisesRegex(ValueError,"não cadastrado"):
                build_training_provenance(data)

    def test_base_model_rejects_missing_artifacts(self):
        with tempfile.TemporaryDirectory() as td:
            with self.assertRaises(ValueError):
                load_base_model(td,"cpu")

if __name__=="__main__":
    unittest.main()
