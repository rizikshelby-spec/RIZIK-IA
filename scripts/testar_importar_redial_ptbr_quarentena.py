import json
import tempfile
import unittest

from scripts.importar_redial_ptbr_quarentena import build_record


def make_row():
    return {
        "conversationId": "dialogue-001",
        "initiatorWorkerId": "private-worker-a",
        "respondentWorkerId": "private-worker-b",
        "messages": [
            {"senderWorkerId": "private-worker-a", "text": "Hi, what film should I watch?"},
            {"senderWorkerId": "private-worker-b", "text": "What genres do you enjoy?"},
        ],
        "messages_translated": [
            {"senderWorkerId": "private-worker-a", "text": "Oi, que filme devo assistir?"},
            {"senderWorkerId": "private-worker-b", "text": "De quais gêneros você gosta?"},
        ],
    }


class ReDialQuarantineTests(unittest.TestCase):
    def test_preserves_original_and_translation_without_worker_ids(self):
        record, reason = build_record(make_row(), "train")
        self.assertIsNone(reason)
        self.assertEqual(record["messages_original"][0]["role"], "user")
        self.assertEqual(record["messages_ptbr"][1]["role"], "assistant")
        self.assertTrue(record["review_status"].startswith("quarantine_"))
        self.assertFalse(record["training_permission"])
        self.assertFalse(record["commercial_use_allowed"])
        encoded = json.dumps(record, ensure_ascii=False)
        self.assertNotIn("private-worker-a", encoded)
        self.assertNotIn("private-worker-b", encoded)
        self.assertIn("Hi, what film", encoded)
        self.assertIn("Oi, que filme", encoded)

    def test_rejects_speaker_misalignment_between_original_and_translation(self):
        row = make_row()
        row["messages_translated"][0]["senderWorkerId"] = "private-worker-b"
        row["messages_translated"][1]["senderWorkerId"] = "private-worker-a"
        record, reason = build_record(row, "train")
        self.assertIsNone(record)
        self.assertEqual(reason, "translation_speaker_alignment_mismatch")

    def test_merges_adjacent_messages_from_the_same_human_speaker(self):
        row = make_row()
        row["messages"].insert(
            1,
            {"senderWorkerId": "private-worker-a", "text": "I like science fiction."},
        )
        row["messages_translated"].insert(
            1,
            {"senderWorkerId": "private-worker-a", "text": "Gosto de ficção científica."},
        )
        record, reason = build_record(row, "train")
        self.assertIsNone(reason)
        self.assertEqual(len(record["messages_original"]), 2)
        self.assertEqual(len(record["messages_ptbr"]), 2)
        self.assertIn("I like science fiction.", record["messages_original"][0]["content"])
        self.assertIn("Gosto de ficção científica.", record["messages_ptbr"][0]["content"])

    def test_preserves_dialogues_that_start_or_end_with_either_participant(self):
        row = make_row()
        row["messages"] = [
            {"senderWorkerId": "private-worker-b", "text": "Olá!"},
            {"senderWorkerId": "private-worker-a", "text": "Oi!"},
            {"senderWorkerId": "private-worker-b", "text": "Recomendo um filme de ficção científica."},
            {"senderWorkerId": "private-worker-a", "text": "Obrigado pela sugestão."},
        ]
        row["messages_translated"] = [
            {"senderWorkerId": "private-worker-b", "text": "Olá!"},
            {"senderWorkerId": "private-worker-a", "text": "Oi!"},
            {"senderWorkerId": "private-worker-b", "text": "Recomendo um filme de ficção científica."},
            {"senderWorkerId": "private-worker-a", "text": "Obrigado pela sugestão."},
        ]
        record, reason = build_record(row, "train")
        self.assertIsNone(reason)
        self.assertEqual(record["messages_ptbr"][0]["role"], "assistant")
        self.assertEqual(record["messages_ptbr"][-1]["role"], "user")

    def test_rejects_missing_or_non_alternating_turns(self):
        row = make_row()
        row["messages"] = row["messages"][:1]
        row["messages_translated"] = row["messages_translated"][:1]
        record, reason = build_record(row, "train")
        self.assertIsNone(record)
        self.assertEqual(reason, "missing_one_participant_or_unmerged_turns")

    def test_rejects_contact_data_before_export(self):
        row = make_row()
        row["messages_translated"][0]["text"] = "Meu e-mail é pessoa@example.com."
        record, reason = build_record(row, "train")
        self.assertIsNone(record)
        self.assertEqual(reason, "possible_pii:email")

    def test_rejects_unknown_participant_in_message(self):
        row = make_row()
        row["messages"][1]["senderWorkerId"] = "unknown-worker"
        record, reason = build_record(row, "train")
        self.assertIsNone(record)
        self.assertEqual(reason, "invalid_or_incomplete_turns")


if __name__ == "__main__":
    unittest.main()
