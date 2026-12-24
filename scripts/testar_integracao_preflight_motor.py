from __future__ import annotations

import unittest
from pathlib import Path


class MotorStrictPreflightIntegrationTests(unittest.TestCase):
    def test_rights_audit_runs_before_any_bpe_tokenizer_training(self):
        motor_path = Path(__file__).resolve().parents[1] / "motor_generativo.py"
        source = motor_path.read_text(encoding="utf-8")

        rights_call = source.index(
            "audit_source_rights_before_tokenizer(data_root,source_manifest_path)"
        )
        rights_block = source.index('if source_rights_report["status"]!="passed":')
        tokenizer_train = source.index("ByteBPETokenizer.train(")
        optimizer_create = source.index("torch.optim.AdamW(")

        self.assertLess(rights_call, rights_block)
        self.assertLess(rights_block, tokenizer_train)
        self.assertLess(tokenizer_train, optimizer_create)
        self.assertIn("preflight-source-rights.json", source)
        self.assertIn("source_rights_report[\"status\"]!=\"passed\"", source)
        strict_call = source.index("audit_preflight(")
        strict_block = source.index('if strict_preflight["status"] != "passed":')
        optimizer_create = source.index("torch.optim.AdamW(")
        self.assertLess(strict_call, strict_block)
        self.assertLess(strict_block, optimizer_create)
        self.assertIn("preflight-token-budget.json", source)
        self.assertIn("preflight-strict-pretraining.json", source)


if __name__ == "__main__":
    unittest.main()
