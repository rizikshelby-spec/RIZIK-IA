import gzip
import tempfile
import unittest
from pathlib import Path

from scripts.importar_carolina_ptbr import (
    extract_document,
    iter_tei_documents,
    normalize_license,
    parse_taxonomy_checksum,
    inspect_license_metadata,
    TAXONOMY_FOLDERS,
    utc_access_date,
    validate_resolved_commit_sha,
    summarize_candidate_author_distribution,
)

NS = "http://www.tei-c.org/ns/1.0"

def tei_document(source_license_url="https://creativecommons.org/licenses/by-sa/3.0/",
                 source_license_label="CC BY-SA 3.0",
                 include_bibl=True,
                 extra_source_license=None):
    body = ("Texto em português brasileiro para pré-treinamento. " * 16).strip()
    bibl = ""
    if include_bibl:
        licences = (
            f'<licence target="{source_license_url}">{source_license_label}</licence>'
            if source_license_url or source_license_label else ""
        )
        if extra_source_license:
            licences += (
                f'<licence target="{extra_source_license}">Licença adicional</licence>'
            )
        bibl = f"""
        <sourceDesc>
          <biblFull>
            <fileDesc>
              <titleStmt>
                <title><name>Documento original</name>
                  <media url="https://exemplo.org/documento-original"/>
                </title>
                <author>Autora Exemplo</author>
              </titleStmt>
              <publicationStmt><availability status="free">{licences}</availability></publicationStmt>
            </fileDesc>
          </biblFull>
        </sourceDesc>
        """
    return f"""
    <TEI xmlns="{NS}">
      <teiHeader>
        <fileDesc><titleStmt><title>DOC-CAROLINA-001</title></titleStmt></fileDesc>
        {bibl}
      </teiHeader>
      <text><body><p>{body}</p></body></text>
    </TEI>
    """


