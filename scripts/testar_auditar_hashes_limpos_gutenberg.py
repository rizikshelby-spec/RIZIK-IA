import unittest

from scripts.auditar_hashes_limpos_gutenberg import EXPECTED_IDS, build_clean_hash_report


def fixtures(block_two=False):
    candidates=[]
    sources=[]
    documents=[]
    rejected=[]
    blocked_ids={"28691","29161"} if block_two else set()
    for ebook_id in EXPECTED_IDS:
        candidates.append({
            "source_id":f"PG-{ebook_id}","title":f"Title {ebook_id}","author":"Author",
            "ebook_url":f"https://www.gutenberg.org/ebooks/{ebook_id}",
            "source_sha256":f"{int(ebook_id):064x}","body_sha256":f"{int(ebook_id)+1:064x}",
        })
        if ebook_id in blocked_ids:
            rejected.append({"ebook_id":ebook_id,"reason":"Project Gutenberg wrapper permaneceu no corpo."})
            continue
        sources.append({
            "source_ebook_id":ebook_id,"download_url":f"https://www.gutenberg.org/cache/epub/{ebook_id}/pg{ebook_id}.txt",
            "source_sha256":f"{int(ebook_id):064x}","clean_sha256":f"{int(ebook_id)+2:064x}",
            "raw_bytes":100000,"clean_characters":80000,"letter_characters":60000,
            "figure_markers_removed":2,"gutenberg_end_credit_lines_removed":1,
            "training_permission":False,"commercial_use_allowed":False,
            "checkpoint_distribution_permission":False,"legal_reviewed":False,
        })
        documents.append({"source_id":f"GUTENBERG-CANDIDATE-{ebook_id}","sha256":f"{int(ebook_id)+2:064x}","split":"unassigned_quarantine","family":"author:joao" if ebook_id in {"30341","28691","29161"} else f"work:{ebook_id}"})
    candidate={"additional_discoveries_quarantined":candidates}
    clean={"sources":sources,"documents":documents}
    imported={"works_requested":5,"works_processed":len(sources),"works_rejected":len(rejected),"rejected_books":rejected,"training_started":False,"active_corpus_modified":False,"checkpoint_modified":False}
    return candidate,clean,imported


class CleanHashesGutenbergTests(unittest.TestCase):
    def test_builds_report_bound_to_clean_hash_and_quarantine(self):
        candidate,clean,imported=fixtures()
        report=build_clean_hash_report(candidate,clean,imported)
        self.assertEqual(report["status"],"clean_hashes_pinned_pending_human_review")
        self.assertEqual(report["records_count"],5)
        self.assertEqual(report["review_hash_binding"],"Only review_ready records can be reviewed for approval, and reviewers must examine the exact NFC-normalized cleaned text identified by clean_text_sha256. Raw/body hashes are provenance links only.")
        self.assertTrue(all(x["review_hash_binding"]=="clean_text_sha256" for x in report["records"]))
        self.assertTrue(all(x["training_permission"] is False and x["split"] is None for x in report["records"]))
        self.assertEqual({x["family"] for x in report["records"] if x["ebook_id"] in {"30341","28691","29161"}},{"author:joao"})

    def test_rejects_changed_raw_hash(self):
        candidate,clean,imported=fixtures()
        clean["sources"][0]["source_sha256"]="f"*64
        with self.assertRaisesRegex(ValueError,"hash bruto mudou"):
            build_clean_hash_report(candidate,clean,imported)

    def test_rejects_invalid_clean_hash(self):
        candidate,clean,imported=fixtures()
        clean["sources"][0]["clean_sha256"]="not-a-hash"
        with self.assertRaisesRegex(ValueError,"clean_sha256 ausente"):
            build_clean_hash_report(candidate,clean,imported)

    def test_rejects_clean_document_hash_mismatch(self):
        candidate,clean,imported=fixtures()
        clean["documents"][0]["sha256"]="f"*64
        with self.assertRaisesRegex(ValueError,"hash do documento diverge"):
            build_clean_hash_report(candidate,clean,imported)

    def test_rejects_any_positive_permission(self):
        candidate,clean,imported=fixtures()
        clean["sources"][0]["commercial_use_allowed"]=True
        with self.assertRaisesRegex(ValueError,"permissão comercial"):
            build_clean_hash_report(candidate,clean,imported)

    def test_records_cleaner_rejections_as_blocked_not_review_ready(self):
        candidate,clean,imported=fixtures(block_two=True)
        report=build_clean_hash_report(candidate,clean,imported)
        self.assertEqual(report["status"],"blocked_cleaning_rejections")
        self.assertEqual(report["review_ready_count"],3)
        self.assertEqual(report["blocked_count"],2)
        self.assertEqual(report["blocked_ids"],["28691","29161"])
        blocked=[x for x in report["records"] if not x["review_ready"]]
        self.assertTrue(all(x["clean_text_sha256"] is None for x in blocked))
        self.assertTrue(all(x["training_permission"] is False for x in report["records"]))

    def test_rejects_unexpected_training_side_effect(self):
        candidate,clean,imported=fixtures()
        imported["training_started"]=True
        with self.assertRaisesRegex(ValueError,"treinamento"):
            build_clean_hash_report(candidate,clean,imported)


if __name__=="__main__":
    unittest.main()
