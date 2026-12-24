#!/usr/bin/env python3
"""Importa e higieniza caminhos humanos OASST1/OASST2 para treino BACH.

As revisões são fixadas por commit e SHA-256; só entram mensagens pt-BR
aprovadas pelos revisores OASST, não removidas, não sintéticas e sem rótulos
moderados de PII/risco. IDs individuais de usuário nunca são exportados.
A licença Apache-2.0 é registrada com atribuição e cópia do LICENSE.
"""
from __future__ import annotations

import argparse
import gzip
import hashlib
import json
import re
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any

LANGUAGE = "pt-BR"
LICENSE = "Apache-2.0"
LICENSE_URL = "https://www.apache.org/licenses/LICENSE-2.0"
DATASETS = (
    {
        "slug": "oasst1",
        "dataset_id": "OpenAssistant/oasst1",
        "revision": "fdf72ae0827c1cda404aff25b6603abec9e3399b",
        "file": "2023-04-12_oasst_ready.messages.jsonl.gz",
        "sha256": "286a6e9a5a413b3272ae9c0b5a20d327983dea1c24342ae28cb244a6da65185c",
        "source_id": "OPENASSISTANT-OASST1-PTBR",
        "published_ready_messages": 88838,
    },
    {
        "slug": "oasst2",
        "dataset_id": "OpenAssistant/oasst2",
        "revision": "2816f8648c217d06f500f6033da32a8d643433c8",
        "file": "2023-11-05_oasst2_ready.messages.jsonl.gz",
        "sha256": "a9f240c4c77aa1378364f70d37e753c07ba284e247b019d700e1947a0e5da751",
        "source_id": "OPENASSISTANT-OASST2-PTBR",
        "published_ready_messages": 135174,
    },
)
SOURCE_ID = DATASETS[0]["source_id"]
MAX_MESSAGES = 24

MAX_TEXT_CHARS = 4000

EMAIL_RE = re.compile(r"(?i)\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b")
CPF_RE = re.compile(r"(?<!\d)\d{3}\.?\d{3}\.?\d{3}-?\d{2}(?!\d)")
CNPJ_RE = re.compile(r"(?<!\d)\d{2}\.?\d{3}\.?\d{3}/?\d{4}-?\d{2}(?!\d)")
# Só considera número de telefone quando há de 10 a 13 dígitos e separadores
# compatíveis com telefones; datas, anos e decimais não são removidos.
PHONE_RE = re.compile(
    r"(?<![\d.])(?:\+?55[\s.-]?)?(?:\(?[1-9]\d\)?[\s.-]?)?9?\d{4}[\s.-]?\d{4}(?!\d|\.\d)"
)

CATEGORY_RULES = (
    ("programacao", re.compile(r"\b(python|javascript|typescript|programa[cç][aã]o|c[oó]digo|html|css|sql|api|algoritmo|fun[cç][aã]o|debug|compilar)\b", re.I)),
    ("matematica", re.compile(r"\b(matem[aá]tica|c[aá]lculo|equac[aã]o|porcentagem|fra[cç][aã]o|divis[aã]o|multiplica[cç][aã]o|probabilidade|geometria|[0-9]+\s*[+*/=]\s*[0-9]+)\b", re.I)),
    ("ciencias", re.compile(r"\b(f[ií]sica|qu[ií]mica|biologia|astronomia|gravidade|mol[eé]cula|[aá]tomo|c[eé]lula|energia|planeta|evolu[cç][aã]o)\b", re.I)),
    ("tecnologia", re.compile(r"\b(computador|internet|software|hardware|processador|cpu|mem[oó]ria ram|ssd|sistema operacional|android|iphone|navegador|rede wi-?fi)\b", re.I)),
    ("jogos", re.compile(r"\b(video game|videogame|jogo|jogos|roblox|minecraft|playstation|xbox|unity|unreal engine)\b", re.I)),
    ("escrita", re.compile(r"\b(reda[cç][aã]o|resuma|resumo|escreva|reescreva|gram[aá]tica|ortografia|curr[ií]culo|carta de apresenta[cç][aã]o|poema|hist[oó]ria)\b", re.I)),
)


def sanitize_text(value: str, counters: Counter | None = None) -> str:
    """Remove contatos e identificadores fiscais óbvios antes de persistir o texto."""
    text = str(value or "")
    counts = counters if counters is not None else Counter()

    def replace(pattern, label):
        nonlocal text
        text, n = pattern.subn(f"[{label}_REMOVIDO]", text)
        if n:
            counts[label.casefold()] += n

    replace(EMAIL_RE, "EMAIL")
    replace(CPF_RE, "CPF")
    replace(CNPJ_RE, "CNPJ")
    # Rejeita candidatos com menos de 10 dígitos para evitar datas/anos; o
    # padrão com limites de ponto preserva decimais como 25.6666666667.
    def redact_phone(match):
        digits = re.sub(r"\D", "", match.group(0))
        if 10 <= len(digits) <= 13:
            counts["telefone"] += 1
            return "[TELEFONE_REMOVIDO]"
        return match.group(0)
    text = PHONE_RE.sub(redact_phone, text)
    return text


def infer_category(messages: list[dict[str, str]]) -> str:
    """Classificação temática determinística para não colapsar todas as famílias."""
    text = " ".join(str(item.get("content", "")) for item in messages)
    for category, pattern in CATEGORY_RULES:
        if pattern.search(text):
            return category
    return "dialogo-geral-ptbr"

RISK_LABELS = {
    "spam", "lang_mismatch", "pii", "not_appropriate",
    "hate_speech", "sexual_content", "violence", "fails_task",
}


def _label_values(labels: Any) -> dict[str, float]:
    """Aceita a estrutura Arrow de labels do OASST1 e a forma em lista."""
    result: dict[str, float] = {}
    if isinstance(labels, dict) and isinstance(labels.get("name"), list):
        # Forma Arrow/Pandas: vetores paralelos name/value/count.
        names = labels.get("name", []) or []
        values = labels.get("value", []) or []
        counts = labels.get("count", []) or []
        for index, name in enumerate(names):
            if index >= len(values):
                continue
            count = counts[index] if index < len(counts) else 0
            if int(count or 0) > 0:
                try:
                    result[str(name).casefold()] = float(values[index])
                except (TypeError, ValueError):
                    continue
    elif isinstance(labels, dict):
        # Forma JSONL nativa: {"spam":{"value":0.0,"count":3}, ...}.
        for name, entry in labels.items():
            if not isinstance(entry, dict):
                continue
            try:
                if int(entry.get("count", 0) or 0) > 0:
                    result[str(name).casefold()] = float(entry.get("value", 0))
            except (TypeError, ValueError):
                continue
    elif isinstance(labels, list):
        for item in labels:
            if not isinstance(item, dict):
                continue
            try:
                if int(item.get("count", 0) or 0) > 0:
                    result[str(item.get("name", "")).casefold()] = float(item.get("value", 0))
            except (TypeError, ValueError):
                continue
    return result


