import unittest
from scripts.auditar_dataseek_ptbr_books import audit_rows

COLUMNS={"id","filename","book_type","text","n_chars","timestamp"}

class DataSeekBooksAuditTests(unittest.TestCase):
    def test_groups_chunks_by_original_filename_without_persisting_text(self):
        rows=[
            {"id":1,"filename":"ue000001.pdf","book_type":"ue","text":"Texto português " * 10,"n_chars":160},
            {"id":2,"filename":"ue000001.pdf","book_type":"ue","text":"Outro fragmento longo " * 10,"n_chars":220},
            {"id":3,"filename":"ue000002.pdf","book_type":"ue","text":"Mais texto " * 10,"n_chars":110},
        ]
        r=audit_rows(rows,columns=COLUMNS,revision="abc123")
        self.assertEqual(r["observed_statistics"]["rows"],3)
        self.assertEqual(r["observed_statistics"]["unique_filenames"],2)
        self.assertEqual(r["file_inventory"][0]["rows"],2)
        self.assertTrue(all("text" not in item for item in r["file_inventory"]))
        self.assertTrue(all("text_sha256_ordered_chunks" in item for item in r["file_inventory"]))
        self.assertFalse(r["safety_state"]["training_started"])

    def test_absent_provenance_and_rights_fields_are_explicit_blockers(self):
        rows=[{"id":1,"filename":"ue000001.pdf","book_type":"ue","text":"Texto " * 200,"n_chars":1200}]
        r=audit_rows(rows,columns=COLUMNS,revision="abc123")
        self.assertEqual(r["schema"]["provenance_columns_missing"],["doc_id","source","url"])
        self.assertEqual(r["schema"]["item_rights_columns_missing"],["author","edition","license","rights_evidence_url","title"])
        self.assertFalse(r["rights_decision"]["per_item_public_domain_verified"])
        self.assertFalse(r["safety_state"]["training_permission"])

    def test_email_url_and_document_ids_are_flagged_only_as_counts(self):
        text=("Trecho com email exemplo@example.org e https://example.org/documento. "
              "CPF 123.456.789-09. ")*20
        rows=[{"id":1,"filename":"ue000001.pdf","book_type":"ue","text":text,"n_chars":len(text)}]
        r=audit_rows(rows,columns=COLUMNS,revision="abc123")
        self.assertEqual(r["pii_pattern_scan"]["flagged_rows_by_type"]["possible_email"],1)
        self.assertEqual(r["pii_pattern_scan"]["flagged_rows_by_type"]["possible_url"],1)
        self.assertEqual(r["pii_pattern_scan"]["flagged_rows_by_type"]["possible_cpf"],1)
        self.assertNotIn("example@example.org",str(r))

    def test_duplicate_chunk_hashes_are_detected(self):
        text="Um trecho repetido " * 30
        rows=[
            {"id":1,"filename":"ue000001.pdf","book_type":"ue","text":text,"n_chars":len(text)},
            {"id":2,"filename":"ue000002.pdf","book_type":"ue","text":text,"n_chars":len(text)},
        ]
        r=audit_rows(rows,columns=COLUMNS,revision="abc123")
        self.assertEqual(r["duplicate_exact_chunk_hashes"]["distinct_hashes_with_repeats"],1)

    def test_n_chars_mismatch_is_counted(self):
        rows=[{"id":1,"filename":"ue000001.pdf","book_type":"ue","text":"texto","n_chars":999}]
        r=audit_rows(rows,columns=COLUMNS,revision="abc123")
        self.assertEqual(r["observed_statistics"]["n_chars_mismatch_rows"],1)

    def test_schema_missing_required_fields_fails_closed(self):
        rows=[{"id":1,"filename":"x.pdf","book_type":"x","text":"texto","n_chars":5}]
        with self.assertRaisesRegex(ValueError,"Schema ausente"):
            audit_rows(rows,columns={"id","filename","book_type","text","n_chars"},revision="abc")

if __name__=="__main__": unittest.main()
