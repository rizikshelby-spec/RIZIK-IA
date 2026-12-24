import unittest

from avaliacao.quality_gate import normalize_lines, score_response


class QualityGateNormalizationTests(unittest.TestCase):
    def test_tabs_and_windows_newlines_are_normalized_without_removing_t(self):
        source = (
            "function" + "\t" + "somar(a, b) {" + "\r\n"
            + "  return a + b;" + "\r\n"
            + "}" + "\r"
            + "console.assert(somar(2, 3) === 5);"
        )
        expected = (
            "function somar(a, b) {" + "\n"
            + " return a + b;" + "\n"
            + "}" + "\n"
            + "console.assert(somar(2, 3) === 5);"
        )
        self.assertEqual(normalize_lines(source), expected)
        self.assertIn("function", normalize_lines(source))
        self.assertIn("return", normalize_lines(source))
        self.assertIn("assert", normalize_lines(source))

    def test_code_patterns_match_after_whitespace_normalization(self):
        response = (
            "function somar(a, b) {" + "\n"
            + "  return a + b;" + "\n"
            + "}" + "\n"
            + "console.assert(somar(2, 3) === 5);"
        )
        rules = {
            "patterns": [
                r"function\s+somar\s*\(",
                r"\breturn\b",
                r"console\.assert",
            ]
        }
        result = score_response(response, rules)
        self.assertTrue(result["passed"])
        self.assertEqual(result["checks_passed"], 3)
        self.assertEqual(result["checks_total"], 3)


if __name__ == "__main__":
    unittest.main()