def _detoxify_risk(detoxify: Any) -> bool:
    if not isinstance(detoxify, dict):
        return False
    thresholds = {
        "severe_toxicity": 0.70,
        "identity_attack": 0.70,
        "threat": 0.70,
        "sexual_explicit": 0.70,
        "toxicity": 0.85,
    }
    for key, threshold in thresholds.items():
        try:
            if float(detoxify.get(key, 0) or 0) >= threshold:
                return True
        except (TypeError, ValueError):
            continue
    return False


def rejection_reason(row: dict[str, Any], language: str = LANGUAGE) -> str | None:
    """Retorna o primeiro motivo de exclusão; aceita somente mensagens humanas revisadas."""
    if str(row.get("lang", "")) != language:
        return "wrong_language"
    if row.get("deleted") is not False:
        return "deleted_or_unknown"
    if row.get("review_result") is not True:
        return "review_not_positive"
    if row.get("synthetic") is not False:
        return "synthetic_or_unknown"
    if str(row.get("tree_state", "")) != "ready_for_export":
        return "tree_not_ready"
    if _detoxify_risk(row.get("detoxify")):
        return "high_detoxify_risk"
    labels = _label_values(row.get("labels"))
    if any(labels.get(name, 0.0) >= 0.50 for name in RISK_LABELS):
        return "moderation_label_risk"
    role = str(row.get("role", "")).casefold()
    if role not in {"prompter", "assistant"}:
        return "unknown_role"
    text = row.get("text")
    if not isinstance(text, str) or not text.strip():
        return "empty_text"
    if len(text) > MAX_TEXT_CHARS:
        return "text_too_long"
    if not str(row.get("message_id", "")).strip():
        return "missing_message_id"
    if not str(row.get("message_tree_id", "")).strip():
        return "missing_tree_id"
    user_id = row.get("user_id")
    # No schema do OASST, user_id é uma string UUID. Não converter None/NaN
    # para "None"/"nan": isso criaria um autor fictício compartilhado por todas
    # as árvores sem identidade e colapsaria o conjunto em um único cluster.
    if not isinstance(user_id, str) or not user_id.strip():
        return "missing_user_id"
    return None


def load_oasst_ready_messages(dataset: dict[str, Any] = DATASETS[0]) -> list[dict[str, Any]]:
    """Baixa uma exportação integral, versionada e com SHA-256 fixo."""

    try:
        from huggingface_hub import hf_hub_download
    except ImportError as exc:
        raise RuntimeError(
            "Dependência ausente. Instale requirements-corpus.txt para importar OASST1."
        ) from exc
    local_path = hf_hub_download(
        repo_id=dataset["dataset_id"],
        filename=dataset["file"],
        repo_type="dataset",
        revision=dataset["revision"],
    )
    digest = hashlib.sha256()
    with open(local_path, "rb") as binary:
        for chunk in iter(lambda: binary.read(1024 * 1024), b""):
            digest.update(chunk)
    actual_sha256 = digest.hexdigest()
    if actual_sha256 != dataset["sha256"]:
        raise ValueError(
            "SHA-256 da exportação OASST1 divergente: "
            f"esperado={dataset['sha256']}, recebido={actual_sha256}"
        )

    rows = []
    with gzip.open(local_path, "rt", encoding="utf-8") as handle:
        for number, line in enumerate(handle, 1):
            if not line.strip():
                continue
            try:
                row = json.loads(line)
            except json.JSONDecodeError as exc:
                raise ValueError(f"OASST1 linha {number}: JSON inválido: {exc}") from exc
            if not isinstance(row, dict):
                raise ValueError(f"OASST1 linha {number}: registro precisa ser um objeto.")
            rows.append(row)
    return rows


def _select_preferred_assistant_children(
    node: dict[str, Any],
    candidates: list[dict[str, Any]],
    rejected: Counter,
) -> list[dict[str, Any]]:
    """Escolhe o ramo preferido quando o dataset fornece preferência explícita.

    No OASST, rank=0 indica a resposta mais preferida entre respostas irmãs.
    Se rank estiver ausente, usa a avaliação agregada quality quando disponível.
    Sem sinal explícito, não inventa qualidade e preserva todos os ramos.
    """
    if str(node.get("role", "")).casefold() != "prompter" or len(candidates) < 2:
        return candidates

    ranked: list[tuple[int, dict[str, Any]]] = []
    for child in candidates:
        raw_rank = child.get("rank")
        if isinstance(raw_rank, bool) or raw_rank is None:
            continue
        try:
            rank_value = int(raw_rank)
        except (TypeError, ValueError):
            continue
        ranked.append((rank_value, child))

    if ranked:
        best_rank = min(rank for rank, _ in ranked)
        selected = [child for rank, child in ranked if rank == best_rank]
        if len(selected) > 1:
            quality = [
                (_label_values(child.get("labels")).get("quality"), child)
                for child in selected
            ]
            scored = [(score, child) for score, child in quality if score is not None]
            if scored:
                best_quality = max(score for score, _ in scored)
                selected = [child for score, child in scored if score == best_quality]
        pruned = len(candidates) - len(selected)
        if pruned:
            rejected["lower_ranked_alternative_branch"] += pruned
        return selected

    quality = [
        (_label_values(child.get("labels")).get("quality"), child)
        for child in candidates
    ]
    scored = [(score, child) for score, child in quality if score is not None]
    if not scored:
        return candidates

    best_quality = max(score for score, _ in scored)
    selected = [child for score, child in scored if score == best_quality]
    pruned = len(candidates) - len(selected)
    if pruned:
        rejected["lower_quality_alternative_branch"] += pruned
    return selected



def build_author_clusters_by_tree(
    datasets_with_rows: list[tuple[dict[str, Any], list[dict[str, Any]]]],
    selected_assistant_ids_by_dataset: dict[str, set[str]] | None = None,
) -> dict[tuple[str, str], str]:
    """Agrupa árvores pelo autor das respostas assistant usadas como alvo.

    A identidade de autoria para o split é definida pelos colaboradores que
    escreveram respostas assistant supervisionadas. Autores de mensagens
    prompter não entram no cluster: as suas mensagens são apenas contexto de
    entrada, não alvos de perda. IDs originais existem só em memória; o JSONL
    recebe apenas um ID opaco por componente de autores de resposta.
    """
    parent: dict[str, str] = {}
    rank: dict[str, int] = {}

    def find(value: str) -> str:
        parent.setdefault(value, value)
        rank.setdefault(value, 0)
        while parent[value] != value:
            parent[value] = parent[parent[value]]
            value = parent[value]
        return value

    def union(left: str, right: str) -> None:
        a, b = find(left), find(right)
        if a == b:
            return
        if rank[a] < rank[b]:
            a, b = b, a
        parent[b] = a
        if rank[a] == rank[b]:
            rank[a] += 1

    tree_nodes: dict[tuple[str, str], str] = {}
    for dataset, rows in datasets_with_rows:
        slug = str(dataset["slug"])
        for row in rows:
            if not isinstance(row, dict) or rejection_reason(row):
                continue
            if str(row.get("role", "")).casefold() != "assistant":
                continue
            message_id = str(row.get("message_id", "")).strip()
            if selected_assistant_ids_by_dataset is not None:
                if message_id not in selected_assistant_ids_by_dataset.get(slug, set()):
                    continue
            tree_id = str(row.get("message_tree_id", "")).strip()
            user_id = str(row.get("user_id", "")).strip()
            if not tree_id or not user_id:
                continue
            tree_key = (slug, tree_id)
            tree_node = "tree:" + slug + ":" + tree_id
            author_node = "assistant-author:" + user_id
            tree_nodes[tree_key] = tree_node
            union(tree_node, author_node)

    component_trees: dict[str, list[str]] = defaultdict(list)
    for tree_key, tree_node in tree_nodes.items():
        component_trees[find(tree_node)].append(tree_node)

    result: dict[tuple[str, str], str] = {}
    for nodes in component_trees.values():
        ordered = sorted(set(nodes))
        digest = hashlib.sha256("\\n".join(ordered).encode("utf-8")).hexdigest()[:24]
        cluster_id = "openassistant:assistant-author-cluster:" + digest
        for node in ordered:
            _, slug, tree_id = node.split(":", 2)
            result[(slug, tree_id)] = cluster_id
    return result



