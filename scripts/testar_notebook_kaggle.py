import ast
import builtins
import hashlib
import json
import os
import struct
import subprocess
import symtable
import sys
import tempfile
import types
import unittest
from pathlib import Path
from unittest import mock

NOTEBOOK = Path("notebooks/BACH_GPU_23M_Treinamento_Proprio.ipynb")


def _all_code_cells(notebook):
    return [
        (index, "".join(cell.get("source", [])))
        for index, cell in enumerate(notebook["cells"])
        if cell.get("cell_type") == "code"
    ]


def _without_notebook_magics(source):
    return "\n".join(
        line for line in source.splitlines()
        if not line.lstrip().startswith("!")
    )


class _SimDevice:
    def __init__(self, kind):
        self.type = kind

    def __repr__(self):
        return f"simulated-device({self.type})"


class _FakeModule:
    def __init__(self, *args, **kwargs):
        self.device = None
        self.args = args
        self.kwargs = kwargs
        self.weight = object()

    def to(self, device):
        self.device = device
        return self

    def parameters(self):
        return [types.SimpleNamespace(numel=lambda: 1)]


class _FakeLinear(_FakeModule):
    pass


class _FakeArray:
    def __init__(self, values):
        self.values = list(values)

    def __len__(self):
        return len(self.values)

    def tofile(self, stream):
        stream.write(b"".join(struct.pack("<I", int(value)) for value in self.values))


class _FakeBpeTrainer:
    def __init__(self, vocab_size=2048, **kwargs):
        self.vocab_size = vocab_size
        self.kwargs = kwargs


class _FakeTokenizer:
    def __init__(self, model):
        self.model = model
        self.vocab_size = 2048
        self.samples = []

    def train_from_iterator(self, iterator, trainer):
        self.samples = list(iterator)
        if not self.samples:
            raise AssertionError("O tokenizer simulado não recebeu textos do split train.")
        self.vocab_size = trainer.vocab_size

    def token_to_id(self, token):
        return 1

    def get_vocab_size(self):
        return self.vocab_size

    def save(self, path):
        Path(path).write_text("tokenizer de simulação\n", encoding="utf-8")

    def encode(self, text):
        return types.SimpleNamespace(ids=[1] * 600)


def _fake_runtime(cuda_available):
    torch = types.ModuleType("torch")
    torch.__version__ = "simulated-test-runtime"
    torch.float16 = "float16"
    torch.float32 = "float32"
    torch.bfloat16 = "bfloat16"
    torch.device = _SimDevice
    torch.manual_seed = lambda seed: None

    cuda = types.SimpleNamespace(
        is_available=lambda: cuda_available,
        is_bf16_supported=lambda: cuda_available,
        manual_seed_all=lambda seed: None,
        get_device_name=lambda index: "GPU simulada",
        get_device_properties=lambda index: types.SimpleNamespace(total_memory=8 * 1024**3),
    )
    torch.cuda = cuda

    nn = types.ModuleType("torch.nn")
    nn.Module = _FakeModule
    nn.Embedding = lambda *args, **kwargs: _FakeModule(*args, **kwargs)
    nn.LayerNorm = lambda *args, **kwargs: _FakeModule(*args, **kwargs)
    nn.Linear = _FakeLinear
    nn.GELU = lambda *args, **kwargs: _FakeModule(*args, **kwargs)
    nn.Sequential = lambda *args, **kwargs: _FakeModule(*args, **kwargs)
    nn.ModuleList = lambda values: list(values)
    functional = types.ModuleType("torch.nn.functional")
    functional.scaled_dot_product_attention = lambda *args, **kwargs: None
    torch.nn = nn
    torch.nn.functional = functional

    numpy = types.ModuleType("numpy")
    numpy.random = types.SimpleNamespace(seed=lambda seed: None)
    numpy.uint32 = "uint32"
    numpy.asarray = lambda values, dtype=None: _FakeArray(values)

    tokenizers = types.ModuleType("tokenizers")
    models = types.ModuleType("tokenizers.models")
    trainers = types.ModuleType("tokenizers.trainers")
    pre_tokenizers = types.ModuleType("tokenizers.pre_tokenizers")
    decoders = types.ModuleType("tokenizers.decoders")
    models.BPE = lambda *args, **kwargs: object()
    trainers.BpeTrainer = _FakeBpeTrainer
    pre_tokenizers.ByteLevel = lambda *args, **kwargs: object()
    decoders.ByteLevel = lambda *args, **kwargs: object()
    tokenizers.Tokenizer = _FakeTokenizer
    tokenizers.models = models
    tokenizers.trainers = trainers
    tokenizers.pre_tokenizers = pre_tokenizers
    tokenizers.decoders = decoders

    modules = {
        "torch": torch,
        "torch.nn": nn,
        "torch.nn.functional": functional,
        "numpy": numpy,
        "tokenizers": tokenizers,
        "tokenizers.models": models,
        "tokenizers.trainers": trainers,
        "tokenizers.pre_tokenizers": pre_tokenizers,
        "tokenizers.decoders": decoders,
    }
    return modules


class KaggleNotebookTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.nb = json.loads(NOTEBOOK.read_text(encoding="utf-8"))
        cls.cells = _all_code_cells(cls.nb)
        cls.code = "\n\n".join(_without_notebook_magics(source) for _, source in cls.cells)

    def test_all_python_cells_are_syntactically_valid(self):
        for index, source in self.cells:
            compile(_without_notebook_magics(source), f"notebook-cell-{index}", "exec")

    def test_no_undefined_global_names_in_any_cell(self):
        # Analisa nomes globais referenciados em todo o notebook, inclusive dentro de funções.
        source = "\n\n".join(_without_notebook_magics(cell) for _, cell in self.cells)
        table = symtable.symtable(source, "BACH_GPU_23M_Treinamento_Proprio.ipynb", "exec")
        unresolved = []

        def visit(scope):
            for symbol in scope.get_symbols():
                name = symbol.get_name()
                if not symbol.is_referenced() or hasattr(builtins, name):
                    continue
                if scope is table:
                    if not (symbol.is_assigned() or symbol.is_imported() or symbol.is_namespace()):
                        unresolved.append((scope.get_name(), name))
                elif symbol.is_global():
                    try:
                        root_symbol = table.lookup(name)
                    except KeyError:
                        unresolved.append((scope.get_name(), name))
                    else:
                        if not (
                            root_symbol.is_assigned()
                            or root_symbol.is_imported()
                            or root_symbol.is_namespace()
                        ):
                            unresolved.append((scope.get_name(), name))
            for child in scope.get_children():
                visit(child)

        visit(table)
        self.assertEqual(
            unresolved,
            [],
            "Nomes globais usados sem definição/import no notebook: " + repr(unresolved),
        )

    def test_device_is_defined_once_for_cuda_and_cpu(self):
        self.assertIn("device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')", self.code)
        self.assertIn("DEVICE = device", self.code)
        self.assertIn("model=BACHGPT().to(device)", self.code)
        self.assertNotIn("model=BACHGPT().to(DEVICE)", self.code)

    def test_tokenizer_hash_helper_is_imported_from_solo_gate(self):
        self.assertIn(
            "from portao_dados_solo_colab import filter_manifest, sha256_file",
            self.code,
        )
        self.assertGreaterEqual(self.code.count("sha256_file("), 3)

    def test_detects_kaggle_and_cuda_gpu(self):
        self.assertIn("KAGGLE_KERNEL_RUN_TYPE", self.code)
        self.assertIn("torch.cuda.is_available()", self.code)
        self.assertIn("/kaggle/input", self.code)

    def test_solo_gate_runs_before_training(self):
        self.assertIn("from portao_dados_solo_colab import filter_manifest", self.code)
        self.assertIn("gate_report = filter_manifest(manifest, DATA_ROOT)", self.code)
        self.assertIn("_resolve_kaggle_input_file", self.code)
        self.assertIn("input_dataset", self.code)

    def test_kaggle_downloads_require_license_and_hash(self):
        self.assertIn("commercial_use_allowed", self.code)
        self.assertIn("evidence_url", self.code)
        self.assertIn("staged_hash_mismatch", self.code)
        self.assertIn("actual_sha256", self.code)
        self.assertIn("expected_sha256", self.code)

    def test_checkpoint_and_session_budget_are_present(self):
        self.assertIn("SESSION_BUDGET_SECONDS", self.code)
        self.assertIn("CHECKPOINT_EVERY = 50 if RUNTIME == 'kaggle' else 250", self.code)
        self.assertIn("training_complete = completed_step >= total_steps if PRETRAIN_MAX_STEPS else tokens_seen >= required_tokens", self.code)
        self.assertIn("checkpoint_", self.code)

    def test_resume_checkpoint_discovery_selects_highest_compatible_and_rejects_missing_or_incompatible(self):
        import ast
        from tempfile import TemporaryDirectory

        source = "".join(self.nb["cells"][5]["source"])
        tree = ast.parse(source)
        wanted = {"_resume_compatibility_reasons", "_load_compatible_resume_checkpoint", "_discover_compatible_resume_checkpoint"}
        functions = [node for node in ast.walk(tree) if isinstance(node, ast.FunctionDef) and node.name in wanted]
        self.assertEqual({node.name for node in functions}, wanted)
        namespace = {"Path": Path, "re": __import__("re"), "json": json}
        exec(compile(ast.Module(body=functions, type_ignores=[]), "resume_helpers", "exec"), namespace)

        compatibility = {
            "architecture": {"vocab": 4096, "context": 512, "width": 256, "layers": 6, "heads": 8, "params": 5918720},
            "tokenizer_sha256": "a" * 64,
            "data_splits": {"train": {"sha256": "b" * 64, "tokens": 118374400}},
        }
        good = {"resume_compatibility": compatibility, "step": 14450, "model": {"weights": "trained"}, "optimizer": {"state": "saved"}}
        lower = {**good, "step": 100}
        incompatible = {**good, "resume_compatibility": {**compatibility, "tokenizer_sha256": "c" * 64}}

        class FakeTorch:
            def __init__(self, payloads): self.payloads = payloads
            def load(self, path, **kwargs): return self.payloads[Path(path).name]

        with TemporaryDirectory() as temporary:
            root = Path(temporary)
            first = root / "a" / "checkpoint_111111111111.pt"
            second = root / "b" / "checkpoint_222222222222.pt"
            rejected = root / "c" / "checkpoint_333333333333.pt"
            for path in (first, second, rejected):
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_bytes(b"fake checkpoint")
            fake = FakeTorch({first.name: lower, second.name: good, rejected.name: incompatible})
            (selected, rejected_rows) = namespace["_discover_compatible_resume_checkpoint"](root, compatibility, fake)
            self.assertEqual(selected[0], 14450)
            self.assertEqual(selected[1], second)
            self.assertEqual(len(rejected_rows), 1)
            loaded = namespace["_load_compatible_resume_checkpoint"](second, compatibility, fake)
            self.assertEqual(loaded["step"], 14450)

        with TemporaryDirectory() as temporary:
            with self.assertRaisesRegex(RuntimeError, "nenhum checkpoint compatível"):
                namespace["_discover_compatible_resume_checkpoint"](Path(temporary), compatibility, FakeTorch({}))

        with TemporaryDirectory() as temporary:
            root = Path(temporary)
            bad = root / "checkpoint_444444444444.pt"
            bad.write_bytes(b"fake checkpoint")
            with self.assertRaisesRegex(RuntimeError, "nenhum checkpoint compatível"):
                namespace["_discover_compatible_resume_checkpoint"](root, compatibility, FakeTorch({bad.name: incompatible}))

    def test_kaggle_resume_fails_closed_before_optimizer_if_checkpoint_is_missing(self):
        cell = "".join(self.nb["cells"][5]["source"])
        self.assertIn("elif RUNTIME == 'kaggle':", cell)
        self.assertIn("RETOMADA BLOQUEADA: nenhum checkpoint compatível", cell)
        self.assertIn("if RUNTIME == 'kaggle' and resume_payload is None:", cell)
        self.assertLess(cell.index("if RUNTIME == 'kaggle' and resume_payload is None:"), cell.index("optimizer=torch.optim.AdamW"))
        self.assertIn("CKPT=OUT/f'checkpoint_{RESUME_COMPAT_TAG}.pt'", cell)
        self.assertNotIn("CKPT=OUT/f'checkpoint_{CONFIG_SHA[:12]}.pt'", cell)
        self.assertNotIn("treino reiniciado de baseline", cell)

    def test_resume_payload_is_loaded_into_model_and_optimizer(self):
        import ast
        source = "".join(self.nb["cells"][5]["source"])
        tree = ast.parse(source)
        restore = next(
            node for node in ast.walk(tree)
            if isinstance(node, ast.If) and isinstance(node.test, ast.Compare)
            and ast.unparse(node.test).startswith("resume_payload is not None")
        )

        class Model:
            def __init__(self): self.loaded = None
            def load_state_dict(self, state): self.loaded = state

        class Optimizer:
            def __init__(self): self.loaded = None; self.param_groups = [{"lr": 0, "weight_decay": 0}]
            def load_state_dict(self, state): self.loaded = state

        class Scaler:
            def __init__(self): self.loaded = None
            def load_state_dict(self, state): self.loaded = state

        payload = {
            "model": {"weight": "trained"},
            "optimizer": {"momentum": "restored"},
            "scaler": {"scale": 128},
            "config": {"amp_dtype": "float16", "micro_batch": 2, "grad_accum": 3},
            "step": 14450,
            "tokens_seen": 118374400,
            "best_val": 4.0596,
            "history": [{"step": 14450, "validation_loss": 4.0596}],
        }
        model, optimizer, scaler = Model(), Optimizer(), Scaler()
        namespace = {
            "resume_payload": payload, "model": model, "optimizer": optimizer, "scaler": scaler,
            "LEARNING_RATE": 0.0001, "WEIGHT_DECAY": 0.01, "AMP_DTYPE": "float16",
            "MICRO_BATCH": 2, "CONTEXT": 512, "GRAD_ACCUM": 3, "CONFIG_SHA": "new-config",
            "resume_notes": [], "CKPT": Path("checkpoint.pt"), "torch": types.SimpleNamespace(),
            "print": lambda *args, **kwargs: None,
        }
        exec(compile(ast.Module(body=[restore], type_ignores=[]), "restore_checkpoint", "exec"), namespace)
        self.assertEqual(model.loaded, payload["model"])
        self.assertEqual(optimizer.loaded, payload["optimizer"])
        self.assertEqual(scaler.loaded, payload["scaler"])
        self.assertEqual(namespace["start_step"], 14450)
        self.assertEqual(namespace["tokens_seen"], 118374400)
        self.assertEqual(namespace["best_val"], 4.0596)
        self.assertEqual(namespace["history"], payload["history"])

    def test_eval_200_is_skipped_until_training_is_complete(self):
        self.assertIn("if DRY_RUN or not training_complete:", self.code)
        self.assertIn("EXPECTED_EVAL_SHA", self.code)

    def test_zero_historical_reviews_are_metadata_not_sft_blocker(self):
        sft_cell = ''.join(self.nb['cells'][6]['source'])
        self.assertIn('_sft_historical_review_record', sft_cell)
        self.assertIn('SFT_HISTORICAL_REVIEW_RECORD', sft_cell)
        self.assertIn('historical_review_record', sft_cell)
        self.assertIn("'completed_opinions': 0", sft_cell)
        self.assertIn('Não há bloqueio por 0/44', sft_cell)
        blocker = sft_cell.split('def _sft_source_blockers', 1)[1].split('def _sft_parse_text_blocks', 1)[0]
        self.assertNotIn('independent_reviews', blocker)
        self.assertNotIn('completed_opinions', blocker)
    def test_historical_record_and_frozen_case_exclusion_remain(self):
        self.assertIn("historical_review_record", self.code)
        self.assertIn("casos_congelados", self.code)
        self.assertIn("benchmark_200", self.code)

    def test_load_source_text_is_defined_before_use(self):
        self.assertIn("def load_source_text(path):", self.code)
        self.assertIn('_iter_text_chunks(row["_path"])', self.code)
        self.assertIn("jsonl", self.code)

    def test_gate_file_and_report_use_detected_environment_output(self):
        self.assertIn('GATE_FILE = OUT / "portao_dados_solo_colab.py"', self.code)
        self.assertIn('OUT / "relatorio_portao_dados.json"', self.code)
        self.assertIn("sys.path.insert(0, str(OUT))", self.code)

    def test_dry_run_counts_real_bpe_without_neural_training(self):
        self.assertIn("if DRY_RUN:", self.code)
        self.assertIn("tok.train_from_iterator", self.code)
        self.assertIn("_count_bpe_sources(pretraining_records", self.code)
        self.assertIn("contagem_tokens_por_fonte.json", self.code)
        self.assertIn("nenhum modelo/otimizador/treino neural foi criado", self.code)
        self.assertIn("if not torch.cuda.is_available() and not DRY_RUN", self.code)
        self.assertIn("o preflight pode rodar em CPU", self.code)

    def test_t4_profile_is_default_and_legacy_profiles_remain_available(self):
        self.assertIn("'intermediate_985k'", self.code)
        self.assertIn("'width': 136", self.code)
        self.assertIn("MODEL_PROFILE = os.environ.get('BACH_MODEL_PROFILE', 't4_5m9')", self.code)
        self.assertIn("'t4_5m9': {'vocab': 4096, 'context': 512, 'width': 256, 'layers': 6, 'heads': 8}", self.code)
        self.assertIn("'full_23m'", self.code)
        self.assertIn("TRAIN_CHARACTERS_ESTIMATE = 473_497_600", self.code)
        self.assertIn("ESTIMATED_TRAIN_TOKENS", self.code)
        self.assertIn("ESTIMATED_TOKEN_FLOOR", self.code)
        self.assertIn("MIN_TOKENS_PER_PARAMETER = 20", self.code)


    def test_compare_23m_profile_params_and_separated_output(self):
        self.assertIn("'compare_23m': {'vocab': 4096, 'context': 512, 'width': 384, 'layers': 12, 'heads': 8}", self.code)
        parameters = 4096*384 + 512*384 + 12*(12*384*384 + 13*384) + 2*384
        self.assertEqual(parameters, 23_063_808)
        self.assertIn("PROFILE_OUTPUT_DIRS = {'compare_23m': 'BACH_GPU_T4_23M_COMPARE'}", self.code)
        self.assertIn("OUTPUT_DIR_NAME = PROFILE_OUTPUT_DIRS.get(MODEL_PROFILE, 'BACH_GPU_T4_6M')", self.code)
        self.assertIn("OUT = Path(f'/content/drive/MyDrive/{OUTPUT_DIR_NAME}')", self.code)

    def test_lr_schedule_warmup_peak_and_cosine_end(self):
        import ast, math
        source = "".join(self.nb["cells"][2]["source"])
        tree = ast.parse(source)
        function = next(node for node in ast.walk(tree) if isinstance(node, ast.FunctionDef) and node.name == "lr_at_step")
        namespace = {"math": math}
        exec(compile(ast.Module(body=[function], type_ignores=[]), "lr_at_step", "exec"), namespace)
        lr = namespace["lr_at_step"]
        # Pré-treino do experimento: warmup 500, pico 2e-4, fim 2e-5 em 31958 passos.
        self.assertAlmostEqual(lr(250, 31958, 2e-4, 2e-5, 500), 1e-4)
        self.assertAlmostEqual(lr(500, 31958, 2e-4, 2e-5, 500), 2e-4)
        self.assertAlmostEqual(lr(31958, 31958, 2e-4, 2e-5, 500), 2e-5)
        self.assertLess(lr(16000, 31958, 2e-4, 2e-5, 500), 2e-4)
        self.assertGreater(lr(16000, 31958, 2e-4, 2e-5, 500), 2e-5)
        # Padrões atuais preservados: sem warmup e LR mínima = máxima, taxa constante.
        self.assertAlmostEqual(lr(1, 14450, 3e-4, 3e-4, 0), 3e-4)
        self.assertAlmostEqual(lr(14450, 14450, 3e-4, 3e-4, 0), 3e-4)
        self.assertAlmostEqual(lr(500, 500, 5e-5, 5e-5, 0), 5e-5)

    def test_compare_experiment_env_and_gradient_clipping(self):
        for name in ("BACH_PRETRAIN_MAX_STEPS", "BACH_LR_MAX", "BACH_LR_MIN", "BACH_WARMUP_STEPS",
                     "BACH_SFT_LR_MAX", "BACH_SFT_LR_MIN"):
            self.assertIn(name, self.code)
        self.assertIn("GRAD_CLIP_NORM = 1.0", self.code)
        # Clipping 1.0 com unscale antes, no pré-treino e no SFT.
        self.assertEqual(self.code.count("scaler.unscale_(optimizer)"), 2)
        self.assertEqual(self.code.count("scaler.unscale_(optimizer)\n        torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)"), 1)
        self.assertEqual(self.code.count("scaler.unscale_(optimizer)\n    torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)"), 1)
        self.assertIn("SFT_WARMUP_STEPS = math.ceil(0.05 * SFT_MAX_STEPS) if SFT_SCHEDULED else 0", self.code)
        self.assertIn("total_steps=PRETRAIN_MAX_STEPS if PRETRAIN_MAX_STEPS else", self.code)

    def test_pretraining_and_sft_sources_are_separated(self):
        self.assertIn('pretraining_records = [r for r in records if normalized_uses(r) & {"pretraining", "pre_treino"}]', self.code)
        self.assertIn('sft_records = [r for r in records if normalized_uses(r) & {"sft", "conversa_sft"}]', self.code)
        self.assertIn('train_records = [r for r in pretraining_records if r["split"] == "train"]', self.code)
        self.assertIn("Fontes SFT não podem completar esse orçamento", self.code)

    def test_intermediate_profile_fits_real_token_budget(self):
        baseline_parameters = 2048*96 + 256*96 + 3*(12*96*96 + 13*96) + 2*96
        self.assertEqual(baseline_parameters, 556_896)
        parameters = 2048*136 + 256*136 + 3*(12*136*136 + 13*136) + 2*136
        self.assertEqual(parameters, 984_776)
        self.assertLessEqual(parameters * 20, 20_688_291)
        self.assertEqual(parameters * 20, 19_695_520)

    def test_executes_one_real_training_step_helper_with_simulated_runtime(self):
        # Compila e executa a função real extraída do notebook; os objetos são doubles
        # determinísticos, mas a sequência zero_grad -> backward -> clip -> step -> update é executada.
        import ast
        from contextlib import nullcontext

        cell = self.nb["cells"][5]
        source = "".join(cell["source"])
        tree = ast.parse(source)
        function = next(node for node in ast.walk(tree) if isinstance(node, ast.FunctionDef) and node.name == "train_one_step")
        isolated = ast.Module(body=[function], type_ignores=[])
        ast.fix_missing_locations(isolated)

        class Loss:
            def __init__(self, value=2.0): self.value=value; self.backward_called=False
            def __truediv__(self, divisor): return Loss(self.value/divisor)
            def detach(self): return self
            def item(self): return self.value
            def backward(self): self.backward_called=True

        class Model:
            def __init__(self): self.calls=0
            def __call__(self, x, y): self.calls+=1; return None, Loss()
            def parameters(self): return [object()]

        class Optimizer:
            def __init__(self): self.zeroed=False; self.stepped=False
            def zero_grad(self, set_to_none=True): self.zeroed=True
            def step(self): self.stepped=True

        class Scaler:
            def __init__(self): self.unscaled=False; self.updated=False
            def scale(self, loss): return loss
            def unscale_(self, optimizer): self.unscaled=True
            def step(self, optimizer): optimizer.step()
            def update(self): self.updated=True

        class Utils:
            @staticmethod
            def clip_grad_norm_(parameters, maximum): return 0.0

        fake_torch = types.SimpleNamespace(
            autocast=lambda *args, **kwargs: nullcontext(),
            nn=types.SimpleNamespace(utils=Utils),
        )
        namespace = {"torch": fake_torch}
        exec(compile(isolated, "train_one_step", "exec"), namespace)
        model, optimizer, scaler = Model(), Optimizer(), Scaler()
        batches = []
        def batch_from(arr, batch_size):
            batches.append((arr, batch_size))
            return object(), object()

        loss = namespace["train_one_step"](model, optimizer, scaler, batch_from, "train", 2, 3, "float16", _SimDevice("cuda"))
        self.assertEqual(model.calls, 3)
        self.assertEqual(len(batches), 3)
        self.assertTrue(optimizer.zeroed and optimizer.stepped)
        self.assertTrue(scaler.unscaled and scaler.updated)
        self.assertAlmostEqual(loss, 2.0)

    def _simulate_kaggle_to_model(self, cuda_available, dry_run=False):
        # Executa as células reais 1–3 e a célula do tokenizer até a linha que instancia BACHGPT.
        from scripts import portao_dados_solo_colab as real_gate

        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            input_root = root / "input"
            dataset = input_root / "dataset"
            corpus = dataset / "corpus"
            corpus.mkdir(parents=True)
            data_root = root / "working" / "BACH_CORPUS"
            output_root = root / "working" / "BACH_GPU_T4_6M"
            cache_root = root / "temp" / "bach_gpu_cache"

            dataset_b = input_root / "dataset-b"
            (dataset_b / "corpus").mkdir(parents=True)
            sources = []
            for split in ("train", "validation", "test"):
                relative = f"corpus/{split}.txt"
                payload = (f"texto simulado {split} para teste de execução\\n" * 8).encode("utf-8")
                target_dataset = dataset if split == "train" else dataset_b
                (target_dataset / relative).write_bytes(payload)
                source_id = f"sim-{split}"
                sources.append({
                    "id": source_id,
                    "path": relative,
                    "sha256": hashlib.sha256(payload).hexdigest(),
                    "license": {
                        "name": "Apache-2.0",
                        "verified": True,
                        "evidence_url": "https://www.apache.org/licenses/LICENSE-2.0",
                    },
                    "obligations": ["Manter os avisos de licença."],
                    "commercial_use_allowed": True,
                    "uses": ["pretraining"],
                    "status": "approved",
                    "quality_status": "approved",
                    "quarantine": False,
                    "rejected": False,
                    "split": split,
                    "input_dataset": "dataset" if split == "train" else "dataset-b",
                    "author": f"autor-{split}",
                    "families": {
                        "origin": f"origem-{split}",
                        "authorship": f"autoria-{split}",
                        "task": f"tarefa-{split}",
                        "structure": f"estrutura-{split}",
                    },
                })

            manifest = {
                "historical_review_record": {
                    "documents": 44,
                    "review_slots": 132,
                    "completed_opinions": 0,
                    "independent_reviews_claimed": False,
                },
                "sources": sources,
            }
            manifest_path = dataset / "fontes.json"
            manifest_path.write_text(json.dumps(manifest), encoding="utf-8")

            environment = {
                "KAGGLE_KERNEL_RUN_TYPE": "Interactive",
                "BACH_NOTEBOOK_SIMULATION": "1",
                "BACH_TEST_INPUT_ROOT": str(input_root),
                "BACH_TEST_DATA_ROOT": str(data_root),
                "BACH_TEST_OUTPUT_ROOT": str(output_root),
                "BACH_TEST_CACHE_ROOT": str(cache_root),
            }
            modules = _fake_runtime(cuda_available)

            def fake_wget(arguments, check=True):
                destination = Path(arguments[arguments.index("-O") + 1])
                destination.write_text("# portao de dados simulado\\n" * 100, encoding="utf-8")
                return subprocess.CompletedProcess(arguments, 0)

            namespace = {"__name__": "__main__", "__file__": str(NOTEBOOK)}
            modules["portao_dados_solo_colab"] = real_gate

            with mock.patch.dict(os.environ, environment, clear=False), \
                 mock.patch.dict(sys.modules, modules, clear=False), \
                 mock.patch("subprocess.run", side_effect=fake_wget):
                # Célula 1: instalações via !pip não são necessárias; os módulos externos são simulados.
                first_cell = _without_notebook_magics(self.cells[0][1])
                exec(compile(first_cell, "notebook-cell-1", "exec"), namespace)

                # Célula 2: configuração Kaggle e seleção real de cuda/cpu.
                exec(compile(self.cells[1][1], "notebook-cell-2", "exec"), namespace)
                self.assertEqual(namespace["MODEL_PROFILE"], "t4_5m9")
                expected_device = "cuda" if cuda_available else "cpu"
                self.assertEqual(namespace["device"].type, expected_device)
                self.assertIs(namespace["DEVICE"], namespace["device"])

                # Célula 3: gate solo e preparação dos registros a partir de várias entradas.
                exec(compile(self.cells[2][1], "notebook-cell-3", "exec"), namespace)
                # Célula 4: BPE + contagem; DRY_RUN não instancia Transformer.
                if dry_run:
                    exec(compile(self.cells[3][1], "notebook-cell-4", "exec"), namespace)
                    self.assertTrue(namespace["DRY_RUN"])
                    self.assertNotIn("model", namespace)
                    self.assertTrue((output_root / "relatorio_portao_dados.json").is_file())
                    self.assertTrue((output_root / "contagem_tokens_por_fonte.json").is_file())
                    self.assertGreater(namespace["token_counts"]["train_tokens"], 0)
                    self.assertFalse((output_root / "avaliacao_200.json").exists())
                    return namespace

                # Só o simulador autoriza atravessar o gate em CPU; nenhum treino é executado.
                namespace["DRY_RUN"] = False
                # Reexecuta a célula 4 no modo de prova técnica até criar o modelo.
                exec(compile(self.cells[3][1], "notebook-cell-4-model", "exec"), namespace)

                self.assertIn("model", namespace)
                self.assertEqual(namespace["model"].device.type, expected_device)
                self.assertEqual(namespace["tok"].get_vocab_size(), namespace["VOCAB_SIZE"])
                self.assertGreaterEqual(len(namespace["tok"].samples), 1)
                self.assertFalse((output_root / "avaliacao_200.json").exists())
                self.assertNotIn("optimizer", namespace)
                return namespace

    def test_executes_kaggle_preflight_tokenizer_and_model_on_cuda(self):
        namespace = self._simulate_kaggle_to_model(cuda_available=True)
        self.assertEqual(namespace["model"].device.type, "cuda")
        self.assertEqual(namespace["MODEL_PROFILE"], "t4_5m9")

    def test_executes_kaggle_preflight_tokenizer_and_model_on_cpu(self):
        namespace = self._simulate_kaggle_to_model(cuda_available=False)
        self.assertEqual(namespace["model"].device.type, "cpu")
        self.assertEqual(namespace["MODEL_PROFILE"], "t4_5m9")

    def test_cpu_dry_run_stops_after_solo_gate_without_model(self):
        namespace = self._simulate_kaggle_to_model(cuda_available=False, dry_run=True)
        self.assertTrue(namespace["DRY_RUN"])
        self.assertNotIn("model", namespace)


    def _load_sft_helpers(self):
        from collections import Counter
        from datetime import date
        import math
        import re
        import unicodedata

        sft_source = "".join(self.nb["cells"][6]["source"])
        tree = ast.parse(sft_source)
        selected = []
        wanted_assignments = {"SFT_ALLOWLIST_IDS"}
        function_names = {
            "_sft_normalize", "_sft_source_kind", "_sft_source_blockers",
            "_sft_parse_text_blocks", "_sft_encode_row", "_sft_repetition_metrics", "_sft_filter_repetition", "audit_sft_corpus", "sft_train_one_step", "_sft_source_policy",
            "_sft_generate_one", "_sft_select_decoding", "_sft_generate_examples",
            "_sft_resume_compatibility_reasons"
        }
        for node in ast.walk(tree):
            if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)) and node.name in function_names:
                selected.append(node)
            elif isinstance(node, ast.Assign):
                names = {target.id for target in node.targets if isinstance(target, ast.Name)}
                if names & wanted_assignments:
                    selected.append(node)
        isolated = ast.Module(body=selected, type_ignores=[])
        ast.fix_missing_locations(isolated)
        namespace = {
            "Path":Path, "hashlib":hashlib, "json":json, "re":re,
            "unicodedata":unicodedata, "Counter":Counter, "math":math,
            "date":date,
            "SFT_HISTORICAL_REVIEW_RECORD":{"documents":44,"review_slots":132,"completed_opinions":0,"independent_reviews_claimed":False}
        }
        exec(compile(isolated, "notebook-sft-helpers", "exec"), namespace)
        return namespace

    def test_sft_decoding_is_selected_only_on_validation_and_logged(self):
        sft_source = "".join(self.nb["cells"][6]["source"])
        self.assertIn("def _sft_select_decoding(", sft_source)
        self.assertIn('"validation_rows"', sft_source)
        self.assertIn('"decoding_comparisons":decoding_comparisons', sft_source)
        self.assertIn('"selected_decoding_config":decoding_config', sft_source)
        self.assertIn('"decoding_selection_split":"validation_only"', sft_source)
        self.assertIn('"sample_t065_k20_96"', sft_source)
        self.assertIn('"sample_t080_k40_128"', sft_source)
        selector = sft_source.split("def _sft_select_decoding(", 1)[1].split("\ndef _sft_generate_examples", 1)[0]
        self.assertNotIn("EVAL_PATH", selector)
        self.assertNotIn("avaliacao_200", selector)
        self.assertIn("torch.multinomial", sft_source)
        self.assertIn("\"eos_rate\"", sft_source)
        self.assertIn("\"generated_tokens\"", sft_source)
        self.assertIn("\"eos_reached\"", sft_source)

    def test_eval_200_reuses_validation_selected_decoder_without_prompt_reimplementation(self):
        evaluation_cell = "".join(self.nb["cells"][7]["source"])
        self.assertIn("_sft_select_decoding(", "".join(self.nb["cells"][6]["source"]))
        self.assertIn("decoding_config", evaluation_cell)
        self.assertIn("return _sft_generate_one(", evaluation_cell)
        self.assertNotIn("torch.argmax(scores)", evaluation_cell)
        self.assertNotIn("prompt='Usuário:", evaluation_cell)

    def test_sft_mixture_preserves_manifest_weights_and_repetition_gate(self):
        sft_source = "".join(self.nb["cells"][6]["source"])
        self.assertIn('source.get("mixture_weight", 1.0)', sft_source)
        self.assertIn('"expected_sampling_share"', sft_source)
        self.assertIn('"mixture_by_source":sft_data["mixture"]', sft_source)
        self.assertIn("blocked_sources=sft_gate_exclusions", sft_source)
        self.assertIn("max_opening_frequency=3", sft_source)
        self.assertIn("max_fourgram_frequency=8", sft_source)

    def test_sft_uses_only_main_solo_manifest_and_has_no_human_review_gate(self):
        self.assertIn("audit_sft_corpus(\n        sft_records, DATA_ROOT", self.code)
        self.assertIn("blocked_sources=sft_gate_exclusions", self.code)
        self.assertNotIn("SFT_MANIFEST_PATH", self.code)
        self.assertNotIn("BACH_SFT_MANIFEST_PATH", self.code)
        self.assertNotIn("reviewed_document_sha256", self.code)
        self.assertNotIn("independent_rights_review", self.code)
        self.assertIn("44", self.code)
        self.assertIn("gate_report[\"historical_review_record\"]", self.code)

    def test_simulates_sft_from_main_manifest_through_first_optimizer_step(self):
        from contextlib import nullcontext
        from types import SimpleNamespace

        helpers = self._load_sft_helpers()
        repeated_rows = [
            {"_source_id":"fixture-repeticao","messages":[
                {"role":"assistant","content":"Olá, vamos conversar com calma. Depois explico o caso " + str(index) + " com detalhes."}
            ]}
            for index in range(5)
        ]
        capped_rows, capped_report = helpers["_sft_filter_repetition"](
            repeated_rows, max_opening_rate=1.0, max_fourgram_rate=1.0
        )
        self.assertEqual(len(capped_rows), 3)
        self.assertEqual(capped_report["removed_examples"], 2)
        self.assertEqual(capped_report["removed_by_source"]["fixture-repeticao"], 2)

        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            sources = []
            rows = [
                ("gigaverbo-general-train", "train", "Como a chuva se forma?", "A chuva se forma quando o vapor esfria e condensa em gotículas nas nuvens."),
                ("gigaverbo-general-validation", "validation", "Por que o céu muda de cor?", "A luz do Sol se espalha na atmosfera e altera as cores que observamos."),
                ("gigaverbo-general-test", "test", "O que é evaporação?", "É a passagem da água líquida para o estado gasoso."),
                ("gigaverbo-instruct-train", "train", "Como organizar uma tarefa difícil?", "Divida a tarefa em etapas pequenas e escolha uma ação possível para começar."),
                ("gigaverbo-instruct-validation", "validation", "Como revisar um texto?", "Leia procurando clareza, corrija cada problema e confira a versão final."),
                ("gigaverbo-instruct-test", "test", "Como preparar uma lista de compras?", "Separe os itens por categoria e confira o que já existe em casa."),
                ("dialogos-originais-train", "train", "Você pode me explicar isso?", "Claro. Vamos por partes e começamos pelo ponto mais importante."),
                ("dialogos-originais-validation", "validation", "Não entendi a primeira etapa.", "Sem problema. Vou explicar de outro jeito, com um exemplo simples."),
                ("dialogos-originais-test", "test", "Pode resumir a ideia?", "A ideia central é resolver uma parte de cada vez, sem perder o objetivo.")
            ]
            for index, (source_id, split, question, answer) in enumerate(rows):
                relative = f"{source_id.lower()}.txt"
                # Trecho representativo no formato real: blocos Usuário/BACH,
                # separados por linha em branco, sem objetos JSON por linha.
                payload_text = f"Usuário: {question}\nBACH: {answer}\n"
                if index == 0:
                    # Quarenta respostas com a mesma abertura/frase simulam a anomalia
                    # observada na auditoria; cada pergunta é distinta e permanece no train.
                    for repeated_index in range(40):
                        payload_text += (
                            f"\nUsuário: Como começo a etapa {repeated_index + 1}?\n"
                            "BACH: Entendi, vamos resolver isso com calma e por etapas. "
                            "Primeiro identifique o objetivo e depois escolha uma ação concreta.\n"
                        )
                    payload_text += "\nBACH: bloco órfão sem pergunta correspondente.\n"
                payload = payload_text.encode("utf-8")
                path = root / relative
                path.write_bytes(payload)
                digest = hashlib.sha256(payload).hexdigest()
                sources.append({
                    "id":source_id,"title":source_id,
                    "path":relative,"_path":path,"_sha256":digest,"sha256":digest,
                    "license":"Apache-2.0","license_verified":True,
                    "license_evidence_url":"https://www.apache.org/licenses/LICENSE-2.0",
                    "obligation":"Manter aviso Apache-2.0 e registrar origem sintética quando aplicável.",
                    "source_origin":"Fixture de teste; origem explicitamente identificada.",
                    "uses":["sft"],"status":"approved","quality_status":"approved",
                    "quarantine":False,"rejected":False,"training_permission":True,
                    "commercial_use_allowed":True,"split":split,"max_assistant_words":90 if source_id.startswith("dialogos-originais-") else 70,
                    "mixture_weight":1.0
                })

            # A fonte está licenciada, mas não faz parte da allowlist da rodada: deve ser
            # bloqueada individualmente com motivo, sem bloquear as três permitidas.
            blocked_path = root / "fora-da-lista.txt"
            blocked_payload = "Usuário: exemplo\nBACH: resposta\n".encode("utf-8")
            blocked_path.write_bytes(blocked_payload)
            blocked = {
                "id":"SOURCE-NOT-ALLOWLISTED","path":"fora-da-lista.jsonl",
                "_path":blocked_path,"_sha256":hashlib.sha256(blocked_payload).hexdigest(),
                "sha256":hashlib.sha256(blocked_payload).hexdigest(),
                "license":"Apache-2.0","license_verified":True,
                "license_evidence_url":"https://www.apache.org/licenses/LICENSE-2.0",
                "obligation":"Manter aviso Apache-2.0.","uses":["sft"],
                "status":"approved","quality_status":"approved","quarantine":False,
                "rejected":False,"training_permission":True,"commercial_use_allowed":True,
                "split":"train"
            }
            sources.append(blocked)
            main_manifest = {
                "historical_review_record":{"documents":44,"review_slots":132,"completed_opinions":0,"independent_reviews_claimed":False},
                "sources":sources
            }
            main_manifest_path = root / "fontes.json"
            manifest_for_disk = {
                **main_manifest,
                "sources": [{key:value for key,value in source.items() if key != "_path"} for source in sources]
            }
            main_manifest_path.write_text(json.dumps(manifest_for_disk),encoding="utf-8")
            main_manifest_sha = hashlib.sha256(main_manifest_path.read_bytes()).hexdigest()

            # Cópia fiel do formato de registros do manifesto principal: as nove IDs
            # literais devem passar no portão solo antes de serem filtradas para SFT.
            from scripts.portao_dados_solo_colab import filter_manifest
            solo_report = filter_manifest(manifest_for_disk, root)
            self.assertEqual(solo_report["allowed_count"], 9)
            self.assertEqual(solo_report["blocked_count"], 1)
            self.assertEqual(
                {item["source_id"] for item in solo_report["allowed"]},
                {row[0] for row in rows}
            )

            class FakeTokenizer:
                def encode(self, value):
                    ids = [(sum(ord(char) for char in token) % 2000) + 1 for token in value.split()]
                    return SimpleNamespace(ids=ids or [1])
                def token_to_id(self, value):
                    return 0

            data = helpers["audit_sft_corpus"](
                main_manifest["sources"], root, FakeTokenizer(), 2, 16,
                simulation=True, main_manifest_sha256=main_manifest_sha
            )
            self.assertEqual(data["example_counts"], {"train":4,"validation":3,"test":3})
            self.assertEqual(data["quality_audit"]["examples_before_filter"], 49)
            self.assertEqual(data["quality_audit"]["examples_after_filter"], 10)
            self.assertEqual(data["quality_audit"]["repetition_filter"]["removed_examples"], 39)
            self.assertGreaterEqual(
                data["quality_audit"]["repetition_filter"]["removed_by_source"]["gigaverbo-general-train"], 39
            )
            self.assertLessEqual(data["quality_audit"]["repeated_opening_rate"], 0.02)
            self.assertLessEqual(data["quality_audit"]["max_opening_frequency"], 3)
            self.assertLessEqual(data["quality_audit"]["repeated_fourgram_rate"], 0.08)
            self.assertGreater(data["quality_audit"]["repetition_filter"]["assistant_response_tokens_before_by_split"]["train"], 0)
            self.assertGreater(data["quality_audit"]["repetition_filter"]["assistant_response_tokens_after_by_split"]["train"], 0)
            self.assertTrue(any("bloco 42" in str(item["reason"]) for item in data["excluded_sources"] if item["source_id"] == "gigaverbo-general-train"))
            self.assertEqual(len(data["source_hashes"]), 9)
            self.assertEqual(set(data["source_hashes"]), {row[0] for row in rows})
            self.assertTrue(any(
                item["source_id"] == "SOURCE-NOT-ALLOWLISTED"
                and any("fora da allowlist" in reason for reason in item["reason"])
                for item in data["excluded_sources"]
            ))
            self.assertEqual(data["manifest_sha256"], main_manifest_sha)
            self.assertEqual(set(data["source_policy"]), {row[0] for row in rows})
            self.assertEqual(data["source_policy"]["gigaverbo-general-train"]["license"], "Apache-2.0")
            self.assertGreater(data["assistant_response_tokens"]["train"],0)
            self.assertGreater(data["assistant_response_tokens"]["validation"],0)
            self.assertGreater(data["assistant_response_tokens"]["test"],0)
            self.assertGreater(len(data["train_windows"]),0)
            self.assertGreaterEqual(len(data["real_examples_preview"]),3)

            class Loss:
                def __init__(self,value=2.0):
                    self.value=value
                def __truediv__(self,divisor):
                    return Loss(self.value/divisor)
                def detach(self):
                    return self
                def item(self):
                    return self.value
                def backward(self):
                    self.backward_called=True

            class Model:
                def __init__(self):
                    self.calls=0
                def __call__(self,x,y):
                    self.calls+=1
                    return None,Loss()
                def parameters(self):
                    return [object()]

            class Optimizer:
                def __init__(self):
                    self.zeroed=False
                    self.stepped=False
                def zero_grad(self,set_to_none=True):
                    self.zeroed=True
                def step(self):
                    self.stepped=True

            class Scaler:
                def __init__(self):
                    self.unscaled=False
                    self.updated=False
                def scale(self,loss):
                    return loss
                def unscale_(self,optimizer):
                    self.unscaled=True
                def step(self,optimizer):
                    optimizer.step()
                def update(self):
                    self.updated=True

            class Utils:
                @staticmethod
                def clip_grad_norm_(parameters,maximum):
                    return 0.0

            fake_torch = SimpleNamespace(
                autocast=lambda *args,**kwargs:nullcontext(),
                nn=SimpleNamespace(utils=Utils)
            )
            helpers["torch"] = fake_torch
            model,optimizer,scaler = Model(),Optimizer(),Scaler()
            def batch_from(windows,batch_size):
                return object(),object()
            loss = helpers["sft_train_one_step"](
                model,optimizer,scaler,batch_from,data["train_windows"],
                1,2,"float16",_SimDevice("cuda")
            )
            self.assertEqual(model.calls,2)
            self.assertTrue(optimizer.zeroed and optimizer.stepped)
            self.assertTrue(scaler.unscaled and scaler.updated)
            self.assertAlmostEqual(loss,2.0)

    def test_pretraining_resume_uses_architecture_tokenizer_and_data_not_run_hash(self):
        source = "".join(self.nb["cells"][5]["source"])
        tree = ast.parse(source)
        function = next(
            node for node in ast.walk(tree)
            if isinstance(node, ast.FunctionDef) and node.name == "_resume_compatibility_reasons"
        )
        isolated = ast.Module(body=[function], type_ignores=[])
        ast.fix_missing_locations(isolated)
        namespace = {}
        exec(compile(isolated, "pretraining-resume-helper", "exec"), namespace)

        current = {
            "architecture":{"vocab":2048,"context":256,"width":136,"layers":3,"heads":4,"params":984776},
            "tokenizer_sha256":"b"*64,
            "data_splits":{
                "train":{"sha256":"c"*64,"tokens":20_000_000},
                "validation":{"sha256":"d"*64,"tokens":300_000},
                "test":{"sha256":"e"*64,"tokens":300_000}
            }
        }
        saved = {
            "resume_compatibility":dict(current),
            "config_sha":"old-full-config-signature",
            "config":{"lr":1e-4,"grad_accum":4}
        }
        self.assertEqual(namespace["_resume_compatibility_reasons"](saved,current), [])

        changed_data = dict(current)
        changed_data["data_splits"] = {
            **current["data_splits"],
            "train":{"sha256":"f"*64,"tokens":20_000_000}
        }
        reasons = namespace["_resume_compatibility_reasons"](saved,changed_data)
        self.assertTrue(any("dados-base/splits" in reason for reason in reasons))

        changed_architecture = dict(current)
        changed_architecture["architecture"] = {**current["architecture"],"width":144}
        reasons = namespace["_resume_compatibility_reasons"](saved,changed_architecture)
        self.assertTrue(any("arquitetura/modelo" in reason for reason in reasons))

    def test_sft_resume_allows_run_signature_change_when_arch_tokenizer_and_sources_match(self):
        helpers = self._load_sft_helpers()
        current = {
            "architecture":{"vocab":2048,"context":256,"width":136,"layers":3,"heads":4,"params":984776},
            "base_model_sha256":"a"*64,
            "tokenizer_sha256":"b"*64,
            "main_manifest_sha256":"c"*64,
            "sft_dataset_sha256":"d"*64,
            "source_hashes":{"g":"e"*64},
            "source_policy":{"g":{"license":"Apache-2.0","obligations":["Manter aviso Apache-2.0."]}},
            "context":256,"mixture":{"g":{"weight":1.0}}
        }
        saved = {"resume_compatibility":dict(current),"config_sha":"old-run-signature","config":{"learning_rate":1e-5,"maximum_steps":100}}
        self.assertEqual(helpers["_sft_resume_compatibility_reasons"](saved,current),[])
        changed = dict(current)
        changed["tokenizer_sha256"] = "f"*64
        reasons = helpers["_sft_resume_compatibility_reasons"](saved,changed)
        self.assertTrue(any("tokenizador" in item for item in reasons))
        changed_policy = dict(current)
        changed_policy["source_policy"] = {"g":{"license":"Apache-2.0","obligations":["Nova obrigação"]}}
        reasons = helpers["_sft_resume_compatibility_reasons"](saved,changed_policy)
        self.assertTrue(any("licença, obrigações" in item for item in reasons))

    def test_sft_manifest_excludes_private_frozen_and_benchmark_inputs(self):
        self.assertIn("avaliacao_200", self.code)
        self.assertIn("31_casos", self.code)
        self.assertIn("evaluation_200_opens_after_sft_complete", self.code)
        self.assertIn("frozen_cases_accessed", self.code)

    def test_resolves_manifest_path_across_all_two_private_kaggle_inputs(self):
        # Entrada A contém apenas fontes.json; entrada B contém o corpus grande.
        source = next(source for _, source in self.cells if "def _resolve_kaggle_input_file" in source)
        tree = ast.parse(source)
        resolver = next(node for node in ast.walk(tree) if isinstance(node, ast.FunctionDef) and node.name == "_resolve_kaggle_input_file")
        isolated = ast.Module(body=[resolver], type_ignores=[])
        ast.fix_missing_locations(isolated)
        namespace = {"Path":Path}
        exec(compile(isolated, "kaggle-path-resolver", "exec"), namespace)
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary) / "input"
            part1 = root / "corpus-parte-1"
            part2 = root / "corpus-parte-2"
            part1.mkdir(parents=True)
            (part1 / "fontes.json").write_text('{"sources":[]}', encoding="utf-8")
            corpus = part2 / "corpus" / "wikipedia-pt-train.txt"
            corpus.parent.mkdir(parents=True)
            payload = ("Texto longo de corpus em português brasileiro.\\n" * 25000).encode("utf-8")
            corpus.write_bytes(payload)
            resolved, reason = namespace["_resolve_kaggle_input_file"](root, "corpus/wikipedia-pt-train.txt", dataset_name="corpus-parte-1")
            self.assertIsNone(reason)
            self.assertEqual(resolved, corpus.resolve())
            self.assertEqual(hashlib.sha256(resolved.read_bytes()).hexdigest(), hashlib.sha256(payload).hexdigest())
            self.assertGreater(resolved.stat().st_size, 500_000)
            duplicate = part1 / "corpus" / "wikipedia-pt-train.txt"
            duplicate.parent.mkdir(parents=True)
            duplicate.write_bytes(payload)
            ambiguous, reason = namespace["_resolve_kaggle_input_file"](root, "corpus/wikipedia-pt-train.txt")
            self.assertIsNone(ambiguous)
            self.assertIn("ambíguo", reason)

    def test_streaming_bpe_count_bounds_memory_and_saves_each_source(self):
        # Executa os helpers reais com um arquivo sintético grande e tokenizer observável.
        source = next(text for _, text in self.cells if "def _count_bpe_sources" in text)
        tree = ast.parse(source)
        wanted = {"_iter_text_chunks", "_count_bpe_sources"}
        nodes = [node for node in tree.body if isinstance(node, ast.FunctionDef) and node.name in wanted]
        isolated = ast.Module(body=nodes, type_ignores=[])
        ast.fix_missing_locations(isolated)
        namespace = {"Path":Path,"json":json,"DRY_RUN":True,"ESTIMATED_TOKEN_FLOOR":118_374_400,"CHUNK_CHARS":262_144}
        exec(compile(isolated, "streaming-bpe-count", "exec"), namespace)
        class ObservedTokenizer:
            def __init__(self): self.max_chars=0; self.total=0
            def get_vocab_size(self): return 4096
            def encode(self, chunk):
                self.max_chars=max(self.max_chars,len(chunk))
                self.total += len(chunk)
                return types.SimpleNamespace(ids=[1] * len(chunk))
        with tempfile.TemporaryDirectory() as temporary:
            root=Path(temporary)
            large=root/"wikipedia-large.txt"
            large.write_text(("Corpus grande para teste de fluxo e memória.\\n"*180000),encoding="utf-8")
            self.assertGreater(large.stat().st_size,5_000_000)
            tokenizer=ObservedTokenizer()
            report=root/"contagem_tokens_por_fonte.json"
            rows=[{"id":"wiki-train","split":"train","_path":large,"_sha256":"a"*64}]
            result=namespace["_count_bpe_sources"](rows,tokenizer,2,report,"b"*64,"c"*64,chunk_chars=8192)
            self.assertLessEqual(tokenizer.max_chars,8192)
            self.assertEqual(tokenizer.total,len("Corpus grande para teste de fluxo e memória.\\n")*180000)
            self.assertEqual(result["by_source"]["wiki-train"]["tokens_bpe_including_eos"],tokenizer.total+1)
            saved=json.loads(report.read_text(encoding="utf-8"))
            self.assertTrue(saved["completed"])
            self.assertEqual(saved["by_source"]["wiki-train"]["sha256"],"a"*64)
            self.assertFalse(list(root.glob("*.tmp")))

if __name__ == "__main__":
    unittest.main()
