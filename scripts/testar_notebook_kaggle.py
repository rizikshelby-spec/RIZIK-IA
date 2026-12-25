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


if __name__ == "__main__":
    unittest.main()
