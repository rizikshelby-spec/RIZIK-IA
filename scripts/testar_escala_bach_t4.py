import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
NOTEBOOK = ROOT / "notebooks" / "BACH_GPU_23M_Treinamento_Proprio.ipynb"

class TestEscalaT4BACH(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.nb = json.loads(NOTEBOOK.read_text(encoding="utf-8"))
        cls.code = "\n".join("".join(c.get("source", [])) for c in cls.nb["cells"] if c.get("cell_type") == "code")
        cls.config = "".join(cls.nb["cells"][2]["source"])

    def test_profile_t4_is_default_and_larger_than_intermediate(self):
        self.assertIn("'t4_5m9': {'vocab': 4096, 'context': 512, 'width': 256, 'layers': 6, 'heads': 8}", self.config)
        self.assertIn("MODEL_PROFILE = os.environ.get('BACH_MODEL_PROFILE', 't4_5m9')", self.config)
        self.assertIn("DRY_RUN = True", self.config)

    def test_parameter_formula_and_20x_budget(self):
        vocab, context, width, layers = 4096, 512, 256, 6
        params = vocab*width + context*width + layers*(12*width*width + 13*width) + 2*width
        self.assertEqual(params, 5_918_720)
        self.assertEqual(params * 20, 118_374_400)
        self.assertIn("ESTIMATED_PARAMETERS = VOCAB_SIZE*WIDTH + CONTEXT*WIDTH + LAYERS*(12*WIDTH*WIDTH + 13*WIDTH) + 2*WIDTH", self.config)
        self.assertIn("token_floor=PARAMS*MIN_TOKENS_PER_PARAMETER", self.code)
        self.assertIn("elif train_tokens<token_floor:", self.code)

    def test_new_output_path_and_resume_evidence_remain(self):
        self.assertIn("BACH_GPU_T4_6M", self.config)
        self.assertIn("optimizer.load_state_dict", self.code)
        self.assertIn("torch_rng", self.code)
        self.assertIn("cuda_rng", self.code)
        self.assertIn("integridade_tensores.json", self.code)

    def test_evaluation_and_frozen_cases_are_not_training_inputs(self):
        self.assertIn("evaluation_200_opens_after_sft_complete", self.code)
        self.assertIn("31_casos", self.code)
        self.assertIn("frozen_cases_accessed", self.code)
        self.assertIn("_sft_select_decoding(", self.code)
        self.assertIn('"decoding_selection_split":"validation_only"', self.code)

    def test_no_second_sft_manifest(self):
        self.assertNotIn("SFT_MANIFEST_PATH", self.code)
        self.assertNotIn("BACH_SFT_MANIFEST_PATH", self.code)


    def test_multikaggle_resolver_and_real_bpe_source_count_helpers(self):
        import ast, hashlib, tempfile
        from types import SimpleNamespace
        gate_source = "".join(self.nb["cells"][3]["source"])
        token_source = "".join(self.nb["cells"][4]["source"])
        resolver_node = next(node for node in ast.parse(gate_source).body if isinstance(node,ast.FunctionDef) and node.name=="_resolve_kaggle_input_file")
        resolver_ns={"Path":Path}; exec(compile(ast.Module(body=[resolver_node],type_ignores=[]),"resolver","exec"),resolver_ns)
        counter_nodes=[node for node in ast.parse(token_source).body if isinstance(node,ast.FunctionDef) and node.name in {"_iter_text_chunks","_count_bpe_sources"}]
        counter_ns={"Path":Path,"json":__import__("json"),"DRY_RUN":True,"ESTIMATED_TOKEN_FLOOR":118_374_400,"CHUNK_CHARS":262_144}
        exec(compile(ast.Module(body=counter_nodes,type_ignores=[]),"counter","exec"),counter_ns)
        with tempfile.TemporaryDirectory() as temporary:
            root=Path(temporary); first=root/"private-a"/"corpus"; second=root/"private-b"/"corpus"
            first.mkdir(parents=True); second.mkdir(parents=True)
            (first/"train.txt").write_text("um dois três",encoding="utf-8")
            (second/"validation.txt").write_text("quatro cinco",encoding="utf-8")
            a,ra=resolver_ns["_resolve_kaggle_input_file"](root,"corpus/train.txt")
            b,rb=resolver_ns["_resolve_kaggle_input_file"](root,"corpus/validation.txt")
            self.assertIsNone(ra); self.assertIsNone(rb)
            self.assertEqual(a,first/"train.txt"); self.assertEqual(b,second/"validation.txt")
            (second/"train.txt").write_text("cópia ambígua",encoding="utf-8")
            ambiguous,reason=resolver_ns["_resolve_kaggle_input_file"](root,"corpus/train.txt")
            self.assertIsNone(ambiguous); self.assertIn("ambíguo",reason)
            chosen,reason=resolver_ns["_resolve_kaggle_input_file"](root,"corpus/train.txt","private-a")
            self.assertIsNone(reason); self.assertEqual(chosen,first/"train.txt")
            class FakeTokenizer:
                def get_vocab_size(self): return 4096
                def encode(self,value): return SimpleNamespace(ids=value.split())
            rows=[
                {"id":"src-a","split":"train","_path":first/"train.txt","_sha256":hashlib.sha256((first/"train.txt").read_bytes()).hexdigest()},
                {"id":"src-b","split":"validation","_path":second/"validation.txt","_sha256":hashlib.sha256((second/"validation.txt").read_bytes()).hexdigest()}
            ]
            report=counter_ns["_count_bpe_sources"](rows,FakeTokenizer(),0,root/"counts.json","d"*64,"e"*64,chunk_chars=256)
            report=json.loads((root/"counts.json").read_text(encoding="utf-8"))
            self.assertEqual(report["by_source"]["src-a"]["tokens_bpe_including_eos"],4)
            self.assertEqual(report["by_source"]["src-b"]["tokens_bpe_including_eos"],3)
            self.assertEqual(report["by_split"]["train"]["tokens"],4)
            self.assertEqual(report["by_split"]["validation"]["tokens"],3)
            self.assertEqual(report["train_tokens"],4)

    def test_dry_run_counts_tokens_without_creating_transformer(self):
        cell="".join(self.nb["cells"][4]["source"])
        self.assertIn("tok.train_from_iterator",cell)
        self.assertIn("_count_bpe_sources(pretraining_records",cell)
        self.assertIn("contagem_tokens_por_fonte.json",cell)
        dry_branch=cell.split("if DRY_RUN:",1)[1].split("else:",1)[0]
        self.assertNotIn("BACHGPT()",dry_branch)
        self.assertNotIn("torch.optim",dry_branch)
        self.assertIn("nenhum modelo/otimizador/treino neural foi criado",dry_branch)

    def test_single_manifest_and_multi_dataset_path_resolution_are_explicit(self):
        config="".join(self.nb["cells"][2]["source"]); gate="".join(self.nb["cells"][3]["source"])
        self.assertIn("manifest_candidates = list(INPUT_ROOT.glob('**/fontes.json'))",config)
        self.assertIn("if len(manifest_candidates) != 1",config)
        self.assertIn("_resolve_kaggle_input_file",gate)
        self.assertIn("input_dataset",gate)
        self.assertIn("staged_hash_mismatch",gate)
        self.assertIn("filter_manifest(manifest, DATA_ROOT)",gate)

if __name__ == "__main__":
    unittest.main()
