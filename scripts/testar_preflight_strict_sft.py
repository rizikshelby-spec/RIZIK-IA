import hashlib
import json
import tempfile
import unittest
from pathlib import Path

from scripts.preflight_strict_sft import audit_sft_preflight

ROLES = ["content_review", "independent_rights_review", "commercial_review"]
PERMISSIONS = [
    "transcription_and_storage",
    "generative_model_training",
    "sft_finetuning",
    "commercial_operation",
    "adaptation",
    "derived_checkpoint_distribution",
]


def approved_source(source_id):
    source = {
        "id": source_id,
        "title": "Fonte humana revisada",
        "author": "Contribuidores pseudonimizados",
        "license": "Apache-2.0",
        "training_permission": True,
        "commercial_use_allowed": True,
        "legal_reviewed": True,
    }
    for index, (field, role) in enumerate([
        ("content_review", "content_quality"),
        ("independent_rights_review", "rights_and_license"),
        ("commercial_review", "commercial_and_checkpoint_scope"),
    ], 1):
        source[field] = {
            "reviewer_pseudonym": f"{source_id}-reviewer-{index}",
            "decision": "approved",
            "review_date": "2026-12-23",
            "evidence_ref": f"{source_id}-evidence-{index}",
            "independent_from_project_owner": True,
        }
    return source



def make_consent_record(row, line_sha):
    return {
        "schema_version": 1,
        "conversation_id": row["conversation_id"],
        "source_id": row["source_id"],
        "content_sha256": line_sha,
        "language": "pt-BR",
        "origin": {
            "originally_human_authored": True,
            "ai_generated": False,
            "machine_translated": False,
            "private_or_third_party_export": False,
            "collected_with_all_participants_permission": True,
        },
        "participants": [
            {
                "pseudonymous_id": f"human-{n}",
                "adult_attested": True,
                "consent_granted": True,
                "consent_date": "2026-12-23",
                "consent_version": "consent-v1",
                "private_evidence_ref": f"vault-consent-{n}",
                "permissions": {key: True for key in PERMISSIONS},
                "withdrawal_limit_acknowledged": True,
            }
            for n in (1, 2)
        ],
        "reviewers": [
            {
                "reviewer_pseudonym": f"reviewer-{n}",
                "role": role,
                "decision": "approved",
                "review_date": "2026-12-23",
                "rationale_ref": f"review-case-{n}",
                "independent_from_contributors": True,
            }
            for n, role in enumerate([
                "content_quality", "rights_and_license",
                "commercial_and_checkpoint_scope", "privacy_and_pii",
            ], 1)
        ],
        "status": "approved",
        "training_permission": True,
        "commercial_use_allowed": True,
        "checkpoint_distribution_permission": True,
        "withdrawal_policy_ref": "policy-withdrawal-v1",
        "attribution_policy_ref": "policy-attribution-v1",
    }

