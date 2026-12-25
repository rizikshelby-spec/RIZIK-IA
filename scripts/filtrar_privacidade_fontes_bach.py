#!/usr/bin/env python3
"""Privacy preflight for BACH source records.

Reads a local JSONL snapshot only. It never downloads data, trains, or prints
matched values. Records with detected PII are excluded from the accepted
output; only index, record hash and detector names go to the report.
"""
from __future__ import annotations
import argparse
import collections
import hashlib
import json
import os
import re
import sys
from pathlib import Path
from typing import Any

EMAIL = re.compile(r"(?i)(?<![\w.+-])[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}(?!\w)")
PHONE = re.compile(r"(?<!\w)(?:\+?55[\s.-]?)?(?:\(?\d{2}\)?[\s.-]?)?9?\d{4}[\s.-]?\d{4}(?!\w)")
CPF = re.compile(r"(?<!\d)(?:\d{3}\.\d{3}\.\d{3}-\d{2}|\d{11})(?!\d)")
CNPJ = re.compile(r"(?<!\d)(?:\d{2}\.\d{3}\.\d{3}/\d{4}-\d{2}|\d{14})(?!\d)")
IPV4 = re.compile(r"(?<![\d.])(?:\d{1,3}\.){3}\d{1,3}(?![\d.])")
SENSITIVE_KEYS = {
    "speaker_id", "client_id", "user_id", "account_id", "email", "username",
    "phone", "telephone", "cpf", "cnpj", "address", "street", "birth_date",
    "date_of_birth", "gender", "age", "demographic", "audio", "audio_path",
    "clip", "recording", "ip", "ip_address",
}
COMMON_VOICE_DROP_KEYS = SENSITIVE_KEYS | {
    "up_votes", "down_votes", "votes", "segment", "path", "sentence_id"
}
PERSONAL_WIKIDATA_PROPERTIES = {
    "P18", "P19", "P20", "P21", "P22", "P25", "P26", "P27", "P40",
    "P69", "P106", "P569", "P570", "P735", "P734", "P742", "P856",
    "P1327", "P2002", "P2003", "P2007", "P2008", "P2013", "P2037", "P6634"
}
HUMAN_QID = "Q5"
PATTERNS = {
    "email": EMAIL,
    "phone_br_candidate": PHONE,
    "cpf_candidate": CPF,
    "cnpj_candidate": CNPJ,
    "ipv4_candidate": IPV4,
}

def walk_text(value: Any):
    if isinstance(value, str):
        yield value
    elif isinstance(value, dict):
        for child in value.values():
            yield from walk_text(child)
    elif isinstance(value, list):
        for child in value:
            yield from walk_text(child)

def detectors_for(value: Any) -> list[str]:
    found = []
    joined = "\n".join(walk_text(value))
    for name, pattern in PATTERNS.items():
        if pattern.search(joined):
            found.append(name)
    return found

def _claims_has_human(claims: Any) -> bool:
    if not isinstance(claims, dict):
        return False
    for statement in claims.get("P31", []):
        try:
            if statement["mainsnak"]["datavalue"]["value"]["id"] == HUMAN_QID:
                return True
        except (KeyError, TypeError):
            continue
    return False

def _remove_wikidata_personal_props(record: dict) -> dict:
    out = dict(record)
    claims = out.get("claims")
    if isinstance(claims, dict):
        out["claims"] = {k: v for k, v in claims.items() if k not in PERSONAL_WIKIDATA_PROPERTIES}
    return out

def _strip_cv_metadata(value: Any) -> Any:
    if isinstance(value, dict):
        return {k: _strip_cv_metadata(v) for k, v in value.items() if str(k).casefold() not in COMMON_VOICE_DROP_KEYS}
    if isinstance(value, list):
        return [_strip_cv_metadata(v) for v in value]
    return value

