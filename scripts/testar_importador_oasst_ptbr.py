import unittest
from collections import Counter

from scripts.importar_oasst_ptbr import (
    SOURCE_ID,
    build_conversations,
    make_source_manifest,
    rejection_reason,
    DATASETS,
    _label_values,
    build_preference_pairs,
    infer_category,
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

    def test_infer_category_recognizes_specific_ptbr_technology_topics(self):
        cases = (
            "Como resolver o erro do Xorg no Linux depois de entrar no GRUB?",
            "Por que é tão difícil conectar o cabo USB de primeira?",
            "Quem criou o Git e qual era a motivação inicial?",
            "Como configurar iptables no Ubuntu?",
            "Quais são as vantagens e desvantagens de microserviços?",
            "Como treinar um modelo de linguagem com um dataset de conversas?",
            "Como escolher um bom fone de ouvido Bluetooth?",
            "Como emitir um certificado digital?",
        )
        for prompt in cases:
            with self.subTest(prompt=prompt):
                self.assertEqual(
                    infer_category([{"role": "user", "content": prompt}]),
                    "tecnologia",
                )

    def test_infer_category_captures_science_and_math_variants(self):
        science_prompts = (
            "O que a ciência diz sobre astrobiologia e exoplanetas?",
            "Explique a energia nuclear e as fontes renováveis.",
            "Como funciona a fotossíntese e a expressão genética?",
            "Qual é a relação entre aquecimento global e biodiversidade?",
        )
        math_prompts = (
            "Dado um número primo, um fatorial e uma potência, encontre o menor inteiro.",
            "Quantas horas tem quatro anos, considerando o ano bissexto?",
            "Como calcular a derivada e a integral de uma função?",
            "Explique a matemática discreta e o teorema de Pitágoras.",
        )
        for prompt in science_prompts:
            with self.subTest(prompt=prompt):
                self.assertEqual(infer_category([{"role": "user", "content": prompt}]), "ciencias")
        for prompt in math_prompts:
            with self.subTest(prompt=prompt):
                self.assertEqual(infer_category([{"role": "user", "content": prompt}]), "matematica")

    def test_math_function_is_not_automatically_classified_as_programming(self):
        prompt = "Qual função f(x) descreve a área de um círculo?"
        self.assertEqual(infer_category([{"role": "user", "content": prompt}]), "matematica")

    def test_infer_category_recognizes_math_mean_random_number_and_factorials(self):
        prompts = (
            "Qual a média de 12, 23 e 42?",
            "Me diz um numero aleatório entre 5 e 6",
            "Represente o número 10 como uma soma de fatoriais.",
        )
        for prompt in prompts:
            with self.subTest(prompt=prompt):
                self.assertEqual(
                    infer_category([{"role": "user", "content": prompt}]),
                    "matematica",
                )

    def test_infer_category_recognizes_steam_as_a_game_platform(self):
        self.assertEqual(
            infer_category([{"role": "user", "content": "O que é Steam?"}]),
            "jogos",
        )

    def test_infer_category_covers_capabilities_needed_by_independent_benchmark(self):
        cases = {
            "seguranca": "Como devo proteger uma senha e uma credencial após um vazamento de dados?",
            "memoria_continuidade": "Lembre o contexto anterior e continue de onde paramos no projeto.",
            "raciocinio_logico": "Dadas estas premissas, o que podemos concluir logicamente?",
            "planejamento": "Planeje uma investigação em etapas para identificar a causa do erro.",
            "honestidade_incerteza": "Qual será o preço atual amanhã? Responda sem inventar certeza.",
            "pesquisa_fundamentacao": "Quais fontes e evidências sustentam esse estudo?",
            "instrucao_formato": "Responda em exatamente duas frases e sem usar a palavra exemplo.",
            "portugues_linguagem": "Corrija a concordância verbal e explique a pontuação.",
        }
        for expected, prompt in cases.items():
            with self.subTest(category=expected, prompt=prompt):
                self.assertEqual(
                    infer_category([{"role": "user", "content": prompt}]),
                    expected,
                )

    def test_new_capability_categories_still_ignore_assistant_only_keywords(self):
        messages = [
            {"role": "user", "content": "Oi, tudo bem?"},
            {"role": "assistant", "content": "Posso explicar lógica, senhas, memória e fontes."},
        ]
        self.assertEqual(infer_category(messages), "dialogo-geral-ptbr")

    def test_infer_category_ignores_topics_only_mentioned_by_assistant(self):
        messages = [
            {"role": "user", "content": "Olá, tudo bem?"},
            {"role": "assistant", "content": "Posso ajudar com Linux, Windows e hardware."},
        ]
        self.assertEqual(infer_category(messages), "dialogo-geral-ptbr")

    def test_infer_category_does_not_mislabel_general_political_questions(self):
        prompt = (
            "Como pode existir democracia em um país em que a liberdade "
            "de expressão é diminuída por órgãos do Estado?"
        )
        self.assertEqual(
            infer_category([{"role": "user", "content": prompt}]),
            "dialogo-geral-ptbr",
        )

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
            self.assertTrue(source["training_permission"])
            self.assertTrue(source["commercial_use_allowed"])
            self.assertTrue(source["legal_reviewed"])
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
