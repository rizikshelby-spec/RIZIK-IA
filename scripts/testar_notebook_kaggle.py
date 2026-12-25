import ast
import builtins
import json
import unittest
from pathlib import Path

NOTEBOOK = Path("notebooks/BACH_GPU_23M_Treinamento_Proprio.ipynb")


class KaggleNotebookTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.nb = json.loads(NOTEBOOK.read_text(encoding="utf-8"))
        cls.code = "\n\n".join(
            "".join(cell.get("source", []))
            for cell in cls.nb["cells"] if cell.get("cell_type") == "code"
        )

    def test_all_python_cells_are_syntactically_valid(self):
        for index, cell in enumerate(self.nb["cells"]):
            if cell.get("cell_type") != "code":
                continue
            source = "".join(cell.get("source", []))
            source = "\n".join(line for line in source.splitlines() if not line.lstrip().startswith("!"))
            compile(source, f"notebook-cell-{index}", "exec")

    def test_every_bare_function_call_is_defined_imported_or_builtin(self):
        # Analisa o notebook inteiro para evitar NameError em chamadas de função.
        defined = set(dir(builtins))
        for index, cell in enumerate(self.nb["cells"]):
            if cell.get("cell_type") != "code":
                continue
            source = "".join(cell.get("source", []))
            source = "\n".join(
                line for line in source.splitlines()
                if not line.lstrip().startswith("!")
            )
            tree = ast.parse(source, filename=f"notebook-cell-{index}")
            for node in ast.walk(tree):
                if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
                    defined.add(node.name)
                elif isinstance(node, ast.Import):
                    defined.update(alias.asname or alias.name.split(".")[0] for alias in node.names)
                elif isinstance(node, ast.ImportFrom):
                    defined.update(alias.asname or alias.name for alias in node.names)
                elif isinstance(node, ast.Name) and isinstance(node.ctx, ast.Store):
                    defined.add(node.id)
            for node in ast.walk(tree):
                if isinstance(node, ast.Call) and isinstance(node.func, ast.Name):
                    self.assertIn(
                        node.func.id, defined,
                        f"Função chamada sem definição/import no notebook, célula {index}: {node.func.id}"
                    )

    def test_tokenizer_hash_helper_is_imported_from_solo_gate(self):
        self.assertIn(
            "from portao_dados_solo_colab import filter_manifest, sha256_file",
            self.code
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
        self.assertIn("if not torch.cuda.is_available() and not DRY_RUN:", self.code)
        self.assertIn("o preflight pode rodar em CPU", self.code)

    def test_small_model_profile_is_sized_for_current_corpus(self):
        self.assertIn("'small_446k'", self.code)
        self.assertIn("'full_23m'", self.code)
        self.assertIn("TRAIN_CHARACTERS_ESTIMATE = 59_500_000", self.code)
        self.assertIn("ESTIMATED_TRAIN_TOKENS", self.code)
        self.assertIn("ESTIMATED_TOKEN_FLOOR", self.code)
        self.assertIn("MIN_TOKENS_PER_PARAMETER = 20", self.code)


if __name__ == "__main__":
    unittest.main()
