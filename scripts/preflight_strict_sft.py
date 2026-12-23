#!/usr/bin/env python3
"""Fail-closed SFT preflight for BACH.

No model is loaded and no weights are changed. The script mirrors the exact
family-connected split used by treinar_conversas.py, then counts assistant
content plus explicit EOS using the exact byte-BPE tokenizer file.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import random
import re
import sys
import unicodedata
from collections import Counter
from pathlib import Path
from typing import Any

from scripts.validar_consentimento_bach import ConsentValidationError, validate_record

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

ROLE_FIELDS = {
    "content_review": "content_quality",
    "independent_rights_review": "rights_and_license",
    "commercial_review": "commercial_and_checkpoint_scope",
}
REVIEW_REQUIRED = {
    "reviewer_pseudonym", "decision", "review_date", "evidence_ref",
    "independent_from_project_owner",
}
SOURCE_FLAGS = ("training_permission", "commercial_use_allowed", "legal_reviewed")
CONSENT_PERMISSION_FIELDS = (
    "transcription_and_storage", "generative_model_training", "sft_finetuning",
    "commercial_operation", "adaptation", "derived_checkpoint_distribution",
)
CONSENT_REVIEW_ROLES = {
    "content_quality", "rights_and_license",
    "commercial_and_checkpoint_scope", "privacy_and_pii",
}
OPAQUE_REF_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._:-]{2,127}$")
SHA256_RE = re.compile(r"^[a-fA-F0-9]{64}$")


class SFTPreflightError(ValueError):
    pass


def norm(value: Any) -> str:
    return " ".join(unicodedata.normalize("NFKC", str(value or "")).casefold().split())


def sha256_bytes(value: bytes) -> str:
    return hashlib.sha256(value).hexdigest()


def load_object(path: Path, label: str) -> dict[str, Any]:
    if not path.is_file():
        raise SFTPreflightError(f"{label} ausente: {path}")
    try:
        obj = json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        raise SFTPreflightError(f"{label} JSON inválido: {exc}") from exc
    if not isinstance(obj, dict):
        raise SFTPreflightError(f"{label} precisa ser um objeto JSON.")
    return obj


def validate_source_review(source: dict[str, Any], source_id: str) -> list[str]:
    blockers: list[str] = []
    reviewer_ids: list[str] = []
    for field, role in ROLE_FIELDS.items():
        review = source.get(field)
        if not isinstance(review, dict):
            blockers.append(f"{source_id}: falta revisão independente {field} ({role}).")
            continue
        missing = REVIEW_REQUIRED - set(review)
        if missing:
            blockers.append(f"{source_id}: {field} sem campos {sorted(missing)}.")
            continue
        reviewer = str(review.get("reviewer_pseudonym", "")).strip()
        if not reviewer:
            blockers.append(f"{source_id}: {field} sem pseudônimo do revisor.")
        reviewer_ids.append(reviewer.casefold())
        if review.get("decision") != "approved":
            blockers.append(f"{source_id}: {field} não está aprovado.")
        try:
            from datetime import date
            date.fromisoformat(str(review.get("review_date", "")))
        except ValueError:
            blockers.append(f"{source_id}: {field} tem data inválida.")
        if not OPAQUE_REF_RE.fullmatch(str(review.get("evidence_ref", ""))):
            blockers.append(f"{source_id}: {field} sem referência opaca de evidência.")
        if review.get("independent_from_project_owner") is not True:
            blockers.append(f"{source_id}: {field} não é independente do proprietário.")
    if len(reviewer_ids) == len(ROLE_FIELDS) and len(set(reviewer_ids)) != len(ROLE_FIELDS):
        blockers.append(f"{source_id}: os três revisores não são pessoas distintas.")
    for flag in SOURCE_FLAGS:
        if source.get(flag) is not True:
            blockers.append(f"{source_id}: {flag} não está aprovado.")
    return blockers


def _normalize_messages(row: dict[str, Any], line_no: int) -> list[dict[str, str]]:
    raw = row.get("messages")
    if raw is None:
        raw = [
            {"role": "user", "content": row.get("user", "")},
            {"role": "assistant", "content": row.get("assistant", "")},
        ]
    if not isinstance(raw, list) or len(raw) < 2 or len(raw) > 24:
        raise SFTPreflightError(f"Linha {line_no}: messages precisa ter de 2 a 24 turnos.")
    result: list[dict[str, str]] = []
    expected = "user"
    for index, item in enumerate(raw, 1):
        if not isinstance(item, dict):
            raise SFTPreflightError(f"Linha {line_no}, turno {index}: mensagem inválida.")
        role = item.get("role")
        content = str(item.get("content", "")).strip()
        if role not in {"user", "assistant"} or not content:
            raise SFTPreflightError(f"Linha {line_no}, turno {index}: papel ou conteúdo inválido.")
        if role != expected:
            raise SFTPreflightError(f"Linha {line_no}: turnos precisam alternar user/assistant.")
        result.append({"role": role, "content": content})
        expected = "assistant" if expected == "user" else "user"
    if result[0]["role"] != "user" or result[-1]["role"] != "assistant":
        raise SFTPreflightError(f"Linha {line_no}: conversa deve começar em user e terminar em assistant.")
    return result


def load_rows(data_path: Path) -> list[dict[str, Any]]:
    if not data_path.is_file():
        raise SFTPreflightError(f"Corpus de SFT ausente: {data_path}")
    rows: list[dict[str, Any]] = []
    seen: set[tuple[Any, ...]] = set()
    for line_no, line in enumerate(data_path.read_text(encoding="utf-8").splitlines(), 1):
        if not line.strip():
            continue
        try:
            row = json.loads(line)
        except json.JSONDecodeError as exc:
            raise SFTPreflightError(f"Linha {line_no}: JSON inválido: {exc}") from exc
        if not isinstance(row, dict):
            raise SFTPreflightError(f"Linha {line_no}: registro precisa ser um objeto.")
        messages = _normalize_messages(row, line_no)
        source_id = str(row.get("source_id", "")).strip()
        category = str(row.get("category", "")).strip()
        families = row.get("families")
        if not source_id or not category:
            raise SFTPreflightError(f"Linha {line_no}: source_id/category ausentes.")
        if not isinstance(families, dict) or any(
            not isinstance(families.get(field), str) or not families[field].strip()
            for field in ("origin", "authorship", "task", "structure")
        ):
            raise SFTPreflightError(f"Linha {line_no}: families.origin/authorship/task/structure ausentes.")
        generated_flags = ("ai_generated", "synthetic", "model_generated", "generated_by_model")
        if any(row.get(flag) is True for flag in generated_flags):
            raise SFTPreflightError(f"Linha {line_no}: conteúdo sintético/gerado por modelo não é elegível.")
        generated_desc = " ".join(str(row.get(field, "")) for field in (
            "assistant_response_origin", "response_origin", "generation_method",
            "content_origin", "assistant_origin",
        )).casefold()
        if any(term in generated_desc for term in ("synthetic", "ai-generated", "model-generated", "gerado por ia", "sintético", "sintetico")):
            raise SFTPreflightError(f"Linha {line_no}: descrição indica resposta gerada/sintética.")
        fam = {field: str(families[field]).strip() for field in ("origin", "authorship", "task", "structure")}
        transcript_key = tuple((m["role"], norm(m["content"])) for m in messages)
        key = (transcript_key, source_id, category, tuple((f, norm(fam[f])) for f in fam))
        if key in seen:
            raise SFTPreflightError(f"Linha {line_no}: conversa duplicada exata; não conte como exemplo novo.")
        seen.add(key)
        row["messages"] = messages
        row["source_id"] = source_id
        row["category"] = category
        row["families"] = fam
        row["_raw_line_sha256"] = sha256_bytes(line.encode("utf-8"))
        rows.append(row)
    if not rows:
        raise SFTPreflightError("Corpus de SFT vazio.")
    return rows


def split_conversations(rows: list[dict[str, Any]], seed: int) -> tuple[list[dict[str, Any]], list[dict[str, Any]], list[dict[str, Any]]]:
    """Mirror the component grouping and ratio used by treinar_conversas.py."""
    parent = list(range(len(rows)))
    rank = [0] * len(rows)

    def find(item: int) -> int:
        while parent[item] != item:
            parent[item] = parent[parent[item]]
            item = parent[item]
        return item

    def union(left: int, right: int) -> None:
        a, b = find(left), find(right)
        if a == b:
            return
        if rank[a] < rank[b]:
            a, b = b, a
        parent[b] = a
        if rank[a] == rank[b]:
            rank[a] += 1

    owners: dict[tuple[str, str], int] = {}
    for index, row in enumerate(rows):
        questions = "\n".join(m["content"] for m in row["messages"] if m["role"] == "user")
        keys = [("question", norm(questions))]
        for field in ("origin", "authorship", "task", "structure"):
            keys.append(("family:" + field, norm(row["families"][field])))
        for key in keys:
            if key in owners:
                union(index, owners[key])
            else:
                owners[key] = index

    components: dict[int, list[dict[str, Any]]] = {}
    for index, row in enumerate(rows):
        components.setdefault(find(index), []).append(row)
    groups = list(components.values())
    if len(groups) < 3:
        raise SFTPreflightError(
            f"Apenas {len(groups)} famílias conectadas; não é possível criar treino/validação/teste independentes."
        )
    random.Random(seed).shuffle(groups)
    n_test = max(1, round(len(groups) * 0.1))
    n_val = max(1, round(len(groups) * 0.1))
    n_train = len(groups) - n_test - n_val
    if n_train < 1:
        raise SFTPreflightError("Famílias independentes insuficientes para três partições.")
    return (
        [row for group in groups[:n_train] for row in group],
        [row for group in groups[n_train:n_train + n_val] for row in group],
        [row for group in groups[n_train + n_val:] for row in group],
    )


class ByteBPE:
    def __init__(self, obj: dict[str, Any], expected_vocab_size: int):
        if obj.get("type") != "byte-bpe-v2":
            raise SFTPreflightError("Tokenizer precisa ser byte-bpe-v2.")
        if obj.get("vocab_size") != expected_vocab_size:
            raise SFTPreflightError(
                f"Vocabulário tokenizer={obj.get('vocab_size')} difere do esperado {expected_vocab_size}."
            )
        self.eos_id = obj.get("eos_token_id")
        if not isinstance(self.eos_id, int) or self.eos_id != expected_vocab_size - 1:
            raise SFTPreflightError("EOS inválido ou não reservado ao final do vocabulário.")
        tokens = obj.get("tokens")
        merges = obj.get("merges")
        if not isinstance(tokens, list) or len(tokens) != expected_vocab_size - 1:
            raise SFTPreflightError("Lista de tokens não corresponde ao vocabulário byte-BPE v2.")
        if not isinstance(merges, list) or len(merges) != len(tokens) - 256:
            raise SFTPreflightError("Lista de merges não corresponde ao vocabulário byte-BPE v2.")
        self.ranks = {}
        for index, pair in enumerate(merges):
            if not isinstance(pair, list) or len(pair) != 2:
                raise SFTPreflightError("Merge BPE malformado.")
            left, right = int(pair[0]), int(pair[1])
            if left < 0 or right < 0 or left >= 256 + index or right >= 256 + index:
                raise SFTPreflightError("Merge BPE referencia token ainda não criado.")
            self.ranks[(left, right)] = index
        self.vocab_size = expected_vocab_size

    def encode(self, value: str) -> list[int]:
        ids = list(value.encode("utf-8"))
        while len(ids) > 1:
            best_rank = None
            best_pair = None
            for left, right in zip(ids, ids[1:]):
                rank = self.ranks.get((left, right))
                if rank is not None and (best_rank is None or rank < best_rank):
                    best_rank, best_pair = rank, (left, right)
            if best_pair is None:
                break
            new_id = 256 + best_rank
            out: list[int] = []
            index = 0
            while index < len(ids):
                if index + 1 < len(ids) and (ids[index], ids[index + 1]) == best_pair:
                    out.append(new_id)
                    index += 2
                else:
                    out.append(ids[index])
                    index += 1
            ids = out
        return ids


def count_assistant_tokens(rows: list[dict[str, Any]], tokenizer: ByteBPE) -> int:
    total = 0
    for row in rows:
        for message in row["messages"]:
            if message["role"] == "assistant":
                total += len(tokenizer.encode(message["content"] + "\n")) + 1  # explicit EOS
    return total


def validate_consent_records(
    rows: list[dict[str, Any]],
    data_path: Path,
    consent_records_path: Path | None,
) -> list[str]:
    blockers: list[str] = []
    manifest_path = data_path.parent / "fontes.json"
    manifest = load_object(manifest_path, "Manifesto do corpus") if manifest_path.is_file() else {}
    sources = {str(item.get("id", "")): item for item in manifest.get("sources", []) if isinstance(item, dict)}
    consent_required_sources = {
        source_id for source_id, source in sources.items()
        if source.get("consent_required") is True or source_id.startswith("BACH-HUMAN-CONSENT")
    }
    used_consent_sources = {row["source_id"] for row in rows} & consent_required_sources
    if not used_consent_sources:
        return blockers
    if consent_records_path is None or not consent_records_path.is_file():
        return ["Fontes humanas próprias exigem --consent-records com consentimento verificável por conversa."]
    records: dict[str, dict[str, Any]] = {}
    for line_no, line in enumerate(consent_records_path.read_text(encoding="utf-8").splitlines(), 1):
        if not line.strip():
            continue
        item = json.loads(line)
        cid = str(item.get("conversation_id", "")).strip()
        if not cid or cid in records:
            blockers.append(f"Consentimentos: conversation_id ausente/duplicado na linha {line_no}.")
            continue
        records[cid] = item
    for row in rows:
        if row["source_id"] not in used_consent_sources:
            continue
        cid = str(row.get("conversation_id", "")).strip()
        record = records.get(cid)
        if not cid or not isinstance(record, dict):
            blockers.append("Conversa humana sem registro individual de consentimento.")
            continue
        try:
            validate_record(record)
        except ConsentValidationError as exc:
            blockers.append(f"{cid}: consentimento inválido: {exc}")
        if record.get("content_sha256") != row["_raw_line_sha256"]:
            blockers.append(f"{cid}: hash do registro de consentimento diverge do texto efetivamente treinado.")
        if record.get("source_id") != row["source_id"]:
            blockers.append(f"{cid}: source_id do consentimento diverge do corpus.")
    return blockers


def audit_sft_preflight(
    data_path: str | Path,
    manifest_path: str | Path,
    tokenizer_path: str | Path,
    external_report_path: str | Path,
    external_holdout_dir: str | Path,
    *,
    split_seed: int = 20261213,
    expected_vocab_size: int = 2048,
    min_train_conversations: int = 500,
    min_assistant_tokens: int = 500_000,
    min_categories: int = 5,
    min_sources: int = 2,
    min_external_holdout: int = 25,
    consent_records_path: str | Path | None = None,
) -> dict[str, Any]:
    data_file = Path(data_path)
    manifest_file = Path(manifest_path)
    manifest = load_object(manifest_file, "Manifesto")
    external = load_object(Path(external_report_path), "Relatório de holdout externo")
    blockers: list[str] = []
    raw_data = data_file.read_bytes()
    raw_manifest = manifest_file.read_bytes()
    if external.get("status") != "prepared_and_validated":
        blockers.append("Preparação de holdouts externos não está validada.")
    if external.get("no_external_holdout_in_training") is not True:
        blockers.append("Relatório não confirma holdouts externos disjuntos.")
    if external.get("sft_dataset_sha256") != sha256_bytes(raw_data):
        blockers.append("SHA-256 do SFT não corresponde à partição train preparada.")
    if external.get("source_manifest_sha256") != sha256_bytes(raw_manifest):
        blockers.append("SHA-256 do manifesto de origem não corresponde ao manifesto SFT.")
    if not isinstance(external.get("external_validation_holdout"), int) or external["external_validation_holdout"] < min_external_holdout:
        blockers.append(f"Holdout externo de validação abaixo de {min_external_holdout} conversas.")
    if not isinstance(external.get("external_test_holdout"), int) or external["external_test_holdout"] < min_external_holdout:
        blockers.append(f"Holdout externo de teste abaixo de {min_external_holdout} conversas.")
    holdout_root = Path(external_holdout_dir)
    validation_path = holdout_root / "validation.jsonl"
    test_path = holdout_root / "test.jsonl"
    if not validation_path.is_file() or not test_path.is_file():
        blockers.append("Arquivos reais de validation.jsonl/test.jsonl externos ausentes.")
        validation_rows_external, test_rows_external = [], []
    else:
        validation_bytes = validation_path.read_bytes()
        test_bytes = test_path.read_bytes()
        if external.get("validation_holdout_sha256") != sha256_bytes(validation_bytes):
            blockers.append("SHA-256 do holdout externo de validação diverge do relatório.")
        if external.get("test_holdout_sha256") != sha256_bytes(test_bytes):
            blockers.append("SHA-256 do holdout externo de teste diverge do relatório.")
        validation_rows_external = load_rows(validation_path)
        test_rows_external = load_rows(test_path)
        if len(validation_rows_external) != external.get("external_validation_holdout"):
            blockers.append("Contagem real de validation.jsonl diverge do relatório.")
        if len(test_rows_external) != external.get("external_test_holdout"):
            blockers.append("Contagem real de test.jsonl diverge do relatório.")
    rows = load_rows(data_file)
    source_list = manifest.get("sources")
    if not isinstance(source_list, list):
        raise SFTPreflightError("Manifesto SFT precisa conter sources.")
    source_by_id = {
        str(source.get("id", "")): source
        for source in source_list if isinstance(source, dict) and str(source.get("id", "")).strip()
    }
    if len(source_by_id) != len(source_list):
        blockers.append("Manifesto contém IDs de fontes ausentes ou duplicados.")
    used_sources = {row["source_id"] for row in rows}
    external_sources = {row["source_id"] for row in validation_rows_external + test_rows_external}
    all_used_sources = used_sources | external_sources
    for source_id in sorted(all_used_sources):
        source = source_by_id.get(source_id)
        if source is None:
            blockers.append(f"Fonte usada sem manifesto: {source_id}.")
            continue
        blockers.extend(validate_source_review(source, source_id))
    if all_used_sources - set(source_by_id):
        blockers.append("Há conversas/holdouts que referenciam source_id fora do manifesto.")
    def identity_keys(row: dict[str, Any]) -> set[tuple[str, str]]:
        question = "\\n".join(m["content"] for m in row["messages"] if m["role"] == "user")
        keys = {("question", norm(question))}
        for field in ("origin", "authorship", "task", "structure"):
            keys.add(("family:" + field, norm(row["families"][field])))
        return keys
    train_keys = set().union(*(identity_keys(row) for row in rows))
    validation_keys = set().union(*(identity_keys(row) for row in validation_rows_external)) if validation_rows_external else set()
    test_keys = set().union(*(identity_keys(row) for row in test_rows_external)) if test_rows_external else set()
    if train_keys & validation_keys:
        blockers.append("Pergunta/família do treino também aparece no holdout externo de validação.")
    if train_keys & test_keys:
        blockers.append("Pergunta/família do treino também aparece no holdout externo de teste.")
    if validation_keys & test_keys:
        blockers.append("Pergunta/família aparece nos dois holdouts externos.")
    tokenizer = ByteBPE(load_object(Path(tokenizer_path), "Tokenizer"), expected_vocab_size)
    train_rows, validation_rows, test_rows = split_conversations(rows, split_seed)
    assistant_tokens = count_assistant_tokens(train_rows, tokenizer)
    categories = {row["category"] for row in train_rows}
    train_sources = {row["source_id"] for row in train_rows}
    if len(train_rows) < min_train_conversations:
        blockers.append(f"Conversas internas de treino: {len(train_rows)}; mínimo {min_train_conversations}.")
    if assistant_tokens < min_assistant_tokens:
        blockers.append(f"Tokens supervisionados assistant: {assistant_tokens}; mínimo {min_assistant_tokens}.")
    if len(categories) < min_categories:
        blockers.append(f"Categorias no treino: {len(categories)}; mínimo {min_categories}.")
    if len(train_sources) < min_sources:
        blockers.append(f"Fontes no treino: {len(train_sources)}; mínimo {min_sources}.")
    blockers.extend(validate_consent_records(rows, data_file, Path(consent_records_path) if consent_records_path else None))
    return {
        "schema_version": 1,
        "status": "passed" if not blockers else "blocked",
        "blockers": blockers,
        "summary": {
            "input_conversations": len(rows),
            "train_conversations": len(train_rows),
            "internal_validation_conversations": len(validation_rows),
            "internal_test_conversations": len(test_rows),
            "assistant_trainable_tokens_including_eos": assistant_tokens,
            "train_categories": sorted(categories),
            "train_sources": sorted(train_sources),
            "external_validation_conversations": external.get("external_validation_holdout"),
            "external_test_conversations": external.get("external_test_holdout"),
            "actual_external_validation_conversations": len(validation_rows_external),
            "actual_external_test_conversations": len(test_rows_external),
            "split_seed": split_seed,
            "tokenizer_vocab_size": tokenizer.vocab_size,
        },
        "sft_started": False,
        "checkpoint_modified": False,
        "publication_approved": False,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data", required=True)
    parser.add_argument("--manifest", required=True)
    parser.add_argument("--tokenizer", required=True)
    parser.add_argument("--external-holdout-report", required=True)
    parser.add_argument("--external-holdout-dir", required=True)
    parser.add_argument("--consent-records")
    parser.add_argument("--split-seed", type=int, default=20261213)
    parser.add_argument("--expected-vocab-size", type=int, default=2048)
    parser.add_argument("--min-train-conversations", type=int, default=500)
    parser.add_argument("--min-assistant-tokens", type=int, default=500_000)
    parser.add_argument("--min-categories", type=int, default=5)
    parser.add_argument("--min-sources", type=int, default=2)
    parser.add_argument("--min-external-holdout", type=int, default=25)
    parser.add_argument("--report")
    args = parser.parse_args()
    try:
        report = audit_sft_preflight(
            args.data, args.manifest, args.tokenizer, args.external_holdout_report,
            args.external_holdout_dir,
            split_seed=args.split_seed,
            expected_vocab_size=args.expected_vocab_size,
            min_train_conversations=args.min_train_conversations,
            min_assistant_tokens=args.min_assistant_tokens,
            min_categories=args.min_categories,
            min_sources=args.min_sources,
            min_external_holdout=args.min_external_holdout,
            consent_records_path=args.consent_records,
        )
    except (OSError, json.JSONDecodeError, SFTPreflightError, KeyError, TypeError) as exc:
        print(json.dumps({"status": "invalid", "error": str(exc)}, ensure_ascii=False, indent=2), file=sys.stderr)
        raise SystemExit(2) from exc
    rendered = json.dumps(report, ensure_ascii=False, indent=2)
    if args.report:
        Path(args.report).parent.mkdir(parents=True, exist_ok=True)
        Path(args.report).write_text(rendered + "\n", encoding="utf-8")
    print(rendered)
    raise SystemExit(0 if report["status"] == "passed" else 1)


if __name__ == "__main__":
    main()
