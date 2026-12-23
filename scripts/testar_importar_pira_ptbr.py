import hashlib
import unittest

from scripts.importar_pira_ptbr import (
    SOURCE_ID,
    prepare_rows,
    write_candidate,
)


def row(
    qa_id="B0001",
    split="train",
    corpus=1,
    question="Qual processo é descrito no estudo?",
    answer="O processo ocorre na região costeira.",
    scopus_id="2-s2.0-12345",
    excerpt="",
    meaningful=5,
    equivalent=5,
    generic=False,
    in_text=True,
    answer_validated=True,
):
    return {
        "id_qa": qa_id,
        "corpus": corpus,
        "question_pt_origin": question,
        "answer_pt_validate": answer if answer_validated else None,
        "answer_pt_origin": "Resposta original não exportada.",
        "question_pt_paraphase": "Paráfrase automática não exportada.",
        "abstract": excerpt or "Texto-base não exportado.",
        "abstract_translated_pt": "Tradução não exportada.",
        "eid_article_scopus": scopus_id,
        "question_meaningful": meaningful,
        "answer_equivalent": equivalent,
        "question_generic": generic,
        "answer_in_text": in_text,
        "text_excerpts_un_reports": excerpt,
    }


class PiraCandidateTests(unittest.TestCase):
    def test_only_original_question_and_human_validated_answer_are_exported(self):
        records, report = prepare_rows({"train": [row()], "validation": [], "test": []})
        self.assertEqual(len(records), 1)
        self.assertEqual(records[0]["source_id"], SOURCE_ID)
        self.assertEqual(records[0]["messages"], [
            {"role": "user", "content": "Qual processo é descrito no estudo?"},
            {"role": "assistant", "content": "O processo ocorre na região costeira."},
        ])
        serialized = str(records[0])
        self.assertNotIn("abstract", serialized)
        self.assertNotIn("Texto-base", serialized)
        self.assertNotIn("Paráfrase automática", serialized)
        self.assertFalse(report["sft_eligible"])

    def test_human_quality_thresholds_and_source_family_are_required(self):
        rows = [
            row(qa_id="A", meaningful=3),
            row(qa_id="B", equivalent=2),
            row(qa_id="C", in_text=False),
            row(qa_id="D", answer_validated=False),
            row(qa_id="E", scopus_id="2-s2.0-999"),
        ]
        records, report = prepare_rows({"train": rows, "validation": [], "test": []})
        self.assertEqual(len(records), 1)
        self.assertTrue(records[0]["families"]["origin"].endswith("2-s2.0-999"))
        self.assertEqual(report["rejected"]["human_question_quality_below_4"], 1)
        self.assertEqual(report["rejected"]["human_answer_equivalence_below_4"], 1)
        self.assertEqual(report["rejected"]["answer_not_verified_in_supporting_text"], 1)
        self.assertEqual(report["rejected"]["missing_original_question_or_human_validated_answer"], 1)

    def test_un_report_excerpt_is_hashed_and_not_persisted(self):
        records, _ = prepare_rows({
            "train": [],
            "validation": [row(qa_id="UN1", corpus=2, scopus_id="", excerpt="Trecho de relatório que não será exportado.")],
            "test": [],
        })
        self.assertEqual(len(records), 1)
        self.assertEqual(records[0]["families"]["origin"], "pira:un-reports:shared-unresolved-source")
        self.assertNotIn("Trecho de relatório", str(records[0]))

    def test_pii_is_rejected_and_conflicting_duplicate_question_is_quarantined(self):
        rows = [
            row(qa_id="P1", question="Contato pessoa@example.com, explique a costa."),
            row(qa_id="Q1", question="Qual é a temperatura média?", answer="A média é 20 graus."),
            row(qa_id="Q2", question="Qual é a temperatura média?", answer="A média é 25 graus."),
        ]
        records, report = prepare_rows({"train": rows, "validation": [], "test": []})
        self.assertEqual(records, [])
        self.assertEqual(report["rejected"]["possible_pii"], 1)
        self.assertEqual(report["rejected"]["same_question_conflicting_validated_answers"], 2)


    def test_parquet_float_flags_reject_generic_and_unverified_answers(self):
        rows = [
            row(qa_id="G1", generic=1.0),
            row(qa_id="A1", in_text=0.0),
        ]
        records, report = prepare_rows({"train": rows, "validation": [], "test": []})
        self.assertEqual(records, [])
        self.assertEqual(report["rejected"]["generic_question"], 1)
        self.assertEqual(report["rejected"]["answer_not_verified_in_supporting_text"], 1)

    def test_missing_binary_annotation_is_blocked(self):
        candidate = row(qa_id="M1")
        candidate["question_generic"] = None
        records, report = prepare_rows({"train": [candidate], "validation": [], "test": []})
        self.assertEqual(records, [])
        self.assertEqual(report["rejected"]["missing_or_invalid_generic_question_flag"], 1)


    def test_same_source_family_never_crosses_official_splits(self):
        rows = [
            row(qa_id="TRAIN1", question="Como se forma um estuário?", answer="Pelo encontro de águas.", scopus_id="2-s2.0-111"),
            row(qa_id="TEST1", split="test", question="Qual é a biodiversidade costeira?", answer="É a variedade de espécies costeiras.", scopus_id="2-s2.0-111"),
        ]
        records, report = prepare_rows({"train": [rows[0]], "validation": [], "test": [rows[1]]})
        self.assertEqual(len(records), 1)
        self.assertEqual(records[0]["upstream_split"], "test")
        self.assertEqual(report["rejected"]["source_family_split_overlap_dropped"], 1)

    def test_same_normalized_question_never_crosses_official_splits(self):
        train = row(qa_id="TRAIN1", question="Qual é a temperatura média?", answer="A média é 20 graus.", scopus_id="2-s2.0-111")
        test = row(qa_id="TEST1", split="test", question="Qual é a temperatura média?", answer="A média é 20 graus.", scopus_id="2-s2.0-222")
        records, report = prepare_rows({"train": [train], "validation": [], "test": [test]})
        self.assertEqual(len(records), 1)
        self.assertEqual(records[0]["upstream_split"], "test")
        self.assertEqual(report["rejected"]["question_split_overlap_dropped"], 1)

    def test_manifest_never_authorizes_training_and_preserves_split(self):
        with __import__("tempfile").TemporaryDirectory() as td:
            report = write_candidate(td, {
                "train": [row()],
                "validation": [row(qa_id="B0002", split="validation", question="Como os organismos marinhos vivem?", scopus_id="2-s2.0-222")],
                "test": [],
            }, {"train": "a" * 64, "validation": "b" * 64, "test": "c" * 64})
            import json
            from pathlib import Path
            manifest = json.loads((Path(td) / "fontes.json").read_text(encoding="utf-8"))
            self.assertFalse(manifest["sources"][0]["training_permission"])
            self.assertFalse(manifest["training_started"])
            self.assertFalse(report["sft_eligible"])
            self.assertEqual({item["split"] for item in manifest["documents"]}, {"train", "validation"})


if __name__ == "__main__":
    unittest.main()