def complete_authorship_map_for_reconstruction(
    datasets_with_rows: list[tuple[dict[str, Any], list[dict[str, Any]]]],
    selected_authorship_by_tree: dict[tuple[str, str], str],
) -> dict[tuple[str, str], str]:
    """Garante rótulo temporário para árvores removidas por dedupe.

    Esses rótulos isolados só permitem reconstruir o candidato bruto antes da
    deduplicação final. Eles não alteram o mapa de autoria usado no preflight:
    árvores sem resposta-alvo selecionada não conectam autores nem entram no
    split se a conversa duplicada for descartada.
    """
    result = dict(selected_authorship_by_tree)
    for dataset, rows in datasets_with_rows:
        slug = str(dataset["slug"])
        for row in rows:
            if not isinstance(row, dict) or rejection_reason(row):
                continue
            if str(row.get("role", "")).casefold() != "assistant":
                continue
            tree_id = str(row.get("message_tree_id", "")).strip()
            if not tree_id or (slug, tree_id) in result:
                continue
            digest = hashlib.sha256((slug + ":" + tree_id).encode("utf-8")).hexdigest()[:24]
            result[(slug, tree_id)] = "openassistant:unselected-tree:" + digest
    return result


def summarize_assistant_authorship(
    datasets_with_rows: list[tuple[dict[str, Any], list[dict[str, Any]]]],
    selected_assistant_ids_by_dataset: dict[str, set[str]] | None = None,
) -> dict[str, Any]:
    """Retorna contagens agregadas de autoria sem exportar IDs de colaboradores."""
    trees_by_author: dict[str, set[tuple[str, str]]] = defaultdict(set)
    messages_by_author: Counter = Counter()
    selected_target_messages_by_tree: Counter = Counter()
    for dataset, rows in datasets_with_rows:
        slug = str(dataset["slug"])
        for row in rows:
            if not isinstance(row, dict) or rejection_reason(row):
                continue
            if str(row.get("role", "")).casefold() != "assistant":
                continue
            message_id = str(row.get("message_id", "")).strip()
            if selected_assistant_ids_by_dataset is not None:
                if message_id not in selected_assistant_ids_by_dataset.get(slug, set()):
                    continue
            author_id = str(row.get("user_id", "")).strip()
            tree_id = str(row.get("message_tree_id", "")).strip()
            if not author_id or not tree_id:
                continue
            tree_key = (slug, tree_id)
            trees_by_author[author_id].add(tree_key)
            messages_by_author[author_id] += 1
            selected_target_messages_by_tree[tree_key] += 1

    author_tree_counts = [len(value) for value in trees_by_author.values()]
    distribution = Counter()
    for count in author_tree_counts:
        if count == 1:
            bucket = "1"
        elif count <= 5:
            bucket = "2-5"
        elif count <= 20:
            bucket = "6-20"
        elif count <= 100:
            bucket = "21-100"
        else:
            bucket = "over_100"
        distribution[bucket] += 1

    def component_summary(excluded_authors: set[str]) -> dict[str, Any]:
        parent: dict[tuple[str, str], tuple[str, str]] = {}
        rank: dict[tuple[str, str], int] = {}

        def find(item: tuple[str, str]) -> tuple[str, str]:
            parent.setdefault(item, item)
            rank.setdefault(item, 0)
            while parent[item] != item:
                parent[item] = parent[parent[item]]
                item = parent[item]
            return item

        def union(left: tuple[str, str], right: tuple[str, str]) -> None:
            a, b = find(left), find(right)
            if a == b:
                return
            if rank[a] < rank[b]:
                a, b = b, a
            parent[b] = a
            if rank[a] == rank[b]:
                rank[a] += 1

        for author_id, trees in trees_by_author.items():
            if author_id in excluded_authors:
                continue
            ordered = sorted(trees)
            for tree in ordered:
                find(tree)
            for tree in ordered[1:]:
                union(ordered[0], tree)

        sizes = Counter(find(item) for item in parent)
        component_tree_counts = Counter(sizes.values())
        component_messages: Counter = Counter()
        for author_id, trees in trees_by_author.items():
            if author_id in excluded_authors:
                continue
            ordered = sorted(trees)
            for tree in ordered:
                component_messages[find(tree)] += selected_target_messages_by_tree[tree]
        ordered_tree_sizes = sorted(sizes.values(), reverse=True)
        ordered_message_sizes = sorted(component_messages.values(), reverse=True)
        tree_count = len(parent)
        return {
            "authors_excluded": len(excluded_authors),
            "trees_with_remaining_assistant_targets": tree_count,
            "independent_author_components": len(sizes),
            "component_tree_count_distribution": dict(sorted(component_tree_counts.items())),
            "largest_10_components_by_trees": ordered_tree_sizes[:10],
            "largest_10_components_by_assistant_targets": ordered_message_sizes[:10],
            "largest_component_trees": max(sizes.values(), default=0),
            "largest_component_share": round(max(sizes.values(), default=0) / max(1, tree_count), 6),
            "total_remaining_assistant_target_messages": sum(component_messages.values()),
        }

    sensitivity = {}
    for maximum_trees in (1, 2, 5, 10, 20, 50):
        excluded = {
            author_id for author_id, trees in trees_by_author.items()
            if len(trees) > maximum_trees
        }
        sensitivity[str(maximum_trees)] = component_summary(excluded)

    # Sensibilidade a um teto de árvores por colaborador sem descartar
    # silenciosamente a autoria dominante. A seleção é uma simulação
    # determinística por hash de árvore, respeita autoria múltipla dentro da
    # mesma árvore e NÃO altera a base que será preparada para SFT.
    tree_authors: dict[tuple[str, str], set[str]] = defaultdict(set)
    for author_id, trees in trees_by_author.items():
        for tree in trees:
            tree_authors[tree].add(author_id)

    def capped_retention_summary(maximum_trees_per_author: int) -> dict[str, int | float | str]:
        retained_trees: list[tuple[str, str]] = []
        retained_by_author: dict[str, list[tuple[str, str]]] = defaultdict(list)
        for tree in sorted(
            tree_authors,
            key=lambda item: hashlib.sha256((item[0] + ":" + item[1]).encode("utf-8")).hexdigest(),
        ):
            authors = tree_authors[tree]
            if not authors or any(
                len(retained_by_author[author_id]) >= maximum_trees_per_author
                for author_id in authors
            ):
                continue
            retained_trees.append(tree)
            for author_id in authors:
                retained_by_author[author_id].append(tree)

        parent: dict[tuple[str, str], tuple[str, str]] = {}
        rank: dict[tuple[str, str], int] = {}

        def find_tree(item: tuple[str, str]) -> tuple[str, str]:
            parent.setdefault(item, item)
            rank.setdefault(item, 0)
            while parent[item] != item:
                parent[item] = parent[parent[item]]
                item = parent[item]
            return item

        def union_trees(left: tuple[str, str], right: tuple[str, str]) -> None:
            a, b = find_tree(left), find_tree(right)
            if a == b:
                return
            if rank[a] < rank[b]:
                a, b = b, a
            parent[b] = a
            if rank[a] == rank[b]:
                rank[a] += 1

        for trees in retained_by_author.values():
            ordered = sorted(set(trees))
            for tree in ordered:
                find_tree(tree)
            for tree in ordered[1:]:
                union_trees(ordered[0], tree)

        component_sizes = Counter(find_tree(tree) for tree in retained_trees)
        tree_sizes = Counter()
        target_message_sizes = Counter()
        for tree in retained_trees:
            component_id = find_tree(tree)
            tree_sizes[component_id] += 1
            target_message_sizes[component_id] += selected_target_messages_by_tree[tree]
        ordered_component_trees = sorted(tree_sizes.values(), reverse=True)
        ordered_component_targets = sorted(target_message_sizes.values(), reverse=True)
        return {
            "status": "diagnostic_only_requires_human_review",
            "maximum_trees_per_author": maximum_trees_per_author,
            "retained_trees": len(retained_trees),
            "retained_authors": len(retained_by_author),
            "retained_author_tree_assignments": sum(len(value) for value in retained_by_author.values()),
            "retained_assistant_target_messages": sum(
                selected_target_messages_by_tree[tree] for tree in retained_trees
            ),
            "retained_assistant_target_share": round(
                sum(selected_target_messages_by_tree[tree] for tree in retained_trees)
                / max(1, sum(selected_target_messages_by_tree.values())),
                6,
            ),
            "independent_author_components": len(component_sizes),
            "component_tree_count_distribution": dict(sorted(Counter(tree_sizes.values()).items())),
            "largest_10_components_by_trees": ordered_component_trees[:10],
            "largest_10_components_by_assistant_targets": ordered_component_targets[:10],
            "largest_component_trees": max(component_sizes.values(), default=0),
            "largest_component_share": round(max(component_sizes.values(), default=0) / max(1, len(retained_trees)), 6),
            "maximum_observed_trees_per_author": max(
                (len(value) for value in retained_by_author.values()), default=0
            ),
        }

    contribution_cap_sensitivity = {
        str(cap): capped_retention_summary(cap)
        for cap in (2, 3, 5, 10, 20)
    }

    top_counts = sorted(author_tree_counts, reverse=True)[:10]
    total_trees = len({tree for trees in trees_by_author.values() for tree in trees})
    return {
        "assistant_target_author_count": len(trees_by_author),
        "eligible_assistant_message_count": sum(messages_by_author.values()),
        "assistant_target_authorship_tree_count": total_trees,
        "author_tree_count_distribution": dict(sorted(distribution.items())),
        "top_10_contributor_tree_counts_ranked": top_counts,
        "authors_with_multiple_trees": sum(count > 1 for count in author_tree_counts),
        "authors_with_over_20_trees": sum(count > 20 for count in author_tree_counts),
        "high_frequency_author_exclusion_sensitivity": sensitivity,
        "per_author_tree_cap_sensitivity": contribution_cap_sensitivity,
        "per_author_tree_cap_selection_policy": "deterministic_hash_ordered_whole_tree_greedy_cap_diagnostic_only_not_applied",
        "raw_user_ids_exported": False,
    }


