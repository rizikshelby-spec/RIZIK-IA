import json, tempfile, unittest
from pathlib import Path
from organizar_corpus import organize

class TestOrganizarCorpus(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        self.data = self.root / "entrada"
        self.data.mkdir()
        (self.data / "texto.txt").write_text("Conteúdo de teste com origem declarada.", encoding="utf-8")
        (self.data / "dados.csv").write_text("ano,valor\n2025,10\n", encoding="utf-8")
        self.manifest = self.root / "fontes.json"
        self.manifest.write_text(json.dumps({
            "schema_version": 1,
            "sources": [{
                "id": "SRC-1", "title": "Material de teste", "author": "Autoria própria",
                "license": "Original-Author", "review_note": "Autoria e permissão verificadas para teste.",
                "permission_reference": "declaração de teste",
                "training_permission": True, "commercial_use_allowed": True, "legal_reviewed": True
            }],
            "items": [
                {"path": "texto.txt", "source_id": "SRC-1", "kind": "pretraining_text", "topic": "portugues"},
                {"path": "dados.csv", "source_id": "SRC-1", "kind": "structured_data", "topic": "estatistica"}
            ]
        }), encoding="utf-8")
    def tearDown(self): self.tmp.cleanup()
    def test_separa_colecoes_e_nao_treina(self):
        out = self.root / "saida"
        report = organize(self.data, self.manifest, out)
        self.assertEqual(report["status"], "staged_for_human_review")
        self.assertFalse(report["training_started"])
        self.assertTrue((out / "pretraining_text/portugues/texto.txt").is_file())
        self.assertTrue((out / "structured_data/estatistica/dados.csv").is_file())
    def test_bloqueia_fonte_nao_cadastrada(self):
        data = json.loads(self.manifest.read_text(encoding="utf-8"))
        data["items"][0]["source_id"] = "DESCONHECIDA"
        self.manifest.write_text(json.dumps(data), encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "não autorizada"):
            organize(self.data, self.manifest, self.root / "saida2")
    def test_bloqueia_traversal(self):
        data = json.loads(self.manifest.read_text(encoding="utf-8"))
        data["items"][0]["path"] = "../segredo.txt"
        self.manifest.write_text(json.dumps(data), encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "inválido"):
            organize(self.data, self.manifest, self.root / "saida3")
    def test_bloqueia_saida_nao_vazia(self):
        out = self.root / "saida4"; out.mkdir(); (out / "nao-apagar").write_text("x")
        with self.assertRaisesRegex(ValueError, "não está vazia"):
            organize(self.data, self.manifest, out)

if __name__ == "__main__":
    unittest.main()
