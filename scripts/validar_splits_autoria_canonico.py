#!/usr/bin/env python3
"""Fail-closed validator for BACH's canonical, still-quarantined author split proposal."""
from __future__ import annotations

import argparse
import json
import math
from pathlib import Path
from typing import Any

DEFAULT_MANIFEST = Path("data/gutenberg_candidates/author-splits-canonical-2026-12-23.json")

EXPECTED_IDS = {
    "69229", "74854", "67594", "62525", "67831", "69187",
    "68541", "68635", "74475", "62896", "71724", "38496",
    "67724", "67725",
}
EXPECTED_PARTITIONS = {
    "pretrain_train": {"69229", "74854", "67594", "62525"},
    "validation_holdout": {"67831"},
    "test_holdout": {"69187"},
    "hold": {"68541", "68635", "74475", "62896", "71724", "38496", "67724", "67725"},
}


def validate(path: str | Path = DEFAULT_MANIFEST) -> dict[str, Any]:
    data = json.loads(Path(path).read_text(encoding="utf-8"))
    if data.get("manifest_id") != "BACH-AUTHOR-SPLITS-CANONICAL-2026-12-23":
        raise ValueError("Manifesto canônico ausente ou ID divergente.")
    if data.get("status") != "single_proposal_quarantined_pending_human_rights_review":
        raise PermissionError("O manifesto precisa continuar em quarentena.")

    for key in (
        "training_permission", "commercial_use_allowed",
        "checkpoint_distribution_permission", "legal_reviewed",
        "active_corpus_modified", "pretraining_started", "sft_started",
        "weights_modified", "checkpoints_modified", "publication_approved",
    ):
        if data.get("permissions", {}).get(key) is not False:
            raise PermissionError(f"{key} precisa permanecer false.")

    partitions = data.get("partitions", {})
    if set(partitions) != set(EXPECTED_PARTITIONS):
        raise ValueError("As quatro partições precisam estar presentes sem nomes alternativos.")

    all_rows = []
    actual_ids: dict[str, set[str]] = {}
    for partition, expected in EXPECTED_PARTITIONS.items():
        rows = partitions.get(partition, [])
        ids = {str(row.get("ebook_id", "")) for row in rows}
        if ids != expected or len(rows) != len(expected):
            raise ValueError(f"IDs/obras divergentes na partição {partition}.")
        actual_ids[partition] = ids
        all_rows.extend(rows)

    all_ids = [str(row.get("ebook_id", "")) for row in all_rows]
    if set(all_ids) != EXPECTED_IDS or len(all_ids) != len(EXPECTED_IDS):
        raise ValueError("Cada uma das 14 obras deve aparecer exatamente uma vez.")

    for row in all_rows:
        if row.get("permissions", {}).get("training_permission") is not False:
            raise PermissionError(f"Permissão de treinamento habilitada para eBook {row.get('ebook_id')}.")
        if row.get("permissions", {}).get("commercial_use_allowed") is not False:
            raise PermissionError(f"Uso comercial habilitado para eBook {row.get('ebook_id')}.")
        if row.get("permissions", {}).get("checkpoint_distribution_permission") is not False:
            raise PermissionError(f"Distribuição de checkpoint habilitada para eBook {row.get('ebook_id')}.")
        if row.get("permissions", {}).get("legal_reviewed") is not False:
            raise PermissionError(f"Revisão jurídica marcada como concluída para eBook {row.get('ebook_id')}.")
        hashes = row.get("file_hashes", {})
        if hashes.get("hash_status") != "awaiting_official_file_and_independent_verification":
            raise PermissionError("Hashes só podem ser promovidos após recebimento e verificação do arquivo oficial.")
        for field in ("official_source_file_sha256", "cleaned_text_sha256"):
            value = hashes.get(field)
            if value is not None and (len(str(value)) != 64 or any(c not in "0123456789abcdef" for c in str(value).lower())):
                raise ValueError(f"{field} inválido para eBook {row.get('ebook_id')}.")

    baseline_authors = set(data.get("baseline", {}).get("approved_training_authors", []))
    if baseline_authors != {"Machado de Assis", "Lima Barreto"}:
        raise ValueError("A autoria-base precisa corresponder à medição histórica documentada.")

    train_authors = baseline_authors | {row["author"] for row in partitions["pretrain_train"]}
    validation_authors = {row["author"] for row in partitions["validation_holdout"]}
    test_authors = {row["author"] for row in partitions["test_holdout"]}
    if train_authors & validation_authors:
        raise ValueError("Validation contém autoria que já aparece no treino.")
    if train_authors & test_authors:
        raise ValueError("Test contém autoria que já aparece no treino.")
    if validation_authors & test_authors:
        raise ValueError("Validation e test compartilham autoria; holdouts devem ser independentes.")

    train_characters = sum(int(row["projected_clean_characters"]) for row in partitions["pretrain_train"])
    if train_characters != int(data.get("proposed_new_train_character_count", -1)):
        raise ValueError("Projeção de caracteres do treino não corresponde aos registros.")
    combined = int(data["baseline_train_character_count"]) + train_characters
    if combined != int(data.get("proposed_combined_literary_train_character_count", -1)):
        raise ValueError("Projeção combinada de caracteres divergente.")
    machado_share = int(data["baseline_machado_character_count"]) / combined
    if not math.isclose(machado_share, float(data.get("projected_machado_share", -1)), rel_tol=0, abs_tol=1e-9):
        raise ValueError("Projeção de concentração de Machado de Assis divergente.")

    # A validação estrutural pode passar enquanto o gate de diversidade permanece bloqueado.
    diversity_gate = "blocked_dominant_author_share" if machado_share > 0.50 else "candidate_for_full_diversity_audit"
    hash_state = data.get("file_integrity", {}).get("status")
    if hash_state != "awaiting_official_source_files_and_publisher_hashes":
        raise PermissionError("A recepção e a verificação de hashes ainda não foram documentadas.")

    return {
        "status": "valid_quarantined_proposal_with_blockers",
        "partition_counts": {key: len(value) for key, value in partitions.items()},
        "training_authors_including_baseline": sorted(train_authors),
        "validation_authors": sorted(validation_authors),
        "test_authors": sorted(test_authors),
        "new_train_characters_projection": train_characters,
        "projected_machado_share": round(machado_share, 6),
        "diversity_gate": diversity_gate,
        "official_file_hashes_received": False,
        "all_training_permissions_false": True,
        "pretraining_started": False,
        "sft_started": False,
        "publication_approved": False,
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("manifest", nargs="?", type=Path, default=DEFAULT_MANIFEST)
    args = parser.parse_args()
    print(json.dumps(validate(args.manifest), ensure_ascii=False, indent=2))