def build_conversations(
    rows,
    rejected: Counter | None = None,
    dataset: dict[str, Any] = DATASETS[0],
    redactions: Counter | None = None,
    diagnostics: Counter | None = None,
    authorship_by_tree: dict[tuple[str, str], str] | None = None,
) -> list[dict[str, Any]]:
    """Reconstrói caminhos PT-BR sem importar ancestrais não elegíveis.

    Em árvores multilíngues, uma conversa PT-BR pode começar depois de uma
    mensagem ancestral em outro idioma ou que falhou nos filtros. Nesse caso,
    cada prompt PT-BR elegível ainda não alcançado vira o início de um segmento
    independente. O conteúdo excluído nunca é copiado para o exemplo.
    """
    rejected = rejected if rejected is not None else Counter()
    redactions = redactions if redactions is not None else Counter()
    diagnostics = diagnostics if diagnostics is not None else Counter()
    eligible_by_id: dict[str, dict[str, Any]] = {}
    all_rows = list(rows)
    if authorship_by_tree is None:
        authorship_by_tree = build_author_clusters_by_tree([(dataset, all_rows)])

    for row in all_rows:
        if not isinstance(row, dict):
            rejected["invalid_row"] += 1
            continue
        reason = rejection_reason(row)
        if reason:
            rejected[reason] += 1
            continue
        message_id = str(row["message_id"])
        if message_id in eligible_by_id:
            raise ValueError(f"message_id duplicado no OASST1: {message_id}")
        eligible_by_id[message_id] = row

    children: dict[str, list[dict[str, Any]]] = defaultdict(list)
    roots = []
    for row in eligible_by_id.values():
        parent_id = row.get("parent_id")
        parent_key = str(parent_id).strip() if parent_id is not None else ""
        role = str(row.get("role", "")).casefold()
        if parent_key and parent_key in eligible_by_id:
            children[parent_key].append(row)
        elif role == "prompter":
            # Um prompt PT-BR depois de um ancestral removido pode iniciar
            # um segmento limpo, sem incluir o texto do ancestral.
            roots.append(row)
            if parent_key:
                diagnostics["prompt_segments_after_filtered_parent"] += 1
        # Mensagens assistant sem um prompt alcançável nunca iniciam exemplos.

    conversations: list[dict[str, Any]] = []
    seen_transcripts = set()
    visited_nodes = set()

    def walk(node: dict[str, Any], path: list[dict[str, Any]], tree_id: str) -> None:
        message_id = str(node["message_id"])
        if message_id in visited_nodes:
            return
        if len(path) >= MAX_MESSAGES:
            rejected["path_too_long"] += 1
            return
        visited_nodes.add(message_id)
        next_path = path + [node]
        descendants = children.get(message_id, [])
        valid_children = [
            child for child in descendants
            if str(child.get("role", "")).casefold() != str(node.get("role", "")).casefold()
            and str(child["message_id"]) not in visited_nodes
        ]
        valid_children = _select_preferred_assistant_children(
            node, valid_children, rejected
        )

        if not valid_children:
            if str(node.get("role", "")).casefold() != "assistant" or len(next_path) < 2:
                return
            messages = [
                {
                    "role": "user" if str(item["role"]).casefold() == "prompter" else "assistant",
                    "content": sanitize_text(str(item["text"]).strip(), redactions),
                }
                for item in next_path
            ]
            if messages[0]["role"] != "user" or messages[-1]["role"] != "assistant":
                return
            if any(
                messages[index]["role"] == messages[index - 1]["role"]
                for index in range(1, len(messages))
            ):
                return

            transcript_key = tuple((item["role"], item["content"]) for item in messages)
            if transcript_key in seen_transcripts:
                rejected["duplicate_path"] += 1
                return
            seen_transcripts.add(transcript_key)
            leaf_id = message_id
            # O identificador da árvore no nó assistant pode divergir do
            # identificador do prompt-raiz em caminhos reconstruídos após filtros.
            # Preferimos a autoria ligada ao alvo real; se não houver cluster
            # (ex.: ramo duplicado/sem alvo selecionado), criamos um rótulo
            # opaco isolado para reconstrução, nunca um agrupamento fictício.
            assistant_tree_id = str(node.get("message_tree_id", "")).strip() or tree_id
            authorship = authorship_by_tree.get((dataset["slug"], assistant_tree_id))
            if not authorship:
                fallback_digest = hashlib.sha256(
                    (dataset["slug"] + ":" + assistant_tree_id).encode("utf-8")
                ).hexdigest()[:24]
                authorship = "openassistant:unselected-tree:" + fallback_digest
                diagnostics["unselected_tree_authorship_fallback"] += 1

            conversations.append({
                "messages": messages,
                "source_id": dataset["source_id"],
                "source_record_ids": [
                    f"{dataset['slug']}:{item['message_id']}" for item in next_path
                ],
                "category": infer_category(messages),
                "families": {
                    "origin": f"openassistant:{dataset['slug']}:tree:{tree_id}",
                    "authorship": authorship,
                    "task": f"openassistant:{dataset['slug']}:dialogue-tree:{tree_id}",
                    "structure": f"openassistant:{dataset['slug']}:path:{leaf_id}",
                },
            })
            return

        for child in valid_children:
            walk(child, next_path, tree_id)

    for root in roots:
        tree_id = str(root.get("message_tree_id", "")).strip()
        if tree_id:
            walk(root, [], tree_id)

    # Algumas árvores começam com um nó assistant elegível cujo ancestral
    # prompter foi removido. A primeira pergunta ainda não alcançada pode ser
    # recuperada como segmento independente, sem levar o ancestral junto.
    for row in eligible_by_id.values():
        message_id = str(row["message_id"])
        if str(row.get("role", "")).casefold() != "prompter" or message_id in visited_nodes:
            continue
        tree_id = str(row.get("message_tree_id", "")).strip()
        if not tree_id:
            continue
        diagnostics["prompt_segments_after_unreachable_eligible_ancestor"] += 1
        walk(row, [], tree_id)

    diagnostics["eligible_assistant_messages_without_prompt_context"] += sum(
        1
        for row in eligible_by_id.values()
        if str(row.get("role", "")).casefold() == "assistant"
        and str(row["message_id"]) not in visited_nodes
    )
    diagnostics["conversation_paths_emitted"] += len(conversations)
    return conversations


