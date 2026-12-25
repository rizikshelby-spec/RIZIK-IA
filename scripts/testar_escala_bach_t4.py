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
        self.assertIn("MODEL_PROFILE = 't4_5m9'", self.config)
        self.assertIn("DRY_RUN = True", self.config)

    def test_parameter_formula_and_20x_budget(self):
        vocab, context, width, layers = 4096, 512, 256, 6
        params = vocab*width + context*width + layers*(12*width*width + 13*width) + 2*width
        self.assertEqual(params, 5_918_720)
        self.assertEqual(params * 20, 118_374_400)
        self.assertIn("ESTIMATED_PARAMETERS = VOCAB_SIZE*WIDTH + CONTEXT*WIDTH + LAYERS*(12*WIDTH*WIDTH + 13*WIDTH) + 2*WIDTH", self.config)
        self.assertIn("required_tokens=PARAMS*MIN_TOKENS_PER_PARAMETER", self.code)
        self.assertIn("if train_tokens<required_tokens: raise RuntimeError", self.code)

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

if __name__ == "__main__":
    unittest.main()