def filter_record(record: dict, profile: str) -> tuple[dict | None, list[str]]:
    reasons: list[str] = []
    if profile == "wikidata_non_person_entities":
        if record.get("type") not in {"item", "property", "lexeme"}:
            reasons.append("wikidata_type_not_allowlisted")
        if _claims_has_human(record.get("claims")):
            reasons.append("wikidata_human_entity")
        record = _remove_wikidata_personal_props(record)
    elif profile == "common_voice_text_only":
        sentence = record.get("sentence")
        locale = str(record.get("locale", "")).replace("_", "-").casefold()
        if locale and locale != "pt-br":
            reasons.append("wrong_locale")
        if not isinstance(sentence, str) or not sentence.strip():
            reasons.append("missing_sentence_text")
        # Strict projection: do not carry through speaker, voting, demographic,
        # file path, audio, or other metadata fields.
        record = {"sentence": sentence} if isinstance(sentence, str) else {}
    elif profile != "generic_text_scan":
        raise ValueError(f"Perfil desconhecido: {profile}")
    reasons.extend(detectors_for(record))
    return (None, sorted(set(reasons))) if reasons else (record, [])

def run(input_path: Path, output_path: Path, report_path: Path, profile: str, source_id: str) -> dict:
    raw = input_path.read_bytes()
    accepted = []
    quarantined = []
    counts = collections.Counter()
    for index, line in enumerate(raw.decode("utf-8").splitlines(), start=1):
        if not line.strip():
            continue
        record_bytes = line.encode("utf-8")
        try:
            record = json.loads(line)
        except json.JSONDecodeError:
            quarantined.append({"record_index": index, "record_sha256": hashlib.sha256(record_bytes).hexdigest(), "detectors": ["invalid_json"]})
            counts["invalid_json"] += 1
            continue
        if not isinstance(record, dict):
            quarantined.append({"record_index": index, "record_sha256": hashlib.sha256(record_bytes).hexdigest(), "detectors": ["non_object_record"]})
            counts["non_object_record"] += 1
            continue
        safe, reasons = filter_record(record, profile)
        if reasons:
            quarantined.append({"record_index": index, "record_sha256": hashlib.sha256(record_bytes).hexdigest(), "detectors": reasons})
            counts.update(reasons)
        else:
            accepted.append(safe)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    encoded = "".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) + "\n" for r in accepted).encode("utf-8")
    output_path.write_bytes(encoded)
    os.chmod(output_path, 0o600)
    report = {
        "schema_version": 1,
        "source_id": source_id,
        "profile": profile,
        "input_sha256": hashlib.sha256(raw).hexdigest(),
        "accepted_sha256": hashlib.sha256(encoded).hexdigest(),
        "input_records": len(accepted) + len(quarantined),
        "accepted_records": len(accepted),
        "quarantined_records": len(quarantined),
        "detector_counts": dict(sorted(counts.items())),
        "quarantine_index": quarantined,
        "raw_values_emitted": False,
        "manual_privacy_review_required": True,
        "training_authorized": False,
    }
    report_path.parent.mkdir(parents=True, exist_ok=True)
    report_path.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    os.chmod(report_path, 0o600)
    return report

def main() -> int:
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("jsonl", type=Path)
    p.add_argument("--output", type=Path, required=True, help="JSONL aprovado no preflight; não equivale a aprovado para treino")
    p.add_argument("--report", type=Path, required=True, help="Relatório sem valores detectados")
    p.add_argument("--profile", choices=["generic_text_scan", "wikidata_non_person_entities", "common_voice_text_only"], required=True)
    p.add_argument("--source-id", required=True)
    a = p.parse_args()
    result = run(a.jsonl, a.output, a.report, a.profile, a.source_id)
    print(json.dumps({k: result[k] for k in ("source_id", "input_records", "accepted_records", "quarantined_records", "detector_counts", "raw_values_emitted", "manual_privacy_review_required", "training_authorized")}, ensure_ascii=False, indent=2))
    return 0

if __name__ == "__main__":
    sys.exit(main())