def retain_only_selected_assistant_targets(
    conversations: list[dict[str, Any]],
    dataset_slug: str,
    selected_assistant_ids: set[str],
    rejected: Counter | None = None,
) -> list[dict[str, Any]]:
    """Remove caminhos de reconstrução que não foram selecionados como alvos.

    Labels temporários servem para reconstruir candidatos antes da deduplicação,
    mas nunca podem sobreviver no dataset supervisionado como autoria válida.
    """
    rejected = rejected if rejected is not None else Counter()
    prefix = str(dataset_slug) + ":"
    retained = []
    for conversation in conversations:
        messages = conversation.get("messages", [])
        source_ids = conversation.get("source_record_ids", [])
        if not messages or messages[-1].get("role") != "assistant" or not source_ids:
            rejected["conversation_without_assistant_target"] += 1
            continue
        target_id = str(source_ids[-1])
        if not target_id.startswith(prefix):
            rejected["assistant_target_source_mismatch"] += 1
            continue
        target_id = target_id[len(prefix):]
        if target_id not in selected_assistant_ids:
            rejected["assistant_target_not_selected_after_global_dedupe"] += 1
            continue
        retained.append(conversation)
    return retained



def build_preference_pairs(
    rows: list[dict[str, Any]],
    dataset: dict[str, Any] = DATASETS[0],
    redactions: Counter | None = None,
    authorship_by_tree: dict[tuple[str, str], str] | None = None,
) -> list[dict[str, Any]]:
    """Extrai pares humanos escolhidos/rejeitados para DPO, sem misturá-los ao SFT.

    Só compara respostas irmãs ao mesmo prompt quando existe rank explícito
    ou avaliação agregada de qualidade. Ambos os lados passam pelos mesmos
    filtros de idioma, revisão positiva, não remoção, não sintético, moderação
    e privacidade usados no corpus conversacional.
    """
    redactions = redactions if redactions is not None else Counter()
    eligible: dict[str, dict[str, Any]] = {}
    if authorship_by_tree is None:
        authorship_by_tree = build_author_clusters_by_tree([(dataset, rows)])
    for row in rows:
        if not isinstance(row, dict) or rejection_reason(row):
            continue
        message_id = str(row["message_id"])
        if message_id in eligible:
            raise ValueError(f"message_id duplicado no OASST: {message_id}")
        eligible[message_id] = row

    children: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for row in eligible.values():
        parent_id = row.get("parent_id")
        parent_key = str(parent_id).strip() if parent_id is not None else ""
        if parent_key and parent_key in eligible:
            children[parent_key].append(row)

    pairs: list[dict[str, Any]] = []
    seen = set()
    for parent_id in sorted(children):
        parent = eligible[parent_id]
        if str(parent.get("role", "")).casefold() != "prompter":
            continue
        candidates = [
            child for child in children[parent_id]
            if str(child.get("role", "")).casefold() == "assistant"
        ]
        if len(candidates) < 2:
            continue

        ranked: list[tuple[int, dict[str, Any]]] = []
        for child in candidates:
            raw_rank = child.get("rank")
            if isinstance(raw_rank, bool) or raw_rank is None:
                continue
            try:
                ranked.append((int(raw_rank), child))
            except (TypeError, ValueError):
                continue

        comparisons: list[tuple[dict[str, Any], dict[str, Any], str, float | int, float | int]] = []
        if len(ranked) >= 2 and min(rank for rank, _ in ranked) < max(rank for rank, _ in ranked):
            best_rank = min(rank for rank, _ in ranked)
            chosen_rows = [row for rank, row in ranked if rank == best_rank]
            rejected_rows = [(rank, row) for rank, row in ranked if rank > best_rank]
            for chosen in chosen_rows:
                for rejected_rank, rejected in rejected_rows:
                    comparisons.append((chosen, rejected, "human_rank", best_rank, rejected_rank))
        else:
            qualities = []
            for child in candidates:
                score = _label_values(child.get("labels")).get("quality")
                if score is not None:
                    qualities.append((float(score), child))
            if len(qualities) >= 2 and min(score for score, _ in qualities) < max(score for score, _ in qualities):
                best_quality = max(score for score, _ in qualities)
                chosen_rows = [row for score, row in qualities if score == best_quality]
                rejected_rows = [(score, row) for score, row in qualities if score < best_quality]
                for chosen in chosen_rows:
                    for rejected_quality, rejected in rejected_rows:
                        comparisons.append((chosen, rejected, "human_quality", best_quality, rejected_quality))

        tree_id = str(parent.get("message_tree_id", "")).strip()
        if not tree_id:
            continue
        prompt_text = sanitize_text(str(parent["text"]).strip(), redactions)
        if not prompt_text:
            continue
        for chosen, rejected, signal, chosen_value, rejected_value in comparisons:
            chosen_text = sanitize_text(str(chosen["text"]).strip(), redactions)
            rejected_text = sanitize_text(str(rejected["text"]).strip(), redactions)
            if not chosen_text or not rejected_text or chosen_text == rejected_text:
                continue
            pair_key = (prompt_text, chosen_text, rejected_text)
            if pair_key in seen:
                continue
            seen.add(pair_key)
            chosen_id = str(chosen["message_id"])
            rejected_id = str(rejected["message_id"])
            chosen_tree_id = str(chosen.get("message_tree_id", "")).strip() or tree_id
            authorship_family = authorship_by_tree.get((dataset["slug"], chosen_tree_id))
            if not authorship_family:
                fallback_digest = hashlib.sha256(
                    (str(dataset["slug"]) + ":" + chosen_tree_id).encode("utf-8")
                ).hexdigest()[:24]
                authorship_family = "openassistant:unselected-tree:" + fallback_digest
            pairs.append({
                "prompt": prompt_text,
                "chosen": chosen_text,
                "rejected": rejected_text,
                "source_id": dataset["source_id"],
                "source_record_ids": [
                    f"{dataset['slug']}:{parent_id}",
                    f"{dataset['slug']}:{chosen_id}",
                    f"{dataset['slug']}:{rejected_id}",
                ],
                "preference_signal": signal,
                "chosen_value": chosen_value,
                "rejected_value": rejected_value,
                "families": {
                    "origin": f"openassistant:{dataset['slug']}:tree:{tree_id}",
                    "authorship": authorship_family,
                    "task": f"openassistant:{dataset['slug']}:preference:{tree_id}",
                    "structure": f"openassistant:{dataset['slug']}:pair:{parent_id}:{chosen_id}:{rejected_id}",
                },
            })
    return pairs


