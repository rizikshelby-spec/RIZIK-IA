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



def _selected_assistant_authors_by_tree(
    dataset: dict[str, Any],
    rows: list[dict[str, Any]],
) -> dict[tuple[str, str], set[str]]:
    """Retorna somente autores de respostas que entram em caminhos SFT escolhidos.

    Respostas alternativas rejeitadas por rank/quality não são alvos SFT e não
    podem conectar artificialmente as famílias de autoria do SFT. Quando não
    existe sinal explícito de preferência, todos os ramos elegíveis continuam
    sendo considerados, tal como em build_conversations.
    """
    slug = str(dataset["slug"])
    eligible_by_id: dict[str, dict[str, Any]] = {}
    for row in rows:
        if not isinstance(row, dict) or rejection_reason(row):
            continue
        message_id = str(row["message_id"])
        if message_id in eligible_by_id:
            raise ValueError(f"message_id duplicado no OASST: {message_id}")
        eligible_by_id[message_id] = row

    children: dict[str, list[dict[str, Any]]] = defaultdict(list)
    roots: list[dict[str, Any]] = []
    for row in eligible_by_id.values():
        parent_id = row.get("parent_id")
        parent_key = str(parent_id).strip() if parent_id is not None else ""
        role = str(row.get("role", "")).casefold()
        if parent_key and parent_key in eligible_by_id:
            children[parent_key].append(row)
        elif role == "prompter":
            roots.append(row)

    authors_by_tree: dict[tuple[str, str], set[str]] = defaultdict(set)
    visited_nodes: set[str] = set()

    def walk(node: dict[str, Any], path: list[dict[str, Any]], tree_id: str) -> None:
        message_id = str(node["message_id"])
        if message_id in visited_nodes or len(path) >= MAX_MESSAGES:
            return
        visited_nodes.add(message_id)
        next_path = path + [node]
        node_role = str(node.get("role", "")).casefold()
        descendants = children.get(message_id, [])
        valid_children = [
            child for child in descendants
            if str(child.get("role", "")).casefold() != node_role
            and str(child["message_id"]) not in visited_nodes
        ]
        selected_children = _select_preferred_assistant_children(
            node, valid_children, Counter()
        )

        if not selected_children:
            if node_role != "assistant" or len(next_path) < 2:
                return
            roles = [str(item.get("role", "")).casefold() for item in next_path]
            if roles[0] != "prompter" or roles[-1] != "assistant":
                return
            if any(roles[index] == roles[index - 1] for index in range(1, len(roles))):
                return
            for item in next_path:
                if str(item.get("role", "")).casefold() != "assistant":
                    continue
                user_id = str(item.get("user_id", "")).strip()
                if user_id:
                    authors_by_tree[(slug, tree_id)].add(user_id)
            return

        for child in selected_children:
            walk(child, next_path, tree_id)

    for root in roots:
        tree_id = str(root.get("message_tree_id", "")).strip()
        if tree_id:
            walk(root, [], tree_id)

    # Recupera segmentos que ficaram inalcançáveis após ancestrais filtrados,
    # usando a mesma regra de início adotada por build_conversations.
    for row in eligible_by_id.values():
        message_id = str(row["message_id"])
        if str(row.get("role", "")).casefold() != "prompter" or message_id in visited_nodes:
            continue
        tree_id = str(row.get("message_tree_id", "")).strip()
        if tree_id:
            walk(row, [], tree_id)

    return dict(authors_by_tree)


