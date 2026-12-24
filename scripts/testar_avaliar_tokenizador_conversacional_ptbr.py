#!/usr/bin/env python3
from __future__ import annotations

import json
import tempfile
import unittest
from pathlib import Path

from tokenizador_bpe import ByteBPETokenizer
from scripts.avaliar_tokenizador_conversacional_ptbr import audit_tokenizer_holdout


class TestAuditarTokenizerConversacionalPtbr(unittest.TestCase):
    def test_audits_holdout_without_training_or_modifying_tokenizer(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            tokenizer = ByteBPETokenizer.train(
                ["ação coração inteligência português brasileiro " * 20],
                vocab_size=320,
            )
            tokenizer_path = root / "tokenizer.json"
            tokenizer.save(tokenizer_path)
            before = tokenizer_path.read_bytes()
            data_path = root / "holdout.jsonl"
            data_path.write_text(
                json.dumps({
                    "messages": [
                        {"role": "user", "content": "Ação, coração e programação! R$ 1.234,56; π≈3,14; 🧠👩🏽‍💻🇧🇷 → ∑."},
                        {"role": "assistant", "content": "Português brasileiro é importante. Cafe\u0301."},
                    ]
                }, ensure_ascii=False) + "\n",
                encoding="utf-8",
            )
            report = audit_tokenizer_holdout(tokenizer_path, data_path, "validation")
            self.assertEqual(report["status"], "tokenizer_holdout_audited")
            self.assertEqual(report["conversations"], 1)
            self.assertEqual(report["messages"], 2)
            self.assertTrue(report["round_trip_passed"])
            self.assertEqual(report["round_trip_failures"], 0)
            self.assertFalse(report["used_for_training"])
            self.assertFalse(report["tokenizer_modified"])
            self.assertGreater(report["accented_words"], 0)
            profile = report["unicode_character_profile"]["classes"]
            self.assertGreater(profile["letters"]["codepoints"], 0)
            self.assertGreater(profile["combining_marks"]["codepoints"], 0)
            self.assertGreater(profile["numbers"]["codepoints"], 0)
            self.assertGreater(profile["punctuation"]["codepoints"], 0)
            self.assertGreater(profile["symbols"]["codepoints"], 0)
            self.assertGreater(profile["symbols"]["standalone_token_pieces"], 0)
            self.assertEqual(tokenizer_path.read_bytes(), before)


if __name__ == "__main__":
    unittest.main()