class CarolinaLicenseTests(unittest.TestCase):
    def test_candidate_report_measures_author_concentration_without_approving_sources(self):
        sources = {
            "S1": {"author": "Autora A"},
            "S2": {"author": "Autora A"},
            "S3": {"author": "Autor B"},
        }
        documents = [
            {"source_id": "S1", "characters": 600},
            {"source_id": "S2", "characters": 400},
            {"source_id": "S3", "characters": 1000},
        ]
        report = summarize_candidate_author_distribution(sources, documents)
        self.assertEqual(report["accepted_documents"], 3)
        self.assertEqual(report["accepted_characters"], 2000)
        self.assertEqual(report["unique_authors"], 2)
        self.assertEqual(report["author_character_distribution"][0], {
            "author": "Autor B", "documents": 1, "characters": 1000, "share": 0.5
        })
        self.assertEqual(report["author_character_distribution"][1]["share"], 0.5)

    def test_candidate_author_report_rejects_missing_source_or_character_count(self):
        with self.assertRaisesRegex(ValueError, "fonte correspondente"):
            summarize_candidate_author_distribution({}, [{"source_id": "MISSING", "characters": 1}])
        with self.assertRaisesRegex(ValueError, "contagem de caracteres"):
            summarize_candidate_author_distribution(
                {"S": {"author": "Autora"}}, [{"source_id": "S"}]
            )

    def test_accepts_cc_by_sa_3_from_source_metadata(self):
        result = normalize_license(
            "https://creativecommons.org/licenses/by-sa/3.0/",
            "Atribuição-CompartilhaIgual 3.0",
        )
        self.assertEqual(result[0], "CC-BY-SA-3.0")
        self.assertEqual(result[2], "recognized_open_license")

    def test_accepts_cc_by_4_from_source_metadata(self):
        code, url, status = normalize_license(
            "https://creativecommons.org/licenses/by/4.0/",
            "Creative Commons Attribution 4.0",
        )
        self.assertEqual(code, "CC-BY-4.0")
        self.assertEqual(url, "https://creativecommons.org/licenses/by/4.0/")
        self.assertEqual(status, "recognized_open_license")

    def test_rejects_noncommercial_and_no_derivatives(self):
        for license_url in (
            "https://creativecommons.org/licenses/by-nc-sa/4.0/",
            "https://creativecommons.org/licenses/by-nd/4.0/",
        ):
            with self.subTest(license_url=license_url):
                code, url, status = normalize_license(license_url, "Creative Commons")
                self.assertIsNone(code)
                self.assertIsNone(url)
                self.assertEqual(status, "noncommercial_or_no_derivatives")

    def test_public_domain_is_candidate_not_automatic_approval(self):
        code, url, status = normalize_license("", "Public Domain")
        self.assertEqual(code, "Public-Domain-Candidate")
        self.assertIsNone(url)
        self.assertEqual(status, "public_domain_claim_requires_human_verification")

    def test_uses_original_document_license_not_carolina_header_license(self):
        xml = f"""
        <teiCorpus xmlns="{NS}">
          <teiHeader><fileDesc><sourceDesc>
            <p>Carolina headers licensed under CC BY-NC-SA 4.0</p>
          </sourceDesc></fileDesc></teiHeader>
          {tei_document()}
        </teiCorpus>
        """
        import xml.etree.ElementTree as ET
        root = ET.fromstring(xml)
        document = next(node for node in root if node.tag.endswith("TEI"))
        result = extract_document(document)
        self.assertTrue(result["eligible"], result)
        self.assertEqual(result["license"], "CC-BY-SA-3.0")
        self.assertEqual(result["document_id"], "DOC-CAROLINA-001")
        self.assertEqual(result["author"], "Autora Exemplo")
        self.assertEqual(result["source_url"], "https://exemplo.org/documento-original")
        self.assertGreaterEqual(len(result["text"]), 500)

    def test_uses_a_later_biblfull_when_first_one_has_no_license(self):
        import xml.etree.ElementTree as ET
        first = """
        <sourceDesc><biblFull><fileDesc>
          <titleStmt><title>Metadata without source licence</title></titleStmt>
        </fileDesc></biblFull></sourceDesc>
        """
        second = """
        <sourceDesc><biblFull><fileDesc>
          <titleStmt>
            <title><name>Original work</name><media url="https://example.org/original"/></title>
            <author>Original Author</author>
          </titleStmt>
          <publicationStmt><availability>
            <licence target="https://creativecommons.org/licenses/by/4.0/">
              CC BY 4.0
            </licence>
          </availability></publicationStmt>
        </fileDesc></biblFull></sourceDesc>
        """
        body = "Texto em português brasileiro para pré-treinamento. " * 16
        xml = f"""
        <TEI xmlns="{NS}">
          <teiHeader><fileDesc><titleStmt><title>DOC-MULTI-BIBL</title></titleStmt></fileDesc>
            {first}{second}
          </teiHeader>
          <text><body><p>{body}</p></body></text>
        </TEI>
        """
        result = extract_document(ET.fromstring(xml))
        self.assertTrue(result["eligible"], result)
        self.assertEqual(result["license"], "CC-BY-4.0")
        self.assertEqual(result["author"], "Original Author")
        self.assertEqual(result["title"], "Original work")

    def test_header_license_outside_biblfull_never_authorizes_source_text(self):
        import xml.etree.ElementTree as ET
        xml = f"""
        <TEI xmlns="{NS}">
          <teiHeader>
            <fileDesc><titleStmt><title>DOC-HEADER-LICENSE-ONLY</title></titleStmt>
              <publicationStmt><availability>
                <licence target="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</licence>
              </availability></publicationStmt>
            </fileDesc>
            <sourceDesc><biblFull><fileDesc>
              <titleStmt><title>Original work</title></titleStmt>
            </fileDesc></biblFull></sourceDesc>
          </teiHeader>
          <text><body><p>{"Texto " * 160}</p></body></text>
        </TEI>
        """
        result = extract_document(ET.fromstring(xml))
        self.assertFalse(result["eligible"])
        self.assertEqual(result["reason"], "missing_source_license")
        diagnostic = inspect_license_metadata(ET.fromstring(xml))
        self.assertEqual(diagnostic["bibl_full_count"], 1)
        self.assertEqual(diagnostic["bibl_full_with_license_count"], 0)
        self.assertEqual(len(diagnostic["license_nodes_outside_bibl_full"]), 1)

    def test_public_domain_taxonomy_without_item_license_stays_candidate_only(self):
        import xml.etree.ElementTree as ET
        xml = tei_document(
            source_license_url="",
            source_license_label="",
            include_bibl=True,
        )
        result = extract_document(ET.fromstring(xml), taxonomy="pub")
        self.assertTrue(result["eligible"], result)
        self.assertEqual(result["license"], "Public-Domain-Candidate")
        self.assertIsNone(result["license_url"])
        self.assertEqual(
            result["license_status"],
            "public_domain_taxonomy_claim_requires_human_verification",
        )

    def test_non_public_domain_taxonomies_still_reject_missing_item_license(self):
        import xml.etree.ElementTree as ET
        xml = tei_document(
            source_license_url="",
            source_license_label="",
            include_bibl=True,
        )
        result = extract_document(ET.fromstring(xml), taxonomy="wik")
        self.assertFalse(result["eligible"])
        self.assertEqual(result["reason"], "missing_source_license")

    def test_rejects_document_without_source_biblfull_license(self):
        import xml.etree.ElementTree as ET
        xml = f"""
        <TEI xmlns="{NS}">
          <teiHeader>
            <fileDesc>
              <publicationStmt><availability>
                <licence target="https://creativecommons.org/licenses/by-nc-sa/4.0/">
                  CC BY-NC-SA 4.0
                </licence>
              </availability></publicationStmt>
            </fileDesc>
          </teiHeader>
          <text><body>{"Texto " * 150}</body></text>
        </TEI>
        """
        result = extract_document(ET.fromstring(xml))
        self.assertFalse(result["eligible"])
        self.assertEqual(result["reason"], "missing_biblFull")

    def test_rejects_ambiguous_multiple_source_licenses(self):
        import xml.etree.ElementTree as ET
        xml = tei_document(extra_source_license="https://creativecommons.org/licenses/by/4.0/")
        result = extract_document(ET.fromstring(xml))
        self.assertFalse(result["eligible"])
        self.assertEqual(result["reason"], "ambiguous_multiple_source_licenses")

    def test_rejects_synthetic_origin_disclosed_in_metadata(self):
        import xml.etree.ElementTree as ET
        xml = tei_document().replace(
            "</fileDesc>",
            "<note>synthetic responses generated by an AI</note></fileDesc>",
            1,
        )
        result = extract_document(ET.fromstring(xml))
        self.assertFalse(result["eligible"])
        self.assertEqual(result["reason"], "synthetic_origin_metadata")

    def test_rejects_email_and_cpf_patterns_in_text(self):
        import xml.etree.ElementTree as ET
        base = tei_document()
        for personal_data in ("contato pessoa@example.org", "CPF 123.456.789-00"):
            with self.subTest(personal_data=personal_data):
                xml = base.replace(
                    "Texto em português brasileiro para pré-treinamento.",
                    personal_data + " Texto em português brasileiro para pré-treinamento.",
                    1,
                )
                result = extract_document(ET.fromstring(xml))
                self.assertFalse(result["eligible"])
                self.assertEqual(result["reason"], "possible_personal_data")

    def test_parses_official_taxonomy_checksum_manifest(self):
        with tempfile.TemporaryDirectory() as td:
            path = Path(td) / "checksum.sha256"
            path.write_text(
                "a" * 64 + "  shard-0001.xml\n"
                + "b" * 64 + " *subdir/shard-0002.xml\n",
                encoding="utf-8",
            )
            entries = parse_taxonomy_checksum(path)
        self.assertEqual(
            entries,
            [
                ("a" * 64, "shard-0001.xml"),
                ("b" * 64, "subdir/shard-0002.xml"),
            ],
        )

    def test_checksum_manifest_rejects_traversal_and_invalid_hashes(self):
        with tempfile.TemporaryDirectory() as td:
            path = Path(td) / "checksum.sha256"
            path.write_text("a" * 64 + "  ../outside.xml\n", encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "caminho inseguro"):
                parse_taxonomy_checksum(path)
            path.write_text("not-a-hash  shard.xml\n", encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "SHA-256 inválido"):
                parse_taxonomy_checksum(path)

    def test_all_seven_carolina_taxonomies_have_exact_source_folders(self):
        self.assertEqual(
            TAXONOMY_FOLDERS,
            {
                "dat": "datasets_and_other_corpora",
                "jud": "judicial_branch",
                "leg": "legislative_branch",
                "pub": "public_domain_works",
                "soc": "social_media",
                "uni": "university_domains",
                "wik": "wikis",
            },
        )

    def test_resolved_dataset_revision_must_be_immutable_git_sha(self):
        expected = "a" * 40
        self.assertEqual(validate_resolved_commit_sha(expected.upper()), expected)
        for invalid in ("main", "latest", "a" * 39, "g" * 40, ""):
            with self.subTest(value=invalid):
                with self.assertRaisesRegex(ValueError, "commit SHA imutável"):
                    validate_resolved_commit_sha(invalid)

    def test_access_date_is_a_valid_utc_calendar_date(self):
        from datetime import date
        self.assertEqual(date.fromisoformat(utc_access_date()).isoformat(), utc_access_date())

    def test_current_carolina_release_and_taxonomy_path_are_selected(self):
        from scripts.importar_carolina_ptbr import (
            DATASET_PATH,
            DATASET_REVISION,
            DATASET_VERSION,
        )
        self.assertEqual(DATASET_REVISION, "main")
        self.assertEqual(DATASET_VERSION, "2.0.1 (Bea)")
        self.assertEqual(
            DATASET_PATH,
            "corpus/datasets_and_other_corpora/",
        )

    def test_streaming_iterator_reads_multiple_tei_documents(self):
        xml = (
            f'<teiCorpus xmlns="{NS}">'
            + tei_document()
            + tei_document()
            + "</teiCorpus>"
        )
        with tempfile.TemporaryDirectory() as td:
            path = Path(td) / "fixture.xml.gz"
            with gzip.open(path, "wb") as handle:
                handle.write(xml.encode("utf-8"))
            results = [
                extract_document(document)
                for document in iter_tei_documents(path)
            ]
        self.assertEqual(len(results), 2)
        self.assertTrue(all(item["eligible"] for item in results))


if __name__ == "__main__":
    unittest.main()