def fixture(root: Path, consent_required=False):
    root.mkdir(parents=True, exist_ok=True)
    data = root / "conversas.jsonl"
    manifest = root / "fontes.json"
    tokenizer = root / "tokenizer.json"
    external = root / "preparacao.json"
    sources = [approved_source("OASST-1"), approved_source("OASST-2")]
    if consent_required:
        source = approved_source("BACH-HUMAN-CONSENT-01")
        source["consent_required"] = True
        sources = [source, approved_source("OASST-2")]

    rows = []
    for i in range(30):
        source_id = sources[i % len(sources)]["id"]
        row = {
            "messages": [
                {"role": "user", "content": f"Pergunta original número {i}?"},
                {"role": "assistant", "content": f"Resposta humana breve número {i}."},
            ],
            "source_id": source_id,
            "category": f"categoria-{i % 5}",
            "families": {
                "origin": f"conversation-origin-{i}",
                "authorship": f"human-authorship-{i}",
                "task": f"task-{i % 5}",
                "structure": f"whole-conversation-{i}",
            },
        }
        if consent_required and source_id.startswith("BACH-HUMAN-CONSENT"):
            row["conversation_id"] = f"human-conversation-{i:03d}"
        rows.append(row)

    payload_lines = [json.dumps(row, ensure_ascii=False, sort_keys=True) for row in rows]
    data.write_text("\n".join(payload_lines) + "\n", encoding="utf-8")
    manifest_bytes = (json.dumps({"schema_version": 1, "sources": sources}, ensure_ascii=False, indent=2) + "\n").encode("utf-8")
    manifest.write_bytes(manifest_bytes)
    tokens = {
        "type": "byte-bpe-v2",
        "vocab_size": 257,
        "eos_token_id": 256,
        "tokens": [list(bytes([i])) for i in range(256)],
        "merges": [],
    }
    tokenizer.write_text(json.dumps(tokens), encoding="utf-8")
    holdout_dir = root / "holdout"
    holdout_dir.mkdir()
    validation_rows = []
    test_rows = []
    for i in range(30):
        validation_rows.append({
            "messages": [
                {"role": "user", "content": f"Pergunta externa validation {i}?"},
                {"role": "assistant", "content": f"Resposta externa validation {i}."},
            ],
            "source_id": sources[i % len(sources)]["id"],
            "category": f"categoria-{i % 5}",
            "families": {
                "origin": f"external-validation-origin-{i}",
                "authorship": f"external-validation-author-{i}",
                "task": f"external-validation-task-{i}",
                "structure": f"external-validation-structure-{i}",
            },
        })
        test_rows.append({
            "messages": [
                {"role": "user", "content": f"Pergunta externa test {i}?"},
                {"role": "assistant", "content": f"Resposta externa test {i}."},
            ],
            "source_id": sources[i % len(sources)]["id"],
            "category": f"categoria-{i % 5}",
            "families": {
                "origin": f"external-test-origin-{i}",
                "authorship": f"external-test-author-{i}",
                "task": f"external-test-task-{i}",
                "structure": f"external-test-structure-{i}",
            },
        })
    validation_bytes = ("".join(json.dumps(row, ensure_ascii=False, sort_keys=True) + "\\n" for row in validation_rows)).encode("utf-8")
    test_bytes = ("".join(json.dumps(row, ensure_ascii=False, sort_keys=True) + "\\n" for row in test_rows)).encode("utf-8")
    (holdout_dir / "validation.jsonl").write_bytes(validation_bytes)
    (holdout_dir / "test.jsonl").write_bytes(test_bytes)
    external_obj = {
        "status": "prepared_and_validated",
        "no_external_holdout_in_training": True,
        "sft_dataset_sha256": hashlib.sha256(data.read_bytes()).hexdigest(),
        "source_manifest_sha256": hashlib.sha256(manifest.read_bytes()).hexdigest(),
        "external_validation_holdout": len(validation_rows),
        "external_test_holdout": len(test_rows),
        "validation_holdout_sha256": hashlib.sha256(validation_bytes).hexdigest(),
        "test_holdout_sha256": hashlib.sha256(test_bytes).hexdigest(),
    }
    external.write_text(json.dumps(external_obj), encoding="utf-8")
    return data, manifest, tokenizer, external, holdout_dir, rows


