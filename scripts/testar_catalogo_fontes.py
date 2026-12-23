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

    def test_novas_fontes_de_dialogo_tem_escopo_e_permissoes_bloqueadas(self):
        data = json.loads(CATALOG.read_text(encoding="utf-8"))
        by_id = {x["id"]: x for x in data["candidates"]}
        for source_id in [
            "COERLL-CONVERSA-BRASILEIRA",
            "SPEECHDATAAI-PTBR-COMMERCIAL",
            "PIRA-CCBY4-SOURCE-RIGHTS-HOLD",
        ]:
            self.assertIn(source_id, by_id)
            self.assertIsNot(by_id[source_id].get("training_permission"), True)
            self.assertNotEqual(by_id[source_id]["status"], "approved")
        coerll = by_id["COERLL-CONVERSA-BRASILEIRA"]
        self.assertIn("não converter", coerll["acceptance_rule"])
        pira = by_id["PIRA-CCBY4-SOURCE-RIGHTS-HOLD"]
        self.assertTrue(pira["status"].startswith("blocked_"))

    def test_coerll_ccby_is_quarantine_pretraining_only_and_excludes_third_party_lyrics(self):
        data = json.loads(CATALOG.read_text(encoding="utf-8"))
        source = next(x for x in data["candidates"] if x["id"] == "COERLL-CONVERSA-BRASILEIRA")
        self.assertEqual(source["transcript_count"], 35)
        self.assertEqual(source["author"], "Orlando Kelm")
        self.assertEqual(source["publisher"], "COERLL, The University of Texas at Austin")
        self.assertIn("CC-BY", source["license_claim"])
        self.assertIn("exact license-version confirmation", source["license_claim"])
        self.assertIn("Jam Session 1", source["initial_exclusions"][0])
        self.assertIn("Jam Session 2", source["initial_exclusions"][1])
        self.assertIn("não converter", source["acceptance_rule"])
        self.assertFalse(source["training_permission"])
        self.assertFalse(source["commercial_use_allowed"])
        self.assertFalse(source["legal_reviewed"])
        self.assertFalse(source["checkpoint_distribution_permission"])
        self.assertNotIn("sft_human_dialogues", source["recommended_for"])

    def test_new_qa_sources_are_eval_candidates_not_human_sft(self):
        data = json.loads(CATALOG.read_text(encoding="utf-8"))
        by_id = {x["id"]: x for x in data["candidates"]}
        for source_id in [
            "QUATI-PTBR-CCBY4",
            "FAQUAD-PTBR-CCBY4",
            "ECQUAD-PTBR-ZENODO-2022",
        ]:
            self.assertIn(source_id, by_id)
            self.assertNotEqual(by_id[source_id]["status"], "approved")
            self.assertIn("recommended_for", by_id[source_id])
            self.assertIsNot(by_id[source_id].get("training_permission"), True)
        self.assertIn("independent_retrieval_evaluation", by_id["QUATI-PTBR-CCBY4"]["recommended_for"])
        self.assertIn("independent_reading_comprehension_evaluation", by_id["FAQUAD-PTBR-CCBY4"]["recommended_for"])
        self.assertTrue(by_id["ECQUAD-PTBR-ZENODO-2022"]["status"].startswith("blocked_"))

    def test_synthetic_or_model_generated_qa_is_not_human_sft(self):
        data = json.loads(CATALOG.read_text(encoding="utf-8"))
        excluded = {x["id"]: x for x in data["excluded_sources"]}
        for source_id in [
            "DODF-SAUDE-QA-CLAUDE-SYNTHETIC",
            "LARI-SABIA-AI-GENERATED-EXPERT-VALIDATED",
        ]:
            self.assertIn(source_id, excluded)
            self.assertNotEqual(excluded[source_id]["status"], "approved")
        self.assertIn("sintéticos", excluded["DODF-SAUDE-QA-CLAUDE-SYNTHETIC"]["reason"])
        self.assertIn("Claude Haiku 4.5", excluded["DODF-SAUDE-QA-CLAUDE-SYNTHETIC"]["reason"])
        self.assertIn("Sabiá-7B", excluded["LARI-SABIA-AI-GENERATED-EXPERT-VALIDATED"]["reason"])

    def test_talkex_synthetic_and_noncommercial_sources_are_blocked(self):
        data = json.loads(CATALOG.read_text(encoding="utf-8"))
        excluded = {x["id"]: x for x in data["excluded_sources"]}
        for source_id in [
            "TALKEX-PTBR-UPSTREAM-SYNTHETIC",
            "PORTUGUESECHAT-CCBYNC-MACHINE-TRANSLATED",
            "ASR-BPCSC-CCBYNCND",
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

    def test_educapes_exclui_licencas_nao_comerciais(self):
        data = json.loads(CATALOG.read_text(encoding="utf-8"))
        source = next(x for x in data["candidates"] if x["id"] == "EDUCAPES-OER")
        self.assertIn("CC BY-NC", source["exclusions"])
        self.assertIn("CC BY-NC-SA", source["exclusions"])

if __name__ == "__main__":
    unittest.main()
