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
        return types.SimpleNamespace(ids=[1] * 300)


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
        self.assertIn("metadata_allows_download", self.code)

    def test_kaggle_downloads_require_license_and_hash(self):
        self.assertIn("commercial_use_allowed", self.code)
        self.assertIn("evidence_url", self.code)
        self.assertIn("download_url", self.code)
        self.assertIn("actual != expected", self.code)
        self.assertIn("url.startswith('https://')", self.code)

    def test_checkpoint_and_session_budget_are_present(self):
        self.assertIn("SESSION_BUDGET_SECONDS", self.code)
        self.assertIn("CHECKPOINT_EVERY = 50 if RUNTIME == 'kaggle' else 250", self.code)
        self.assertIn("training_complete = completed_step >= total_steps", self.code)
        self.assertIn("checkpoint_", self.code)

    def test_eval_200_is_skipped_until_training_is_complete(self):
        self.assertIn("if DRY_RUN or not training_complete:", self.code)
        self.assertIn("EXPECTED_EVAL_SHA", self.code)

    def test_historical_record_and_frozen_case_exclusion_remain(self):
        self.assertIn("historical_review_record", self.code)
        self.assertIn("casos_congelados", self.code)
        self.assertIn("benchmark_200", self.code)

    def test_load_source_text_is_defined_before_use(self):
        self.assertIn("def load_source_text(path):", self.code)
        self.assertIn("load_source_text(r['_path'])", self.code)
        self.assertIn("jsonl", self.code)

    def test_gate_file_and_report_use_detected_environment_output(self):
        self.assertIn('GATE_FILE = OUT / "portao_dados_solo_colab.py"', self.code)
        self.assertIn('OUT / "relatorio_portao_dados.json"', self.code)
        self.assertIn("sys.path.insert(0, str(OUT))", self.code)

    def test_dry_run_stops_before_tokenizer_and_model_floor(self):
        self.assertIn("if DRY_RUN:", self.code)
        self.assertIn("PREFLIGHT CONCLUÍDO", self.code)
        self.assertIn("if not DRY_RUN:", self.code)
        self.assertIn("tok.train_from_iterator", self.code)
        self.assertIn("if not torch.cuda.is_available() and not DRY_RUN", self.code)
        self.assertIn("o preflight pode rodar em CPU", self.code)

    def test_small_model_profile_is_sized_for_current_corpus(self):
        self.assertIn("'intermediate_985k'", self.code)
        self.assertIn("'width': 136", self.code)
        self.assertIn("MODEL_PROFILE = 'intermediate_985k'", self.code)
        self.assertIn("'full_23m'", self.code)
        self.assertIn("TRAIN_CHARACTERS_ESTIMATE = 59_500_000", self.code)
        self.assertIn("ESTIMATED_TRAIN_TOKENS", self.code)
        self.assertIn("ESTIMATED_TOKEN_FLOOR", self.code)
        self.assertIn("MIN_TOKENS_PER_PARAMETER = 20", self.code)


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
            output_root = root / "working" / "BACH_GPU_INTERMEDIARIA"
            cache_root = root / "temp" / "bach_gpu_cache"

            sources = []
            for split in ("train", "validation", "test"):
                relative = f"corpus/{split}.txt"
                payload = (f"texto simulado {split} para teste de execução\\n" * 8).encode("utf-8")
                (dataset / relative).write_bytes(payload)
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
                self.assertEqual(namespace["MODEL_PROFILE"], "intermediate_985k")
                expected_device = "cuda" if cuda_available else "cpu"
                self.assertEqual(namespace["device"].type, expected_device)
                self.assertIs(namespace["DEVICE"], namespace["device"])

                if dry_run:
                    # O preflight normal continua em CPU sem criar tokenizer, modelo ou treino.
                    exec(compile(self.cells[2][1], "notebook-cell-3", "exec"), namespace)
                    self.assertTrue(namespace["DRY_RUN"])
                    self.assertNotIn("model", namespace)
                    self.assertTrue((output_root / "relatorio_portao_dados.json").is_file())
                    return namespace

                # Só o simulador autoriza atravessar o gate em CPU; nenhuma célula de treino é executada.
                namespace["DRY_RUN"] = False
                exec(compile(self.cells[2][1], "notebook-cell-3", "exec"), namespace)

                # Executa a célula real do tokenizer até, e inclusive, a criação do modelo.
                model_cell = self.cells[3][1]
                start = model_cell.index("    # Tokenizer Byte-BPE")
                marker = "    model=BACHGPT().to(device)"
                end = model_cell.index(marker, start) + len(marker)
                model_prefix = "if not DRY_RUN:\n" + model_cell[start:end]
                exec(compile(model_prefix, "notebook-cell-4-through-model", "exec"), namespace)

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
        self.assertEqual(namespace["MODEL_PROFILE"], "intermediate_985k")

    def test_executes_kaggle_preflight_tokenizer_and_model_on_cpu(self):
        namespace = self._simulate_kaggle_to_model(cuda_available=False)
        self.assertEqual(namespace["model"].device.type, "cpu")
        self.assertEqual(namespace["MODEL_PROFILE"], "intermediate_985k")

    def test_cpu_dry_run_stops_after_solo_gate_without_model(self):
        namespace = self._simulate_kaggle_to_model(cuda_available=False, dry_run=True)
        self.assertTrue(namespace["DRY_RUN"])
        self.assertNotIn("model", namespace)


    def _load_sft_helpers(self):
        import ast
        from collections import Counter
        from datetime import date
        import math
        import re
        import unicodedata

        source = "".join(self.nb["cells"][6]["source"])
        tree = ast.parse(source)
        selected = []
        wanted = {"SFT_REVIEW_ROLES", "SFT_REVIEW_BASE_FIELDS", "SFT_REVIEW_SCOPE_FIELDS"}
        function_names = {
            "_sft_normalize", "_sft_source_blockers", "_sft_encode_row",
            "audit_sft_corpus", "sft_train_one_step"
        }
        for node in tree.body:
            if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)) and node.name in function_names:
                selected.append(node)
            elif isinstance(node, ast.Assign):
                names = {target.id for target in node.targets if isinstance(target, ast.Name)}
                if names & wanted:
                    selected.append(node)
        isolated = ast.Module(body=selected, type_ignores=[])
        ast.fix_missing_locations(isolated)
        namespace = {
            "Path": Path, "hashlib": hashlib, "json": json, "re": re,
            "unicodedata": unicodedata, "Counter": Counter, "math": math,
            "date": date
        }
        exec(compile(isolated, "notebook-sft-helpers", "exec"), namespace)
        return namespace

    def test_simulates_sft_preflight_and_first_optimizer_step(self):
        from contextlib import nullcontext
        from types import SimpleNamespace

        helpers = self._load_sft_helpers()
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            sources = []
            examples = [
                ("train", "sft-train", "autoria-treino", "Como a chuva se forma?", "A chuva se forma quando o vapor d'água esfria e condensa em gotículas nas nuvens."),
                ("validation", "sft-validation", "autoria-validacao", "Por que folhas mudam de cor?", "As folhas mudam de cor quando a clorofila diminui e outros pigmentos ficam visíveis."),
                ("test", "sft-test", "autoria-teste", "Como funciona uma bicicleta?", "A bicicleta transmite a força dos pedais à roda por meio da corrente e das engrenagens.")
            ]
            for split, source_id, author, question, answer in examples:
                relative = f"{source_id}.jsonl"
                row = {
                    "id": f"dialog-{split}", "source_id": source_id, "category": f"categoria-{split}",
                    "families": {
                        "origin": f"origem-{split}", "authorship": author,
                        "task": f"tarefa-{split}", "structure": f"estrutura-{split}"
                    },
                    "messages": [{"role": "user", "content": question}, {"role": "assistant", "content": answer}]
                }
                payload = (json.dumps(row, ensure_ascii=False) + "\n").encode("utf-8")
                (root / relative).write_bytes(payload)
                digest = hashlib.sha256(payload).hexdigest()

                common = {
                    "reviewer_pseudonym": None, "decision": "approved",
                    "review_date": "2026-12-25", "evidence_ref": "review-evidence-001",
                    "independent_from_project_owner": True, "document_sha256": digest
                }
                content_review = {
                    **common, "reviewer_pseudonym": "reviewer-content",
                    "edition_integrity_verified": True, "third_party_materials_reviewed": True,
                    "privacy_reviewed": True, "naturalness_reviewed": True,
                    "opening_repetition_reviewed": True, "phrase_template_reviewed": True
                }
                rights_review = {
                    **common, "reviewer_pseudonym": "reviewer-rights",
                    "jurisdiction_brazil": True, "rights_verified": True,
                    "training_permitted": True, "adaptation_permitted": True
                }
                commercial_review = {
                    **common, "reviewer_pseudonym": "reviewer-commercial",
                    "model_training_permitted": True, "commercial_use_permitted": True,
                    "checkpoint_distribution_permitted": True
                }
                sources.append({
                    "id": source_id, "path": relative, "split": split,
                    "dataset": "Polygl0t/gigaverbo-v3-sft",
                    "config": "general-no-reasoning",
                    "dataset_file_sha256": digest, "reviewed_document_sha256": digest,
                    "status": "approved", "quality_status": "approved",
                    "training_permission": True, "commercial_use_allowed": True,
                    "legal_reviewed": True, "uses": ["sft"], "quarantine": False, "rejected": False,
                    "license": {"name": "Apache-2.0", "verified": True, "evidence_url": "https://www.apache.org/licenses/LICENSE-2.0"},
                    "obligation": "Manter aviso Apache-2.0.",
                    "training_authorization": {"approved": True, "explicit_owner_approval": True},
                    "content_review": content_review, "independent_rights_review": rights_review,
                    "commercial_review": commercial_review, "mixture_weight": 1.0
                })
            manifest_path = root / "fontes.json"
            manifest_path.write_text(json.dumps({"sources": sources}), encoding="utf-8")

            class FakeTokenizer:
                def encode(self, value):
                    ids = [(sum(ord(char) for char in token) % 2000) + 1 for token in value.split()]
                    return SimpleNamespace(ids=ids or [1])
                def token_to_id(self, value):
                    return 0

            data = helpers["audit_sft_corpus"](manifest_path, FakeTokenizer(), 2, 16, simulation=True)
            self.assertEqual(data["example_counts"], {"train": 1, "validation": 1, "test": 1})
            self.assertEqual(data["quality_audit"]["decision"], "approved_by_automated_repetition_checks")
            self.assertGreater(data["assistant_response_tokens"]["train"], 0)
            self.assertGreater(len(data["train_windows"]), 0)

            class Loss:
                def __init__(self, value=2.0):
                    self.value = value
                def __truediv__(self, divisor):
                    return Loss(self.value / divisor)
                def detach(self):
                    return self
                def item(self):
                    return self.value
                def backward(self):
                    self.backward_called = True

            class Model:
                def __init__(self):
                    self.calls = 0
                def __call__(self, x, y):
                    self.calls += 1
                    return None, Loss()
                def parameters(self):
                    return [object()]

            class Optimizer:
                def __init__(self):
                    self.zeroed = False
                    self.stepped = False
                def zero_grad(self, set_to_none=True):
                    self.zeroed = True
                def step(self):
                    self.stepped = True

            class Scaler:
                def __init__(self):
                    self.unscaled = False
                    self.updated = False
                def scale(self, loss):
                    return loss
                def unscale_(self, optimizer):
                    self.unscaled = True
                def step(self, optimizer):
                    optimizer.step()
                def update(self):
                    self.updated = True

            class Utils:
                @staticmethod
                def clip_grad_norm_(parameters, maximum):
                    return 0.0

            fake_torch = SimpleNamespace(
                autocast=lambda *args, **kwargs: nullcontext(),
                nn=SimpleNamespace(utils=Utils)
            )
            helpers["torch"] = fake_torch
            model, optimizer, scaler = Model(), Optimizer(), Scaler()
            def batch_from(windows, batch_size):
                return object(), object()
            loss = helpers["sft_train_one_step"](
                model, optimizer, scaler, batch_from, data["train_windows"],
                1, 2, "float16", _SimDevice("cuda")
            )
            self.assertEqual(model.calls, 2)
            self.assertTrue(optimizer.zeroed and optimizer.stepped)
            self.assertTrue(scaler.unscaled and scaler.updated)
            self.assertAlmostEqual(loss, 2.0)

    def test_sft_preflight_does_not_require_three_independent_reviews(self):
        helpers = self._load_sft_helpers()
        source = {
            "status": "approved", "quality_status": "approved",
            "dataset": "Polygl0t/gigaverbo-v3-sft",
            "config": "general-no-reasoning",
            "license": {"name": "Apache-2.0", "verified": True,
                        "evidence_url": "https://www.apache.org/licenses/LICENSE-2.0"},
            "obligation": "Manter aviso Apache-2.0 e registrar origem sintética.",
            "dataset_file_sha256": "a" * 64,
            "reviewed_document_sha256": "a" * 64,
            "uses": ["sft"], "training_permission": True,
            "commercial_use_allowed": True, "quarantine": False,
            "rejected": False, "reviews": {
                "content_review": None, "independent_rights_review": None,
                "commercial_review": None
            }
        }
        blockers = helpers["_sft_source_blockers"](source, "gigaverbo-v3-sft-general")
        self.assertEqual(blockers, [])

    def test_sft_preflight_blocks_only_ineligible_source_without_blocking_others(self):
        helpers = self._load_sft_helpers()
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            row = {
                "id": "good-1", "source_id": "good-source", "category": "ciencia",
                "messages": [{"role": "user", "content": "Como a chuva se forma?"},
                             {"role": "assistant", "content": "A chuva se forma quando o vapor condensa em goticulas."}]
            }
            payload = (json.dumps(row, ensure_ascii=False) + "\n").encode("utf-8")
            (root / "good.jsonl").write_bytes(payload)
            good = {
                "id": "good-source", "status": "approved", "quality_status": "approved",
                "dataset": "Polygl0t/gigaverbo-v3-sft", "config": "general-no-reasoning",
                "license": {"name": "Apache-2.0", "verified": True, "evidence_url": "https://www.apache.org/licenses/LICENSE-2.0"},
                "obligation": "Manter aviso Apache-2.0.", "sha256": hashlib.sha256(payload).hexdigest(),
                "uses": ["sft"], "training_permission": True, "commercial_use_allowed": True,
                "path": "good.jsonl", "split": "train"
            }
            blocked = {
                "id": "blocked-source", "status": "pending_audit", "quality_status": "rejected",
                "quarantine": True, "license": "unknown", "obligation": "", "sha256": "bad",
                "uses": ["sft"], "training_permission": False, "commercial_use_allowed": False,
                "path": "blocked.jsonl"
            }
            manifest_path = root / "fontes.json"
            manifest_path.write_text(json.dumps({"sources": [good, blocked]}), encoding="utf-8")
            class TinyTokenizer:
                def encode(self, value):
                    return types.SimpleNamespace(ids=[1 + (sum(map(ord, token)) % 50) for token in value.split()])
                def token_to_id(self, value):
                    return 0
            result = helpers["audit_sft_corpus"](manifest_path, TinyTokenizer(), 2, 16, simulation=True)
            self.assertEqual(result["example_counts"]["train"], 1)
            self.assertEqual(len(result["source_hashes"]), 1)
            self.assertEqual(result["excluded_sources"][0]["source_id"], "blocked-source")
    def test_sft_solo_manifest_records_only_licensed_sources_and_exact_original_hash(self):
        manifest_path = Path("data/sft/fontes.json")
        original_path = Path("data/sft/dialogos-originais-ptbr.jsonl")
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        sources = {item["id"]: item for item in manifest["sources"]}
        expected = {
            "GIGAVERBO-V3-GENERAL-2026-12-25": "69151aa975ac50fb456e1c7cf60209b05fa6cdd32608b7422c992c6861823dcb",
            "GIGAVERBO-V3-INSTRUCT-2026-12-25": "4e2dc2b189f7ecbbc1a4b792a5a904616a53c2b31d72b61939f3500049f243ce",
            "BACH-ORIGINAL-PTBR-2026-12-25-001": "fc549856301fc1de6d72202108a6a8a286e62db2c5de30c81c729a8fd4458e24"
        }
        for source_id, digest in expected.items():
            self.assertEqual(sources[source_id]["license"], "Apache-2.0")
            self.assertEqual(sources[source_id]["sha256"], digest)
            self.assertTrue(sources[source_id]["obligation"])
            self.assertTrue(sources[source_id]["training_permission"])
            self.assertTrue(sources[source_id]["commercial_use_allowed"])
        actual = hashlib.sha256(original_path.read_bytes()).hexdigest()
        self.assertEqual(actual, expected["BACH-ORIGINAL-PTBR-2026-12-25-001"])
        self.assertEqual(sources["BACH-CANDIDATO-CORRIGIDO-PENDENTE"]["status"], "pending_audit")

if __name__ == "__main__":
    unittest.main()
