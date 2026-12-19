import hashlib
import json
import unittest
from avaliar_treinamento_neural import evaluate

CLASSES = [
    "saudacao", "habilidades", "pesquisa", "criar_app", "termux_dev", "reclamacao",
    "humor_jogo", "utilidades", "traducao_texto", "recomendacao", "memoria_eu", "conversa_geral",
]


def make_report(train=0.92, validation=0.84, test=0.82, weak_class=None):
    dataset = [[f"exemplo treino {i}", CLASSES[i % len(CLASSES)]] for i in range(120)]
    fingerprint = hashlib.sha256(
        json.dumps(dataset, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    ).hexdigest()
    per_class_validation = {
        label: {"support": 6, "f1": 0.70, "recall": 0.70, "precision": 0.70}
        for label in CLASSES
    }
    per_class_test = {
        label: {"support": 6, "f1": 0.70, "recall": 0.70, "precision": 0.70}
        for label in CLASSES
    }
    if weak_class:
        per_class_test[weak_class]["f1"] = 0.45
    report = {
        "samples": {"train": 120, "validation": 72, "test": 72, "total": 264},
        "accuracy": {"train": 0.93, "validation": 0.84, "test": 0.82},
        "macroF1": {"train": train, "validation": validation, "test": test},
        "perClassValidation": per_class_validation,
        "perClassTest": per_class_test,
        "dataFingerprint": fingerprint,
    }
    weights = {
        "trainSamples": 120, "validationSamples": 72, "testSamples": 72, "totalSamples": 264,
        "trainMacroF1": train, "validationMacroF1": validation, "testMacroF1": test,
    }
    return report, weights, dataset


class NeuralPublicationGateTests(unittest.TestCase):
    def test_accepts_well_generalized_balanced_candidate(self):
        report, weights, dataset = make_report()
        result = evaluate(report, weights, dataset)
        self.assertTrue(result["passed"], result["errors"])
        self.assertEqual(result["status"], "approved_for_weight_publication")

    def test_blocks_overfitting_even_with_high_test_f1(self):
        report, weights, dataset = make_report(train=1.0, validation=0.82, test=0.84)
        result = evaluate(report, weights, dataset)
        self.assertFalse(result["passed"])
        self.assertTrue(any("sobreajuste" in item for item in result["errors"]))

    def test_blocks_low_test_macro_f1(self):
        report, weights, dataset = make_report(train=0.90, validation=0.84, test=0.74)
        result = evaluate(report, weights, dataset)
        self.assertFalse(result["passed"])
        self.assertTrue(any("Macro-F1 de teste" in item for item in result["errors"]))

    def test_blocks_underperforming_class(self):
        report, weights, dataset = make_report(weak_class="pesquisa")
        result = evaluate(report, weights, dataset)
        self.assertFalse(result["passed"])
        self.assertTrue(any("Classe pesquisa" in item for item in result["errors"]))

    def test_blocks_dataset_hash_mismatch(self):
        report, weights, dataset = make_report()
        dataset[0][0] = "texto alterado"
        result = evaluate(report, weights, dataset)
        self.assertFalse(result["passed"])
        self.assertTrue(any("Hash do dataset" in item for item in result["errors"]))

    def test_blocks_inconsistent_sample_counts(self):
        report, weights, dataset = make_report()
        weights["testSamples"] = 999
        result = evaluate(report, weights, dataset)
        self.assertFalse(result["passed"])
        self.assertTrue(any("divergem" in item for item in result["errors"]))

    def test_blocks_weights_report_metric_mismatch(self):
        report, weights, dataset = make_report()
        weights["testMacroF1"] = 0.95
        result = evaluate(report, weights, dataset)
        self.assertFalse(result["passed"])
        self.assertTrue(any("macro-F1 de test" in item for item in result["errors"]))

    def test_blocks_low_validation_class_f1(self):
        report, weights, dataset = make_report()
        report["perClassValidation"]["conversa_geral"]["f1"] = 0.40
        result = evaluate(report, weights, dataset)
        self.assertFalse(result["passed"])
        self.assertTrue(any("F1 de validação" in item for item in result["errors"]))

    def test_blocks_missing_class(self):
        report, weights, dataset = make_report()
        report["perClassTest"].pop("conversa_geral")
        result = evaluate(report, weights, dataset)
        self.assertFalse(result["passed"])
        self.assertTrue(any("Esperadas 12 classes" in item for item in result["errors"]))


if __name__ == "__main__":
    unittest.main()