def make_source_manifest() -> dict[str, Any]:
    sources = []
    for dataset in DATASETS:
        sources.append({
            "id": dataset["source_id"],
            "title": (
                "OpenAssistant Conversations Dataset "
                + dataset["slug"].upper()
                + " — mensagens PT-BR não sintéticas"
            ),
            "author": "OpenAssistant contributors (IDs individuais não são exportados)",
            "url": f"https://huggingface.co/datasets/{dataset['dataset_id']}",
            "license": LICENSE,
            "license_url": LICENSE_URL,
            "access_date": "2026-12-20",
            "dataset_revision": dataset["revision"],
            "dataset_file": dataset["file"],
            "dataset_file_sha256": dataset["sha256"],
            # Licença Apache-2.0 e autorização do proprietário ficam documentadas,
            # mas a permissão efetiva depende de três revisões humanas independentes
            # vinculadas ao SHA exato deste arquivo distribuído.
            "training_permission": False,
            "commercial_use_allowed": False,
            "legal_reviewed": False,
            "review_status": "pending_three_independent_reviews_bound_to_exact_dataset_file_sha256",
            "reviewed_document_sha256": dataset["sha256"],
            "content_review": {
                "reviewer_pseudonym": "",
                "decision": "pending",
                "review_date": "",
                "evidence_ref": "",
                "independent_from_project_owner": False,
                "document_sha256": dataset["sha256"],
                "edition_integrity_verified": False,
                "third_party_materials_reviewed": False,
                "privacy_reviewed": False
            },
            "independent_rights_review": {
                "reviewer_pseudonym": "",
                "decision": "pending",
                "review_date": "",
                "evidence_ref": "",
                "independent_from_project_owner": False,
                "document_sha256": dataset["sha256"],
                "jurisdiction_brazil": False,
                "rights_verified": False,
                "training_permitted": False,
                "adaptation_permitted": False
            },
            "commercial_review": {
                "reviewer_pseudonym": "",
                "decision": "pending",
                "review_date": "",
                "evidence_ref": "",
                "independent_from_project_owner": False,
                "document_sha256": dataset["sha256"],
                "model_training_permitted": False,
                "commercial_use_permitted": False,
                "checkpoint_distribution_permitted": False
            },
            "review_note": (
                "LICENÇA IDENTIFICADA; AUTORIZAÇÃO DE TREINO AINDA BLOQUEADA. O cartão oficial do dataset, "
                "na revisão imutável indicada, declara Apache-2.0. A licença concede "
                "permissão mundial, perpétua, sem royalties para reprodução e obras "
                "derivadas; não contém restrição não comercial. O projeto preserva "
                "atribuição, referência da revisão, cópia do LICENSE e avisos. "
                "Privacidade: user_id não é exportado, mensagens removidas/sintéticas "
                "e rótulos de PII/risco são filtrados, e contatos/IDs fiscais óbvios "
                "são redigidos. Isto documenta a licença e os controles técnicos; "
                "não é parecer jurídico formal. A aprovação do proprietário e a licença Apache-2.0 não substituem três revisões independentes do arquivo exato; a permissão efetiva continua false até essas revisões."
            ),
            "permission_reference": (
                f"https://huggingface.co/datasets/{dataset['dataset_id']}/resolve/"
                + dataset["revision"] + "/" + dataset["file"]
            ),
            "license_review": {
                "spdx": "Apache-2.0",
                "dataset_card_url": f"https://huggingface.co/datasets/{dataset['dataset_id']}",
                "dataset_revision": dataset["revision"],
                "license_url": LICENSE_URL,
                "commercial_use": "allowed_subject_to_apache_2_0_conditions",
                "attribution_required": True,
                "notice_required": True,
                "review_basis": (
                    "A página oficial do dataset identifica Apache-2.0; a seção 2 "
                    "concede direitos para reproduzir e preparar obras derivadas e "
                    "a seção 4 define avisos/atribuição para redistribuição."
                ),
                "reviewer": "project_owner",
                "review_date": "2026-12-21",
                "owner_authorization": {
                    "approved": True,
                    "approver": "project_owner",
                    "approval_date": "2026-12-21",
                    "approval_basis": "Autorização explícita já registrada pelo proprietário nesta conversa do projeto.",
                    "scope": "Pré-treinamento e SFT do BACHGPT v2 usando somente as revisões OASST1/OASST2 PT-BR fixadas neste manifesto.",
                    "independent_legal_opinion": False
                }
            },
            "training_authorization": {
                "approved": True,
                "approver": "project_owner",
                "approval_date": "2026-12-21",
                "scope": "BACHGPT v2 pretraining and SFT on the pinned OASST1/OASST2 PT-BR revisions",
                "source_revisions": [dataset["revision"]],
                "explicit_owner_approval": True
            },
            "privacy_controls": {
                "language": "pt-BR",
                "review_result": True,
                "deleted": False,
                "synthetic": False,
                "tree_state": "ready_for_export",
                "moderation_risk_labels_filtered": sorted(RISK_LABELS),
                "detoxify_thresholds_applied": True,
                "user_ids_exported": False,
                "source_record_ids_retained_for_provenance": True,
                "contact_details_redacted": True
            },
        })
    return {
        "schema_version": 1,
        "status": "pending_three_independent_reviews",
        "training_permission": False,
        "commercial_use_allowed": False,
        "legal_reviewed": False,
        "independent_reviews_complete": False,
        "sources": sources,
    }

