import tempfile, unittest, sys, json, hashlib
from pathlib import Path
from unittest.mock import patch
import torch
from motor_generativo import CharTokenizer, BACHGPT, split_documents, summarize_training_data, execute_strict_pretraining_preflight, main as train_pretraining_main
from tokenizador_bpe import ByteBPETokenizer
import subprocess, shutil

class MotorGenerativoTests(unittest.TestCase):
    def test_main_blocks_owner_only_corpus_before_bpe_tokenizer_or_optimizer(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            data = root / "corpus"
            data.mkdir()
            sources = []
            documents = []
            author_splits = [
                ("Autor A", "train", "romance"),
                ("Autor B", "train", "poesia"),
                ("Autor C", "train", "contos"),
                ("Autor D", "train", "teatro"),
                ("Autor Validação", "validation", "ensaio"),
                ("Autor Teste", "test", "crônica"),
            ]
            for index, (author, split, genre) in enumerate(author_splits, 1):
                source_id = f"gutenberg-pre-token-{index}"
                filename = f"obra-{index}.txt"
                body = (f"Texto de teste {index}, autor {author}, gênero {genre}. " * 60).strip()
                payload = (body + "\\n").encode("utf-8")
                (data / filename).write_bytes(payload)
                digest = hashlib.sha256(payload).hexdigest()
                sources.append({
                    "id": source_id,
                    "title": f"Obra de teste {index}",
                    "author": author,
                    "license": "Fixture-Only",
                    "training_permission": True,
                    "commercial_use_allowed": True,
                    "legal_reviewed": True,
                    "reviewed_document_sha256": digest,
                })
                documents.append({
                    "path": filename,
                    "source_id": source_id,
                    "sha256": digest,
                    "split": split,
                    "author": author,
                    "content_family": "literature",
                    "genre": genre,
                    "characters": len(body),
                    "families": {
                        "origin": f"origin-{index}",
                        "authorship": f"author-{index}",
                        "task": "fixture-literature",
                        "structure": f"whole-work-{index}",
                    },
                })
            manifest = {
                "schema_version": 1,
                "sources": sources,
                "documents": documents,
                "whole_document_splits_preserved": True,
                "excluded_acts": ["Lei 11.340/2006"],
                "training_started": False,
                "checkpoint_modified": False,
            }
            (data / "fontes.json").write_text(
                json.dumps(manifest, ensure_ascii=False, indent=2),
                encoding="utf-8",
            )
            out = root / "artifacts" / "candidate"
            argv = [
                "motor_generativo.py",
                "--data-dir", str(data),
                "--out-dir", str(out),
                "--steps", "1",
                "--batch", "2",
                "--context", "16",
                "--vocab-size", "2048",
                "--width", "16",
                "--layers", "1",
                "--heads", "2",
            ]
            with (
                patch.object(sys, "argv", argv),
                patch("motor_generativo.validate_text_corpus", return_value={}),
                patch("motor_generativo.ByteBPETokenizer.train", side_effect=AssertionError("BPE não pode iniciar antes da revisão independente")),
                patch("torch.optim.AdamW", side_effect=AssertionError("optimizer não pode iniciar")) as optimizer,
            ):
                with self.assertRaisesRegex(SystemExit, "ANTES DO TOKENIZER"):
                    train_pretraining_main()
            self.assertFalse(optimizer.called)
            report_path = out / "preflight-source-readiness.json"
            self.assertTrue(report_path.is_file())
            report = json.loads(report_path.read_text(encoding="utf-8"))
            self.assertEqual(report["status"], "blocked")
            self.assertTrue(any("falta content_review independente" in item for item in report["blockers"]))
            self.assertFalse(report["tokenizer_training_started"])
            self.assertFalse(report["optimizer_started"])

    def test_strict_preflight_blocks_owner_only_sources_before_optimizer_setup(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            data = root / "corpus"
            data.mkdir()
            sources = []
            documents = []
            splits = {"train": [], "validation": [], "test": []}
            author_splits = [
                ("Autor A", "train", "romance"),
                ("Autor B", "train", "poesia"),
                ("Autor C", "train", "contos"),
                ("Autor D", "train", "teatro"),
                ("Autor Validação", "validation", "ensaio"),
                ("Autor Teste", "test", "crônica"),
            ]
            for index, (author, split, genre) in enumerate(author_splits, 1):
                source_id = f"gutenberg-{index}"
                filename = f"obra-{index}.txt"
                body = (f"Obra {index} de {author}. {genre}. " * 90).strip()
                payload = (body + "\n").encode("utf-8")
                (data / filename).write_bytes(payload)
                digest = hashlib.sha256(payload).hexdigest()
                sources.append({
                    "id": source_id,
                    "title": f"Obra {index}",
                    "author": author,
                    "training_permission": True,
                    "commercial_use_allowed": True,
                    "legal_reviewed": True,
                    "reviewed_document_sha256": digest,
                })
                documents.append({
                    "path": filename,
                    "source_id": source_id,
                    "sha256": digest,
                    "split": split,
                    "author": author,
                    "content_family": "literature",
                    "genre": genre,
                    "characters": len(body),
                    "families": {
                        "origin": f"origin-{index}",
                        "authorship": f"author-{index}",
                        "task": "long-form-literature",
                        "structure": f"whole-work-{index}",
                    },
                })
                splits[split].append((str(data / filename), body))
            manifest = {
                "schema_version": 1,
                "sources": sources,
                "documents": documents,
                "whole_document_splits_preserved": True,
                "excluded_acts": ["Lei 11.340/2006"],
                "training_started": False,
                "checkpoint_modified": False,
            }
            (data / "fontes.json").write_text(
                json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8"
            )
            train_text = "\n\n".join(text for _, text in splits["train"])
            tokenizer = ByteBPETokenizer.train([train_text], vocab_size=2048)
            report_path = root / "preflight.json"
            report = execute_strict_pretraining_preflight(
                data,
                splits,
                tokenizer,
                parameter_count=1000,
                min_tokens_per_parameter=0,
                report_path=report_path,
            )
            self.assertEqual(report["status"], "blocked")
            self.assertTrue(any("falta content_review independente" in item for item in report["blockers"]))
            self.assertTrue(any("falta independent_rights_review independente" in item for item in report["blockers"]))
            self.assertTrue(any("falta commercial_review independente" in item for item in report["blockers"]))
            self.assertTrue(report_path.is_file())
            self.assertFalse(report["training_started"])
            self.assertFalse(report["sft_started"])
            self.assertFalse(report["checkpoint_modified"])

    def test_tokenizer_roundtrip(self):
        text="BACH é uma IA própria.\n"
        tok=CharTokenizer(list(text))
        self.assertEqual(tok.decode(tok.encode(text)),text)
    def test_byte_bpe_roundtrip_portuguese_and_emoji(self):
        sample="BACH é uma IA própria. Ação, coração, informação! 😎🚀\n"
        tok=ByteBPETokenizer.train([sample*20],vocab_size=420,min_frequency=2)
        ids=tok.encode(sample)
        self.assertEqual(tok.decode(ids),sample)
        self.assertTrue(all(0 <= token < tok.vocab_size for token in ids))
        self.assertLess(len(ids),len(sample.encode("utf-8")))

    def test_byte_bpe_reserves_eos_and_reads_legacy_v1(self):
        sample="BACH é uma IA própria. 😎"
        tok=ByteBPETokenizer.train([sample*10],vocab_size=300)
        self.assertEqual(tok.format_type,"byte-bpe-v2")
        self.assertEqual(tok.eos_token_id,tok.vocab_size-1)
        self.assertEqual(tok.decode(tok.encode(sample,add_eos=True)),sample)
        legacy=ByteBPETokenizer(tok.tokens,tok.merges,format_type=ByteBPETokenizer.LEGACY_TYPE)
        with tempfile.TemporaryDirectory() as td:
            path=Path(td)/"legacy.json"
            legacy.save(path)
            loaded=ByteBPETokenizer.load(path)
            self.assertIsNone(loaded.eos_token_id)
            self.assertEqual(loaded.decode(loaded.encode(sample)),sample)

    def test_generation_stops_at_eos(self):
        model=BACHGPT(vocab_size=18,context=8,width=16,layers=1,heads=2,dropout=0).eval()
        prompt=torch.tensor([[1,2,3]],dtype=torch.long)
        eos_id=17
        logits=torch.full((1,3,18),-100.0)
        logits[:,:,eos_id]=100.0
        cache=[(torch.zeros((1,2,3,8)),torch.zeros((1,2,3,8)))]
        with patch.object(model,"forward_cached",return_value=(logits,cache)):
            out=model.generate(prompt,max_new_tokens=12,temperature=0.7,top_k=1,eos_token_id=eos_id)
        self.assertEqual(out[0,-1].item(),eos_id)
        self.assertEqual(out.shape[1],prompt.shape[1]+1,"a geração deve parar no primeiro token EOS")

    def test_byte_bpe_vectorized_training_matches_reference(self):
        from collections import Counter

        texts = [
            "aaabaaaabaaa ação coração inteligência ",
            "BACH próprio português brasileiro áéíóú çãõ ",
            "aaaaabbbbbbaaa abcabcabcabc"
        ]
        sequences = [list(text.encode("utf-8")) for text in texts if text]
        expected_tokens = [bytes([i]) for i in range(256)]
        expected_merges = []
        target = 339
        while len(expected_tokens) < target:
            counts = Counter()
            for sequence in sequences:
                counts.update(zip(sequence, sequence[1:]))
            if not counts:
                break
            pair, frequency = min(counts.items(), key=lambda item: (-item[1], item[0]))
            if frequency < 2:
                break
            new_id = len(expected_tokens)
            expected_tokens.append(expected_tokens[pair[0]] + expected_tokens[pair[1]])
            expected_merges.append(pair)
            updated = []
            for sequence in sequences:
                out = []
                index = 0
                while index < len(sequence):
                    if index + 1 < len(sequence) and (sequence[index], sequence[index + 1]) == pair:
                        out.append(new_id)
                        index += 2
                    else:
                        out.append(sequence[index])
                        index += 1
                updated.append(out)
            sequences = updated

        tokenizer = ByteBPETokenizer.train(texts, vocab_size=target+1, min_frequency=2)
        self.assertEqual(tokenizer.tokens, expected_tokens)
        self.assertEqual(tokenizer.merges, expected_merges)
        sample = "BACH: ação, coração, inteligência e programação. 😎🚀"
        self.assertEqual(tokenizer.decode(tokenizer.encode(sample)), sample)

    @unittest.skipUnless(shutil.which("node"),"Node.js não está disponível")
    def test_python_and_javascript_bpe_ids_match(self):
        sample="BACH: ação, coração, informação — café ☕😎 中文"
        tok=ByteBPETokenizer.train([sample*12,"respostas próprias "+sample],vocab_size=480)
        with tempfile.TemporaryDirectory() as td:
            path=Path(td)/"tokenizer.json"
            tok.save(path)
            expected=json.dumps(tok.encode(sample),ensure_ascii=False)
            script="""import fs from 'node:fs';
import {createByteBPETokenizer} from './tokenizador_bpe.js';
const obj=JSON.parse(fs.readFileSync(process.argv[1],'utf8'));
const sample=process.argv[2];
const expected=JSON.parse(process.argv[3]);
const tok=createByteBPETokenizer(obj);
const actual=tok.encode(sample);
if(JSON.stringify(actual)!==JSON.stringify(expected)) throw new Error('IDs JS/Python divergentes');
if(tok.decode(actual)!==sample) throw new Error('Round-trip JS falhou');
console.log('BPE JS/Python compatível');"""
            result=subprocess.run(["node","--input-type=module","-e",script,str(path),sample,expected],
                cwd=Path(__file__).resolve().parents[1],capture_output=True,text=True)
            self.assertEqual(result.returncode,0,result.stdout+"\n"+result.stderr)

    def test_document_split_has_three_disjoint_sets(self):
        docs=[(str(i),"documento "+str(i)) for i in range(7)]
        train,val,test=split_documents(docs)
        self.assertEqual(len(train)+len(val)+len(test),7)
        self.assertGreaterEqual(len(train),1)
        self.assertGreaterEqual(len(val),1)
        self.assertGreaterEqual(len(test),1)
        self.assertTrue(set(x[0] for x in train).isdisjoint(x[0] for x in val))
        self.assertTrue(set(x[0] for x in train).isdisjoint(x[0] for x in test))
        self.assertTrue(set(x[0] for x in val).isdisjoint(x[0] for x in test))

    def test_manifest_splits_preserve_approved_whole_work_assignments(self):
        docs=[("book-1","train text"),("book-2","train text 2"),("book-3","train text 3"),
              ("book-4","validation text"),("book-5","test text")]
        assignments={
            "book-1":"train","book-2":"train","book-3":"train",
            "book-4":"validation","book-5":"test",
        }
        train,val,test=split_documents(docs,assignments)
        self.assertEqual([item[0] for item in train],["book-1","book-2","book-3"])
        self.assertEqual([item[0] for item in val],["book-4"])
        self.assertEqual([item[0] for item in test],["book-5"])

    def test_manifest_split_rejects_missing_or_extra_documents(self):
        docs=[("book-1","a"),("book-2","b"),("book-3","c")]
        with self.assertRaisesRegex(ValueError,"não corresponde exatamente"):
            split_documents(docs,{"book-1":"train","book-2":"validation","other":"test"})

    def test_manifest_split_requires_all_three_partitions(self):
        docs=[("book-1","a"),("book-2","b"),("book-3","c")]
        with self.assertRaisesRegex(ValueError,"ao menos 3 obras"):
            split_documents(docs,{"book-1":"train","book-2":"train","book-3":"validation"})

    def test_evaluation_windows_are_deterministic_and_cover_sequence(self):
        from motor_generativo import evaluation_starts
        starts=evaluation_starts(1000,16,max_batches=4)
        self.assertEqual(starts,evaluation_starts(1000,16,max_batches=4))
        self.assertEqual(len(starts),4)
        self.assertEqual(starts[0],0)
        self.assertGreater(starts[-1],starts[0])
        self.assertTrue(all(0 <= x <= 1000-16-2 for x in starts))

    def test_evaluation_loss_is_deterministic_and_restores_mode(self):
        from motor_generativo import evaluate_model
        torch.manual_seed(23)
        model=BACHGPT(vocab_size=24,context=8,width=16,layers=1,heads=2,dropout=0.2)
        data=torch.randint(0,24,(256,))
        model.train()
        first=evaluate_model(model,data,8,"cpu",max_batches=8)
        second=evaluate_model(model,data,8,"cpu",max_batches=8)
        self.assertAlmostEqual(first,second,places=7)
        self.assertTrue(model.training)
        model.eval()
        evaluate_model(model,data,8,"cpu",max_batches=8)
        self.assertFalse(model.training)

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

    def test_causal_attention_does_not_see_future(self):
        torch.manual_seed(7)
        model=BACHGPT(vocab_size=24,context=8,width=16,layers=2,heads=2,dropout=0).eval()
        a=torch.tensor([[1,2,3,4,5,6,7,8]])
        b=torch.tensor([[1,2,3,4,18,19,20,21]])
        with torch.no_grad():
            ya,_=model(a);yb,_=model(b)
        self.assertTrue(torch.allclose(ya[:,:4],yb[:,:4],atol=1e-6))

    def test_onnx_export_and_graph(self):
        import onnx
        from exportar_motor_onnx import main as export_main
        with tempfile.TemporaryDirectory() as td:
            root=Path(td);cfg={"vocab_size":12,"context":8,"width":16,"layers":1,"heads":2}
            model=BACHGPT(cfg["vocab_size"],cfg["context"],cfg["width"],cfg["layers"],cfg["heads"],dropout=0)
            ckpt=root/"model.pt";tok_path=root/"tokenizer.json";out=root/"model.onnx"
            torch.save({"state_dict":model.state_dict(),"config":cfg},ckpt)
            tok=CharTokenizer(list("abcdefghijk"))
            tok.save(tok_path)
            (root/"manifest.json").write_text(json.dumps({"vocab_size":tok.vocab_size,"context":8}),encoding="utf-8")
            with patch.object(sys,"argv",["exportar_motor_onnx.py","--checkpoint",str(ckpt),"--tokenizer",str(tok_path),"--out",str(out)]):
                export_main()
            graph=onnx.load(str(out));onnx.checker.check_model(graph)
            self.assertTrue(out.exists())
            meta=json.loads((root/"manifest.json").read_text(encoding="utf-8"))
            self.assertEqual(meta["runtime_format"],"onnx-kv-cache-v1")
            self.assertIs(meta["export_verified"],True)
            self.assertEqual(meta["export_verification"]["status"],"passed")
            self.assertEqual(meta["export_verification"]["method"],"onnxruntime-vs-pytorch")
            import onnxruntime as ort
            session=ort.InferenceSession(str(out),providers=["CPUExecutionProvider"])
            sample=torch.randint(0,cfg["vocab_size"],(1,cfg["context"]),dtype=torch.long)
            with torch.no_grad():
                expected,_=model(sample)
            feed={"input_ids":sample.numpy()}
            for i in range(cfg["layers"]):
                feed[f"past_key_{i}"]=torch.zeros((1,cfg["heads"],0,cfg["width"]//cfg["heads"])).numpy()
                feed[f"past_value_{i}"]=torch.zeros((1,cfg["heads"],0,cfg["width"]//cfg["heads"])).numpy()
            actual=session.run(["logits"],feed)[0]
            self.assertEqual(tuple(actual.shape),tuple(expected.shape))
            self.assertTrue(torch.allclose(torch.from_numpy(actual),expected,atol=1e-4,rtol=1e-4))
            # O ONNX dinâmico aceita apenas o comprimento real, sem calcular padding.
            short=sample[:,:3]
            with torch.no_grad():
                short_expected,_=model(short)
            short_feed={"input_ids":short.numpy()}
            for i in range(cfg["layers"]):
                short_feed[f"past_key_{i}"]=torch.zeros((1,cfg["heads"],0,cfg["width"]//cfg["heads"])).numpy()
                short_feed[f"past_value_{i}"]=torch.zeros((1,cfg["heads"],0,cfg["width"]//cfg["heads"])).numpy()
            short_actual=session.run(["logits"],short_feed)[0]
            self.assertEqual(tuple(short_actual.shape),(1,3,cfg["vocab_size"]))
            self.assertTrue(torch.allclose(torch.from_numpy(short_actual),short_expected,atol=1e-4,rtol=1e-4))
 
    def test_kv_cache_matches_full_forward(self):
        torch.manual_seed(19)
        model=BACHGPT(32,16,32,2,4,dropout=0).eval()
        ids=torch.randint(0,32,(1,9))
        with torch.no_grad():
            full,_=model(ids); first,cache=model.forward_cached(ids[:,:5]); pieces=[first]
            for p in range(5,9):
                logits,cache=model.forward_cached(ids[:,p:p+1],cache); pieces.append(logits)
        self.assertTrue(torch.allclose(full,torch.cat(pieces,dim=1),atol=1e-5,rtol=1e-5))
        self.assertEqual(cache[0][0].shape[2],9)


    def test_onnx_kv_cache_incremental(self):
        import onnx, onnxruntime as ort
        from exportar_motor_onnx import main as export_main
        with tempfile.TemporaryDirectory() as td:
            root=Path(td); cfg={"vocab_size":16,"context":8,"width":16,"layers":2,"heads":2}
            model=BACHGPT(16,8,16,2,2,dropout=0).eval()
            ck=root/"m.pt"; tp=root/"tokenizer.json"; out=root/"m.onnx"
            torch.save({"state_dict":model.state_dict(),"config":cfg},ck)
            tok=CharTokenizer(list("abcdefghijklmno")); tok.save(tp)
            (root/"manifest.json").write_text(json.dumps({"vocab_size":tok.vocab_size,"context":8}))
            with patch.object(sys,"argv",["export","--checkpoint",str(ck),"--tokenizer",str(tp),"--out",str(out)]):
                export_main()
            graph=onnx.load(str(out)); onnx.checker.check_model(graph)
            sess=ort.InferenceSession(str(out),providers=["CPUExecutionProvider"])
            ids=torch.randint(0,16,(1,5)); feed={"input_ids":ids.numpy()}
            for i in range(2):
                feed[f"past_key_{i}"]=torch.zeros((1,2,0,8)).numpy()
                feed[f"past_value_{i}"]=torch.zeros((1,2,0,8)).numpy()
            names=[x.name for x in sess.get_outputs()]
            with torch.no_grad(): expected,pcache=model.forward_cached(ids)
            first=sess.run(names,feed)
            self.assertTrue(torch.allclose(torch.from_numpy(first[0]),expected,atol=1e-4,rtol=1e-4))
            nxt=torch.randint(0,16,(1,1)); feed2={"input_ids":nxt.numpy()}
            for i in range(2):
                feed2[f"past_key_{i}"]=first[1+i*2]
                feed2[f"past_value_{i}"]=first[2+i*2]
            with torch.no_grad(): expected2,_=model.forward_cached(nxt,pcache)
            second=sess.run(names,feed2)
            self.assertTrue(torch.allclose(torch.from_numpy(second[0]),expected2,atol=1e-4,rtol=1e-4))
            self.assertEqual(second[1].shape[2],6)

    def test_generation_uses_incremental_kv_cache(self):
        from unittest.mock import patch
        torch.manual_seed(31)
        model=BACHGPT(vocab_size=24,context=8,width=16,layers=2,heads=2,dropout=0).eval()
        prompt=torch.tensor([[1,2,3]],dtype=torch.long)
        with patch.object(model,"forward_cached",wraps=model.forward_cached) as cached, \
             patch.object(model,"forward",wraps=model.forward) as full:
            out=model.generate(prompt,max_new_tokens=4,temperature=0.8,top_k=5)
        self.assertEqual(tuple(out.shape),(1,7))
        self.assertEqual(cached.call_count,4,"prompt inicial + um passo incremental por token gerado")
        full.assert_not_called()

    def test_generation_rebuilds_cache_when_context_window_slides(self):
        from unittest.mock import patch
        torch.manual_seed(37)
        model=BACHGPT(vocab_size=24,context=8,width=16,layers=1,heads=2,dropout=0).eval()
        prompt=torch.tensor([[1,2,3,4,5,6,7]],dtype=torch.long)
        with patch.object(model,"forward_cached",wraps=model.forward_cached) as cached:
            out=model.generate(prompt,max_new_tokens=3,temperature=0.8,top_k=5)
        self.assertEqual(tuple(out.shape),(1,10))
        self.assertEqual(cached.call_count,3)
        self.assertEqual(cached.call_args_list[1].args[0].shape[1],1)
        self.assertEqual(cached.call_args_list[2].args[0].shape[1],8)

    def test_generation_zero_tokens_returns_context_window(self):
        model=BACHGPT(vocab_size=24,context=8,width=16,layers=1,heads=2,dropout=0).eval()
        prompt=torch.arange(12).reshape(1,12)
        out=model.generate(prompt,max_new_tokens=0)
        self.assertTrue(torch.equal(out,prompt[:,-8:]))

    def test_training_data_metrics_count_unique_tokens_and_nominal_exposures(self):
        metrics=summarize_training_data(
            train_tokens=1200,validation_tokens=150,test_tokens=160,
            parameters=100,optimizer_steps=10,batch_size=2,context=16
        )
        self.assertEqual(metrics["train_tokens"],1200)
        self.assertEqual(metrics["validation_tokens"],150)
        self.assertEqual(metrics["test_tokens"],160)
        self.assertEqual(metrics["train_tokens_per_parameter"],12.0)
        self.assertEqual(metrics["reference_train_tokens"],2000)
        self.assertEqual(metrics["train_corpus_fraction_of_reference"],0.6)
        self.assertEqual(metrics["nominal_training_token_exposures"],320)
        self.assertEqual(metrics["nominal_exposures_per_parameter"],3.2)
        self.assertTrue(metrics["reference_is_diagnostic_only"])

    def test_training_data_metrics_reject_invalid_counts_and_reference(self):
        invalid_cases=(
            dict(train_tokens=-1,validation_tokens=1,test_tokens=1,parameters=10,optimizer_steps=1,batch_size=1,context=8),
            dict(train_tokens=1,validation_tokens=1,test_tokens=1,parameters=0,optimizer_steps=1,batch_size=1,context=8),
            dict(train_tokens=1,validation_tokens=1,test_tokens=1,parameters=10,optimizer_steps=-1,batch_size=1,context=8),
            dict(train_tokens=1,validation_tokens=1,test_tokens=1,parameters=10,optimizer_steps=1,batch_size=0,context=8),
            dict(train_tokens=1.5,validation_tokens=1,test_tokens=1,parameters=10,optimizer_steps=1,batch_size=1,context=8),
        )
        for args in invalid_cases:
            with self.subTest(args=args):
                with self.assertRaises(ValueError):
                    summarize_training_data(**args)
        with self.assertRaisesRegex(ValueError,"referência"):
            summarize_training_data(10,2,2,10,1,1,8,reference_tokens_per_parameter=float("inf"))


    def test_generation_repetition_penalty_matches_browser_runtime_behavior(self):
        model=BACHGPT(vocab_size=10,context=8,width=16,layers=1,heads=2,dropout=0).eval()
        prompt=torch.tensor([[1,3]],dtype=torch.long)

        def fixed_logits(input_ids,past_key_values=None):
            past_length=0 if not past_key_values else past_key_values[0][0].shape[2]
            current_length=input_ids.shape[1]
            logits=torch.full((1,current_length,10),-20.0)
            logits[:,:,1]=10.0
            logits[:,:,2]=8.0
            cache_length=past_length+current_length
            key=torch.zeros((1,2,cache_length,8))
            return logits,[(key,key.clone())]

        with patch.object(model,"forward_cached",side_effect=fixed_logits):
            penalized=model.generate(
                prompt,max_new_tokens=2,temperature=1.0,top_k=1,
                repetition_penalty=2.0,repetition_window=8
            )
        # A primeira ocorrência continua possível: o prompt não é penalizado.
        # Na segunda etapa, o token recém-gerado perde preferência para o próximo.
        self.assertEqual(penalized[0,-2:].tolist(),[1,2])

        with patch.object(model,"forward_cached",side_effect=fixed_logits):
            control=model.generate(
                prompt,max_new_tokens=2,temperature=1.0,top_k=1,
                repetition_penalty=1.0,repetition_window=8
            )
        self.assertEqual(control[0,-2:].tolist(),[1,1])

    def test_auditor_runs_as_documented_and_counts_tokens_after_prompt_truncation(self):
        root=Path(__file__).resolve().parents[1]
        with tempfile.TemporaryDirectory() as td:
            folder=Path(td)
            tokenizer=ByteBPETokenizer.train(["a"*100],vocab_size=257)
            tokenizer_path=folder/"tokenizer.json"
            checkpoint_path=folder/"checkpoint.pt"
            tokenizer.save(tokenizer_path)
            config={"vocab_size":tokenizer.vocab_size,"context":8,"width":16,"layers":1,"heads":2}
            model=BACHGPT( tokenizer.vocab_size,8,16,1,2,dropout=0 )
            torch.save({
                "state_dict":model.state_dict(),
                "config":config,
                "tokenizer_type":tokenizer.format_type,
                "eos_token_id":tokenizer.eos_token_id,
            },checkpoint_path)

            result=subprocess.run(
                [
                    sys.executable,"scripts/auditar_caminho_generativo.py",
                    "--checkpoint",str(checkpoint_path),
                    "--tokenizer",str(tokenizer_path),
                    "--prompt","a"*80,
                    "--max-new","0",
                ],
                cwd=root,capture_output=True,text=True,timeout=60
            )
            self.assertEqual(result.returncode,0,result.stdout+"\n"+result.stderr)
            report=json.loads(result.stdout.split("=== Diagnóstico do caminho generativo ===\n",1)[1])
            self.assertGreater(report["prompt_tokens"],report["context_size"])
            self.assertEqual(report["prompt_tokens_used"],report["context_size"])
            self.assertTrue(report["prompt_truncated"])
            self.assertEqual(report["generated_tokens"],0)


    def test_train_validation_loss_curve_uses_same_deterministic_metric(self):
        from motor_generativo import evaluate_train_validation
        torch.manual_seed(41)
        model=BACHGPT(vocab_size=32,context=8,width=16,layers=1,heads=2,dropout=0.2)
        data=torch.randint(0,32,(256,))
        model.train()
        metrics=evaluate_train_validation(model,data,data,8,"cpu",max_batches=4)
        self.assertAlmostEqual(metrics["train_loss"],metrics["validation_loss"],places=7)
        self.assertEqual(metrics["evaluation_method"],"deterministic_fixed_windows_same_method")
        self.assertEqual(metrics["evaluation_batches"],4)
        self.assertTrue(model.training)

    def test_final_pretraining_evaluates_train_validation_and_test_splits(self):
        from motor_generativo import evaluate_pretraining_splits
        torch.manual_seed(57)
        model=BACHGPT(vocab_size=32,context=8,width=16,layers=1,heads=2,dropout=0.1)
        train=torch.randint(0,32,(256,))
        validation=torch.randint(0,32,(192,))
        test=torch.randint(0,32,(160,))
        metrics=evaluate_pretraining_splits(model,train,validation,test,8,"cpu",max_batches=4)
        self.assertTrue(all(torch.isfinite(torch.tensor(metrics[key])) for key in ("train_loss","validation_loss","test_loss")))
        self.assertEqual(metrics["evaluation_method"],"deterministic_fixed_windows_same_method")
        self.assertEqual(metrics["evaluation_batches"],4)

    def test_pretraining_scale_gate_defaults_to_twenty_tokens_per_parameter(self):
        from motor_generativo import DEFAULT_MIN_TRAIN_TOKENS_PER_PARAMETER
        self.assertEqual(DEFAULT_MIN_TRAIN_TOKENS_PER_PARAMETER,20.0)

    def test_minimum_training_scale_gate_blocks_small_corpus_before_optimizer(self):
        from motor_generativo import enforce_minimum_training_scale
        with self.assertRaisesRegex(ValueError,"PRÉ-TREINO BLOQUEADO ANTES DO OTIMIZADOR"):
            enforce_minimum_training_scale(1_080_113,2_215_296,20.0)

    def test_minimum_training_scale_gate_accepts_configured_threshold(self):
        from motor_generativo import enforce_minimum_training_scale
        report=enforce_minimum_training_scale(44_305_920,2_215_296,20.0)
        self.assertEqual(report["train_tokens_per_parameter"],20.0)
        self.assertEqual(report["minimum_train_tokens_required"],44_305_920)
        self.assertTrue(report["minimum_train_scale_gate_passed"])

    def test_minimum_training_scale_gate_can_be_disabled_for_small_unit_tests(self):
        from motor_generativo import enforce_minimum_training_scale
        report=enforce_minimum_training_scale(10,100,0)
        self.assertTrue(report["minimum_train_scale_gate_passed"])
        self.assertEqual(report["minimum_train_tokens_per_parameter"],0.0)

if __name__=="__main__": unittest.main()
