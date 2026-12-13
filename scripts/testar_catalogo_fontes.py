import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CATALOG = ROOT / "corpus" / "fontes-candidatas.json"

class TestCatalogoFontes(unittest.TestCase):
    def test_catalogo_json_e_politica_comercial(self):
        data = json.loads(CATALOG.read_text(encoding="utf-8"))
        self.assertEqual(data["schema_version"], 1)
        self.assertTrue(data["policy"]["commercial_training_required"])
        self.assertTrue(data["policy"]["require_item_level_license"])
        self.assertTrue(data["policy"]["reject_noncommercial"])
        self.assertEqual(data["training_gate"]["status"], "blocked_until_review")

    def test_candidatas_nao_sao_aprovadas_automaticamente(self):
        data = json.loads(CATALOG.read_text(encoding="utf-8"))
        self.assertGreaterEqual(len(data["candidates"]), 3)
        for source in data["candidates"]:
            self.assertIn("status", source)
            self.assertIn("acceptance_rule", source)
            self.assertNotEqual(source["status"], "approved")
            self.assertIn("url", source)

    def test_educapes_exclui_licencas_nao_comerciais(self):
        data = json.loads(CATALOG.read_text(encoding="utf-8"))
        source = next(x for x in data["candidates"] if x["id"] == "EDUCAPES-OER")
        self.assertIn("CC BY-NC", source["exclusions"])
        self.assertIn("CC BY-NC-SA", source["exclusions"])

if __name__ == "__main__":
    unittest.main()