class StrictSFTPreflightTests(unittest.TestCase):
    def test_fully_approved_fixture_passes_with_lowered_test_thresholds(self):
        with tempfile.TemporaryDirectory() as tmp:
            data, manifest, tokenizer, external, holdout_dir, _ = fixture(Path(tmp))
            report = audit_sft_preflight(
                data, manifest, tokenizer, external, holdout_dir,
                expected_vocab_size=257,
                min_train_conversations=1,
                min_assistant_tokens=1,
                min_categories=2,
                min_sources=2,
                min_external_holdout=25,
            )
            self.assertEqual(report["status"], "passed")
            self.assertTrue(report["summary"]["assistant_trainable_tokens_including_eos"] > 0)
            self.assertFalse(report["sft_started"])
            self.assertFalse(report["checkpoint_modified"])

    def test_realistic_volume_gates_block_small_corpus(self):
        with tempfile.TemporaryDirectory() as tmp:
            data, manifest, tokenizer, external, holdout_dir, _ = fixture(Path(tmp))
            report = audit_sft_preflight(data, manifest, tokenizer, external, holdout_dir, expected_vocab_size=257)
            self.assertEqual(report["status"], "blocked")
            self.assertTrue(any("Conversas internas de treino" in item for item in report["blockers"]))
            self.assertTrue(any("Tokens supervisionados assistant" in item for item in report["blockers"]))

    def test_source_missing_independent_rights_reviews_blocks(self):
        with tempfile.TemporaryDirectory() as tmp:
            data, manifest, tokenizer, external, holdout_dir, _ = fixture(Path(tmp))
            obj = json.loads(manifest.read_text(encoding="utf-8"))
            obj["sources"][0].pop("independent_rights_review")
            manifest.write_text(json.dumps(obj, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
            ext = json.loads(external.read_text(encoding="utf-8"))
            ext["source_manifest_sha256"] = hashlib.sha256(manifest.read_bytes()).hexdigest()
            external.write_text(json.dumps(ext), encoding="utf-8")
            report = audit_sft_preflight(
                data, manifest, tokenizer, external, holdout_dir, expected_vocab_size=257,
                min_train_conversations=1, min_assistant_tokens=1,
                min_categories=2, min_sources=2, min_external_holdout=25,
            )
            self.assertTrue(any("falta revisão independente independent_rights_review" in item for item in report["blockers"]))

    def test_external_holdout_manifest_mismatch_blocks(self):
        with tempfile.TemporaryDirectory() as tmp:
            data, manifest, tokenizer, external, holdout_dir, _ = fixture(Path(tmp))
            ext = json.loads(external.read_text(encoding="utf-8"))
            ext["sft_dataset_sha256"] = "0" * 64
            external.write_text(json.dumps(ext), encoding="utf-8")
            report = audit_sft_preflight(
                data, manifest, tokenizer, external, holdout_dir, expected_vocab_size=257,
                min_train_conversations=1, min_assistant_tokens=1,
                min_categories=2, min_sources=2, min_external_holdout=25,
            )
            self.assertTrue(any("SHA-256 do SFT" in item for item in report["blockers"]))

    def test_bad_tokenizer_and_missing_eos_are_rejected(self):
        with tempfile.TemporaryDirectory() as tmp:
            data, manifest, tokenizer, external, holdout_dir, _ = fixture(Path(tmp))
            obj = json.loads(tokenizer.read_text(encoding="utf-8"))
            obj["type"] = "byte-bpe-v1"
            tokenizer.write_text(json.dumps(obj), encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "byte-bpe-v2"):
                audit_sft_preflight(
                    data, manifest, tokenizer, external, holdout_dir, expected_vocab_size=257,
                    min_train_conversations=1, min_assistant_tokens=1,
                    min_categories=2, min_sources=2, min_external_holdout=25,
                )


    def test_verified_human_consent_records_allow_only_exact_approved_content(self):
        with tempfile.TemporaryDirectory() as tmp:
            data, manifest, tokenizer, external, holdout_dir, rows = fixture(Path(tmp), consent_required=True)
            line_bytes = data.read_bytes().splitlines()
            consent_rows = []
            human_index = 0
            for row, raw in zip(rows, line_bytes):
                if row["source_id"].startswith("BACH-HUMAN-CONSENT"):
                    consent_rows.append(make_consent_record(row, hashlib.sha256(raw).hexdigest()))
                    human_index += 1
            consent = Path(tmp) / "consent-records.jsonl"
            consent.write_text(
                "".join(json.dumps(item, ensure_ascii=False) + "\\n" for item in consent_rows),
                encoding="utf-8",
            )
            report = audit_sft_preflight(
                data, manifest, tokenizer, external, holdout_dir, expected_vocab_size=257,
                min_train_conversations=1, min_assistant_tokens=1,
                min_categories=2, min_sources=2, min_external_holdout=25,
                consent_records_path=consent,
            )
            self.assertEqual(report["status"], "passed")
            self.assertEqual(human_index, 15)

    def test_consent_required_source_without_records_is_blocked(self):
        with tempfile.TemporaryDirectory() as tmp:
            data, manifest, tokenizer, external, holdout_dir, _ = fixture(Path(tmp), consent_required=True)
            report = audit_sft_preflight(
                data, manifest, tokenizer, external, holdout_dir, expected_vocab_size=257,
                min_train_conversations=1, min_assistant_tokens=1,
                min_categories=2, min_sources=2, min_external_holdout=25,
            )
            self.assertTrue(any("--consent-records" in item for item in report["blockers"]))

    def test_consent_record_hash_must_match_exact_jsonl_record(self):
        with tempfile.TemporaryDirectory() as tmp:
            data, manifest, tokenizer, external, holdout_dir, rows = fixture(Path(tmp), consent_required=True)
            raw_lines = data.read_text(encoding="utf-8").splitlines()
            record = {
                "conversation_id": rows[0]["conversation_id"],
                "source_id": rows[0]["source_id"],
                "status": "approved",
                "content_sha256": "0" * 64,
            }
            consent = Path(tmp) / "consent-records.jsonl"
            consent.write_text(json.dumps(record) + "\n", encoding="utf-8")
            report = audit_sft_preflight(
                data, manifest, tokenizer, external, holdout_dir, expected_vocab_size=257,
                min_train_conversations=1, min_assistant_tokens=1,
                min_categories=2, min_sources=2, min_external_holdout=25,
                consent_records_path=consent,
            )
            self.assertTrue(any("hash do registro de consentimento diverge" in item for item in report["blockers"]))

    def test_external_holdout_files_must_be_disjoint_by_family(self):
        with tempfile.TemporaryDirectory() as tmp:
            data, manifest, tokenizer, external, holdout_dir, rows = fixture(Path(tmp))
            validation_path = holdout_dir / "validation.jsonl"
            validation = [json.loads(line) for line in validation_path.read_text(encoding="utf-8").splitlines()]
            validation[0]["families"]["origin"] = rows[0]["families"]["origin"]
            payload = "".join(json.dumps(row, ensure_ascii=False, sort_keys=True) + "\\n" for row in validation).encode("utf-8")
            validation_path.write_bytes(payload)
            ext = json.loads(external.read_text(encoding="utf-8"))
            ext["validation_holdout_sha256"] = hashlib.sha256(payload).hexdigest()
            external.write_text(json.dumps(ext), encoding="utf-8")
            report = audit_sft_preflight(
                data, manifest, tokenizer, external, holdout_dir, expected_vocab_size=257,
                min_train_conversations=1, min_assistant_tokens=1,
                min_categories=2, min_sources=2, min_external_holdout=25,
            )
            self.assertTrue(any("holdout externo de validação" in item for item in report["blockers"]))

    def test_repeated_family_causes_connected_split_and_insufficient_groups(self):
        with tempfile.TemporaryDirectory() as tmp:
            data, manifest, tokenizer, external, holdout_dir, rows = fixture(Path(tmp))
            for row in rows:
                row["families"]["authorship"] = "one-author-family"
            data.write_text("\n".join(json.dumps(row, ensure_ascii=False) for row in rows) + "\n", encoding="utf-8")
            ext = json.loads(external.read_text(encoding="utf-8"))
            ext["sft_dataset_sha256"] = hashlib.sha256(data.read_bytes()).hexdigest()
            external.write_text(json.dumps(ext), encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "famílias conectadas"):
                audit_sft_preflight(
                    data, manifest, tokenizer, external, holdout_dir, expected_vocab_size=257,
                    min_train_conversations=1, min_assistant_tokens=1,
                    min_categories=2, min_sources=2, min_external_holdout=25,
                )


if __name__ == "__main__":
    unittest.main()
