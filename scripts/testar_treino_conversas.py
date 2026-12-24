import tempfile, unittest, json, hashlib
from pathlib import Path
import torch
from motor_generativo import CharTokenizer, BACHGPT
from tokenizador_bpe import ByteBPETokenizer
from treinar_conversas import MIN_EXTERNAL_HOLDOUT_EXAMPLES, fingerprint_state_dict, measure_neural_update, split_conversations, encode_conversation, load_conversations, load_base_model, build_training_provenance, generate_validation_previews, masked_token_weights, effective_example_target_count, masked_loss_components, validate_base_pretraining_approval, audit_sft_readiness

def families(i):
    return {
        "origin":f"origin-{i}",
        "authorship":f"author-{i}",
        "task":f"task-{i}",
        "structure":f"structure-{i}",
    }

def independent_rows(count):
    return [
        {
            "user": f"pergunta independente {index}",
            "assistant": f"resposta independente {index}",
            "source_id": "S1",
            "category": "conhecimento" if index % 2 == 0 else "programacao",
            "families": families(index),
        }
        for index in range(count)
    ]


class ConversationalTrainingTests(unittest.TestCase):
    def test_neural_update_evidence_detects_real_parameter_changes_and_hashes(self):
        initial = {
            "embedding.weight": torch.zeros((3, 2), dtype=torch.float32),
            "layer.bias": torch.zeros((2,), dtype=torch.float32),
        }
        updated = {
            "embedding.weight": torch.tensor([[0.0, 0.0], [0.125, 0.0], [0.0, 0.0]]),
            "layer.bias": torch.tensor([0.0, -0.25]),
        }
        evidence = measure_neural_update(initial, updated)
        self.assertTrue(evidence["weights_changed"])
        self.assertEqual(evidence["parameters_total"], 8)
        self.assertEqual(evidence["parameters_changed"], 2)
        self.assertEqual(evidence["tensors_changed"], 2)
        self.assertGreater(evidence["parameter_delta_l2"], 0)
        self.assertNotEqual(evidence["initial_state_dict_sha256"], evidence["candidate_state_dict_sha256"])

    def test_neural_update_evidence_rejects_unchanged_weights(self):
        state = {"layer.weight": torch.ones((2, 2), dtype=torch.float32)}
        evidence = measure_neural_update(state, state)
        self.assertFalse(evidence["weights_changed"])
        self.assertEqual(evidence["parameters_changed"], 0)
        self.assertEqual(evidence["parameter_delta_l2"], 0.0)
        self.assertEqual(evidence["initial_state_dict_sha256"], evidence["candidate_state_dict_sha256"])

    def test_neural_update_evidence_rejects_checkpoint_structure_mismatch(self):
        initial = {"layer.weight": torch.zeros((2, 2))}
        candidate = {"layer.weight": torch.zeros((2, 3))}
        with self.assertRaisesRegex(ValueError, "Forma do tensor mudou"):
            measure_neural_update(initial, candidate)

    def setUp(self):
        self.rows=[
            {"user":f"pergunta {i}","assistant":f"resposta BACH {i}","source_id":"S1",
             "category":"conhecimento" if i%2==0 else "programacao","families":families(i)}
            for i in range(30)
        ]

    def test_split_is_disjoint_complete_and_has_26_examples_per_holdout(self):
        rows=independent_rows(90)
        a=split_conversations(rows,123)
        b=split_conversations(rows,123)
        self.assertEqual(a,b)
        sets=[{x["user"] for x in part} for part in a]
        self.assertEqual(sum(map(len,sets)),90)
        self.assertGreaterEqual(len(a[1]),MIN_EXTERNAL_HOLDOUT_EXAMPLES)
        self.assertGreaterEqual(len(a[2]),MIN_EXTERNAL_HOLDOUT_EXAMPLES)
        self.assertTrue(sets[0].isdisjoint(sets[1]))
        self.assertTrue(sets[0].isdisjoint(sets[2]))
        self.assertTrue(sets[1].isdisjoint(sets[2]))

    def test_largest_author_component_is_kept_in_train_and_holdouts_are_sized(self):
        rows = []
        for index in range(100):
            rows.append({
                "user": f"Pergunta humana de teste {index}.",
                "assistant": f"Resposta humana de teste {index}.",
                "messages": [
                    {"role": "user", "content": f"Pergunta humana de teste {index}."},
                    {"role": "assistant", "content": f"Resposta humana de teste {index}."},
                ],
                "families": {
                    "origin": f"origin-{index}",
                    "authorship": "one-large-author" if index < 20 else f"author-{index}",
                    "task": f"task-{index}",
                    "structure": f"structure-{index}",
                },
            })

        train, validation, test = split_conversations(rows, seed=123)
        self.assertGreaterEqual(len(train), 20)
        self.assertGreaterEqual(len(validation), MIN_EXTERNAL_HOLDOUT_EXAMPLES)
        self.assertGreaterEqual(len(test), MIN_EXTERNAL_HOLDOUT_EXAMPLES)
        self.assertEqual(len(train) + len(validation) + len(test), len(rows))
        self.assertIn("one-large-author", {row["families"]["authorship"] for row in train})

        split_authors = [
            {row["families"]["authorship"] for row in part}
            for part in (train, validation, test)
        ]
        self.assertTrue(split_authors[0].isdisjoint(split_authors[1]))
        self.assertTrue(split_authors[0].isdisjoint(split_authors[2]))
        self.assertTrue(split_authors[1].isdisjoint(split_authors[2]))

    def test_eight_independent_components_cannot_form_three_splits(self):
        rows = []
        for index, source_row in enumerate(self.rows[:8]):
            row = dict(source_row)
            row["families"] = {
                "origin": f"origin-{index}",
                "authorship": f"author-{index}",
                "task": f"task-{index}",
                "structure": f"structure-{index}",
            }
            rows.append(row)
        with self.assertRaisesRegex(ValueError, "pelo menos 9"):
            split_conversations(rows, seed=123)

    def test_same_question_never_leaks_between_splits(self):
        rows=independent_rows(90)
        duplicate=dict(rows[0])
        duplicate["assistant"]="segunda resposta"
        rows=rows+[duplicate]
        parts=split_conversations(rows,42)
        owners={}
        for label,part in enumerate(parts):
            for row in part:
                key=" ".join(row["user"].casefold().split())
                if key in owners:
                    self.assertEqual(owners[key],label,"a mesma pergunta apareceu em mais de um conjunto")
                else:
                    owners[key]=label
        self.assertEqual(sum(len(part) for part in parts),91)

    def test_shared_family_never_leaks_between_splits(self):
        rows=[dict(row,families=dict(row["families"])) for row in independent_rows(90)]
        extra=dict(self.rows[0])
        extra["user"]="Pergunta independente extra para completar o treino."
        extra["assistant"]="Resposta independente extra."
        extra["messages"]=[
            {"role":"user","content":extra["user"]},
            {"role":"assistant","content":extra["assistant"]},
        ]
        extra["families"]=families(99)
        rows.append(extra)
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

    def test_load_conversations_preserves_auditable_human_preference_provenance(self):
        with tempfile.TemporaryDirectory() as td:
            path=Path(td)/"preference.jsonl"
            rows=[dict(row) for row in self.rows]
            rows[0]["source_record_ids"]=["oasst1:tree-prompt","oasst1:chosen-rank0","oasst1:rejected-rank1"]
            rows[0]["training_signal"]="human_rank_0"
            path.write_text("\n".join(json.dumps(row,ensure_ascii=False) for row in rows),encoding="utf-8")
            loaded=load_conversations(path)
            self.assertEqual(loaded[0]["source_record_ids"],rows[0]["source_record_ids"])
            self.assertEqual(loaded[0]["training_signal"],"human_rank_0")

            rows[0]["training_signal"]="synthetic_generated"
            path.write_text("\n".join(json.dumps(row,ensure_ascii=False) for row in rows),encoding="utf-8")
            with self.assertRaisesRegex(ValueError,"training_signal não permitido"):
                load_conversations(path)

    def test_validation_preview_uses_the_same_bpe_segment_boundaries_as_training(self):
        tokens=[bytes([i]) for i in range(256)]+[b"\nO"]
        tok=ByteBPETokenizer(tokens,[(10,79)],ByteBPETokenizer.TYPE)

        class RecordingModel:
            training=True
            def eval(self): self.training=False
            def train(self,mode=True): self.training=mode
            def generate(self,input_ids,**kwargs):
                self.prompt_ids=input_ids[0].tolist()
                suffix=torch.tensor([[ord("X")]],dtype=torch.long,device=input_ids.device)
                return torch.cat((input_ids,suffix),dim=1)

        model=RecordingModel()
        rows=[{"messages":[{"role":"user","content":"Oi"},{"role":"assistant","content":"Olá"}]}]
        generate_validation_previews(model,rows,tok,128,"cpu",count=1)
        expected=tok.encode("Usuário:\n")+tok.encode("Oi\n")+tok.encode("BACH:\n")
        self.assertEqual(model.prompt_ids,expected)
        self.assertTrue(model.training)

    def test_eos_is_supervised_at_the_end_of_each_assistant_turn(self):
        row={"user":"pergunta curta","assistant":"resposta final"}
        tok=ByteBPETokenizer.train(["pergunta curta resposta final"],vocab_size=300)
        windows=encode_conversation(row,tok,64)
        total=sum(sum(mask) for _,_,mask in windows)
        expected=len(tok.encode("resposta final\n"))+1
        self.assertEqual(total,expected,"o EOS precisa receber loss junto com a resposta")
        active=[target for _,targets,mask in windows for target,enabled in zip(targets,mask) if enabled]
        self.assertEqual(active[-1],tok.eos_token_id)

    def test_sft_serializer_preserves_bpe_boundaries_between_marker_and_user_text(self):
        # Merge proposital: newline + "p". Ele só pode ocorrer quando o
        # marcador e o texto forem indevidamente codificados como uma string.
        tokens = [bytes([i]) for i in range(256)] + [b"\np"]
        tok = ByteBPETokenizer(tokens, [(10, 112)], ByteBPETokenizer.TYPE)
        row = {
            "messages": [
                {"role": "user", "content": "pergunta"},
                {"role": "assistant", "content": "resposta"},
            ]
        }

        windows = encode_conversation(row, tok, 128)
        self.assertEqual(len(windows), 1)
        x, targets, _ = windows[0]
        expected = (
            tok.encode("Usuário:\n")
            + tok.encode("pergunta\n")
            + tok.encode("BACH:\n")
            + tok.encode("resposta\n")
            + [tok.eos_token_id]
        )
        actual = x[: len(expected) - 1] + [targets[len(expected) - 2]]
        self.assertEqual(actual, expected)

        combined = (
            tok.encode("Usuário:\npergunta\nBACH:\nresposta\n")
            + [tok.eos_token_id]
        )
        self.assertNotEqual(
            actual,
            combined,
            "a serialização do SFT não pode fundir bytes entre marcador e corpo",
        )

    def test_validation_preview_prompt_uses_training_newline_format(self):
        class RecordingTokenizer:
            eos_token_id = 257

            def encode(self, text):
                return [ord(char) for char in text]

            def decode(self, token_ids):
                return "".join(chr(token) for token in token_ids if 0 <= token < 128)

        class RecordingModel:
            training = True

            def eval(self):
                self.training = False

            def train(self, mode=True):
                self.training = mode

            def generate(self, input_ids, **kwargs):
                self.prompt_ids = input_ids[0].tolist()
                suffix = torch.tensor([[ord("O")]], dtype=torch.long, device=input_ids.device)
                return torch.cat((input_ids, suffix), dim=1)

        tokenizer = RecordingTokenizer()
        model = RecordingModel()
        rows = [{
            "messages": [
                {"role": "user", "content": "Oi?"},
                {"role": "assistant", "content": "Olá!"}
            ]
        }]

        previews = generate_validation_previews(model, rows, tokenizer, 128, "cpu", count=1)

        expected_prompt = tokenizer.encode("Usuário:\nOi?\nBACH:\n")
        self.assertEqual(model.prompt_ids, expected_prompt)
        self.assertEqual(previews[0]["response"], "O")
        self.assertTrue(model.training, "o modo do modelo deve ser restaurado após gerar previews")

    def test_eos_loss_weight_only_changes_eos_target_weights(self):
        targets = torch.tensor([[5, 9, 0]], dtype=torch.long)
        mask = torch.tensor([[1.0, 1.0, 0.0]], dtype=torch.float32)
        weights = masked_token_weights(targets, mask, eos_token_id=9, eos_loss_weight=4.0)
        self.assertEqual(weights.tolist(), [[1.0, 4.0, 0.0]])
        self.assertEqual(mask.tolist(), [[1.0, 1.0, 0.0]], "mask original não pode ser alterado")

    def test_eos_weight_uses_weighted_denominator_for_gradient_accumulation(self):
        example = ([0, 0, 0], [5, 9, 0], [1, 1, 0])
        self.assertEqual(effective_example_target_count(example, 9, 4.0), 5.0)
        self.assertEqual(effective_example_target_count(example, 9, 1.0), 2.0)

    def test_weighted_loss_matches_token_weighted_cross_entropy(self):
        logits = torch.tensor([[[0.0, 2.0, 0.0], [0.0, 0.0, 2.0]]], dtype=torch.float32)
        targets = torch.tensor([[1, 2]], dtype=torch.long)
        mask = torch.ones((1, 2), dtype=torch.float32)

        class FixedModel:
            def __call__(self, input_ids):
                return logits.expand(input_ids.shape[0], -1, -1), None

        model = FixedModel()
        loss_sum, weight_sum = masked_loss_components(
            model, torch.zeros((1, 2), dtype=torch.long), targets, mask,
            eos_token_id=2, eos_loss_weight=4.0
        )
        raw = torch.nn.functional.cross_entropy(
            logits.reshape(-1, 3), targets.reshape(-1), reduction="none"
        )
        expected = raw[0] + raw[1] * 4.0
        self.assertAlmostEqual(float(loss_sum.item()), float(expected.item()), places=6)
        self.assertEqual(float(weight_sum.item()), 5.0)

    def test_eos_loss_weight_rejects_invalid_values(self):
        targets = torch.tensor([[1]], dtype=torch.long)
        mask = torch.ones((1, 1), dtype=torch.float32)
        for invalid in (0.5, 10.1, float("inf"), float("nan")):
            with self.subTest(invalid=invalid):
                with self.assertRaisesRegex(ValueError, "entre 1.0 e 10.0"):
                    masked_token_weights(targets, mask, eos_token_id=1, eos_loss_weight=invalid)

    def test_sft_refuses_legacy_base_without_eos(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td)
            tok=ByteBPETokenizer.train(["texto de teste"],vocab_size=280)
            legacy=ByteBPETokenizer(tok.tokens,tok.merges,format_type=ByteBPETokenizer.LEGACY_TYPE)
            cfg={"vocab_size":legacy.vocab_size,"context":32,"width":16,"layers":1,"heads":2}
            torch.save({"state_dict":BACHGPT(**cfg).state_dict(),"config":cfg,"tokenizer_type":"byte-bpe-v1","eos_token_id":None},root/"bach_core.pt")
            legacy.save(root/"tokenizer.json")
            with self.assertRaisesRegex(ValueError,"Byte-BPE v2 com EOS"):
                load_base_model(root,"cpu")

    def test_base_checkpoint_and_tokenizer_are_loaded_together(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td)
            tok=ByteBPETokenizer.train(["texto de teste da BACH"],vocab_size=280)
            cfg={"vocab_size":tok.vocab_size,"context":32,"width":16,"layers":1,"heads":2}
            original=BACHGPT(**cfg)
            torch.save({"state_dict":original.state_dict(),"config":cfg,"tokenizer_type":"byte-bpe-v2","eos_token_id":tok.eos_token_id},root/"bach_core.pt")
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
            torch.save({"state_dict":original.state_dict(),"config":cfg,"tokenizer_type":"byte-bpe-v2","eos_token_id":tok.eos_token_id},root/"bach_core.pt")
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
            torch.save({"state_dict":BACHGPT(**cfg).state_dict(),"config":cfg,"tokenizer_type":"byte-bpe-v2","eos_token_id":tok.eos_token_id},root/"bach_core.pt")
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
                    "commercial_use_allowed":True,"legal_reviewed":True,
                    "dataset_file_sha256":hashlib.sha256(b"source-document-v1").hexdigest(),
                    "reviewed_document_sha256":hashlib.sha256(b"source-document-v1").hexdigest(),
                    "training_authorization":{"approved":True,"explicit_owner_approval":True},
                    "content_review":{
                        "reviewer_pseudonym":"reviewer-content-01","decision":"approved","review_date":"2026-12-23",
                        "evidence_ref":"evidence-content-01","independent_from_project_owner":True,
                        "document_sha256":hashlib.sha256(b"source-document-v1").hexdigest(),
                        "edition_integrity_verified":True,"third_party_materials_reviewed":True,"privacy_reviewed":True
                    },
                    "independent_rights_review":{
                        "reviewer_pseudonym":"reviewer-rights-01","decision":"approved","review_date":"2026-12-23",
                        "evidence_ref":"evidence-rights-01","independent_from_project_owner":True,
                        "document_sha256":hashlib.sha256(b"source-document-v1").hexdigest(),
                        "jurisdiction_brazil":True,"rights_verified":True,"training_permitted":True,"adaptation_permitted":True
                    },
                    "commercial_review":{
                        "reviewer_pseudonym":"reviewer-commercial-01","decision":"approved","review_date":"2026-12-23",
                        "evidence_ref":"evidence-commercial-01","independent_from_project_owner":True,
                        "document_sha256":hashlib.sha256(b"source-document-v1").hexdigest(),
                        "model_training_permitted":True,"commercial_use_permitted":True,"checkpoint_distribution_permitted":True
                    },
                    "review_note":"Conteúdo autorizado para experimento.",
                    "permission_reference":"Autorização documentada da equipe."
                }]
            },ensure_ascii=False,indent=2)+"\n"
            data.write_text(raw_data,encoding="utf-8")
            sources.write_text(raw_sources,encoding="utf-8")
            result=build_training_provenance(data)
            self.assertEqual(result["dataset_sha256"],hashlib.sha256(data.read_bytes()).hexdigest())
            self.assertEqual(result["source_manifest_sha256"],hashlib.sha256(sources.read_bytes()).hexdigest())
            self.assertEqual(result["training_source_ids"],["S1"])
            self.assertEqual(result["training_sources"][0]["training_permission"],True)
            self.assertTrue(result["training_sources"][0]["independent_reviews_approved"])
            self.assertEqual(
                result["training_sources"][0]["reviewed_document_sha256"],
                hashlib.sha256(b"source-document-v1").hexdigest()
            )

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

    def test_training_provenance_blocks_missing_independent_reviews(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td)
            data=root/"conversas.jsonl"
            sources=root/"fontes.json"
            data.write_text(json.dumps({"source_id":"S1","user":"Pergunta","assistant":"Resposta"})+"\n",encoding="utf-8")
            sources.write_text(json.dumps({
                "schema_version":1,
                "sources":[{
                    "id":"S1","title":"OASST pendente","author":"Contributors",
                    "license":"Apache-2.0","training_permission":True,
                    "commercial_use_allowed":True,"legal_reviewed":True,
                    "dataset_file_sha256":"a"*64,"reviewed_document_sha256":"a"*64,
                    "training_authorization":{"approved":True,"explicit_owner_approval":True}
                }]
            }),encoding="utf-8")
            with self.assertRaisesRegex(ValueError,"revisões independentes incompletas"):
                build_training_provenance(data)

    def test_training_provenance_blocks_review_hash_mismatch(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td)
            data=root/"conversas.jsonl"
            sources=root/"fontes.json"
            data.write_text(json.dumps({"source_id":"S1","user":"Pergunta","assistant":"Resposta"})+"\n",encoding="utf-8")
            digest=hashlib.sha256(b"source-document-v1").hexdigest()
            wrong="0"*64
            source={
                "id":"S1","title":"Fonte","author":"Equipe","license":"Original-Author",
                "training_permission":True,"commercial_use_allowed":True,"legal_reviewed":True,
                "dataset_file_sha256":digest,"reviewed_document_sha256":digest,
                "training_authorization":{"approved":True,"explicit_owner_approval":True}
            }
            roles={
                "content_review":{
                    "reviewer_pseudonym":"reviewer-content","decision":"approved","review_date":"2026-12-23",
                    "evidence_ref":"evidence-content","independent_from_project_owner":True,"document_sha256":digest,
                    "edition_integrity_verified":True,"third_party_materials_reviewed":True,"privacy_reviewed":True
                },
                "independent_rights_review":{
                    "reviewer_pseudonym":"reviewer-rights","decision":"approved","review_date":"2026-12-23",
                    "evidence_ref":"evidence-rights","independent_from_project_owner":True,"document_sha256":wrong,
                    "jurisdiction_brazil":True,"rights_verified":True,"training_permitted":True,"adaptation_permitted":True
                },
                "commercial_review":{
                    "reviewer_pseudonym":"reviewer-commercial","decision":"approved","review_date":"2026-12-23",
                    "evidence_ref":"evidence-commercial","independent_from_project_owner":True,"document_sha256":digest,
                    "model_training_permitted":True,"commercial_use_permitted":True,"checkpoint_distribution_permitted":True
                }
            }
            source.update(roles)
            sources.write_text(json.dumps({"schema_version":1,"sources":[source]}),encoding="utf-8")
            with self.assertRaisesRegex(ValueError,"document_sha256 não corresponde"):
                build_training_provenance(data)

    def test_training_provenance_requires_three_distinct_reviewers(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td)
            data=root/"conversas.jsonl"
            sources=root/"fontes.json"
            data.write_text(json.dumps({"source_id":"S1","user":"Pergunta","assistant":"Resposta"})+"\n",encoding="utf-8")
            digest=hashlib.sha256(b"source-document-v1").hexdigest()
            source={
                "id":"S1","title":"Fonte","author":"Equipe","license":"Original-Author",
                "training_permission":True,"commercial_use_allowed":True,"legal_reviewed":True,
                "dataset_file_sha256":digest,"reviewed_document_sha256":digest,
                "training_authorization":{"approved":True,"explicit_owner_approval":True}
            }
            base={"decision":"approved","review_date":"2026-12-23","independent_from_project_owner":True,"document_sha256":digest}
            source["content_review"]={**base,"reviewer_pseudonym":"reviewer-same","evidence_ref":"evidence-content","edition_integrity_verified":True,"third_party_materials_reviewed":True,"privacy_reviewed":True}
            source["independent_rights_review"]={**base,"reviewer_pseudonym":"reviewer-same","evidence_ref":"evidence-rights","jurisdiction_brazil":True,"rights_verified":True,"training_permitted":True,"adaptation_permitted":True}
            source["commercial_review"]={**base,"reviewer_pseudonym":"reviewer-commercial","evidence_ref":"evidence-commercial","model_training_permitted":True,"commercial_use_permitted":True,"checkpoint_distribution_permitted":True}
            sources.write_text(json.dumps({"schema_version":1,"sources":[source]}),encoding="utf-8")
            with self.assertRaisesRegex(ValueError,"não são três pessoas distintas"):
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

    def test_base_pretraining_approval_requires_matching_hashes_and_passed_preflight(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td)
            checkpoint=root/"bach_core.pt"
            tokenizer=root/"tokenizer.json"
            sources=root/"fontes.json"
            preflight=root/"preflight-strict-pretraining.json"
            checkpoint.write_bytes(b"checkpoint bytes")
            tokenizer.write_bytes(b"tokenizer bytes")
            sources.write_text(json.dumps({"sources":[]}),encoding="utf-8")
            sources_hash=__import__("hashlib").sha256(sources.read_bytes()).hexdigest()
            checkpoint_hash=__import__("hashlib").sha256(checkpoint.read_bytes()).hexdigest()
            tokenizer_hash=__import__("hashlib").sha256(tokenizer.read_bytes()).hexdigest()
            report={
                "status":"passed",
                "source_manifest_sha256":sources_hash,
                "training_started":False,
                "sft_started":False,
                "checkpoint_modified":False,
                "summary":{"train_tokens":3000,"parameter_count":100,"tokens_per_parameter":30.0}
            }
            preflight.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
            preflight_hash=__import__("hashlib").sha256(preflight.read_bytes()).hexdigest()
            manifest={
                "strict_preflight_status":"passed",
                "strict_preflight_sha256":preflight_hash,
                "strict_preflight_source_manifest_sha256":sources_hash,
                "split_manifest_sha256":sources_hash,
                "checkpoint_sha256":checkpoint_hash,
                "tokenizer_sha256":tokenizer_hash,
                "minimum_train_scale_gate_passed":True,
                "train_tokens_per_parameter":30.0,
                "train_tokens":3000,
                "parameters":100,
            }
            (root/"manifest.json").write_text(json.dumps(manifest),encoding="utf-8")
            result=validate_base_pretraining_approval(root)
            self.assertEqual(result["status"],"passed")
            self.assertEqual(result["strict_preflight_sha256"],preflight_hash)
            checkpoint.write_bytes(b"tampered checkpoint")
            with self.assertRaisesRegex(ValueError,"checkpoint_sha256"):
                validate_base_pretraining_approval(root)

    def test_sft_readiness_blocks_below_500_conversations_and_500k_tokens(self):
        with tempfile.TemporaryDirectory() as td:
            frozen=Path(td)/"casos.jsonl"
            frozen.write_text(
                "".join(json.dumps({"id":f"C{i:02d}","prompt":f"Prompt congelado {i}"})+"\n" for i in range(31)),
                encoding="utf-8"
            )
            def row(index,source,category):
                return {
                    "user":f"Pergunta humana {index}",
                    "messages":[{"role":"user","content":f"Pergunta humana {index}"}],
                    "source_id":source,
                    "category":category,
                    "families":{
                        "origin":f"origin-{index}",
                        "authorship":f"author-{index}",
                        "task":f"task-{index}",
                        "structure":f"structure-{index}",
                    },
                }
            train=[row(i,"OASST1" if i%2==0 else "OASST2",["ciencias","matematica","programacao","escrita","geral"][i%5]) for i in range(266)]
            validation=[row(300+i,"OASST1","geral") for i in range(33)]
            test=[row(400+i,"OASST2","geral") for i in range(34)]
            windows=[([1,2],[2,3],[1.0,1.0]) for _ in range(100)]
            report=audit_sft_readiness(train,validation,test,windows,frozen)
            self.assertEqual(report["status"],"blocked")
            self.assertEqual(report["train_conversations"],266)
            self.assertEqual(report["train_assistant_tokens"],200)
            self.assertEqual(report["frozen_case_count"],31)
            self.assertEqual(report["frozen_prompt_collisions"],0)
            self.assertTrue(any("mínimo 500" in item for item in report["blockers"]))
            self.assertTrue(any("mínimo 500000" in item for item in report["blockers"]))
            self.assertFalse(report["training_started"])
            self.assertFalse(report["optimizer_created"])

    def test_sft_readiness_blocks_exact_collision_with_frozen_prompt(self):
        with tempfile.TemporaryDirectory() as td:
            frozen=Path(td)/"casos.jsonl"
            frozen.write_text(
                "".join(json.dumps({"id":f"C{i:02d}","prompt":"Pergunta congelada" if i==0 else f"Prompt congelado {i}"})+"\n" for i in range(31)),
                encoding="utf-8"
            )
            row={
                "user":"Pergunta congelada",
                "messages":[{"role":"user","content":"Pergunta congelada"}],
                "source_id":"OASST1",
                "category":"geral",
                "families":{"origin":"o","authorship":"a","task":"t","structure":"s"},
            }
            report=audit_sft_readiness([row],[dict(row,source_id="OASST2",families={"origin":"v","authorship":"v","task":"v","structure":"v"})],[dict(row,source_id="OASST2",families={"origin":"x","authorship":"x","task":"x","structure":"x"})],[],frozen)
            self.assertEqual(report["frozen_prompt_collisions"],1)
            self.assertTrue(any("Colisões exatas" in item for item in report["blockers"]))

    def test_base_model_rejects_missing_artifacts(self):
        with tempfile.TemporaryDirectory() as td:
            with self.assertRaises(ValueError):
                load_base_model(td,"cpu")

    def test_disposable_synthetic_sft_reduces_assistant_loss_without_checkpoint(self):
        """Sanidade de aprendizado: amostra sintética em RAM, sem corpus/checkpoint persistente."""
        torch.manual_seed(20261223)
        row = {
            "user": "Qual é a resposta?",
            "assistant": "A resposta é azul e verde."
        }
        tokenizer_text = ("Usuário:\n" + row["user"] + "\nBACH:\n" +
                          row["assistant"] + "\n") * 12
        tokenizer = ByteBPETokenizer.train([tokenizer_text], vocab_size=280, min_frequency=2)
        context = 64
        windows = encode_conversation(row, tokenizer, context)
        x = torch.tensor([window[0] for window in windows], dtype=torch.long)
        y = torch.tensor([window[1] for window in windows], dtype=torch.long)
        mask = torch.tensor([window[2] for window in windows], dtype=torch.float32)
        self.assertGreater(float(mask.sum().item()), 0.0,
                           "o exemplo descartável precisa supervisionar tokens da resposta assistant")

        model = BACHGPT(tokenizer.vocab_size, context, 24, 1, 2, dropout=0.0)
        optimizer = torch.optim.AdamW(model.parameters(), lr=0.02, weight_decay=0.0)

        model.eval()
        with torch.no_grad():
            initial_sum, target_weight = masked_loss_components(
                model, x, y, mask, tokenizer.eos_token_id, 1.0
            )
            initial_loss = float((initial_sum / target_weight.clamp_min(1)).item())

        model.train()
        for _ in range(80):
            optimizer.zero_grad(set_to_none=True)
            loss_sum, weight_sum = masked_loss_components(
                model, x, y, mask, tokenizer.eos_token_id, 1.0
            )
            loss = loss_sum / weight_sum.clamp_min(1)
            loss.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            optimizer.step()

        model.eval()
        with torch.no_grad():
            final_sum, final_weight = masked_loss_components(
                model, x, y, mask, tokenizer.eos_token_id, 1.0
            )
            final_loss = float((final_sum / final_weight.clamp_min(1)).item())

        self.assertTrue(torch.isfinite(torch.tensor(initial_loss)).item())
        self.assertTrue(torch.isfinite(torch.tensor(final_loss)).item())
        self.assertLess(final_loss, initial_loss * 0.60,
                        "o modelo descartável deve reduzir a loss do texto assistant repetido")

        # A loss cair não basta: o mesmo modelo precisa gerar a resposta
        # que acabou de aprender, usando o prefixo de inferência real.
        prompt_ids = (
            tokenizer.encode("Usuário:\\n")
            + tokenizer.encode(row["user"] + "\\n")
            + tokenizer.encode("BACH:\\n")
        )
        expected_prefix = tokenizer.encode("A resposta é azul")
        with torch.inference_mode():
            generated = model.generate(
                torch.tensor([prompt_ids], dtype=torch.long),
                max_new_tokens=len(tokenizer.encode(row["assistant"] + "\\n")) + 1,
                temperature=0.7,
                top_k=1,
                eos_token_id=tokenizer.eos_token_id,
                repetition_penalty=1.0,
            )
        generated_ids = generated[0, len(prompt_ids):].tolist()
        generated_ids = [
            token for token in generated_ids if token != tokenizer.eos_token_id
        ]
        generated_text = tokenizer.decode(generated_ids)
        self.assertTrue(
            generated_text.startswith("A resposta é azul"),
            f"o modelo reduziu a loss, mas não reproduziu a resposta em geração: {generated_text!r}",
        )
        self.assertEqual(tokenizer.format_type, "byte-bpe-v2")
        self.assertIsNotNone(tokenizer.eos_token_id)

if __name__=="__main__":
    unittest.main()