def build_author_clusters_by_tree(
    datasets_with_rows: list[tuple[dict[str, Any], list[dict[str, Any]]]]
) -> dict[tuple[str, str], str]:
    """Agrupa árvores pelos autores das respostas selecionadas para o SFT.

    IDs originais são usados somente em memória. Autores de prompt e autores
    de respostas alternativas descartadas por rank/quality não conectam
    árvores do SFT; os caminhos sem preferência explícita continuam juntos.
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
        selected_authors = _selected_assistant_authors_by_tree(dataset, rows)
        for tree_key, author_ids in selected_authors.items():
            if not author_ids:
                continue
            _, tree_id = tree_key
            tree_node = "tree:" + slug + ":" + tree_id
            tree_nodes[tree_key] = tree_node
            for user_id in author_ids:
                union(tree_node, "assistant-author:" + user_id)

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


def summarize_authorship_diagnostics(
    datasets_with_rows: list[tuple[dict[str, Any], list[dict[str, Any]]]],
    authorship_by_tree: dict[tuple[str, str], str],
    conversations: list[dict[str, Any]],
) -> dict[str, Any]:
    """Mede concentração por autor, componente e caminho exportado sem expor IDs."""
    assistant_author_tree_counts: Counter = Counter()
    prompt_author_ids: set[str] = set()

    for dataset, rows in datasets_with_rows:
        selected_by_tree = _selected_assistant_authors_by_tree(dataset, rows)
        for selected_authors in selected_by_tree.values():
            # Cada autor conta no máximo uma vez por árvore, não por mensagem.
            assistant_author_tree_counts.update(selected_authors)

        prompt_author_ids.update(
            str(row.get("user_id", "")).strip()
            for row in rows
            if isinstance(row, dict)
            and str(row.get("role", "")).casefold() == "prompter"
            and not rejection_reason(row)
            and str(row.get("user_id", "")).strip()
        )

    author_tree_degrees = sorted(assistant_author_tree_counts.values(), reverse=True)
    author_degree_histogram = {
        "1": sum(degree == 1 for degree in author_tree_degrees),
        "2-5": sum(2 <= degree <= 5 for degree in author_tree_degrees),
        "6-10": sum(6 <= degree <= 10 for degree in author_tree_degrees),
        "11-25": sum(11 <= degree <= 25 for degree in author_tree_degrees),
        "26-50": sum(26 <= degree <= 50 for degree in author_tree_degrees),
        "51+": sum(degree >= 51 for degree in author_tree_degrees),
    }

    tree_cluster_sizes = Counter(authorship_by_tree.values())
    conversation_cluster_sizes: Counter = Counter()
    for index, row in enumerate(conversations):
        families = row.get("families") if isinstance(row, dict) else None
        cluster_id = families.get("authorship") if isinstance(families, dict) else None
        if not isinstance(cluster_id, str) or not cluster_id.strip():
            raise ValueError(
                f"Conversa exportada {index} não possui família de autoria opaca."
            )
        conversation_cluster_sizes[cluster_id] += 1

    eligible_trees = len(authorship_by_tree)
    total_conversations = len(conversations)
    max_author_trees = max(author_tree_degrees, default=0)
    largest_tree_cluster = max(tree_cluster_sizes.values(), default=0)
    largest_conversation_cluster = max(conversation_cluster_sizes.values(), default=0)

    share = lambda numerator, denominator: round(numerator / denominator, 6) if denominator else 0.0
    return {
        "eligible_trees": eligible_trees,
        "independent_author_clusters": len(tree_cluster_sizes),
        "largest_cluster_tree_count": largest_tree_cluster,
        "largest_cluster_tree_share": share(largest_tree_cluster, eligible_trees),
        "cluster_tree_count_distribution": dict(sorted(Counter(tree_cluster_sizes.values()).items())),
        "exported_conversation_paths": total_conversations,
        "largest_cluster_conversation_count": largest_conversation_cluster,
        "largest_cluster_conversation_share": share(largest_conversation_cluster, total_conversations),
        "cluster_conversation_count_distribution": dict(sorted(Counter(
            conversation_cluster_sizes.values()
        ).items())),
        "assistant_target_author_count": len(assistant_author_tree_counts),
        "max_trees_per_assistant_author": max_author_trees,
        "max_assistant_author_tree_share": share(max_author_trees, eligible_trees),
        "assistant_author_concentration": (
            "one_author_accounts_for_at_least_half_of_eligible_trees"
            if eligible_trees and max_author_trees / eligible_trees >= 0.5
            else "no_single_author_accounts_for_half_of_eligible_trees"
        ),
        "top_10_assistant_author_tree_counts": author_tree_degrees[:10],
        "assistant_author_tree_degree_histogram": author_degree_histogram,
        "prompt_author_count_excluded_from_target_split": len(prompt_author_ids),
        "authorship_scope": "assistant_target_authors_only",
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
    authorship_by_tree = authorship_by_tree or build_author_clusters_by_tree([(dataset, all_rows)])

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
            conversations.append({
                "messages": messages,
                "source_id": dataset["source_id"],
                "source_record_ids": [
                    f"{dataset['slug']}:{item['message_id']}" for item in next_path
                ],
                "category": infer_category(messages),
                "families": {
                    "origin": f"openassistant:{dataset['slug']}:tree:{tree_id}",
                    # Árvores que compartilham qualquer participante ficam no mesmo split.
                    "authorship": authorship_by_tree[(dataset["slug"], tree_id)],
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




def assistant_author_family(user_id: str) -> str:
    """Gera família opaca para o autor da resposta assistant supervisionada."""
    raw = str(user_id or "").strip()
    if not raw:
        raise ValueError("Resposta assistant sem identidade de autoria.")
    digest = hashlib.sha256(
        ("openassistant:assistant-target-author:" + raw).encode("utf-8")
    ).hexdigest()[:24]
    return "openassistant:assistant-author:" + digest


def build_assistant_turn_examples(
    conversations: list[dict[str, Any]],
    source_rows: list[dict[str, Any]],
    dataset: dict[str, Any],
) -> list[dict[str, Any]]:
    """Transforma diálogos humanos em alvos por turno sem misturar coautores.

    Cada exemplo supervisiona uma única resposta assistant. O contexto inclui
    todas as mensagens do usuário anteriores e apenas respostas assistant
    escritas pelo mesmo autor da resposta-alvo. Respostas de outros autores
    ficam fora do exemplo para evitar vazamento entre partições.
    """
    raw_by_id: dict[str, dict[str, Any]] = {}
    for row in source_rows:
        if isinstance(row, dict):
            raw_by_id[str(row.get("message_id", "")).strip()] = row

    slug = str(dataset["slug"])
    results: list[dict[str, Any]] = []
    seen_targets: set[str] = set()

    for conversation in conversations:
        messages = conversation.get("messages") or []
        record_ids = conversation.get("source_record_ids") or []
        if len(messages) != len(record_ids):
            raise ValueError("Mensagens e source_record_ids perderam alinhamento.")

        prior_user_turns: list[tuple[str, str]] = []
        for index, message in enumerate(messages):
            source_record = str(record_ids[index])
            message_id = source_record.split(":", 1)[1] if ":" in source_record else source_record
            role = str(message.get("role", "")).casefold()
            content = str(message.get("content", "")).strip()
            if role == "user":
                prior_user_turns.append((message_id, content))
                continue
            if role != "assistant":
                continue

            raw_target = raw_by_id.get(message_id)
            target_author = str((raw_target or {}).get("user_id", "")).strip()
            if not target_author or not prior_user_turns or not content:
                continue
            if message_id in seen_targets:
                continue

            target_author_family = assistant_author_family(target_author)
            retained: list[tuple[str, str, str]] = []
            for previous_index in range(index):
                previous = messages[previous_index]
                previous_role = str(previous.get("role", "")).casefold()
                previous_record = str(record_ids[previous_index])
                previous_id = previous_record.split(":", 1)[1] if ":" in previous_record else previous_record
                previous_text = str(previous.get("content", "")).strip()
                if not previous_text:
                    continue
                if previous_role == "user":
                    retained.append(("user", previous_text, previous_id))
                elif previous_role == "assistant":
                    previous_raw = raw_by_id.get(previous_id) or {}
                    previous_author = str(previous_raw.get("user_id", "")).strip()
                    if previous_author == target_author:
                        retained.append(("assistant", previous_text, previous_id))

            retained.append(("assistant", content, message_id))
            merged: list[dict[str, Any]] = []
            for retained_role, retained_text, retained_id in retained:
                if merged and merged[-1]["role"] == retained_role:
                    merged[-1]["content"] += "\n\n" + retained_text
                    merged[-1]["source_record_ids"].append(f"{slug}:{retained_id}")
                else:
                    merged.append({
                        "role": retained_role,
                        "content": retained_text,
                        "source_record_ids": [f"{slug}:{retained_id}"],
                    })

            if not merged or merged[0]["role"] != "user" or merged[-1]["role"] != "assistant":
                continue
            if any(
                merged[position]["role"] == merged[position - 1]["role"]
                for position in range(1, len(merged))
            ):
                continue

            user_context = "\n\n".join(
                item["content"] for item in merged if item["role"] == "user"
            )
            current_prompt_id = prior_user_turns[-1][0]
            assistant_ids = [
                record for item in merged for record in item["source_record_ids"]
            ]
            final_messages = [
                {"role": item["role"], "content": item["content"]}
                for item in merged
            ]
            result = {
                "user": user_context,
                "assistant": content,
                "messages": final_messages,
                "source_id": conversation["source_id"],
                "source_record_ids": assistant_ids,
                "category": infer_category(final_messages),
                "families": {
                    "origin": f"openassistant:{slug}:prompt:{current_prompt_id}",
                    "authorship": target_author_family,
                    "task": f"openassistant:{slug}:target:{message_id}",
                    "structure": f"openassistant:{slug}:single-target:{message_id}",
                },
                "dialogue_context_turns": len(prior_user_turns),
                "context_policy": "user_history_and_same_author_assistant_history_only",
            }
            results.append(result)
            seen_targets.add(message_id)

    return results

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
    authorship_by_tree = authorship_by_tree or build_author_clusters_by_tree([(dataset, rows)])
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
            if len(chosen_rows) > 1:
                quality = [
                    (_label_values(row.get("labels")).get("quality"), row)
                    for row in chosen_rows
                ]
                scored = [(score, row) for score, row in quality if score is not None]
                if scored:
                    best_quality = max(score for score, _ in scored)
                    chosen_rows = [row for score, row in scored if score == best_quality]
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
        if not tree_id or (dataset["slug"], tree_id) not in authorship_by_tree:
            # A preferência só pode ser exportada quando o prompt pertence a
            # uma árvore com pelo menos uma resposta SFT selecionada e autora identificada.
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
                    "authorship": authorship_by_tree[(dataset["slug"], tree_id)],
                    "task": f"openassistant:{dataset['slug']}:preference-target:{chosen_id}",
                    "structure": f"openassistant:{dataset['slug']}:chosen-response:{chosen_id}",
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
            "training_permission": True,
            "commercial_use_allowed": True,
            "legal_reviewed": True,
            "review_status": "apache_2_0_license_verified_with_privacy_filters",
            "review_note": (
                "LICENÇA VERIFICADA PARA TREINAMENTO. O cartão oficial do dataset, "
                "na revisão imutável indicada, declara Apache-2.0. A licença concede "
                "permissão mundial, perpétua, sem royalties para reprodução e obras "
                "derivadas; não contém restrição não comercial. O projeto preserva "
                "atribuição, referência da revisão, cópia do LICENSE e avisos. "
                "Privacidade: user_id não é exportado, mensagens removidas/sintéticas "
                "e rótulos de PII/risco são filtrados, e contatos/IDs fiscais óbvios "
                "são redigidos. Isto documenta a licença e os controles técnicos; "
                "não é parecer jurídico formal."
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
    return {"schema_version": 1, "sources": sources}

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
    authorship_by_tree = build_author_clusters_by_tree(loaded_datasets)
    cluster_sizes = Counter(authorship_by_tree.values())
    assistant_author_tree_counts: Counter = Counter()
    for dataset, rows in loaded_datasets:
        selected_by_tree = _selected_assistant_authors_by_tree(dataset, rows)
        for selected_authors in selected_by_tree.values():
            assistant_author_tree_counts.update(selected_authors)
    assistant_author_ids = set(assistant_author_tree_counts)
    prompt_author_ids = {
        str(row.get("user_id", "")).strip()
        for dataset, rows in loaded_datasets
        for row in rows
        if isinstance(row, dict)
        and str(row.get("role", "")).casefold() == "prompter"
        and not rejection_reason(row)
        and str(row.get("user_id", "")).strip()
    }
    author_tree_degrees = sorted(assistant_author_tree_counts.values(), reverse=True)
    author_degree_histogram = {
        "1": sum(degree == 1 for degree in author_tree_degrees),
        "2-5": sum(2 <= degree <= 5 for degree in author_tree_degrees),
        "6-10": sum(6 <= degree <= 10 for degree in author_tree_degrees),
        "11-25": sum(11 <= degree <= 25 for degree in author_tree_degrees),
        "26-50": sum(26 <= degree <= 50 for degree in author_tree_degrees),
        "51+": sum(degree >= 51 for degree in author_tree_degrees),
    }
    authorship_diagnostics = {
        "eligible_trees": len(authorship_by_tree),
        "independent_author_clusters": len(cluster_sizes),
        "largest_cluster_tree_count": max(cluster_sizes.values(), default=0),
        "cluster_tree_count_distribution": dict(sorted(Counter(cluster_sizes.values()).items())),
        "assistant_target_author_count": len(assistant_author_ids),
        "max_trees_per_assistant_author": max(author_tree_degrees, default=0),
        "top_10_assistant_author_tree_counts": author_tree_degrees[:10],
        "assistant_author_tree_degree_histogram": author_degree_histogram,
        "prompt_author_count_excluded_from_target_split": len(prompt_author_ids),
        "authorship_scope": "assistant_target_authors_only",
        "raw_user_ids_exported": False,
    }

    for dataset, rows in loaded_datasets:
        rejected: Counter = Counter()
        redactions: Counter = Counter()
        diagnostics: Counter = Counter()
        conversations = build_conversations(
            rows, rejected, dataset, redactions, diagnostics, authorship_by_tree
        )
        preference_redactions: Counter = Counter()
        preference_pairs = build_preference_pairs(
            rows, dataset, preference_redactions, authorship_by_tree
        )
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

    authorship_diagnostics = summarize_authorship_diagnostics(
        loaded_datasets, authorship_by_tree, all_conversations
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
        "status": "license_verified_candidate_ready_for_training",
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
        "training_permission": True,
        "commercial_use_allowed": True,
        "legal_reviewed": True,
        "training_started": False,
        "pii_redactions": dict(sorted(redactions_total.items())),
        "individual_user_ids_retained": False,
        "authorship_clusters_retained": True,
        "authorship_cluster_method": "connected_components_of_source_user_ids_then_opaque_tree_cluster_id",
        "authorship_diagnostics": authorship_diagnostics,
        "next_required_action": (
            "Preparar o SFT usando conversas e respostas escolhidas por rank humano, "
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
