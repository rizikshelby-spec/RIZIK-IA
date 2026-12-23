import unittest
from unittest.mock import patch

from scripts.auditar_licencas_scielo_sample import (
    audit_sample,
    classify_licenses,
    extract_xml_fields,
    pii_flags,
    extract_page_fields,
    sample_window_plan,
)


XML_BY = """<?xml version="1.0"?>
<article xmlns:xlink="http://www.w3.org/1999/xlink">
  <front>
    <journal-meta><journal-title-group><journal-title>Revista SciELO Teste</journal-title></journal-title-group></journal-meta>
    <article-meta>
      <article-id pub-id-type="doi">10.1590/test.2026.0001</article-id>
      <title-group><article-title>Um estudo de exemplo em português</article-title></title-group>
      <contrib-group>
        <contrib contrib-type="author"><name><surname>Silva</surname><given-names>Ana</given-names></name></contrib>
      </contrib-group>
      <pub-date><year>2026</year></pub-date>
      <permissions><license license-type="open-access" xlink:href="https://creativecommons.org/licenses/by/4.0/"><license-p>CC BY 4.0</license-p></license></permissions>
    </article-meta>
    <ref-list><ref><element-citation><article-title>Título de artigo citado que não deve aparecer</article-title></element-citation></ref></ref-list>
  </front>
</article>
"""

XML_NC = XML_BY.replace(
    "https://creativecommons.org/licenses/by/4.0/",
    "https://creativecommons.org/licenses/by-nc/4.0/"
)
XML_CC0 = XML_BY.replace(
    "https://creativecommons.org/licenses/by/4.0/",
    "https://creativecommons.org/publicdomain/zero/1.0/"
)
PAGE_BY = {
    "dois": ["10.1590/test.2026.0001"],
    "license_urls": ["https://creativecommons.org/licenses/by/4.0/"],
}
PAGE_NC = {
    "dois": ["10.1590/test.2026.0001"],
    "license_urls": ["https://creativecommons.org/licenses/by-nc/4.0/"],
}
CROSSREF_BY = {
    "doi": "10.1590/test.2026.0001",
    "titles": ["Um estudo de exemplo em português"],
    "license_urls": ["https://creativecommons.org/licenses/by/4.0/"],
    "license_details": [{"url":"https://creativecommons.org/licenses/by/4.0/","content_version":"tdm"}],
    "publisher": "SciELO Teste",
    "type": "journal-article",
    "published": {"date-parts":[[2026]]},
}
CROSSREF_NC = {
    **CROSSREF_BY,
    "license_urls": ["https://creativecommons.org/licenses/by-nc/4.0/"],
    "license_details": [{"url":"https://creativecommons.org/licenses/by-nc/4.0/","content_version":"tdm"}],
}


XML_MIXED = XML_BY.replace(
    "</permissions>",
    '<license xlink:href="https://creativecommons.org/licenses/by-nc/4.0/"><license-p>NC</license-p></license></permissions>'
)


