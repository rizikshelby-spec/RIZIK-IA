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

    def test_common_voice_28_ptbr_is_candidate_only_and_split_intersection_is_not_assumed(self):
        data = json.loads(CATALOG.read_text(encoding="utf-8"))
        by_id = {x["id"]: x for x in data["candidates"]}
        source = by_id["COMMON-VOICE-PT-CC0"]
        self.assertEqual(source["dataset_release"], "cv-corpus-28.0-2026-12-04")
        self.assertEqual(source["source_locale"], "pt")
        self.assertEqual(source["target_variant"], "pt-BR")
        self.assertEqual(source["observed_release_statistics"]["pt_br_variant_clips_release_total"], 89482)
        self.assertEqual(source["observed_release_statistics"]["total_train_clips_all_variants"], 23448)
        self.assertIn("não informa a interseção", source["statistics_caveat"])
        self.assertFalse(source["training_permission"])
        self.assertFalse(source["commercial_use_allowed"])
        self.assertFalse(source["legal_reviewed"])

    def test_common_voice_26_brazilian_subset_remains_blocked_until_sentence_provenance_crosswalk(self):
        data = json.loads(CATALOG.read_text(encoding="utf-8"))
        source = next(x for x in data["candidates"] if x["id"] == "COMMON-VOICE-PTBR-SCRIPTED-26-MDC")
        self.assertEqual(source["dataset_id"], "cmruxo9ew00d3md07veethj6k")
        self.assertEqual(source["license"], "CC0-1.0")
        self.assertEqual(source["observed_release_statistics"]["train_clips"], 3762)
        self.assertEqual(source["observed_release_statistics"]["validation_clips"], 862)
        self.assertEqual(source["observed_release_statistics"]["test_clips"], 427)
        self.assertIn("sentence_id", source["provenance_blocker"])
        self.assertFalse(source["training_permission"])
        self.assertFalse(source["commercial_use_allowed"])
        self.assertFalse(source["legal_reviewed"])
        self.assertTrue(source["privacy_controls"]["speaker_identity_inference_prohibited"])

    def test_spontaneous_speech_ptbr_pilot_is_not_recommended_for_training(self):
        data = json.loads(CATALOG.read_text(encoding="utf-8"))
        source = next(x for x in data["candidates"] if x["id"] == "COMMON-VOICE-SPONTANEOUS-PTBR-SPS6")
        self.assertEqual(source["observed_release_statistics"]["validated_transcriptions"], 7)
        self.assertEqual(source["observed_release_statistics"]["buckets"], {"train": 0, "dev": 0, "test": 0})
        self.assertNotIn("sft_human_dialogues", source.get("recommended_for", []))
        self.assertFalse(source["training_permission"])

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

    def test_educapes_exclui_licencas_nao_comerciais(self):
        data = json.loads(CATALOG.read_text(encoding="utf-8"))
        source = next(x for x in data["candidates"] if x["id"] == "EDUCAPES-OER")
        self.assertIn("CC BY-NC", source["exclusions"])
        self.assertIn("CC BY-NC-SA", source["exclusions"])

if __name__ == "__main__":
    unittest.main()
