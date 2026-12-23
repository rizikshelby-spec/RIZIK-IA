import hashlib
import json
import tempfile
import unittest
from pathlib import Path

from scripts.preflight_strict_pretraining import audit_preflight, audit_source_readiness


def build_fixture(root: Path):
    data = root / "corpus"
    data.mkdir()
    sources = []
    documents = []
    token_docs = []
    author_splits = [
        ("Autor Um", "train"),
        ("Autor Dois", "train"),
        ("Autor Três", "train"),
        ("Autor Quatro", "train"),
        ("Autor Validação", "validation"),
        ("Autor Teste", "test"),
    ]
    per_split_tokens = {"train": 0, "validation": 0, "test": 0}
    for i, (author, split) in enumerate(author_splits, 1):
        source_id = f"gutenberg-{i}"
        relative = f"literatura/{i}.txt"
        path = data / relative
        path.parent.mkdir(parents=True, exist_ok=True)
        payload = f"Texto independente da obra {i}, com autoria de {author}.\n".encode("utf-8")
        path.write_bytes(payload)
        digest = hashlib.sha256(payload).hexdigest()
        reviewers = {
            "content_review": {
                "reviewer_pseudonym": f"reviewer-content-{i}",
                "decision": "approved",
                "review_date": "2026-12-23",
                "evidence_ref": f"evidence-content-{i}",
                "independent_from_project_owner": True,
                "document_sha256": digest,
                "edition_integrity_verified": True,
                "third_party_materials_reviewed": True,
                "privacy_reviewed": True,
            },
            "independent_rights_review": {
                "reviewer_pseudonym": f"reviewer-rights-{i}",
                "decision": "approved",
                "review_date": "2026-12-23",
                "evidence_ref": f"evidence-rights-{i}",
                "independent_from_project_owner": True,
                "document_sha256": digest,
                "jurisdiction_brazil": True,
                "rights_verified": True,
                "training_permitted": True,
                "adaptation_permitted": True,
            },
            "commercial_review": {
                "reviewer_pseudonym": f"reviewer-commercial-{i}",
                "decision": "approved",
                "review_date": "2026-12-23",
                "evidence_ref": f"evidence-commercial-{i}",
                "independent_from_project_owner": True,
                "document_sha256": digest,
                "model_training_permitted": True,
                "commercial_use_permitted": True,
                "checkpoint_distribution_permitted": True,
            },
        }
        source = {
            "id": source_id,
            "title": f"Obra {i}",
            "author": author,
            "license": "Public-Domain-Verified",
            "training_permission": True,
            "commercial_use_allowed": True,
            "legal_reviewed": True,
            "reviewed_document_sha256": digest,
            **reviewers,
        }
        sources.append(source)
        doc = {
            "path": relative,
            "source_id": source_id,
            "sha256": digest,
            "split": split,
            "author": author,
            "content_family": "literature",
            "genre": ["romance", "poesia", "contos", "teatro", "crônica", "ensaio"][i - 1],
            "characters": 100,
            "families": {
                "origin": f"origin-{i}",
                "authorship": f"authorship-{i}",
                "task": "long-form-literature",
                "structure": f"whole-work-{i}",
            },
        }
        documents.append(doc)
        tokens = 50 if split == "train" else 10
        per_split_tokens[split] += tokens
        token_docs.append({
            "path": relative,
            "sha256": digest,
            "act_split": split,
            "tokens_including_eos": tokens,
        })

    manifest = {
        "schema_version": 1,
        "sources": sources,
        "documents": documents,
        "whole_document_splits_preserved": True,
        "excluded_acts": ["Lei 11.340/2006"],
        "training_started": False,
        "checkpoint_modified": False,
    }
    manifest_path = root / "fontes.json"
    manifest_bytes = (json.dumps(manifest, ensure_ascii=False, indent=2) + "\n").encode("utf-8")
    manifest_path.write_bytes(manifest_bytes)
    token_budget = {
        "schema_version": 1,
        "source_manifest_sha256": hashlib.sha256(manifest_bytes).hexdigest(),
        "source_validation": {"documents": len(documents), "sources": len(sources)},
        "tokenizer": {
            "type": "byte-bpe-v2",
            "vocab_size": 2048,
            "eos_token_id": 2047,
        },
        "parameter_count_reference": 10,
        "splits": {
            split: {"tokens_including_eos": count}
            for split, count in per_split_tokens.items()
        },
        "documents": token_docs,
    }
    token_budget_path = root / "token-budget.json"
    token_budget_path.write_text(
        json.dumps(token_budget, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    return data, manifest_path, token_budget_path


class StrictPreflightTests(unittest.TestCase):
    def test_complete_independent_rights_scale_and_diversity_pass(self):
        with tempfile.TemporaryDirectory() as tmp:
            data, manifest, budget = build_fixture(Path(tmp))
            report = audit_preflight(data, manifest, budget)
            self.assertEqual(report["status"], "passed")
            self.assertEqual(report["summary"]["train_literary_author_count"], 4)
            self.assertEqual(report["summary"]["validation_unseen_authors"], ["Autor Validação"])
            self.assertEqual(report["summary"]["test_unseen_authors"], ["Autor Teste"])
            self.assertFalse(report["training_started"])
            self.assertFalse(report["sft_started"])
            self.assertFalse(report["checkpoint_modified"])

    def test_legacy_owner_only_rights_records_block_preflight(self):
        with tempfile.TemporaryDirectory() as tmp:
            data, manifest_path, budget = build_fixture(Path(tmp))
            manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
            manifest["sources"][0].pop("independent_rights_review")
            manifest_path.write_text(json.dumps(manifest), encoding="utf-8")
            budget_data = json.loads(budget.read_text(encoding="utf-8"))
            budget_data["source_manifest_sha256"] = hashlib.sha256(manifest_path.read_bytes()).hexdigest()
            budget.write_text(json.dumps(budget_data), encoding="utf-8")
            report = audit_preflight(data, manifest_path, budget)
            self.assertEqual(report["status"], "blocked")
            self.assertTrue(any("falta independent_rights_review independente" in item for item in report["blockers"]))

    def test_repeated_reviewer_identity_blocks_independence(self):
        with tempfile.TemporaryDirectory() as tmp:
            data, manifest_path, budget = build_fixture(Path(tmp))
            manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
            source = manifest["sources"][0]
            source["commercial_review"]["reviewer_pseudonym"] = source["content_review"]["reviewer_pseudonym"]
            manifest_path.write_text(json.dumps(manifest), encoding="utf-8")
            budget_data = json.loads(budget.read_text(encoding="utf-8"))
            budget_data["source_manifest_sha256"] = hashlib.sha256(manifest_path.read_bytes()).hexdigest()
            budget.write_text(json.dumps(budget_data), encoding="utf-8")
            report = audit_preflight(data, manifest_path, budget)
            self.assertTrue(any("não são três pessoas distintas" in item for item in report["blockers"]))

    def test_hash_mismatch_blocks_preflight(self):
        with tempfile.TemporaryDirectory() as tmp:
            data, manifest, budget = build_fixture(Path(tmp))
            first = next((data / "literatura").glob("*.txt"))
            first.write_text("Conteúdo alterado.", encoding="utf-8")
            report = audit_preflight(data, manifest, budget)
            self.assertTrue(any("SHA-256 real diverge" in item for item in report["blockers"]))

    def test_low_bpe_scale_blocks_preflight(self):
        with tempfile.TemporaryDirectory() as tmp:
            data, manifest, budget = build_fixture(Path(tmp))
            token_data = json.loads(budget.read_text(encoding="utf-8"))
            token_data["splits"]["train"]["tokens_including_eos"] = 10
            for item in token_data["documents"]:
                if item["act_split"] == "train":
                    item["tokens_including_eos"] = 2
            budget.write_text(json.dumps(token_data), encoding="utf-8")
            report = audit_preflight(data, manifest, budget)
            self.assertTrue(any("Escala insuficiente" in item for item in report["blockers"]))

    def test_author_leakage_between_train_and_validation_blocks_preflight(self):
        with tempfile.TemporaryDirectory() as tmp:
            data, manifest_path, budget = build_fixture(Path(tmp))
            manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
            val_doc = next(item for item in manifest["documents"] if item["split"] == "validation")
            val_doc["author"] = "Autor Um"
            val_source = next(item for item in manifest["sources"] if item["id"] == val_doc["source_id"])
            val_source["author"] = "Autor Um"
            manifest_path.write_text(json.dumps(manifest), encoding="utf-8")
            token_data = json.loads(budget.read_text(encoding="utf-8"))
            token_data["source_manifest_sha256"] = hashlib.sha256(manifest_path.read_bytes()).hexdigest()
            budget.write_text(json.dumps(token_data), encoding="utf-8")
            report = audit_preflight(data, manifest_path, budget)
            self.assertTrue(any("Validation não contém autoria literária inédita" in item for item in report["blockers"]))

    def test_family_overlap_between_train_and_validation_blocks_preflight(self):
        with tempfile.TemporaryDirectory() as tmp:
            data, manifest_path, budget = build_fixture(Path(tmp))
            manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
            train_doc = next(item for item in manifest["documents"] if item["split"] == "train")
            validation_doc = next(item for item in manifest["documents"] if item["split"] == "validation")
            train_doc["families"]["origin"] = validation_doc["families"]["origin"]
            manifest_path.write_text(json.dumps(manifest), encoding="utf-8")
            token_data = json.loads(budget.read_text(encoding="utf-8"))
            token_data["source_manifest_sha256"] = hashlib.sha256(manifest_path.read_bytes()).hexdigest()
            budget.write_text(json.dumps(token_data), encoding="utf-8")
            report = audit_preflight(data, manifest_path, budget)
            self.assertTrue(any("Família atravessa partições" in item for item in report["blockers"]))

    def test_dominant_author_concentration_blocks_preflight(self):
        with tempfile.TemporaryDirectory() as tmp:
            data, manifest_path, budget = build_fixture(Path(tmp))
            manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
            for index, document in enumerate(item for item in manifest["documents"] if item["split"] == "train"):
                document["author"] = "Autor Dominante"
                source = next(item for item in manifest["sources"] if item["id"] == document["source_id"])
                source["author"] = "Autor Dominante"
            manifest_path.write_text(json.dumps(manifest), encoding="utf-8")
            token_data = json.loads(budget.read_text(encoding="utf-8"))
            token_data["source_manifest_sha256"] = hashlib.sha256(manifest_path.read_bytes()).hexdigest()
            budget.write_text(json.dumps(token_data), encoding="utf-8")
            report = audit_preflight(data, manifest_path, budget)
            self.assertTrue(any("Concentração do autor dominante" in item for item in report["blockers"]))

    def test_review_records_must_bind_to_the_exact_source_document_hash(self):
        with tempfile.TemporaryDirectory() as tmp:
            data, manifest_path, budget = build_fixture(Path(tmp))
            manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
            source = manifest["sources"][0]
            source["independent_rights_review"]["document_sha256"] = "0" * 64
            manifest_path.write_text(json.dumps(manifest), encoding="utf-8")
            token_data = json.loads(budget.read_text(encoding="utf-8"))
            token_data["source_manifest_sha256"] = hashlib.sha256(manifest_path.read_bytes()).hexdigest()
            budget.write_text(json.dumps(token_data), encoding="utf-8")
            report = audit_preflight(data, manifest_path, budget)
            self.assertTrue(any("document_sha256 não corresponde" in item for item in report["blockers"]))

    def test_missing_genre_metadata_blocks_preflight(self):
        with tempfile.TemporaryDirectory() as tmp:
            data, manifest_path, budget = build_fixture(Path(tmp))
            manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
            manifest["documents"][0].pop("genre")
            manifest_path.write_text(json.dumps(manifest), encoding="utf-8")
            token_data = json.loads(budget.read_text(encoding="utf-8"))
            token_data["source_manifest_sha256"] = hashlib.sha256(manifest_path.read_bytes()).hexdigest()
            budget.write_text(json.dumps(token_data), encoding="utf-8")
            report = audit_preflight(data, manifest_path, budget)
            self.assertTrue(any("gênero literário ausente" in item for item in report["blockers"]))

    def test_reviewed_source_hash_must_match_actual_file_bytes(self):
        with tempfile.TemporaryDirectory() as tmp:
            data, manifest_path, budget = build_fixture(Path(tmp))
            manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
            source = manifest["sources"][0]
            fake_hash = "f" * 64
            source["reviewed_document_sha256"] = fake_hash
            for role in ("content_review", "independent_rights_review", "commercial_review"):
                source[role]["document_sha256"] = fake_hash
            manifest_path.write_text(json.dumps(manifest), encoding="utf-8")
            token_data = json.loads(budget.read_text(encoding="utf-8"))
            token_data["source_manifest_sha256"] = hashlib.sha256(manifest_path.read_bytes()).hexdigest()
            budget.write_text(json.dumps(token_data), encoding="utf-8")
            report = audit_preflight(data, manifest_path, budget)
            self.assertTrue(any("não corresponde ao conteúdo efetivamente revisado" in item for item in report["blockers"]))

    def test_source_readiness_passes_before_tokenizer_only_with_all_human_reviews(self):
        with tempfile.TemporaryDirectory() as tmp:
            data, manifest_path, _budget = build_fixture(Path(tmp))
            manifest_path = data / "fontes.json"
            manifest_path.write_text((Path(tmp) / "fontes.json").read_text(encoding="utf-8"), encoding="utf-8")
            manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
            document_splits = {"train": [], "validation": [], "test": []}
            for item in manifest["documents"]:
                file_path = data / item["path"]
                document_splits[item["split"]].append(
                    (str(file_path), file_path.read_text(encoding="utf-8"))
                )
            report = audit_source_readiness(data, document_splits)
            self.assertEqual(report["status"], "passed")
            self.assertFalse(report["tokenizer_training_started"])
            self.assertFalse(report["optimizer_started"])

    def test_source_readiness_blocks_owner_only_sources_before_tokenizer(self):
        with tempfile.TemporaryDirectory() as tmp:
            data, manifest_path, _budget = build_fixture(Path(tmp))
            manifest_path = data / "fontes.json"
            manifest_path.write_text((Path(tmp) / "fontes.json").read_text(encoding="utf-8"), encoding="utf-8")
            manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
            manifest["sources"][0].pop("commercial_review")
            manifest_path.write_text(json.dumps(manifest), encoding="utf-8")
            document_splits = {"train": [], "validation": [], "test": []}
            for item in manifest["documents"]:
                file_path = data / item["path"]
                document_splits[item["split"]].append(
                    (str(file_path), file_path.read_text(encoding="utf-8"))
                )
            report = audit_source_readiness(data, document_splits)
            self.assertEqual(report["status"], "blocked")
            self.assertTrue(any("falta commercial_review independente" in item for item in report["blockers"]))
            self.assertFalse(report["tokenizer_training_started"])
            self.assertFalse(report["optimizer_started"])

    def test_token_budget_must_be_bound_to_exact_manifest_hash(self):
        with tempfile.TemporaryDirectory() as tmp:
            data, manifest, budget = build_fixture(Path(tmp))
            token_data = json.loads(budget.read_text(encoding="utf-8"))
            token_data["source_manifest_sha256"] = "0" * 64
            budget.write_text(json.dumps(token_data), encoding="utf-8")
            report = audit_preflight(data, manifest, budget)
            self.assertTrue(any("SHA-256 exato do manifesto" in item for item in report["blockers"]))


if __name__ == "__main__":
    unittest.main()