class ScieloLicenseAuditTests(unittest.TestCase):
    def test_extract_articlemeta_doi_title_author_journal_year_and_license(self):
        fields = extract_xml_fields(XML_BY)
        self.assertEqual(fields["dois"], ["10.1590/test.2026.0001"])
        self.assertEqual(fields["titles"], ["Um estudo de exemplo em português"])
        self.assertNotIn("Título de artigo citado que não deve aparecer", fields["titles"])
        self.assertIn("Silva Ana", fields["authors"])
        self.assertEqual(fields["journals"], ["Revista SciELO Teste"])
        self.assertEqual(fields["years"], ["2026"])
        self.assertEqual(fields["license_urls"], ["https://creativecommons.org/licenses/by/4.0/"])

    def test_official_article_page_parser_reads_only_doi_and_cc_license(self):
        html = """
        <html><head><meta name="citation_doi" content="10.1590/test.2026.0001"></head>
        <body><a href="https://creativecommons.org/licenses/by/4.0/">This work is licensed</a>
        <a href="https://doi.org/10.1590/10.9999/reference-doi">reference</a></body></html>
        """
        fields = extract_page_fields(html, "S0102-86502026000100001")
        self.assertEqual(fields["dois"], ["10.1590/test.2026.0001"])
        self.assertEqual(fields["license_urls"], ["https://creativecommons.org/licenses/by/4.0/"])

    def test_accepts_cc_by_4_and_cc0_but_blocks_nc_and_unknown(self):
        self.assertEqual(
            classify_licenses(["https://creativecommons.org/licenses/by/4.0/"])["status"],
            "candidate_license_compatible_pending_human_review",
        )
        self.assertEqual(
            classify_licenses(["https://creativecommons.org/publicdomain/zero/1.0/"])["status"],
            "candidate_license_compatible_pending_human_review",
        )
        self.assertEqual(
            classify_licenses(["https://creativecommons.org/licenses/by-nc/4.0/"])["status"],
            "blocked_license_incompatible_or_unknown",
        )
        self.assertEqual(
            classify_licenses(["https://example.org/license"])["status"],
            "blocked_license_incompatible_or_unknown",
        )
        self.assertEqual(classify_licenses([])["status"], "blocked_license_missing")

    def test_mixed_article_licenses_are_blocked(self):
        result = classify_licenses([
            "https://creativecommons.org/licenses/by/4.0/",
            "https://creativecommons.org/licenses/by-nc/4.0/",
        ])
        self.assertEqual(result["status"], "blocked_license_incompatible_or_unknown")

    def test_pii_pattern_scan_reports_categories_only(self):
        flags = pii_flags(
            "Contato pessoa@example.org; CPF 123.456.789-00; CNPJ 12.345.678/0001-90; "
            "telefone (41) 99999-1234."
        )
        self.assertEqual(
            flags,
            ["possible_email", "possible_cpf", "possible_cnpj", "possible_phone"],
        )

    def test_audit_never_persists_full_text_or_grants_permissions(self):
        rows = [{
            "doc_id": "S0102-86502010000100001",
            "source": "scielo.br",
            "lang": "pt",
            "year": 2026,
            "doctype": "research-article",
            "n_chars": 100,
            "text": "Texto de artigo de teste, sem conteúdo persistido no relatório.",
        }]
        with patch(
            "scripts.auditar_licencas_scielo_sample.fetch_articlemeta",
            return_value=(XML_BY, "https://articlemeta.scielo.org/api/v1/article"),
        ), patch(
            "scripts.auditar_licencas_scielo_sample.fetch_article_page_metadata",
            return_value=(PAGE_BY, "https://www.scielo.br/scielo.php?pid=S0102-86502026000100001"),
        ), patch(
            "scripts.auditar_licencas_scielo_sample.fetch_crossref_metadata",
            return_value=CROSSREF_BY,
        ):
            report = audit_sample(rows, revision="abc123", api_delay_seconds=0)
        self.assertEqual(report["sampled_records"], 1)
        self.assertFalse(report["training_permission"])
        self.assertFalse(report["commercial_use_allowed"])
        self.assertFalse(report["legal_reviewed"])
        self.assertFalse(report["article_text_persisted"])
        self.assertNotIn(rows[0]["text"], str(report))
        record = report["records"][0]
        self.assertEqual(record["license_status"], "candidate_license_compatible_pending_human_review")
        self.assertEqual(record["record_status"], "candidate_only_not_approved", msg=str(record))
        self.assertTrue(record["doi"])
        self.assertFalse(record["training_permission"])
        self.assertIn("text_sha256", record)
        self.assertNotIn("text", record)

    def test_crossref_can_verify_pid_derived_doi_when_articlemeta_omits_it(self):
        xml_without_doi = XML_BY.replace(
            '<article-id pub-id-type="doi">10.1590/test.2026.0001</article-id>',
            '<article-id pub-id-type="publisher-id">S0000000000000001</article-id>'
        )
        rows = [{
            "doc_id": "S0000000000000001",
            "text": "Texto de artigo de teste sem email.",
        }]
        page_without_doi = {"dois": [], "license_urls": PAGE_BY["license_urls"]}
        crossref_for_pid = {
            **CROSSREF_BY,
            "doi": "10.1590/S0000000000000001",
        }
        with patch(
            "scripts.auditar_licencas_scielo_sample.fetch_articlemeta",
            return_value=(xml_without_doi, "https://articlemeta.scielo.org/api/v1/article"),
        ), patch(
            "scripts.auditar_licencas_scielo_sample.fetch_article_page_metadata",
            return_value=(page_without_doi, "https://www.scielo.br/scielo.php?pid=S0000000000000001"),
        ), patch(
            "scripts.auditar_licencas_scielo_sample.fetch_crossref_metadata",
            return_value=crossref_for_pid,
        ):
            report = audit_sample(rows, revision="abc123", api_delay_seconds=0)
        self.assertEqual(report["records"][0]["record_status"], "candidate_only_not_approved")
        self.assertEqual(report["records"][0]["doi"], ["10.1590/S0000000000000001"])

    def test_possible_email_blocks_record_pending_redaction(self):
        rows = [{
            "doc_id": "S0102-86502010000100001",
            "text": "Contato autor@example.org para correspondência editorial.",
        }]
        with patch(
            "scripts.auditar_licencas_scielo_sample.fetch_articlemeta",
            return_value=(XML_BY, "https://articlemeta.scielo.org/api/v1/article"),
        ), patch(
            "scripts.auditar_licencas_scielo_sample.fetch_article_page_metadata",
            return_value=(PAGE_BY, "https://www.scielo.br/scielo.php?pid=S0102-86502026000100001"),
        ), patch(
            "scripts.auditar_licencas_scielo_sample.fetch_crossref_metadata",
            return_value=CROSSREF_BY,
        ):
            report = audit_sample(rows, revision="abc123", api_delay_seconds=0)
        self.assertEqual(report["records"][0]["record_status"], "blocked_possible_pii_review")

    def test_license_disagreement_between_articlemeta_and_official_page_blocks(self):
        rows = [{"doc_id":"S0102-86502026000100001","text":"Texto limpo sem identificadores."}]
        with patch(
            "scripts.auditar_licencas_scielo_sample.fetch_articlemeta",
            return_value=(XML_BY, "https://articlemeta.scielo.org/api/v1/article"),
        ), patch(
            "scripts.auditar_licencas_scielo_sample.fetch_article_page_metadata",
            return_value=(PAGE_NC, "https://www.scielo.br/scielo.php?pid=S0102-86502026000100001"),
        ), patch(
            "scripts.auditar_licencas_scielo_sample.fetch_crossref_metadata",
            return_value=CROSSREF_BY,
        ):
            report = audit_sample(rows, revision="abc123", api_delay_seconds=0)
        self.assertEqual(report["records"][0]["record_status"], "blocked_license_source_disagreement")
        self.assertFalse(report["records"][0]["license_source_agreement"])

    def test_crossref_license_mismatch_with_articlemeta_blocks(self):
        rows = [{"doc_id":"S0102-86502026000100001","text":"Texto limpo sem identificadores."}]
        with patch(
            "scripts.auditar_licencas_scielo_sample.fetch_articlemeta",
            return_value=(XML_BY, "https://articlemeta.scielo.org/api/v1/article"),
        ), patch(
            "scripts.auditar_licencas_scielo_sample.fetch_article_page_metadata",
            side_effect=RuntimeError("scielo_article_page_http_403"),
        ), patch(
            "scripts.auditar_licencas_scielo_sample.fetch_crossref_metadata",
            return_value=CROSSREF_NC,
        ):
            report = audit_sample(rows, revision="abc123", api_delay_seconds=0)
        self.assertEqual(report["records"][0]["record_status"], "blocked_license_source_disagreement")
        self.assertFalse(report["records"][0]["license_source_agreement"])

    def test_crossref_missing_license_is_not_treated_as_a_conflict(self):
        rows = [{"doc_id":"S0102-86502026000100001","text":"Texto limpo sem identificadores."}]
        no_license = {**CROSSREF_BY, "license_urls": [], "license_details": []}
        with patch(
            "scripts.auditar_licencas_scielo_sample.fetch_articlemeta",
            return_value=(XML_BY, "https://articlemeta.scielo.org/api/v1/article"),
        ), patch(
            "scripts.auditar_licencas_scielo_sample.fetch_article_page_metadata",
            side_effect=RuntimeError("scielo_article_page_http_403"),
        ), patch(
            "scripts.auditar_licencas_scielo_sample.fetch_crossref_metadata",
            return_value=no_license,
        ):
            report = audit_sample(rows, revision="abc123", api_delay_seconds=0)
        record = report["records"][0]
        self.assertEqual(record["record_status"], "candidate_only_not_approved")
        self.assertEqual(record["crossref_license_status"], "not_deposited")
        self.assertIsNone(record["license_source_agreement"])
        self.assertEqual(record["license_status"], "candidate_license_compatible_pending_human_review")
        self.assertFalse(record["training_permission"])


    def test_crossref_tdm_terms_do_not_override_matching_cc_by_publication_license(self):
        rows = [{"doc_id":"S0102-86502026000100001","text":"Texto limpo sem identificadores."}]
        tdm_and_cc_by = {
            **CROSSREF_BY,
            "license_urls": [
                "https://www.elsevier.com/tdm/userlicense/1.0/",
                "https://www.elsevier.com/legal/tdmrep-license",
                "https://creativecommons.org/licenses/by/4.0/",
            ],
        }
        with patch(
            "scripts.auditar_licencas_scielo_sample.fetch_articlemeta",
            return_value=(XML_BY, "https://articlemeta.scielo.org/api/v1/article"),
        ), patch(
            "scripts.auditar_licencas_scielo_sample.fetch_article_page_metadata",
            side_effect=RuntimeError("scielo_article_page_http_403"),
        ), patch(
            "scripts.auditar_licencas_scielo_sample.fetch_crossref_metadata",
            return_value=tdm_and_cc_by,
        ):
            report = audit_sample(rows, revision="abc123", api_delay_seconds=0)
        record = report["records"][0]
        self.assertEqual(record["record_status"], "candidate_only_not_approved")
        self.assertEqual(record["crossref_license_status"], "candidate_license_compatible_pending_human_review")
        self.assertTrue(record["license_source_agreement"])
        self.assertTrue(record["training_permission"] is False)

    def test_sample_window_plan_spreads_records_across_dataset(self):
        plan = sample_window_plan(12)
        self.assertEqual(len(plan), 4)
        self.assertEqual([item["sample_count"] for item in plan], [3, 3, 3, 3])
        offsets = [item["offset"] for item in plan]
        self.assertEqual(offsets[0], 0)
        self.assertEqual(offsets, sorted(offsets))
        self.assertGreater(offsets[-1], 100_000)
        self.assertEqual(sum(item["sample_count"] for item in plan), 12)

    def test_crossref_unresolved_is_blocked_when_sciELO_page_is_unavailable(self):
        rows = [{"doc_id":"S0102-86502026000100001","text":"Texto limpo sem identificadores."}]
        with patch(
            "scripts.auditar_licencas_scielo_sample.fetch_articlemeta",
            return_value=(XML_BY, "https://articlemeta.scielo.org/api/v1/article"),
        ), patch(
            "scripts.auditar_licencas_scielo_sample.fetch_article_page_metadata",
            side_effect=RuntimeError("scielo_article_page_http_403"),
        ), patch(
            "scripts.auditar_licencas_scielo_sample.fetch_crossref_metadata",
            side_effect=RuntimeError("crossref_http_404"),
        ):
            report = audit_sample(rows, revision="abc123", api_delay_seconds=0)
        self.assertEqual(report["records"][0]["record_status"], "blocked_crossref_unresolved")

    def test_case_reports_are_blocked_even_with_compatible_license(self):
        rows = [{
            "doc_id":"S0102-86502026000100001",
            "doctype":"case-report",
            "text":"Texto de caso clínico sem email."
        }]
        with patch(
            "scripts.auditar_licencas_scielo_sample.fetch_articlemeta",
            return_value=(XML_BY, "https://articlemeta.scielo.org/api/v1/article"),
        ), patch(
            "scripts.auditar_licencas_scielo_sample.fetch_article_page_metadata",
            return_value=(PAGE_BY, "https://www.scielo.br/scielo.php?pid=S0102-86502026000100001"),
        ), patch(
            "scripts.auditar_licencas_scielo_sample.fetch_crossref_metadata",
            return_value=CROSSREF_BY,
        ):
            report = audit_sample(rows, revision="abc123", api_delay_seconds=0)
        self.assertEqual(report["records"][0]["record_status"], "blocked_sensitive_doctype_review")

    def test_crossref_title_mismatch_blocks_candidate(self):
        rows = [{"doc_id":"S0102-86502026000100001","text":"Texto limpo sem identificadores."}]
        wrong = {**CROSSREF_BY, "titles":["Título diferente sem relação"]}
        with patch(
            "scripts.auditar_licencas_scielo_sample.fetch_articlemeta",
            return_value=(XML_BY, "https://articlemeta.scielo.org/api/v1/article"),
        ), patch(
            "scripts.auditar_licencas_scielo_sample.fetch_article_page_metadata",
            return_value=(PAGE_BY, "https://www.scielo.br/scielo.php?pid=S0102-86502026000100001"),
        ), patch(
            "scripts.auditar_licencas_scielo_sample.fetch_crossref_metadata",
            return_value=wrong,
        ):
            report = audit_sample(rows, revision="abc123", api_delay_seconds=0)
        self.assertEqual(report["records"][0]["record_status"], "blocked_crossref_title_mismatch")

    def test_failed_official_page_crosscheck_stays_blocked_after_articlemeta(self):
        rows = [{
            "doc_id": "S0102-86502026000100001",
            "text": "Texto limpo sem identificadores."
        }]
        with patch(
            "scripts.auditar_licencas_scielo_sample.fetch_articlemeta",
            return_value=(XML_BY, "https://articlemeta.scielo.org/api/v1/article"),
        ), patch(
            "scripts.auditar_licencas_scielo_sample.fetch_article_page_metadata",
            side_effect=RuntimeError("scielo_article_page_http_403"),
        ), patch(
            "scripts.auditar_licencas_scielo_sample.fetch_crossref_metadata",
            return_value=CROSSREF_BY,
        ):
            report = audit_sample(rows, revision="abc123", api_delay_seconds=0)
        self.assertEqual(
            report["records"][0]["record_status"],
            "candidate_only_not_approved",
        )
        self.assertEqual(report["records"][0]["articlemeta_status"], "resolved")
        self.assertEqual(report["records"][0]["article_page_status"], "unavailable")
        self.assertTrue(report["records"][0]["license_source_agreement"])

    def test_failed_articlemeta_resolution_stays_blocked(self):
        rows = [{
            "doc_id": "S0102-86502010000100001",
            "text": "Texto de artigo de teste.",
        }]
        with patch(
            "scripts.auditar_licencas_scielo_sample.fetch_articlemeta",
            side_effect=RuntimeError("articlemeta_unresolved"),
        ):
            report = audit_sample(rows, revision="abc123", api_delay_seconds=0)
        record = report["records"][0]
        self.assertEqual(record["record_status"], "blocked_articlemeta_unresolved")
        self.assertEqual(record["license_status"], "blocked_unresolved")
        self.assertFalse(record["training_permission"])


if __name__ == "__main__":
    unittest.main()
