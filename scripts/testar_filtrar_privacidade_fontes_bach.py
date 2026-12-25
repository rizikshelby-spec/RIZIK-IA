import json
import tempfile
import unittest
from pathlib import Path

from scripts.filtrar_privacidade_fontes_bach import filter_record, run

class PrivacyFilterTests(unittest.TestCase):
    def test_email_and_phone_are_quarantined_without_echoing_values(self):
        record = {"text": "Contato: teste@example.com ou (11) 99999-1234"}
        safe, reasons = filter_record(record, "generic_text_scan")
        self.assertIsNone(safe)
        self.assertIn("email", reasons)
        self.assertIn("phone_br_candidate", reasons)
        self.assertNotIn("teste@example.com", json.dumps(reasons))

    def test_common_voice_strips_identity_metadata_and_keeps_sentence(self):
        row = {"sentence": "Bom dia, como vai?", "client_id": "speaker-123"}
        safe, reasons = filter_record(row, "common_voice_text_only")
        self.assertFalse(reasons)
        self.assertEqual(safe, {"sentence": "Bom dia, como vai?"})

    def test_common_voice_rejects_empty_or_missing_sentence(self):
        safe, reasons = filter_record({"client_id": "abc"}, "common_voice_text_only")
        self.assertIsNone(safe)
        self.assertIn("missing_sentence_text", reasons)

    def test_wikidata_human_entity_is_quarantined(self):
        record = {"id": "Q123", "claims": {"P31": [{"mainsnak": {"datavalue": {"value": {"id": "Q5"}}}}]}}
        safe, reasons = filter_record(record, "wikidata_non_person_entities")
        self.assertIsNone(safe)
        self.assertIn("wikidata_human_entity", reasons)

    def test_wikidata_personal_properties_are_removed(self):
        record = {"id": "Q42", "claims": {"P569": [{"value": "date"}], "P31": []}}
        safe, reasons = filter_record(record, "wikidata_non_person_entities")
        self.assertFalse(reasons)
        self.assertNotIn("P569", safe["claims"])

    def test_report_contains_hashes_and_no_raw_personal_values(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            source = root / "source.jsonl"
            output = root / "accepted.jsonl"
            report = root / "report.json"
            source.write_text(
                json.dumps({"text": "Contato teste@example.com"}) + "\n" +
                json.dumps({"text": "Texto sem dados pessoais."}) + "\n",
                encoding="utf-8"
            )
            result = run(source, output, report, "generic_text_scan", "test_source")
            serialized = report.read_text(encoding="utf-8")
            self.assertEqual(result["input_records"], 2)
            self.assertEqual(result["accepted_records"], 1)
            self.assertEqual(result["quarantined_records"], 1)
            self.assertNotIn("teste@example.com", serialized)
            self.assertEqual(len(result["input_sha256"]), 64)
            self.assertEqual(len(result["accepted_sha256"]), 64)
            self.assertFalse(result["training_authorized"])

if __name__ == "__main__":
    unittest.main()
