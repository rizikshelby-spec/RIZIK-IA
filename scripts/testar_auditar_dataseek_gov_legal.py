import json
import unittest

from scripts.auditar_dataseek_gov_legal import (
    PINNED_REVISION,
    audit_rows,
    classify_source,
)


class DataSeekGovLegalAuditTests(unittest.TestCase):
    def test_source_tags_are_fail_closed(self):
        self.assertEqual(
            classify_source("legalpt:legislacao"),
            "blocked_legalpt_cc_by_sa_inherited",
        )
        for tag in (
            "acordaos_tcu",
            "datastf",
            "iudicium_textum",
            "mlp_pt_BRCAD-5",
        ):
            self.assertEqual(
                classify_source(tag),
                "blocked_legalpt_cc_by_sa_inherited",
            )
        self.assertEqual(
            classify_source("kaggle:legal-proceedings"),
            "blocked_kaggle_upstream_rights_and_privacy_unverified",
        )
        self.assertEqual(
            classify_source("unrecognized:dataset"),
            "blocked_unknown_or_missing_source",
        )

    def test_audit_exports_aggregates_only_and_never_grants_permission(self):
        rows = [
            {
                "source": "legalpt:legislacao",
                "text": "Lei pública de exemplo, com conteúdo textual suficiente.",
                "n_chars": 55,
                "n_words": 9,
                "meta_json": json.dumps({
                    "document_type": "lei",
                    "url": "https://www.planalto.gov.br/ccivil_03/lei-exemplo.html?token=SECRET",
                    "author": "Pessoa Exemplo",
                }),
            },
            {
                "source": "kaggle:legal-proceedings",
                "text": "Processo judicial com contato pessoa@example.org e telefone (41) 99999-1234.",
                "n_chars": 77,
                "n_words": 11,
                "meta_json": json.dumps({"case_id": "123", "court": "TJ"}),
            },
            {
                "source": "kaggle:legal-proceedings",
                "text": "Processo judicial com contato pessoa@example.org e telefone (41) 99999-1234.",
                "n_chars": 77,
                "n_words": 11,
                "meta_json": json.dumps({"case_id": "124", "court": "TJ"}),
            },
        ]
        report = audit_rows(rows, revision=PINNED_REVISION)
        rendered = json.dumps(report, ensure_ascii=False)
        self.assertEqual(report["rows_read"], 3)
        self.assertEqual(report["duplicate_exact_text_rows"], 1)
        self.assertEqual(report["rights_status_counts"]["blocked_legalpt_cc_by_sa_inherited"], 1)
        self.assertEqual(
            report["rights_status_counts"]["blocked_kaggle_upstream_rights_and_privacy_unverified"],
            2,
        )
        self.assertEqual(report["possible_pii_record_flags"]["possible_email"], 2)
        self.assertEqual(report["possible_pii_record_flags"]["possible_phone"], 2)
        self.assertEqual(report["approved_rows"], 0)
        self.assertFalse(report["training_permission"])
        self.assertFalse(report["commercial_use_allowed"])
        self.assertFalse(report["legal_reviewed"])
        self.assertFalse(report["training_started"])
        self.assertFalse(report["full_text_persisted"])
        self.assertFalse(report["individual_record_values_persisted"])
        for secret in ("pessoa@example.org", "Pessoa Exemplo", "SECRET", "lei-exemplo.html", "123"):
            self.assertNotIn(secret, rendered)

    def test_character_mismatch_and_missing_source_are_counted(self):
        rows = [{
            "source": "",
            "text": "Texto de teste.",
            "n_chars": 999,
            "meta_json": "{invalid",
        }]
        report = audit_rows(rows, revision=PINNED_REVISION)
        self.assertEqual(report["missing_source_rows"], 1)
        self.assertEqual(report["n_chars_mismatch_rows"], 1)
        self.assertEqual(report["metadata_parse_errors"], 1)
        self.assertEqual(report["rights_status_counts"]["blocked_unknown_or_missing_source"], 1)


if __name__ == "__main__":
    unittest.main()
