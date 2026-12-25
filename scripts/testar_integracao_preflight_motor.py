import hashlib
import json
import tempfile
import unittest
from pathlib import Path

from motor_generativo import execute_strict_pretraining_preflight
from scripts.preflight_strict_pretraining import audit_loaded_source_readiness


class DummyBPE:
    format_type = "byte-bpe-v2"
    vocab_size = 2048
    eos_token_id = 2047

    def encode(self, text, add_eos=False):
        ids = [1] * max(1, len(text) // 8)
        if add_eos:
            ids.append(self.eos_token_id)
        return ids


def build_approved_fixture(root: Path):
    data = root / "corpus"
    literature = data / "literatura"
    literature.mkdir(parents=True)
    sources = []
    documents = []
    splits = {"train": [], "validation": [], "test": []}
    authors = [
        ("Autora A", "train", "romance"),
        ("Autor B", "train", "poesia"),
        ("Autora C", "train", "contos"),
        ("Autor D", "train", "teatro"),
        ("Autora E", "validation", "crônica"),
        ("Autor F", "test", "ensaio"),
    ]

    for index, (author, split, genre) in enumerate(authors, 1):
        source_id = f"gutenberg-fixture-{index}"
        relative = f"literatura/{index}.txt"
        text = (f"Texto original de teste {index}, atribuído a {author}. " * 45).strip()
        path = data / relative
        path.write_text(text, encoding="utf-8")
        digest = hashlib.sha256(path.read_bytes()).hexdigest()

        reviews = {
            "content_review": {
                "reviewer_pseudonym": f"content-reviewer-{index}",
                "decision": "approved",
                "review_date": "2026-12-23",
                "evidence_ref": f"ev-content-{index}",
                "independent_from_project_owner": True,
                "document_sha256": digest,
                "edition_integrity_verified": True,
                "third_party_materials_reviewed": True,
                "privacy_reviewed": True,
            },
            "independent_rights_review": {
                "reviewer_pseudonym": f"rights-reviewer-{index}",
                "decision": "approved",
                "review_date": "2026-12-23",
                "evidence_ref": f"ev-rights-{index}",
                "independent_from_project_owner": True,
                "document_sha256": digest,
                "jurisdiction_brazil": True,
                "rights_verified": True,
                "training_permitted": True,
                "adaptation_permitted": True,
            },
            "commercial_review": {
                "reviewer_pseudonym": f"commercial-reviewer-{index}",
                "decision": "approved",
                "review_date": "2026-12-23",
                "evidence_ref": f"ev-commercial-{index}",
                "independent_from_project_owner": True,
                "document_sha256": digest,
                "model_training_permitted": True,
                "commercial_use_permitted": True,
                "checkpoint_distribution_permitted": True,
            },
        }
        sources.append({
            "id": source_id,
            "title": f"Obra fixture {index}",
            "author": author,
            "license": "Public-Domain-Verified",
            "training_permission": True,
            "commercial_use_allowed": True,
            "legal_reviewed": True,
            "reviewed_document_sha256": digest,
            **reviews,
        })
        documents.append({
            "path": relative,
            "source_id": source_id,
            "sha256": digest,
            "split": split,
            "author": author,
            "content_family": "literature",
            "genre": genre,
            "characters": len(text),
            "families": {
                "origin": f"origin-{index}",
                "authorship": f"author:{author.casefold()}",
                "task": "long-form-literature",
                "structure": f"whole-work-{index}",
            },
        })
        splits[split].append((str(path.resolve()), text))

    manifest = {
        "schema_version": 1,
        "sources": sources,
        "documents": documents,
        "whole_document_splits_preserved": True,
        "excluded_acts": ["Lei 11.340/2006"],
        "training_started": False,
        "checkpoint_modified": False,
    }
    (data / "fontes.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    return data, splits, sources


class MotorStrictPreflightIntegrationTests(unittest.TestCase):
    def test_gate_uses_real_bpe_budget_and_passes_only_complete_fixture(self):
        with tempfile.TemporaryDirectory() as temporary:
            data, splits, _ = build_approved_fixture(Path(temporary))
            report_path = Path(temporary) / "out" / "preflight.json"
            report = execute_strict_pretraining_preflight(
                data,
                splits,
                DummyBPE(),
                parameter_count=10,
                min_tokens_per_parameter=20,
                report_path=report_path,
            )
            self.assertEqual(report["status"], "passed")
            self.assertGreaterEqual(report["summary"]["train_tokens"], 200)
            self.assertEqual(report["summary"]["train_literary_author_count"], 4)
            self.assertEqual(report["summary"]["train_literary_genre_count"], 4)
            self.assertTrue(report_path.is_file())
            budget_path = report_path.with_name("preflight-token-budget.json")
            self.assertTrue(budget_path.is_file())
            saved_budget = json.loads(budget_path.read_text(encoding="utf-8"))
            self.assertEqual(saved_budget["splits"]["train"]["tokens_including_eos"], report["summary"]["train_tokens"])
            self.assertEqual(report["token_budget_sha256"], hashlib.sha256(budget_path.read_bytes()).hexdigest())
            self.assertFalse(report["training_started"])
            self.assertFalse(report["checkpoint_modified"])

    def test_legacy_owner_only_manifest_is_blocked_before_optimizer(self):
        with tempfile.TemporaryDirectory() as temporary:
            data, splits, sources = build_approved_fixture(Path(temporary))
            sources[0].pop("independent_rights_review")
            manifest_path = data / "fontes.json"
            manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
            manifest["sources"] = sources
            manifest_path.write_text(json.dumps(manifest), encoding="utf-8")
            report = execute_strict_pretraining_preflight(
                data,
                splits,
                DummyBPE(),
                parameter_count=10,
                min_tokens_per_parameter=20,
            )
            self.assertEqual(report["status"], "blocked")
            self.assertTrue(any("falta independent_rights_review" in item for item in report["blockers"]))
            self.assertFalse(report["training_started"])
            self.assertFalse(report["checkpoint_modified"])

    def test_production_motor_runs_rights_and_strict_gates_before_tokenizer_and_optimizer(self):
        source = (Path(__file__).resolve().parents[1] / "motor_generativo.py").read_text(encoding="utf-8")
        rights_call = source.index("audit_source_rights_before_tokenizer(data_root,source_manifest_path)")
        rights_block = source.index('if source_rights_report["status"]!="passed":')
        tokenizer_train = source.index("ByteBPETokenizer.train(")
        strict_call = source.index("strict_preflight=execute_strict_pretraining_preflight(")
        strict_block = source.index('if strict_preflight["status"]!="passed":')
        optimizer_create = source.index("torch.optim.AdamW(")
        self.assertLess(rights_call, rights_block)
        self.assertLess(rights_block, tokenizer_train)
        self.assertLess(tokenizer_train, strict_call)
        self.assertLess(strict_call, strict_block)
        self.assertLess(strict_block, optimizer_create)

    def test_manifest_document_hash_must_match_the_file_and_review_hash(self):
        with tempfile.TemporaryDirectory() as temporary:
            data, splits, sources = build_approved_fixture(Path(temporary))
            target = data / "literatura" / "1.txt"
            target.write_text("conteúdo alterado após revisão", encoding="utf-8")
            report = execute_strict_pretraining_preflight(
                data,
                splits,
                DummyBPE(),
                parameter_count=10,
                min_tokens_per_parameter=20,
            )
            self.assertEqual(report["status"], "blocked")
            self.assertTrue(any("SHA-256 real diverge" in item for item in report["blockers"]))


    def test_loaded_text_mismatch_is_blocked_before_tokenizer(self):
        with tempfile.TemporaryDirectory() as temporary:
            data, splits, _ = build_approved_fixture(Path(temporary))
            altered = dict(splits)
            train_rows = list(altered["train"])
            path, text_value = train_rows[0]
            train_rows[0] = (path, text_value + " adulterado em memória")
            altered["train"] = train_rows
            report = audit_loaded_source_readiness(data, altered)
            self.assertEqual(report["status"], "blocked")
            self.assertTrue(any("texto carregado pelo motor diverge" in item for item in report["blockers"]))
            self.assertFalse(report["tokenizer_training_started"])
            self.assertFalse(report["optimizer_started"])
            self.assertFalse(report["checkpoint_modified"])

    def test_missing_training_genre_is_blocked_before_tokenizer(self):
        with tempfile.TemporaryDirectory() as temporary:
            data, splits, _ = build_approved_fixture(Path(temporary))
            manifest_path = data / "fontes.json"
            manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
            train_doc = next(
                item for item in manifest["documents"]
                if item["split"] == "train"
            )
            train_doc["genre"] = ""
            manifest_path.write_text(
                json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
                encoding="utf-8",
            )
            report = audit_loaded_source_readiness(data, splits)
            self.assertEqual(report["status"], "blocked")
            self.assertTrue(any("gênero literário ausente" in item for item in report["blockers"]))
            self.assertFalse(report["tokenizer_training_started"])


if __name__ == "__main__":
    unittest.main()
