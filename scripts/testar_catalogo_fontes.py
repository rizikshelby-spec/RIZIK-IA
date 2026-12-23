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
            self.assertIsNot(source.get("training_permission"), True)
            self.assertIn("url", source)
        current_carolina = next(x for x in data["candidates"] if x["id"] == "CAROLINA-COMMERCIAL-LICENSE-ITEM")
        self.assertIn("candidate_requires_item_level_review", current_carolina["status"])

    def test_novas_fontes_sao_candidatas_com_escopo_e_status(self):
        data = json.loads(CATALOG.read_text(encoding="utf-8"))
        by_id = {x["id"]: x for x in data["candidates"]}
        for source_id in [
            "COMMON-VOICE-PT-CC0",
            "BNDIGITAL-PUBLIC-DOMAIN-ITEM",
            "LEXML-OPEN-DATA",
            "JABUTICABA-CCBYSA",
            "GITHUB-CODE-SPDX",
            "GAIA-EDU-CCBY4",
        ]:
            self.assertIn(source_id, by_id)
            self.assertNotEqual(by_id[source_id]["status"], "approved")
            self.assertIn("recommended_for", by_id[source_id])
            self.assertIn("acceptance_rule", by_id[source_id])

    def test_fontes_com_restricao_ou_origem_sintetica_ficam_bloqueadas(self):
        data = json.loads(CATALOG.read_text(encoding="utf-8"))
        excluded = {x["id"]: x for x in data["excluded_sources"]}
        for source_id in [
            "AROEIRA-CCBYNC",
            "CORAA-CCBYNCND",
            "SEMFENCE-MIXED-LLM",
            "VERACRUZ-MC4-OSCAR",
        ]:
            self.assertIn(source_id, excluded)
            self.assertNotEqual(excluded[source_id]["status"], "approved")

    def test_trilhas_de_dados_sao_separadas(self):
        data = json.loads(CATALOG.read_text(encoding="utf-8"))
        tracks = {x["id"]: x for x in data["data_tracks"]}
        for track in [
            "pretraining_text",
            "rag_reference",
            "sft_human_dialogues",
            "independent_evaluation",
            "code",
        ]:
            self.assertIn(track, tracks)
            self.assertTrue(tracks[track]["requirements"])

    def test_common_voice_releases_ptbr_are_versioned_but_not_auto_approved(self):
        data = json.loads(CATALOG.read_text(encoding="utf-8"))
        source = next(x for x in data["candidates"] if x["id"] == "COMMON-VOICE-PT-CC0")
        releases = source["verified_release_details"]
        self.assertEqual(releases["scripted_speech"]["version"], "28.0")
        self.assertEqual(releases["scripted_speech"]["locale"], "pt-BR")
        self.assertEqual(releases["spontaneous_speech"]["version"], "6.0")
        self.assertEqual(releases["spontaneous_speech"]["locale"], "pt-BR")
        self.assertIn("not yet verified", releases["spontaneous_speech"]["status"])
        self.assertNotEqual(source["status"], "approved")
        self.assertIsNot(source.get("training_permission"), True)

    def test_human_dialogue_contributions_require_individual_consent(self):
        data = json.loads(CATALOG.read_text(encoding="utf-8"))
        source = next(x for x in data["candidates"] if x["id"] == "HUMAN-CONTRIBUTED-PTBR-DIALOGUES")
        self.assertIn("each_contributor", source["status"])
        self.assertIn("consent", source["acceptance_rule"])
        self.assertNotEqual(source["status"], "approved")
        self.assertIs(source["training_permission"], False)
        self.assertIs(source["commercial_use_allowed"], False)

    def test_educapes_exclui_licencas_nao_comerciais(self):
        data = json.loads(CATALOG.read_text(encoding="utf-8"))
        source = next(x for x in data["candidates"] if x["id"] == "EDUCAPES-OER")
        self.assertIn("CC BY-NC", source["exclusions"])
        self.assertIn("CC BY-NC-SA", source["exclusions"])

if __name__ == "__main__":
    unittest.main()
