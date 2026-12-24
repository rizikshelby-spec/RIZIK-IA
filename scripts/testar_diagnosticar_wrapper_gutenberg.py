import unittest
from scripts.diagnosticar_wrapper_gutenberg import find_wrapper_hits, build_report

class WrapperDiagnosticTests(unittest.TestCase):
    def test_finds_only_lines_with_wrapper_terms_and_caps_preview(self):
        body="linha normal\nProject Gutenberg notice\n" + ("x"*200+" www.gutenberg.org\n")
        hits=find_wrapper_hits(body)
        self.assertEqual(len(hits),2)
        self.assertEqual(hits[0]["line_number"],2)
        self.assertLessEqual(len(hits[0]["preview"]),120)
        self.assertEqual(hits[1]["line_number"],3)
        self.assertIn("www.gutenberg.org",hits[1]["matched_terms"])

    def test_report_never_claims_authorization(self):
        report=build_report([{"source_id":"PG-1","wrapper_hits":[],"wrapper_hit_count":0}])
        self.assertEqual(report["status"],"diagnostic_only_wrapper_occurrences_located")
        self.assertFalse(report["side_effects"]["corpus_imported"])
        self.assertFalse(report["side_effects"]["training_started"])
        self.assertFalse(report["side_effects"]["checkpoint_modified"])

if __name__=="__main__":
    unittest.main()
