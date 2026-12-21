import json
import tempfile
import unittest
from pathlib import Path

from scripts.importar_legislacao_oficial_ptbr import (
    RIGHTS_BASIS,
    RIGHTS_EVIDENCE_URL,
    extract_official_act,
    prepare,
    validate_manifest,
)
from validar_corpus import validate_text_corpus


ROOT = Path(__file__).resolve().parents[1]


def valid_manifest():
    manifest = json.loads(
        (ROOT / "data/legislacao_oficial_ptbr/manifest.json").read_text(encoding="utf-8")
    )
    return manifest


def sample_html(marker: str) -> bytes:
    body = (
        "Art. 1º Esta Lei estabelece normas gerais para a administração pública brasileira. "
        "A União, os Estados, o Distrito Federal e os Municípios observarão os princípios "
        "da legalidade, impessoalidade, moralidade, publicidade e eficiência. "
        "A aplicação desta norma deverá considerar os direitos fundamentais, a segurança "
        "jurídica e a transparência das decisões públicas. "
    ) * 25
    html = f"""
    <!doctype html>
    <html><head><title>Portal da Legislação</title><script>var tracking=1;</script></head>
    <body>
      <nav>Menu principal, busca e navegação que não pertencem ao ato.</nav>
      <main>
        <h1>{marker}</h1>
        <p>{body}</p>
        <p><del>Art. 99. Texto antigo revogado que não deve entrar.</del></p>
        <p>Parágrafo único. As disposições serão aplicadas conforme a Constituição Federal.</p>
      </main>
      <footer>Portal da Legislação. Texto não substitui o Diário Oficial.</footer>
    </body></html>
    """
    return html.encode("utf-8")


class OfficialLegislationImporterTests(unittest.TestCase):
    def test_manifest_has_whole_act_splits_and_explicit_exclusion(self):
        manifest = valid_manifest()
        acts = validate_manifest(manifest)
        self.assertEqual(len(acts), 11)
        self.assertEqual(manifest["excluded_acts"], ["Lei 11.340/2006"])
        self.assertEqual(sum(item["split"] == "train" for item in acts), 9)
        self.assertEqual(sum(item["split"] == "validation" for item in acts), 1)
        self.assertEqual(sum(item["split"] == "test" for item in acts), 1)

    def test_manifest_rejects_law_11340_even_when_number_is_normalized(self):
        manifest = valid_manifest()
        manifest["acts"][0]["act_number"] = "Lei 11.340/2006"
        with self.assertRaisesRegex(PermissionError, "11.340"):
            validate_manifest(manifest)

    def test_manifest_rejects_non_planalto_source(self):
        manifest = valid_manifest()
        manifest["acts"][0]["url"] = "https://example.com/constituicao.htm"
        with self.assertRaisesRegex(PermissionError, "domínio oficial"):
            validate_manifest(manifest)

    def test_extract_drops_navigation_footer_and_revoked_strikethrough(self):
        act = {
            "id": "act-test",
            "start_marker": "Lei nº 99, de 1º de janeiro de 2000",
            "act_type": "lei",
        }
        text, stats = extract_official_act(
            sample_html(act["start_marker"]).decode("utf-8"),
            act,
        )
        self.assertIn(act["start_marker"], text)
        self.assertIn("Art. 1º", text)
        self.assertNotIn("Menu principal", text)
        self.assertNotIn("Texto antigo revogado", text)
        self.assertNotIn("tracking", text)
        self.assertNotIn("Texto não substitui", text)
        self.assertGreater(stats["clean_characters"], 2_000)
        self.assertEqual(stats["clean_sha256"], __import__("hashlib").sha256(text.encode("utf-8")).hexdigest())

    def test_extract_rejects_wrong_or_missing_header(self):
        act = {"id": "act-test", "start_marker": "Lei nº 100, de 2001", "act_type": "lei"}
        with self.assertRaisesRegex(ValueError, "cabeçalho oficial"):
            extract_official_act(sample_html("Outro título oficial").decode("utf-8"), act)

    def test_prepare_builds_separate_quarantine_corpus_and_validates_it(self):
        manifest = valid_manifest()
        with tempfile.TemporaryDirectory() as td:
            base = Path(td)
            manifest_path = base / "manifest.json"
            manifest_path.write_text(json.dumps(manifest, ensure_ascii=False), encoding="utf-8")
            output = base / "prepared"

            def fake_download(act):
                payload = sample_html(act["start_marker"])
                return payload, act["url"]

            report = prepare(manifest_path, output, downloader=fake_download)
            self.assertEqual(report["acts_requested"], 11)
            self.assertEqual(report["acts_prepared"], 11)
            self.assertFalse(report["training_started"])
            self.assertFalse(report["active_corpus_modified"])
            self.assertFalse(report["checkpoint_modified"])
            self.assertEqual(report["excluded_acts"], ["Lei 11.340/2006"])
            validation = validate_text_corpus(output, output / "fontes.json")
            self.assertEqual(validation["documents"], 11)

            prepared = json.loads((output / "fontes.json").read_text(encoding="utf-8"))
            self.assertEqual(len(prepared["sources"]), 11)
            self.assertTrue(all(source["license"] == "Official-Act-Brazil" for source in prepared["sources"]))
            self.assertTrue(all(source["training_permission"] is True for source in prepared["sources"]))
            self.assertTrue(all(source["commercial_use_allowed"] is True for source in prepared["sources"]))
            self.assertEqual(prepared["excluded_acts"], ["Lei 11.340/2006"])
            self.assertFalse(report["training_started"])


if __name__ == "__main__":
    unittest.main()
