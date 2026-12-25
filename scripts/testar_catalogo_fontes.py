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
            "DEBISS-PTBR-NONCOMMERCIAL-RESTRICTED",
        ]:
            self.assertIn(source_id, excluded)
            self.assertNotEqual(excluded[source_id]["status"], "approved")
        semfence = excluded["SEMFENCE-MIXED-LLM"]
        self.assertIn("5.355", semfence["reason"])
        self.assertIn("1.120", semfence["reason"])
        self.assertIn("4.200", semfence["reason"])
        self.assertIn("origin=common_voice", semfence["reason"])
        self.assertIn("Qwen3", semfence["reason"])
        debiss = excluded["DEBISS-PTBR-NONCOMMERCIAL-RESTRICTED"]
        self.assertIn("não comercial", debiss["reason"])
        self.assertIn("130.697", debiss["human_data"])
        self.assertIn("licença comercial", debiss["reason"])

    def test_ptbr_dialogue_candidates_remain_quarantined_without_owner_approval(self):
        data = json.loads(CATALOG.read_text(encoding="utf-8"))
        by_id = {x["id"]: x for x in data["candidates"]}
        for source_id in [
            "CORAL-BRASIL-II-TALKBANK",
            "SPEECHDATAAI-PTBR-CUSTOM-COMMERCIAL",
            "COERLL-CONVERSA-BRASILEIRA",
        ]:
            self.assertIn(source_id, by_id)
            source = by_id[source_id]
            self.assertNotEqual(source["status"], "approved")
            self.assertFalse(source["training_permission"])
            self.assertFalse(source["commercial_use_allowed"])
            self.assertFalse(source["legal_reviewed"])
            self.assertFalse(source["checkpoint_distribution_permission"])
            self.assertIn("acceptance_rule", source)
        coral = by_id["CORAL-BRASIL-II-TALKBANK"]
        self.assertIn("51", coral["license_claim"])
        self.assertIn("50", coral["license_claim"])
        paid = by_id["SPEECHDATAAI-PTBR-CUSTOM-COMMERCIAL"]
        self.assertTrue(paid["purchase_requires_owner_approval"])
        self.assertIn("nenhuma compra", paid["note"].casefold())
        coerll = by_id["COERLL-CONVERSA-BRASILEIRA"]
        self.assertIn("cob_32", coerll["acceptance_rule"])
        self.assertIn("user/assistant", coerll["acceptance_rule"])

    def test_futurebeeai_human_chat_remains_quarantined_until_ptbr_and_checkpoint_terms_are_proven(self):
        data = json.loads(CATALOG.read_text(encoding="utf-8"))
        source = next(x for x in data["candidates"] if x["id"] == "FUTUREBEEAI-PORTUGUESE-HUMAN-CHAT")
        self.assertNotEqual(source["status"], "approved")
        self.assertFalse(source["training_permission"])
        self.assertFalse(source["commercial_use_allowed"])
        self.assertFalse(source["legal_reviewed"])
        self.assertFalse(source["checkpoint_distribution_permission"])
        self.assertTrue(source["purchase_requires_owner_approval"])
        self.assertIn("português", source["reported_scope"].casefold())
        self.assertIn("pt-BR", source["acceptance_rule"])
        self.assertIn("SHA-256", source["acceptance_rule"])


    def test_futurebeeai_ptbr_speech_transcripts_remain_quarantined_until_text_llm_rights_are_proven(self):
        data = json.loads(CATALOG.read_text(encoding="utf-8"))
        source = next(x for x in data["candidates"] if x["id"] == "FUTUREBEEAI-PTBR-GENERAL-CONVERSATION-TRANSCRIPTS")
        self.assertNotEqual(source["status"], "approved")
        self.assertFalse(source["training_permission"])
        self.assertFalse(source["commercial_use_allowed"])
        self.assertFalse(source["legal_reviewed"])
        self.assertFalse(source["checkpoint_distribution_permission"])
        self.assertTrue(source["purchase_requires_owner_approval"])
        self.assertIn("pt-BR", source["reported_scope"])
        self.assertIn("pré-treinamento textual de LLM", source["acceptance_rule"])
        self.assertIn("SHA-256", source["acceptance_rule"])

    def test_moviedlgptbr_requires_upstream_script_rights(self):
        data = json.loads(CATALOG.read_text(encoding="utf-8"))
        source = next(x for x in data["candidates"] if x["id"] == "MOVIEDLGPTBR-CORNELL-UPSTREAM-RIGHTS-UNVERIFIED")
        self.assertIn("CC BY 4.0", source["license_claim"])
        self.assertIn("Cornell", source["license_claim"])
        self.assertIn("roteiros", source["license_claim"])
        self.assertIn("GPL-3.0", source["license_claim"])
        self.assertIn("cadeia de direitos", source["acceptance_rule"])
        self.assertFalse(source["training_permission"])
        self.assertFalse(source["commercial_use_allowed"])
        self.assertFalse(source["legal_reviewed"])
        self.assertFalse(source["checkpoint_distribution_permission"])

    def test_talkbank_default_license_blocks_commercial_llm_training(self):
        data = json.loads(CATALOG.read_text(encoding="utf-8"))
        source = next(x for x in data["candidates"] if x["id"] == "CORAL-BRASIL-II-TALKBANK")
        self.assertEqual(source["license_default"], "CC BY-NC-SA 4.0")
        self.assertEqual(source["license_terms_url"], "https://talkbank.org/0share/rules.html")
        self.assertIn("LLM", source["license_claim"])
        self.assertIn("não podem ser incluídos nos modelos", source["license_claim"])
        self.assertFalse(source["training_permission"])
        self.assertFalse(source["commercial_use_allowed"])
        self.assertFalse(source["legal_reviewed"])
        self.assertFalse(source["checkpoint_distribution_permission"])

    def test_ncspeech_is_only_a_future_lead_and_not_available_training_data(self):
        data = json.loads(CATALOG.read_text(encoding="utf-8"))
        source = next(x for x in data["candidates"] if x["id"] == "NCSPEECH-BR-PT-DIALOG-IN-COLLECTION")
        self.assertEqual(source["status"], "in_collection_no_dataset_available_pending_contract_and_owner_approval")
        self.assertIn("0 datasets", source["reported_scope"])
        self.assertIn("0,8 hora", source["reported_scope"])
        self.assertIn("7 sessões", source["reported_scope"])
        self.assertIn("14 gravações/canais", source["reported_scope"])
        self.assertEqual(source["transcript_origin"], "automatic_asr_unreviewed")
        self.assertIn("selected_subset_on_request", source["human_transcription_option"])
        self.assertTrue(any("ASR" in item and "transcrições humanas" in item for item in source["exclusions"]))
        self.assertFalse(source["training_permission"])
        self.assertFalse(source["commercial_use_allowed"])
        self.assertFalse(source["legal_reviewed"])
        self.assertFalse(source["checkpoint_distribution_permission"])
        self.assertTrue(source["purchase_requires_owner_approval"])
        self.assertIn("LLM textual", source["acceptance_rule"])

    def test_speechdataai_card_is_not_an_available_2000_hour_corpus(self):
        data = json.loads(CATALOG.read_text(encoding="utf-8"))
        source = next(x for x in data["candidates"] if x["id"] == "SPEECHDATAAI-PTBR-CUSTOM-COMMERCIAL")
        self.assertIn("não há dataset brasileiro disponível hoje", source["license_claim"])
        self.assertIn("US$ 65/hora", source["license_claim"])
        self.assertIn("não são evidência de disponibilidade atual", source["reported_scope"])
        self.assertFalse(source["training_permission"])
        self.assertFalse(source["commercial_use_allowed"])
        self.assertFalse(source["checkpoint_distribution_permission"])

    def test_noncommercial_dialog_corpora_are_excluded_from_commercial_sft(self):
        data = json.loads(CATALOG.read_text(encoding="utf-8"))
        excluded = {x["id"]: x for x in data["excluded_sources"]}
        expected = {
            "C-ORAL-BRASIL-MINICORPUS-2012-NC-SA": "CC BY-NC-SA 4.0",
            "ASR-BPCSC-PTBR-NC-ND": "CC BY-NC-ND 4.0",
            "CERTAS-PALAVRAS-PTBR-NC": "CC BY-NC 4.0",
        }
        for source_id, license_name in expected.items():
            self.assertIn(source_id, excluded)
            self.assertEqual(excluded[source_id]["license"], license_name)
            self.assertNotEqual(excluded[source_id]["status"], "approved")

    def test_tatoeba_sentence_level_license_remains_quarantined(self):
        data = json.loads(CATALOG.read_text(encoding="utf-8"))
        source = next(x for x in data["candidates"] if x["id"] == "TATOEBA-PT-LEXICAL-SENTENCES")
        self.assertIn("CC0-1.0", source["license_default"])
        self.assertNotEqual(source["status"], "approved")
        self.assertFalse(source["training_permission"])
        self.assertFalse(source["commercial_use_allowed"])
        self.assertFalse(source["legal_reviewed"])
        self.assertFalse(source["checkpoint_distribution_permission"])
        self.assertIn("sentences_CC0", source["license_claim"])
        self.assertIn("pt-BR", source["acceptance_rule"])
        self.assertIn("user/assistant", source["acceptance_rule"])
        self.assertIn("SHA-256", source["acceptance_rule"])
        self.assertIn("sentences_detailed", source["acceptance_rule"])
        self.assertIn("sentences_base", source["acceptance_rule"])
        self.assertIn("base=0", source["acceptance_rule"])
        self.assertIn("CC-BY-2.0-France", source["metadata_license"])
        self.assertIn("atribuição", source["acceptance_rule"].casefold())
        self.assertIn("frases originais", source["license_claim"])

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


    def test_pira_license_scope_conflict_and_missing_contributor_ids_keep_qa_quarantined(self):
        data = json.loads(CATALOG.read_text(encoding="utf-8"))
        source = next(x for x in data["candidates"] if x["id"] == "PIRA-PTBR-QA-LICENSE-SCOPE-CONFLICT")
        self.assertIn("CC BY 4.0", source["license_claim"])
        self.assertIn("CC0 1.0", source["license_claim"])
        self.assertIn("Scopus", source["reported_scope"])
        self.assertIn("ONU", source["reported_scope"])
        self.assertIn("não fornece IDs estáveis", source["authorship"])
        self.assertIn("nem fingir split independente por colaborador", source["acceptance_rule"])
        self.assertNotEqual(source["status"], "approved")
        self.assertFalse(source["training_permission"])
        self.assertFalse(source["commercial_use_allowed"])
        self.assertFalse(source["legal_reviewed"])
        self.assertFalse(source["checkpoint_distribution_permission"])
        self.assertFalse(source["sft_eligible"])
        self.assertIn("abstracts Scopus", source["exclusions"][0])


    def test_wikidata_structured_lexemes_cc0_remain_quarantined(self):
        data = json.loads(CATALOG.read_text(encoding="utf-8"))
        source = next(x for x in data["candidates"] if x["id"] == "WIKIDATA-PT-LEXEMES-CC0")
        self.assertIn("CC0-1.0", source["license_default"])
        self.assertIn("Lexeme", source["license_default"])
        self.assertIn("namespace", source["acceptance_rule"])
        self.assertIn("pt-BR", source["acceptance_rule"])
        self.assertIn("SHA-256", source["acceptance_rule"])
        self.assertNotEqual(source["status"], "approved")
        self.assertFalse(source["training_permission"])
        self.assertFalse(source["commercial_use_allowed"])
        self.assertFalse(source["legal_reviewed"])
        self.assertFalse(source["checkpoint_distribution_permission"])

    def test_unicode_cldr_ptbr_data_stays_quarantined_and_excludes_spec(self):
        data = json.loads(CATALOG.read_text(encoding="utf-8"))
        source = next(x for x in data["candidates"] if x["id"] == "UNICODE-CLDR-49-1-PTBR-DATA")
        self.assertIn("Unicode-3.0", source["license_default"])
        self.assertIn("UTS #35", source["license_default"])
        self.assertIn("release-49-1", source["acceptance_rule"])
        self.assertIn("pt_BR.xml", source["acceptance_rule"])
        self.assertIn("SHA-256", source["acceptance_rule"])
        self.assertNotEqual(source["status"], "approved")
        self.assertFalse(source["training_permission"])
        self.assertFalse(source["commercial_use_allowed"])
        self.assertFalse(source["legal_reviewed"])
        self.assertFalse(source["checkpoint_distribution_permission"])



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
        self.assertFalse(source["checkpoint_distribution_permission"])

    def test_common_voice_26_brazilian_subset_remains_blocked_until_sentence_source_crosswalk(self):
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
        self.assertFalse(source["checkpoint_distribution_permission"])
        self.assertTrue(source["privacy_controls"]["speaker_identity_inference_prohibited"])

    def test_spontaneous_speech_ptbr_pilot_is_not_recommended_for_training(self):
        data = json.loads(CATALOG.read_text(encoding="utf-8"))
        source = next(x for x in data["candidates"] if x["id"] == "COMMON-VOICE-SPONTANEOUS-PTBR-SPS6")
        self.assertEqual(source["observed_release_statistics"]["validated_transcriptions"], 7)
        self.assertEqual(source["observed_release_statistics"]["buckets"], {"train": 0, "dev": 0, "test": 0})
        self.assertNotIn("sft_human_dialogues", source.get("recommended_for", []))
        self.assertFalse(source["training_permission"])
        self.assertFalse(source["commercial_use_allowed"])
        self.assertFalse(source["legal_reviewed"])
        self.assertFalse(source["checkpoint_distribution_permission"])

    def test_bratao_corpus_ptbr_v1_remains_quarantined_and_excludes_synthetic_subset(self):
        data = json.loads(CATALOG.read_text(encoding="utf-8"))
        source = next(x for x in data["candidates"] if x["id"] == "BRATAO-CORPUS-PTBR-V1-UPSTREAM-RIGHTS-UNRESOLVED")
        self.assertEqual(source["status"], "quarantined_source_level_rights_and_upstream_provenance_unresolved")
        self.assertIn("ODC-By 1.0", source["license_claim"])
        self.assertIn("Madras1/corpus-ptbr-v1", source["upstream_dataset_reference"])
        self.assertIn("1.586.155", source["reported_scope"])
        self.assertIn("c4_pt", source["acceptance_rule"])
        self.assertIn("fineweb2_pt", source["acceptance_rule"])
        self.assertIn("Common Crawl", source["acceptance_rule"])
        self.assertIn("subset synthetic", source["exclusions"][0])
        self.assertFalse(source["training_permission"])
        self.assertFalse(source["commercial_use_allowed"])
        self.assertFalse(source["legal_reviewed"])
        self.assertFalse(source["checkpoint_distribution_permission"])
        self.assertFalse(source["sft_eligible"])
        self.assertIn("foi baixado", source["note"].casefold())

if __name__ == "__main__":
    unittest.main()
