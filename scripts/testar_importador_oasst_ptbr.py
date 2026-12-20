import unittest

from scripts.importar_oasst_ptbr import (
    SOURCE_ID,
    build_conversations,
    make_source_manifest,
    rejection_reason,
    DATASET_FILE,
    DATASET_REVISION,
    DATASET_SHA256,
    _label_values,
)


def message(message_id, parent_id, role, text, **changes):
    row = {
        "message_id": message_id,
        "parent_id": parent_id,
        "message_tree_id": "tree-a",
        "role": role,
        "text": text,
        "lang": "pt-BR",
        "review_result": True,
        "deleted": False,
        "synthetic": False,
        "tree_state": "ready_for_export",
        "labels": {"name": [], "value": [], "count": []},
        "detoxify": {},
    }
    row.update(changes)
    return row


class OASSTImportTests(unittest.TestCase):
    def test_only_reviewed_non_synthetic_ptbr_messages_are_eligible(self):
        good = message("m1", None, "prompter", "Oi, preciso de ajuda.")
        self.assertIsNone(rejection_reason(good))
        self.assertEqual(
            rejection_reason(message("m2", None, "prompter", "Hello", lang="en")),
            "wrong_language",
        )
        self.assertEqual(
            rejection_reason(message("m3", None, "prompter", "Texto", synthetic=True)),
            "synthetic_or_unknown",
        )
        self.assertEqual(
            rejection_reason(message("m4", None, "prompter", "Texto", review_result=False)),
            "review_not_positive",
        )
        self.assertEqual(
            rejection_reason(message("m5", None, "prompter", "Texto", deleted=True)),
            "deleted_or_unknown",
        )

    def test_reconstructs_multiturn_paths_without_combining_branches(self):
        rows = [
            message("u1", None, "prompter", "Oi, preciso de ajuda."),
            message("a1", "u1", "assistant", "Claro. O que aconteceu?"),
            message("u2", "a1", "prompter", "Meu aplicativo não abre."),
            message("a2", "u2", "assistant", "Vamos verificar a mensagem de erro."),
            message("a1b", "u1", "assistant", "Posso ajudar. Qual é o problema?"),
        ]
        rejected = {}
        conversations = build_conversations(rows, rejected)
        self.assertEqual(len(conversations), 2)
        by_leaf = {
            row["source_record_ids"][-1]: row
            for row in conversations
        }
        self.assertEqual(
            [item["role"] for item in by_leaf["a2"]["messages"]],
            ["user", "assistant", "user", "assistant"],
        )
        self.assertEqual(
            [item["role"] for item in by_leaf["a1b"]["messages"]],
            ["user", "assistant"],
        )
        self.assertEqual(by_leaf["a2"]["source_id"], SOURCE_ID)
        self.assertEqual(
            by_leaf["a2"]["families"]["origin"],
            by_leaf["a1b"]["families"]["origin"],
            "ramos da mesma árvore precisam permanecer no mesmo grupo de split",
        )
        self.assertNotIn("user_id", by_leaf["a2"])

    def test_invalid_assistant_node_cuts_the_branch_instead_of_leaking(self):
        rows = [
            message("u1", None, "prompter", "Oi."),
            message("a1", "u1", "assistant", "Resposta sintética.", synthetic=True),
            message("u2", "a1", "prompter", "Pergunta seguinte."),
            message("a2", "u2", "assistant", "Resposta final."),
        ]
        self.assertEqual(build_conversations(rows), [])

    def test_moderation_flags_reject_high_risk_rows(self):
        row = message(
            "m1",
            None,
            "prompter",
            "Texto com risco.",
            labels={
                "name": ["pii", "quality"],
                "value": [0.75, 0.90],
                "count": [3, 3],
            },
        )
        self.assertEqual(rejection_reason(row), "moderation_label_risk")
        detox = message("m2", None, "prompter", "Outro texto.", detoxify={"threat": 0.85})
        self.assertEqual(rejection_reason(detox), "high_detoxify_risk")

    def test_parses_native_jsonl_moderation_labels(self):
        labels = {
            "spam": {"value": 0.0, "count": 3},
            "pii": {"value": 0.75, "count": 3},
            "quality": {"value": 0.90, "count": 3},
        }
        parsed = _label_values(labels)
        self.assertEqual(parsed["spam"], 0.0)
        self.assertEqual(parsed["pii"], 0.75)
        self.assertEqual(parsed["quality"], 0.90)

    def test_zero_count_label_is_not_treated_as_reviewed_signal(self):
        self.assertEqual(
            _label_values({"pii": {"value": 1.0, "count": 0}}),
            {},
        )

    def test_download_is_pinned_to_complete_ready_tree_export(self):
        self.assertEqual(DATASET_FILE, "2023-04-12_oasst_ready.messages.jsonl.gz")
        self.assertRegex(DATASET_REVISION, r"^[a-f0-9]{40}$")
        self.assertEqual(len(DATASET_SHA256), 64)

    def test_source_manifest_never_self_approves_training(self):
        manifest = make_source_manifest()
        source = manifest["sources"][0]
        self.assertEqual(source["license"], "Apache-2.0")
        self.assertFalse(source["training_permission"])
        self.assertFalse(source["commercial_use_allowed"])
        self.assertFalse(source["legal_reviewed"])
        self.assertIn("fdf72ae0827c1cda404aff25b6603abec9e3399b", source["permission_reference"])


if __name__ == "__main__":
    unittest.main()
