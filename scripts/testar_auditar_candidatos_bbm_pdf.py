import hashlib
import io
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from pypdf import PdfWriter

from scripts.auditar_candidatos_bbm_pdf import (
    audit,
    inspect_pdf_bytes,
    load_candidates,
    summarize_page_text,
    validate_source_url,
)


def make_blank_pdf(user_password=None) -> bytes:
    writer = PdfWriter()
    writer.add_blank_page(width=100, height=100)
    if user_password is not None:
        writer.encrypt(user_password=user_password)
    output = io.BytesIO()
    writer.write(output)
    return output.getvalue()


def make_record(index: int) -> dict:
    return {
        "candidate_id": f"bbm-test-{index}",
        "title": f"Obra {index}",
        "author": f"Autor {index}",
        "source_url": (
            f"https://digital.bbm.usp.br/bitstream/bbm/{4000 + index}/1/"
            f"arquivo{index}.pdf"
        ),
        "digital_file": f"arquivo{index}.pdf",
        "rights_status": "UNVERIFIED_FOR_BACH",
        "review_status": "0_OF_3_INDEPENDENT_REVIEWS",
        "training_permission": False,
        "commercial_use_permission": False,
        "checkpoint_distribution_permission": False,
        "split": None,
    }


class BrasilianaPdfAuditTests(unittest.TestCase):
    def test_url_allowlist_accepts_official_bitstream(self):
        url = "https://digital.bbm.usp.br/bitstream/bbm/4846/1/000284_COMPLETO.pdf"
        self.assertEqual(validate_source_url(url), url)

    def test_url_allowlist_rejects_external_hosts_and_non_pdf_paths(self):
        with self.assertRaises(ValueError):
            validate_source_url("https://example.org/file.pdf")
        with self.assertRaises(ValueError):
            validate_source_url("https://digital.bbm.usp.br/handle/bbm/4846")
        with self.assertRaises(ValueError):
            validate_source_url(
                "https://digital.bbm.usp.br/bitstream/bbm/4846/1/../../file.pdf"
            )

    def test_manifest_requires_four_items_and_all_permissions_false(self):
        records = [make_record(i) for i in range(4)]
        self.assertEqual(load_candidates({
            "research_update_bbm_2026_12_24": {"candidates": records}
        }), records)

        records[0]["training_permission"] = True
        with self.assertRaises(ValueError):
            load_candidates({
                "research_update_bbm_2026_12_24": {"candidates": records}
            })

    def test_hashes_raw_pdf_and_does_not_run_ocr_when_no_text_layer(self):
        record = make_record(1)
        pdf_bytes = make_blank_pdf()
        result = inspect_pdf_bytes(record, pdf_bytes)

        self.assertEqual(result["raw_pdf_sha256"], hashlib.sha256(pdf_bytes).hexdigest())
        self.assertEqual(result["raw_bytes"], len(pdf_bytes))
        self.assertEqual(result["pdf_pages"], 1)
        self.assertEqual(result["text_extraction_status"], "NO_TEXT_LAYER_OR_EXTRACTION_FAILED")
        self.assertIsNone(result["extracted_text_sha256"])
        self.assertFalse(result["ocr_performed"])

    def test_empty_password_only_unlocks_public_empty_password_pdf(self):
        record = make_record(1)
        pdf_bytes = make_blank_pdf(user_password="")
        result = inspect_pdf_bytes(record, pdf_bytes)

        self.assertEqual(result["raw_pdf_sha256"], hashlib.sha256(pdf_bytes).hexdigest())
        self.assertTrue(result["was_encrypted_on_open"])
        self.assertEqual(result["empty_password_attempt"], "ACCEPTED")
        self.assertEqual(result["pdf_status"], "PDF_UNLOCKED_WITH_EMPTY_PASSWORD")
        self.assertEqual(result["text_extraction_status"], "NO_TEXT_LAYER_OR_EXTRACTION_FAILED")
        self.assertFalse(result["ocr_performed"])

    def test_nonempty_pdf_password_is_not_guessed_or_bypassed(self):
        record = make_record(1)
        pdf_bytes = make_blank_pdf(user_password="not-empty")
        result = inspect_pdf_bytes(record, pdf_bytes)

        self.assertTrue(result["was_encrypted_on_open"])
        self.assertEqual(
            result["empty_password_attempt"],
            "REJECTED_NO_OTHER_PASSWORDS_ATTEMPTED",
        )
        self.assertEqual(result["pdf_status"], "ENCRYPTED_PDF_EMPTY_PASSWORD_REJECTED")
        self.assertIsNone(result["extracted_text_sha256"])
        self.assertFalse(result["ocr_performed"])

    def test_page_quality_diagnostics_flag_empty_and_corrupted_pages_without_text(self):
        empty = summarize_page_text(1, "")
        corrupted = summarize_page_text(2, "abc\ufffd\x01")
        clean = summarize_page_text(3, "Esta é uma página com texto legível e suficiente para análise, incluindo uma frase adicional para ultrapassar o limite mínimo de caracteres.")

        self.assertEqual(empty["page_number"], 1)
        self.assertIn("LOW_OR_EMPTY_TEXT", empty["suspicious_flags"])
        self.assertIn("UNICODE_REPLACEMENT_CHARACTERS", corrupted["suspicious_flags"])
        self.assertIn("UNEXPECTED_CONTROL_CHARACTERS", corrupted["suspicious_flags"])
        self.assertEqual(clean["suspicious_flags"], [])
        self.assertNotIn("text", clean)
        self.assertNotIn("content", clean)

    def test_partial_download_failure_keeps_all_permissions_false(self):
        records = [make_record(i) for i in range(4)]
        manifest = {
            "research_update_bbm_2026_12_24": {
                "candidates": records
            }
        }
        with tempfile.TemporaryDirectory() as temp:
            manifest_path = Path(temp) / "manifest.json"
            manifest_path.write_text(json.dumps(manifest), encoding="utf-8")
            with patch(
                "scripts.auditar_candidatos_bbm_pdf.download_pdf",
                side_effect=[make_blank_pdf(), RuntimeError("network unavailable"),
                             make_blank_pdf(), make_blank_pdf()],
            ):
                report = audit(manifest_path)

        self.assertEqual(report["status"], "PARTIAL_SOURCE_DOWNLOAD_OR_PARSE_FAILURE")
        self.assertEqual(report["records_expected"], 4)
        self.assertEqual(report["records_audited"], 3)
        self.assertEqual(len(report["failures"]), 1)
        self.assertFalse(report["permissions"]["training_permission"])
        self.assertFalse(report["permissions"]["commercial_use_permission"])
        self.assertFalse(report["permissions"]["checkpoint_distribution_permission"])
        self.assertFalse(report["side_effects"]["corpus_imported"])
        self.assertFalse(report["side_effects"]["checkpoint_modified"])


if __name__ == "__main__":
    unittest.main()
