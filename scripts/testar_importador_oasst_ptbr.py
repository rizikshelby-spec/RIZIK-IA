import json
import unittest
from collections import Counter

from scripts.importar_oasst_ptbr import (
    SOURCE_ID,
    build_author_clusters_by_tree,
    complete_authorship_map_for_reconstruction,
    build_conversations,
    retain_only_selected_assistant_targets,
    make_source_manifest,
    summarize_assistant_authorship,
    rejection_reason,
    DATASETS,
    _label_values,
    build_preference_pairs,
)


def message(message_id, parent_id, role, text, **changes):
    row = {
        "message_id": message_id,
        "parent_id": parent_id,
        "user_id": changes.pop("user_id", f"author-{message_id}"),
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

    def test_unselected_reconstruction_paths_are_removed_before_candidate_export(self):
        conversations = [
            {
                "messages": [
                    {"role": "user", "content": "Pergunta selecionada."},
                    {"role": "assistant", "content": "Resposta selecionada."},
                ],
                "source_record_ids": ["oasst1:u1", "oasst1:a1"],
            },
            {
                "messages": [
                    {"role": "user", "content": "Pergunta de ramo não selecionado."},
                    {"role": "assistant", "content": "Resposta de ramo não selecionado."},
                ],
                "source_record_ids": ["oasst1:u2", "oasst1:a2"],
            },
        ]
        rejected = Counter()
        kept = retain_only_selected_assistant_targets(
            conversations,
            "oasst1",
            {"a1"},
            rejected,
        )
        self.assertEqual(len(kept), 1)
        self.assertEqual(kept[0]["source_record_ids"][-1], "oasst1:a1")
        self.assertEqual(rejected["assistant_target_not_selected_after_global_dedupe"], 1)

    def test_preference_pairs_use_only_human_ranked_sibling_answers(self):
        rows = [
            message("u1", None, "prompter", "Explique a fotossíntese."),
            message(
                "a1", "u1", "assistant", "Resposta avaliada como inferior.",
                rank=1
            ),
            message(
                "a0", "u1", "assistant", "Resposta humana preferida.",
                rank=0
            ),
        ]
        redactions = Counter()
        pairs = build_preference_pairs(rows, DATASETS[0], redactions)
        self.assertEqual(len(pairs), 1)
        pair = pairs[0]
        self.assertEqual(pair["prompt"], "Explique a fotossíntese.")
        self.assertEqual(pair["chosen"], "Resposta humana preferida.")
        self.assertEqual(pair["rejected"], "Resposta avaliada como inferior.")
        self.assertEqual(pair["preference_signal"], "human_rank")
        self.assertEqual(pair["source_record_ids"], ["oasst1:u1", "oasst1:a0", "oasst1:a1"])
        self.assertEqual(pair["families"]["origin"], "openassistant:oasst1:tree:tree-a")
        self.assertIn("author-cluster:", pair["families"]["authorship"])
        self.assertNotIn("user_id", json.dumps(pair))

    def test_preference_authorship_uses_chosen_target_not_rejected_alternative(self):
        rows = [
            message(
                "u1", None, "prompter", "Pergunta de preferência.",
                message_tree_id="tree-prompt", user_id="prompt-author"
            ),
            message(
                "a0", "u1", "assistant", "Resposta escolhida.",
                message_tree_id="tree-chosen", user_id="chosen-author", rank=0
            ),
            message(
                "a1", "u1", "assistant", "Resposta rejeitada.",
                message_tree_id="tree-rejected", user_id="rejected-author", rank=1
            ),
        ]
        authorship = {
            ("oasst1", "tree-chosen"): "openassistant:assistant-author-cluster:chosen",
            ("oasst1", "tree-rejected"): "openassistant:unselected-tree:rejected",
        }
        pairs = build_preference_pairs(rows, DATASETS[0], authorship_by_tree=authorship)
        self.assertEqual(len(pairs), 1)
        self.assertEqual(
            pairs[0]["families"]["authorship"],
            "openassistant:assistant-author-cluster:chosen",
        )
        self.assertNotIn("rejected-author", json.dumps(pairs))
        self.assertNotIn("chosen-author", json.dumps(pairs))
        self.assertNotIn("user_id", json.dumps(pairs))

    def test_preference_pairs_fallback_to_aggregated_human_quality(self):
        rows = [
            message("u1", None, "prompter", "Explique uma equação."),
            message(
                "a1", "u1", "assistant", "Resposta menos avaliada.",
                labels={"quality": {"value": 0.25, "count": 3}}
            ),
            message(
                "a2", "u1", "assistant", "Resposta mais avaliada.",
                labels={"quality": {"value": 0.95, "count": 3}}
            ),
        ]
        pairs = build_preference_pairs(rows, DATASETS[1])
        self.assertEqual(len(pairs), 1)
        self.assertEqual(pairs[0]["preference_signal"], "human_quality")
        self.assertEqual(pairs[0]["chosen"], "Resposta mais avaliada.")
        self.assertEqual(pairs[0]["rejected"], "Resposta menos avaliada.")
        self.assertTrue(pairs[0]["source_id"].endswith("OASST2-PTBR"))

    def test_preference_pair_rejects_unreviewed_or_synthetic_alternative(self):
        rows = [
            message("u1", None, "prompter", "Pergunta válida."),
            message("a0", "u1", "assistant", "Resposta preferida.", rank=0),
            message("a1", "u1", "assistant", "Resposta sintética.", rank=1, synthetic=True),
        ]
        self.assertEqual(build_preference_pairs(rows), [])

    def test_preference_pairs_redact_contacts_in_prompt_and_both_answers(self):
        rows = [
            message("u1", None, "prompter", "Fale com pessoa@example.com sobre o assunto."),
            message("a0", "u1", "assistant", "Ligue para (11) 98765-4321.", rank=0),
            message("a1", "u1", "assistant", "CPF 123.456.789-00.", rank=1),
        ]
        redactions = Counter()
        pairs = build_preference_pairs(rows, redactions=redactions)
        self.assertEqual(len(pairs), 1)
        pair = pairs[0]
        self.assertNotIn("pessoa@example.com", pair["prompt"])
        self.assertNotIn("98765-4321", pair["chosen"])
        self.assertNotIn("123.456.789-00", pair["rejected"])
        self.assertEqual(redactions["email"], 1)
        self.assertEqual(redactions["telefone"], 1)
        self.assertEqual(redactions["cpf"], 1)

    def test_equal_preference_signals_do_not_create_arbitrary_pair(self):
        rows = [
            message("u1", None, "prompter", "Pergunta sem vencedor."),
            message("a0", "u1", "assistant", "Alternativa 1.", rank=0),
            message("a1", "u1", "assistant", "Alternativa 2.", rank=0),
        ]
        self.assertEqual(build_preference_pairs(rows), [])

    def test_missing_author_identity_is_rejected_for_authorship_isolation(self):
        for missing in ("", None):
            row = message("m1", None, "prompter", "Oi")
            row["user_id"] = missing
            with self.subTest(user_id=missing):
                self.assertEqual(rejection_reason(row), "missing_user_id")

    def test_authorship_diagnostics_can_be_read_per_revision_without_exporting_ids(self):
        oasst1 = [
            message("a1", "u1", "assistant", "Resposta um.", message_tree_id="tree-a", user_id="shared-author"),
            message("a2", "u2", "assistant", "Resposta dois.", message_tree_id="tree-b", user_id="shared-author"),
            message("a3", "u3", "assistant", "Resposta três.", message_tree_id="tree-c", user_id="author-one"),
        ]
        oasst2 = [
            message("b1", "v1", "assistant", "Resposta quatro.", message_tree_id="tree-d", user_id="shared-author"),
            message("b2", "v2", "assistant", "Resposta cinco.", message_tree_id="tree-e", user_id="author-two"),
        ]
        first = summarize_assistant_authorship([(DATASETS[0], oasst1)])
        second = summarize_assistant_authorship([(DATASETS[1], oasst2)])
        self.assertEqual(first["assistant_target_authorship_tree_count"], 3)
        self.assertEqual(first["assistant_target_author_count"], 2)
        self.assertEqual(second["assistant_target_authorship_tree_count"], 2)
        self.assertEqual(second["assistant_target_author_count"], 2)
        self.assertIn("component_tree_count_distribution", first["high_frequency_author_exclusion_sensitivity"]["1"])
        self.assertIn("largest_10_components_by_assistant_targets", first["high_frequency_author_exclusion_sensitivity"]["1"])
        rendered = json.dumps({"first": first, "second": second})
        self.assertNotIn("shared-author", rendered)
        self.assertNotIn("author-one", rendered)
        self.assertNotIn("author-two", rendered)
        self.assertFalse(first["raw_user_ids_exported"])
        self.assertFalse(second["raw_user_ids_exported"])

    def test_authorship_split_tracks_assistant_targets_not_shared_prompt_authors(self):
        rows = [
            message("u1", None, "prompter", "Pergunta da árvore A.", message_tree_id="tree-a", user_id="shared-prompt-author"),
            message("a1", "u1", "assistant", "Resposta da árvore A.", message_tree_id="tree-a", user_id="assistant-author-a"),
            message("u2", None, "prompter", "Pergunta da árvore B.", message_tree_id="tree-b", user_id="shared-prompt-author"),
            message("a2", "u2", "assistant", "Resposta da árvore B.", message_tree_id="tree-b", user_id="assistant-author-b"),
            message("u3", None, "prompter", "Outra pergunta da árvore C.", message_tree_id="tree-c", user_id="another-prompt-author"),
            message("a3", "u3", "assistant", "Outra resposta da árvore C.", message_tree_id="tree-c", user_id="assistant-author-a"),
        ]
        conversations = build_conversations(rows)
        self.assertEqual(len(conversations), 3)
        by_origin = {row["families"]["origin"].rsplit(":", 1)[-1]: row for row in conversations}
        left = by_origin["tree-a"]
        right = by_origin["tree-b"]
        third = by_origin["tree-c"]
        self.assertNotEqual(
            left["families"]["authorship"],
            right["families"]["authorship"],
            "o mesmo autor de prompt em árvores diferentes não deve unir respostas de autores diferentes",
        )
        self.assertEqual(
            left["families"]["authorship"],
            third["families"]["authorship"],
            "o mesmo autor de respostas assistant deve ficar no mesmo split",
        )
        self.assertNotIn("shared-prompt-author", json.dumps(conversations))
        self.assertNotIn("assistant-author-a", json.dumps(conversations))
        self.assertNotIn("user_id", json.dumps(conversations))
        self.assertIn("assistant-author-cluster:", left["families"]["authorship"])

    def test_author_cluster_links_assistant_target_author_across_both_oasst_revisions(self):
        oasst1=[
            message("u1",None,"prompter","Pergunta de uma revisão.",message_tree_id="tree-one",user_id="prompt-one"),
            message("a1", "u1", "assistant", "Resposta da primeira revisão.", message_tree_id="tree-one", user_id="same-assistant"),
        ]
        oasst2=[
            message("u2",None,"prompter","Pergunta da outra revisão.",message_tree_id="tree-two",user_id="prompt-two"),
            message("a2", "u2", "assistant", "Resposta da outra revisão.", message_tree_id="tree-two", user_id="same-assistant"),
        ]
        clusters=build_author_clusters_by_tree([
            (DATASETS[0],oasst1),
            (DATASETS[1],oasst2)
        ])
        self.assertEqual(
            clusters[("oasst1","tree-one")],
            clusters[("oasst2","tree-two")]
        )
        self.assertNotIn("same-person",json.dumps(list(clusters.values())))


    def test_author_contribution_diagnostics_are_aggregated_and_do_not_export_ids(self):
        dataset = DATASETS[0]
        rows = [
            message("a1", "u1", "assistant", "Resposta um.", message_tree_id="tree-a", user_id="author-alpha"),
            message("a2", "u2", "assistant", "Resposta dois.", message_tree_id="tree-a", user_id="author-beta"),
            message("a3", "u3", "assistant", "Resposta três.", message_tree_id="tree-b", user_id="author-alpha"),
            message("a4", "u4", "assistant", "Resposta quatro.", message_tree_id="tree-c", user_id="author-gamma"),
            message("p1", None, "prompter", "Pergunta de contexto.", message_tree_id="tree-d", user_id="prompt-only"),
        ]
        report = summarize_assistant_authorship([(dataset, rows)])
        self.assertEqual(report["assistant_target_author_count"], 3)
        self.assertEqual(report["eligible_assistant_message_count"], 4)
        self.assertEqual(report["assistant_target_authorship_tree_count"], 3)
        self.assertEqual(report["author_tree_count_distribution"], {"1": 2, "2-5": 1})
        self.assertEqual(report["top_10_contributor_tree_counts_ranked"], [2, 1, 1])
        sensitivity = report["high_frequency_author_exclusion_sensitivity"]["1"]
        self.assertEqual(sensitivity["authors_excluded"], 1)
        self.assertEqual(sensitivity["trees_with_remaining_assistant_targets"], 2)
        self.assertEqual(sensitivity["independent_author_components"], 2)
        cap_two = report["per_author_tree_cap_sensitivity"]["2"]
        self.assertEqual(cap_two["component_tree_count_distribution"], {1: 1, 2: 1})
        self.assertEqual(cap_two["largest_10_components_by_trees"], [2, 1])
        self.assertEqual(cap_two["largest_10_components_by_assistant_targets"], [3, 1])
        rendered = json.dumps(report)
        for raw_id in ("author-alpha", "author-beta", "author-gamma", "prompt-only"):
            self.assertNotIn(raw_id, rendered)
        self.assertFalse(report["raw_user_ids_exported"])
        cap_sensitivity = report["per_author_tree_cap_sensitivity"]
        self.assertEqual(set(cap_sensitivity), {"2", "3", "5", "10", "20"})
        for cap_text, summary in cap_sensitivity.items():
            self.assertEqual(summary["status"], "diagnostic_only_requires_human_review")
            self.assertLessEqual(
                summary["maximum_observed_trees_per_author"],
                int(cap_text),
            )
            self.assertLessEqual(summary["retained_assistant_target_messages"], 4)
            self.assertGreaterEqual(summary["retained_assistant_target_share"], 0.0)
        self.assertEqual(
            report["per_author_tree_cap_selection_policy"],
            "deterministic_hash_ordered_whole_tree_greedy_cap_diagnostic_only_not_applied",
        )


    def test_authorship_clusters_include_only_selected_assistant_targets(self):
        rows = [
            message("chosen-a", "u1", "assistant", "Resposta escolhida A.", message_tree_id="tree-a", user_id="author-shared"),
            message("rejected-a", "u2", "assistant", "Alternativa rejeitada A.", message_tree_id="tree-a", user_id="author-noise"),
            message("chosen-b", "u3", "assistant", "Resposta escolhida B.", message_tree_id="tree-b", user_id="author-shared"),
            message("rejected-c", "u4", "assistant", "Alternativa rejeitada C.", message_tree_id="tree-c", user_id="author-noise"),
        ]
        selected = {"oasst1": {"chosen-a", "chosen-b"}}
        clusters = build_author_clusters_by_tree([(DATASETS[0], rows)], selected)
        self.assertEqual(set(clusters), {("oasst1", "tree-a"), ("oasst1", "tree-b")})
        self.assertEqual(clusters[("oasst1", "tree-a")], clusters[("oasst1", "tree-b")])
        summary = summarize_assistant_authorship([(DATASETS[0], rows)], selected)
        self.assertEqual(summary["assistant_target_author_count"], 1)
        self.assertEqual(summary["eligible_assistant_message_count"], 2)
        self.assertEqual(summary["assistant_target_authorship_tree_count"], 2)
        self.assertNotIn("author-shared", json.dumps(summary))
        self.assertNotIn("author-noise", json.dumps(summary))

    def test_unselected_duplicate_trees_get_only_isolated_reconstruction_labels(self):
        rows = [
            message("chosen-a", "u1", "assistant", "Resposta escolhida.", message_tree_id="tree-a", user_id="selected-author"),
            message("duplicate-b", "u2", "assistant", "Resposta de caminho duplicado.", message_tree_id="tree-b", user_id="duplicate-author"),
        ]
        selected = {("oasst1", "tree-a"): "openassistant:assistant-author-cluster:approved"}
        completed = complete_authorship_map_for_reconstruction(
            [(DATASETS[0], rows)], selected
        )
        self.assertEqual(
            completed[("oasst1", "tree-a")],
            selected[("oasst1", "tree-a")]
        )
        self.assertIn(("oasst1", "tree-b"), completed)
        self.assertNotEqual(
            completed[("oasst1", "tree-a")],
            completed[("oasst1", "tree-b")]
        )
        self.assertNotIn("tree-b", completed[("oasst1", "tree-b")])
        self.assertTrue(all("duplicate-author" not in value for value in completed.values()))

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

    def test_reconstruction_without_selected_leaf_cluster_uses_isolated_fallback(self):
        rows = [
            message(
                "u-root", None, "prompter", "Pergunta recuperada.",
                message_tree_id="tree-root", user_id="prompt-author"
            ),
            message(
                "a-leaf", "u-root", "assistant", "Resposta recuperada.",
                message_tree_id="tree-leaf", user_id="assistant-author"
            ),
        ]
        diagnostics = Counter()
        conversations = build_conversations(
            rows,
            dataset=DATASETS[0],
            diagnostics=diagnostics,
            authorship_by_tree={("oasst1", "other-tree"): "openassistant:assistant-author-cluster:other"},
        )
        self.assertEqual(len(conversations), 1)
        family = conversations[0]["families"]["authorship"]
        self.assertTrue(family.startswith("openassistant:unselected-tree:"))
        self.assertNotIn("assistant-author", family)
        self.assertNotIn("tree-leaf", family)
        self.assertEqual(diagnostics["unselected_tree_authorship_fallback"], 1)
        self.assertNotIn("user_id", json.dumps(conversations))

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
            [item["role"] for item in by_leaf["oasst1:a2"]["messages"]],
            ["user", "assistant", "user", "assistant"],
        )
        self.assertEqual(
            [item["role"] for item in by_leaf["oasst1:a1b"]["messages"]],
            ["user", "assistant"],
        )
        self.assertEqual(by_leaf["oasst1:a2"]["source_id"], SOURCE_ID)
        self.assertEqual(
            by_leaf["oasst1:a2"]["families"]["origin"],
            by_leaf["oasst1:a1b"]["families"]["origin"],
            "ramos da mesma árvore precisam permanecer no mesmo grupo de split",
        )
        self.assertNotIn("user_id", by_leaf["oasst1:a2"])

    def test_prefers_rank_zero_assistant_response_over_lower_ranked_siblings(self):
        rows = [
            message("u1", None, "prompter", "Explique um conceito."),
            message(
                "a1",
                "u1",
                "assistant",
                "Resposta longa, mas com rank inferior.",
                rank=1,
                labels={"quality": {"value": 0.99, "count": 4}},
            ),
            message(
                "a0",
                "u1",
                "assistant",
                "Resposta preferida pelo rank do OASST.",
                rank=0,
                labels={"quality": {"value": 0.40, "count": 4}},
            ),
        ]
        rejected = Counter()
        conversations = build_conversations(rows, rejected)
        self.assertEqual(len(conversations), 1)
        self.assertEqual(conversations[0]["source_record_ids"][-1], "oasst1:a0")
        self.assertEqual(
            conversations[0]["messages"][-1]["content"],
            "Resposta preferida pelo rank do OASST.",
        )
        self.assertEqual(rejected["lower_ranked_alternative_branch"], 1)

    def test_uses_highest_aggregated_quality_when_rank_is_missing(self):
        rows = [
            message("u1", None, "prompter", "Explique outro conceito."),
            message(
                "a1",
                "u1",
                "assistant",
                "Resposta de qualidade menor.",
                labels={"quality": {"value": 0.25, "count": 3}},
            ),
            message(
                "a2",
                "u1",
                "assistant",
                "Resposta com melhor avaliação agregada.",
                labels={"quality": {"value": 0.95, "count": 3}},
            ),
        ]
        rejected = Counter()
        conversations = build_conversations(rows, rejected)
        self.assertEqual(len(conversations), 1)
        self.assertEqual(conversations[0]["source_record_ids"][-1], "oasst1:a2")
        self.assertEqual(rejected["lower_quality_alternative_branch"], 1)

    def test_recovers_prompt_after_ineligible_ancestor_without_leaking_it(self):
        rows = [
            message("u1", None, "prompter", "Oi."),
            message("a1", "u1", "assistant", "Resposta sintética.", synthetic=True),
            message("u2", "a1", "prompter", "Pergunta seguinte."),
            message("a2", "u2", "assistant", "Resposta final."),
        ]
        diagnostics = Counter()
        conversations = build_conversations(rows, diagnostics=diagnostics)
        self.assertEqual(len(conversations), 1)
        self.assertEqual(
            conversations[0]["source_record_ids"],
            ["oasst1:u2", "oasst1:a2"],
        )
        self.assertEqual(
            [item["role"] for item in conversations[0]["messages"]],
            ["user", "assistant"],
        )
        self.assertEqual(conversations[0]["messages"][0]["content"], "Pergunta seguinte.")
        self.assertNotIn("Resposta sintética.", str(conversations[0]["messages"]))
        self.assertEqual(diagnostics["prompt_segments_after_filtered_parent"], 1)

    def test_recovers_portuguese_segment_after_non_portuguese_ancestor(self):
        rows = [
            message("en1", None, "assistant", "Previous answer in English.", lang="en"),
            message("u1", "en1", "prompter", "Explique fotossíntese."),
            message("a1", "u1", "assistant", "É o processo em que plantas usam luz."),
        ]
        conversations = build_conversations(rows)
        self.assertEqual(len(conversations), 1)
        self.assertEqual(
            conversations[0]["source_record_ids"],
            ["oasst1:u1", "oasst1:a1"],
        )
        self.assertNotIn("Previous answer in English.", str(conversations[0]["messages"]))

    def test_orphan_assistant_never_starts_a_conversation(self):
        rows = [
            message("a1", "filtered-parent", "assistant", "Resposta sem pergunta."),
        ]
        diagnostics = Counter()
        self.assertEqual(build_conversations(rows, diagnostics=diagnostics), [])
        self.assertEqual(diagnostics["eligible_assistant_messages_without_prompt_context"], 1)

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

    def test_native_jsonl_moderation_labels_block_pii(self):
        row = message(
            "m1",
            None,
            "prompter",
            "Texto com dado pessoal.",
            labels={"pii": {"value": 0.75, "count": 3}},
        )
        self.assertEqual(rejection_reason(row), "moderation_label_risk")

    def test_native_jsonl_fails_task_label_blocks_low_quality(self):
        row = message(
            "m2",
            None,
            "assistant",
            "Resposta insuficiente.",
            labels={"fails_task": {"value": 0.80, "count": 3}},
        )
        self.assertEqual(rejection_reason(row), "moderation_label_risk")

    def test_zero_count_label_is_not_treated_as_reviewed_signal(self):
        self.assertEqual(
            _label_values({"pii": {"value": 1.0, "count": 0}}),
            {},
        )

    def test_all_ready_exports_are_pinned_to_immutable_revisions_and_hashes(self):
        by_slug = {item["slug"]: item for item in DATASETS}
        self.assertEqual(
            by_slug["oasst1"]["file"],
            "2023-04-12_oasst_ready.messages.jsonl.gz",
        )
        self.assertRegex(by_slug["oasst1"]["revision"], r"^[a-f0-9]{40}$")
        self.assertRegex(by_slug["oasst2"]["revision"], r"^[a-f0-9]{40}$")
        self.assertEqual(
            by_slug["oasst2"]["revision"],
            "2816f8648c217d06f500f6033da32a8d643433c8",
        )
        self.assertEqual(len(by_slug["oasst1"]["sha256"]), 64)
        self.assertEqual(len(by_slug["oasst2"]["sha256"]), 64)

    def test_oasst2_paths_keep_their_own_source_identity(self):
        rows = [
            message("u1", None, "prompter", "Olá, problema."),
            message("a1", "u1", "assistant", "Vamos entender."),
        ]
        conversation = build_conversations(rows, dataset=DATASETS[1])[0]
        self.assertEqual(conversation["source_id"], "OPENASSISTANT-OASST2-PTBR")
        self.assertTrue(conversation["families"]["origin"].startswith("openassistant:oasst2:"))
        self.assertEqual(conversation["source_record_ids"], ["oasst2:u1", "oasst2:a1"])

    def test_source_manifest_binds_training_permission_to_explicit_owner_approval(self):
        manifest = make_source_manifest()
        sources = manifest["sources"]
        self.assertEqual(len(sources), 2)
        self.assertEqual({source["license"] for source in sources}, {"Apache-2.0"})
        for source in sources:
            self.assertFalse(source["training_permission"])
            self.assertFalse(source["commercial_use_allowed"])
            self.assertFalse(source["legal_reviewed"])
            self.assertEqual(
                source["review_status"],
                "pending_three_independent_reviews_bound_to_exact_dataset_file_sha256",
            )
            self.assertEqual(source["reviewed_document_sha256"], source["dataset_file_sha256"])
            for role in ("content_review", "independent_rights_review", "commercial_review"):
                self.assertEqual(source[role]["decision"], "pending")
                self.assertEqual(source[role]["reviewer_pseudonym"], "")
                self.assertFalse(source[role]["independent_from_project_owner"])
                self.assertEqual(source[role]["document_sha256"], source["dataset_file_sha256"])
            self.assertTrue(source["license_review"]["owner_authorization"]["approved"])
            authorization = source["training_authorization"]
            self.assertTrue(authorization["approved"])
            self.assertEqual(authorization["approver"], "project_owner")
            self.assertEqual(authorization["approval_date"], "2026-12-21")
            self.assertTrue(authorization["explicit_owner_approval"])
            self.assertFalse(source["license_review"]["owner_authorization"]["independent_legal_opinion"])
            self.assertEqual(source["license_review"]["reviewer"], "project_owner")
            self.assertEqual(source["license_review"]["review_date"], "2026-12-21")
            self.assertIn(source["dataset_revision"], authorization["source_revisions"])
            self.assertEqual(source["license_review"]["spdx"], "Apache-2.0")
        self.assertEqual(manifest["status"], "pending_three_independent_reviews")
        self.assertFalse(manifest["independent_reviews_complete"])
        self.assertFalse(manifest["training_permission"])
        self.assertFalse(manifest["commercial_use_allowed"])
        self.assertFalse(manifest["legal_reviewed"])
        self.assertIn(
            "fdf72ae0827c1cda404aff25b6603abec9e3399b",
            next(source for source in sources if source["id"].endswith("OASST1-PTBR"))["permission_reference"],
        )
        self.assertIn(
            "2816f8648c217d06f500f6033da32a8d643433c8",
            next(source for source in sources if source["id"].endswith("OASST2-PTBR"))["permission_reference"],
        )


if __name__ == "__main__":
    unittest.main()