def import_dataset(output_dir: str | Path, overwrite: bool = False) -> dict[str, Any]:
    target = Path(output_dir)
    if target.exists() and any(target.iterdir()) and not overwrite:
        raise FileExistsError(
            f"{target} já contém arquivos. Use --overwrite para substituir o candidato."
        )

    all_conversations = []
    per_dataset = {}
    redactions_total: Counter = Counter()
    seen_transcripts = set()
    all_preference_pairs = []
    seen_preference_pairs = set()
    total_rows = 0

    loaded_datasets = [(dataset, load_oasst_ready_messages(dataset)) for dataset in DATASETS]

    # Primeiro reconstrói exatamente os alvos supervisionados: respostas
    # assistant presentes nos caminhos escolhidos e respostas chosen por rank
    # humano. Alternativas rejeitadas não podem conectar famílias de autoria,
    # pois nunca recebem loss no SFT.
    selected_assistant_ids_by_dataset: dict[str, set[str]] = {}
    seen_preliminary_transcripts = set()
    seen_preliminary_preferences = set()
    for dataset, rows in loaded_datasets:
        slug = str(dataset["slug"])
        temporary_authorship = {
            (slug, str(row.get("message_tree_id", "")).strip()):
                "temporary:" + slug + ":" + str(row.get("message_tree_id", "")).strip()
            for row in rows
            if isinstance(row, dict)
            and not rejection_reason(row)
            and str(row.get("role", "")).casefold() == "assistant"
            and str(row.get("message_tree_id", "")).strip()
        }
        preliminary_conversations = build_conversations(
            rows, Counter(), dataset, Counter(), Counter(), temporary_authorship
        )
        preliminary_preferences = build_preference_pairs(
            rows, dataset, Counter(), temporary_authorship
        )
        raw_by_id = {
            str(row.get("message_id", "")): row
            for row in rows if isinstance(row, dict)
        }
        selected_ids: set[str] = set()
        for conversation in preliminary_conversations:
            transcript_key = tuple(
                (item["role"], item["content"])
                for item in conversation.get("messages", [])
            )
            if transcript_key in seen_preliminary_transcripts:
                continue
            seen_preliminary_transcripts.add(transcript_key)
            for source_record_id in conversation.get("source_record_ids", []):
                prefix = slug + ":"
                if not str(source_record_id).startswith(prefix):
                    continue
                message_id = str(source_record_id)[len(prefix):]
                source_row = raw_by_id.get(message_id)
                if source_row and str(source_row.get("role", "")).casefold() == "assistant":
                    selected_ids.add(message_id)
        for pair in preliminary_preferences:
            pair_key = (pair["prompt"], pair["chosen"], pair["rejected"])
            if pair_key in seen_preliminary_preferences:
                continue
            seen_preliminary_preferences.add(pair_key)
            source_ids = pair.get("source_record_ids") or []
            if len(source_ids) >= 2:
                prefix = slug + ":"
                chosen_id = str(source_ids[1])
                if chosen_id.startswith(prefix):
                    chosen_id = chosen_id[len(prefix):]
                    selected_ids.add(chosen_id)
        selected_assistant_ids_by_dataset[slug] = selected_ids

    authorship_by_tree = build_author_clusters_by_tree(
        loaded_datasets, selected_assistant_ids_by_dataset
    )
    authorship_map_for_reconstruction = complete_authorship_map_for_reconstruction(
        loaded_datasets, authorship_by_tree
    )
    cluster_sizes = Counter(authorship_by_tree.values())
    assistant_author_ids = {
        str(row.get("user_id", "")).strip()
        for dataset, rows in loaded_datasets
        for row in rows
        if isinstance(row, dict)
        and str(row.get("role", "")).casefold() == "assistant"
        and str(row.get("message_id", "")) in selected_assistant_ids_by_dataset.get(str(dataset["slug"]), set())
        and str(row.get("user_id", "")).strip()
    }
    assistant_author_revision_pairs = {
        (str(dataset["slug"]), str(row.get("user_id", "")).strip())
        for dataset, rows in loaded_datasets
        for row in rows
        if isinstance(row, dict)
        and str(row.get("role", "")).casefold() == "assistant"
        and str(row.get("message_id", "")) in selected_assistant_ids_by_dataset.get(str(dataset["slug"]), set())
        and str(row.get("user_id", "")).strip()
    }
    prompt_author_ids = {
        (str(dataset["slug"]), str(row.get("user_id", "")).strip())
        for dataset, rows in loaded_datasets
        for row in rows
        if isinstance(row, dict)
        and str(row.get("role", "")).casefold() == "prompter"
        and not rejection_reason(row)
        and str(row.get("user_id", "")).strip()
    }
    authorship_by_revision = {
        str(dataset["slug"]): summarize_assistant_authorship(
            [(dataset, rows)],
            {str(dataset["slug"]): selected_assistant_ids_by_dataset.get(str(dataset["slug"]), set())},
        )
        for dataset, rows in loaded_datasets
    }
    authorship_diagnostics = {
        "by_revision": authorship_by_revision,
        "eligible_trees": len(authorship_by_tree),
        "independent_author_clusters": len(cluster_sizes),
        "largest_cluster_tree_count": max(cluster_sizes.values(), default=0),
        "cluster_tree_count_distribution": dict(sorted(Counter(cluster_sizes.values()).items())),
        "assistant_target_author_count": len(assistant_author_ids),
        "assistant_target_author_revision_pairs": len(assistant_author_revision_pairs),
        "prompt_author_count_excluded_from_target_split": len(prompt_author_ids),
        "authorship_scope": "assistant_target_messages_used_as_sft_targets_only",
        "selected_assistant_target_message_count": sum(map(len, selected_assistant_ids_by_dataset.values())),
        "contributor_distribution": summarize_assistant_authorship(
            loaded_datasets, selected_assistant_ids_by_dataset
        ),
        "raw_user_ids_exported": False,
    }

    for dataset, rows in loaded_datasets:
        rejected: Counter = Counter()
        redactions: Counter = Counter()
        diagnostics: Counter = Counter()
        conversations = build_conversations(
            rows, rejected, dataset, redactions, diagnostics, authorship_map_for_reconstruction
        )
        conversations = retain_only_selected_assistant_targets(
            conversations,
            str(dataset["slug"]),
            selected_assistant_ids_by_dataset.get(str(dataset["slug"]), set()),
            rejected,
        )
        preference_redactions: Counter = Counter()
        preference_pairs = build_preference_pairs(
            rows, dataset, preference_redactions, authorship_map_for_reconstruction
        )
        # Uma preferência só pode contribuir para autoria se sua resposta
        # escolhida estiver na lista global de alvos supervisados selecionados.
        selected_ids = selected_assistant_ids_by_dataset.get(str(dataset["slug"]), set())
        selected_preference_pairs = []
        for pair in preference_pairs:
            source_ids = pair.get("source_record_ids") or []
            chosen_id = str(source_ids[1]) if len(source_ids) > 1 else ""
            prefix = str(dataset["slug"]) + ":"
            if chosen_id.startswith(prefix) and chosen_id[len(prefix):] in selected_ids:
                selected_preference_pairs.append(pair)
            else:
                rejected["preference_chosen_target_not_selected_after_global_dedupe"] += 1
        preference_pairs = selected_preference_pairs
        total_rows += len(rows)

        unique_conversations = []
        for conversation in conversations:
            key = tuple(
                (item["role"], item["content"])
                for item in conversation["messages"]
            )
            if key in seen_transcripts:
                rejected["duplicate_across_datasets"] += 1
                continue
            seen_transcripts.add(key)
            unique_conversations.append(conversation)

        all_conversations.extend(unique_conversations)

        unique_pairs = []
        for pair in preference_pairs:
            pair_key = (pair["prompt"], pair["chosen"], pair["rejected"])
            if pair_key in seen_preference_pairs:
                continue
            seen_preference_pairs.add(pair_key)
            unique_pairs.append(pair)
        all_preference_pairs.extend(unique_pairs)

        per_dataset[dataset["slug"]] = {
            "dataset_id": dataset["dataset_id"],
            "revision": dataset["revision"],
            "file": dataset["file"],
            "file_sha256": dataset["sha256"],
            "rows_read": len(rows),
            "published_ready_messages": dataset["published_ready_messages"],
            "eligible_conversation_paths": len(unique_conversations),
            "eligible_messages": len({
                message_id
                for row in unique_conversations
                for message_id in row["source_record_ids"]
            }),
            "human_preference_pairs": len(unique_pairs),
            "preference_signal_counts": dict(sorted(Counter(
                pair["preference_signal"] for pair in unique_pairs
            ).items())),
            "preference_pii_redactions": dict(sorted(preference_redactions.items())),
            "rejected_messages_by_reason": dict(sorted(rejected.items())),
            "reconstruction_diagnostics": dict(sorted(diagnostics.items())),
            "pii_redactions": dict(sorted(redactions.items())),
        }
        redactions_total.update(redactions)

    if len(all_conversations) < 10:
        raise ValueError(
            "Menos de 10 caminhos humanos pt-BR elegíveis após os filtros. "
            "Nenhum candidato foi gravado."
        )

    target.mkdir(parents=True, exist_ok=True)
    data_path = target / "conversas.jsonl"
    manifest_path = target / "fontes.json"
    report_path = target / "relatorio_importacao.json"
    preference_path = target / "preferencias.jsonl"

    with data_path.open("w", encoding="utf-8", newline="\n") as handle:
        for row in all_conversations:
            handle.write(json.dumps(row, ensure_ascii=False, sort_keys=True) + "\n")

    with preference_path.open("w", encoding="utf-8", newline="\n") as handle:
        for pair in all_preference_pairs:
            handle.write(json.dumps(pair, ensure_ascii=False, sort_keys=True) + "\n")

    manifest = make_source_manifest()
    manifest_path.write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    report = {
        "schema_version": 1,
        "status": "candidate_pending_three_independent_reviews",
        "datasets": per_dataset,
        "language": LANGUAGE,
        "license_reported_by_datasets": LICENSE,
        "rows_read_total": total_rows,
        "eligible_conversation_paths": len(all_conversations),
        "eligible_messages": len({
            (row["source_id"], message_id)
            for row in all_conversations
            for message_id in row["source_record_ids"]
        }),
        "human_preference_pairs": len(all_preference_pairs),
        "preference_signal_counts": dict(sorted(Counter(
            pair["preference_signal"] for pair in all_preference_pairs
        ).items())),
        "preference_training_started": False,
        "preference_dataset_separate_from_sft": True,
        "rejected_messages_by_reason": {
            slug: details["rejected_messages_by_reason"]
            for slug, details in per_dataset.items()
        },
        "source_record_ids_retained": True,
        "training_permission": False,
        "commercial_use_allowed": False,
        "legal_reviewed": False,
        "independent_reviews_complete": False,
        "training_started": False,
        "pii_redactions": dict(sorted(redactions_total.items())),
        "individual_user_ids_retained": False,
        "authorship_clusters_retained": True,
        "authorship_cluster_method": "connected_components_of_source_user_ids_then_opaque_tree_cluster_id",
        "authorship_diagnostics": authorship_diagnostics,
        "next_required_action": (
            "Obter três revisões humanas independentes, com SHA-256 do arquivo exato, " 
            "antes de habilitar qualquer autorização efetiva; depois preparar o SFT "
            "deduplicar perguntas/respostas, separar componentes de autoria e todas as "
            "famílias antes do treino; nenhum modelo será publicado sem passar o gate."
        ),
    }
    report["conversations_sha256"] = hashlib.sha256(data_path.read_bytes()).hexdigest()
    report["preferences_sha256"] = hashlib.sha256(preference_path.read_bytes()).hexdigest()
    report["source_manifest_sha256"] = hashlib.sha256(manifest_path.read_bytes()).hexdigest()
    report_path.write_text(
        json.dumps(report, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    return report


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--output-dir",
        default="corpus_conversas/candidatos/openassistant_ptbr",
    )
    parser.add_argument("--overwrite", action="store_true")
    args = parser.parse_args()
    report = import_dataset(args.output_dir, overwrite=args.overwrite)
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
