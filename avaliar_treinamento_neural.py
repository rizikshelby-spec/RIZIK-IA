#!/usr/bin/env python3
"""Gate determinístico para publicar pesos da MLP de intenções da BACH."""
from __future__ import annotations
import argparse
import hashlib
import json
import math
from pathlib import Path

MIN_VALIDATION_MACRO_F1 = 0.80
MIN_TEST_MACRO_F1 = 0.80
MAX_TRAIN_VALIDATION_GAP = 0.12
MIN_CLASS_TEST_F1 = 0.60
MIN_CLASS_TEST_SUPPORT = 3
EXPECTED_CLASSES = 12


def _read_json(path: str | Path):
    file = Path(path)
    if not file.is_file():
        raise ValueError(f"Arquivo obrigatório ausente: {file}")
    try:
        return json.loads(file.read_text(encoding="utf-8"))
    except (json.JSONDecodeError, UnicodeDecodeError) as exc:
        raise ValueError(f"JSON inválido em {file}: {exc}") from exc


def _metric(value, name, errors):
    try:
        number = float(value)
    except (TypeError, ValueError):
        errors.append(f"Métrica ausente ou inválida: {name}.")
        return None
    if not math.isfinite(number) or not 0.0 <= number <= 1.0:
        errors.append(f"Métrica fora do intervalo [0,1]: {name}.")
        return None
    return number


def evaluate(report: dict, weights: dict, dataset: list) -> dict:
    errors: list[str] = []
    samples = report.get("samples")
    accuracy = report.get("accuracy")
    macro = report.get("macroF1")
    validation_classes = report.get("perClassValidation")
    test_classes = report.get("perClassTest")

    if not isinstance(samples, dict) or not isinstance(accuracy, dict) or not isinstance(macro, dict):
        raise ValueError("Relatório incompleto: samples, accuracy ou macroF1 ausentes.")
    if not isinstance(validation_classes, dict) or not isinstance(test_classes, dict):
        raise ValueError("Relatório sem métricas por classe de validação e teste.")
    if len(validation_classes) != EXPECTED_CLASSES:
        errors.append(
            f"Esperadas {EXPECTED_CLASSES} classes na validação; encontradas {len(validation_classes)}."
        )
    if len(test_classes) != EXPECTED_CLASSES:
        errors.append(
            f"Esperadas {EXPECTED_CLASSES} classes no teste; encontradas {len(test_classes)}."
        )

    expected_fingerprint = hashlib.sha256(
        json.dumps(dataset, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    ).hexdigest()
    actual_fingerprint = str(report.get("dataFingerprint", ""))
    if not actual_fingerprint or actual_fingerprint != expected_fingerprint:
        errors.append("Hash do dataset de treino não corresponde ao relatório.")

    try:
        dataset_count = len(dataset)
        train_count = int(samples["train"])
        validation_count = int(samples["validation"])
        test_count = int(samples["test"])
        total_count = int(samples["total"])
    except (KeyError, TypeError, ValueError):
        raise ValueError("Contagens de amostras ausentes ou inválidas.") from None

    if dataset_count != train_count:
        errors.append(
            f"Dataset salvo tem {dataset_count} amostras, mas o relatório registra {train_count} no treino."
        )
    if total_count != train_count + validation_count + test_count:
        errors.append("Contagem total não corresponde à soma de treino, validação e teste.")

    for key, metric_key in (
        ("trainSamples", "train"),
        ("validationSamples", "validation"),
        ("testSamples", "test"),
        ("totalSamples", "total"),
    ):
        try:
            if int(weights.get(key, -1)) != int(samples[metric_key]):
                errors.append(f"Pesos e relatório divergem na contagem {metric_key}.")
        except (TypeError, ValueError):
            errors.append(f"Metadado de pesos inválido: {key}.")

    for part in ("train", "validation", "test"):
        weight_value = _metric(weights.get(part + "MacroF1"), f"weights.{part}MacroF1", errors)
        report_value = _metric(macro.get(part), f"macroF1.{part}", errors)
        if weight_value is not None and report_value is not None and abs(weight_value - report_value) > 0.0001:
            errors.append(f"Pesos e relatório divergem no macro-F1 de {part}.")

    train_f1 = _metric(macro.get("train"), "macroF1.train", errors)
    validation_f1 = _metric(macro.get("validation"), "macroF1.validation", errors)
    test_f1 = _metric(macro.get("test"), "macroF1.test", errors)
    for part in ("train", "validation", "test"):
        _metric(accuracy.get(part), f"accuracy.{part}", errors)

    if validation_f1 is not None and validation_f1 < MIN_VALIDATION_MACRO_F1:
        errors.append(
            f"Macro-F1 de validação {validation_f1:.4f} abaixo do mínimo {MIN_VALIDATION_MACRO_F1:.2f}."
        )
    if test_f1 is not None and test_f1 < MIN_TEST_MACRO_F1:
        errors.append(
            f"Macro-F1 de teste {test_f1:.4f} abaixo do mínimo {MIN_TEST_MACRO_F1:.2f}."
        )
    if train_f1 is not None and validation_f1 is not None:
        gap = train_f1 - validation_f1
        if gap > MAX_TRAIN_VALIDATION_GAP:
            errors.append(
                f"Possível sobreajuste: gap treino-validação {gap:.4f} excede {MAX_TRAIN_VALIDATION_GAP:.2f}."
            )
    else:
        gap = None

    validation_support_total = 0
    for label, metrics in validation_classes.items():
        if not isinstance(metrics, dict):
            errors.append(f"Métricas de validação inválidas para a classe {label}.")
            continue
        try:
            support = int(metrics.get("support", 0))
        except (TypeError, ValueError):
            support = 0
        validation_support_total += support
        if support < 6:
            errors.append(f"Classe {label}: suporte de validação {support} abaixo do mínimo 6.")
        class_f1 = _metric(metrics.get("f1"), f"perClassValidation.{label}.f1", errors)
        if class_f1 is not None and class_f1 < MIN_CLASS_TEST_F1:
            errors.append(
                f"Classe {label}: F1 de validação {class_f1:.4f} abaixo do mínimo {MIN_CLASS_TEST_F1:.2f}."
            )
    test_support_total = 0
    for label, metrics in test_classes.items():
        if not isinstance(metrics, dict):
            errors.append(f"Métricas inválidas para a classe {label}.")
            continue
        try:
            support = int(metrics.get("support", 0))
        except (TypeError, ValueError):
            support = 0
        test_support_total += support
        if support < MIN_CLASS_TEST_SUPPORT:
            errors.append(
                f"Classe {label}: suporte de teste {support} abaixo do mínimo {MIN_CLASS_TEST_SUPPORT}."
            )
        class_f1 = _metric(metrics.get("f1"), f"perClassTest.{label}.f1", errors)
        if class_f1 is not None and class_f1 < MIN_CLASS_TEST_F1:
            errors.append(
                f"Classe {label}: F1 {class_f1:.4f} abaixo do mínimo {MIN_CLASS_TEST_F1:.2f}."
            )
    if validation_support_total != validation_count:
        errors.append("Suportes por classe da validação não somam o total de amostras de validação.")
    if test_support_total != test_count:
        errors.append("Suportes por classe do teste não somam o total de amostras de teste.")

    return {
        "passed": not errors,
        "status": "approved_for_weight_publication" if not errors else "blocked_for_weight_publication",
        "thresholds": {
            "minimum_validation_macro_f1": MIN_VALIDATION_MACRO_F1,
            "minimum_test_macro_f1": MIN_TEST_MACRO_F1,
            "maximum_train_validation_gap": MAX_TRAIN_VALIDATION_GAP,
            "minimum_class_test_f1": MIN_CLASS_TEST_F1,
            "minimum_class_test_support": MIN_CLASS_TEST_SUPPORT,
            "expected_classes": EXPECTED_CLASSES,
        },
        "observed": {
            "train_macro_f1": train_f1,
            "validation_macro_f1": validation_f1,
            "test_macro_f1": test_f1,
            "train_validation_gap": gap,
            "train_samples": train_count,
            "validation_samples": validation_count,
            "test_samples": test_count,
            "dataset_sha256": expected_fingerprint,
        },
        "errors": errors,
        "note": "Gate determinístico de publicação; não substitui revisão humana nem mede qualidade conversacional geral.",
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--report", default="relatorio_treinamento.json")
    parser.add_argument("--weights", default="pesos_neurais.json")
    parser.add_argument("--dataset", default="dataset_neural.json")
    args = parser.parse_args()

    report = _read_json(args.report)
    weights = _read_json(args.weights)
    dataset = _read_json(args.dataset)
    if not isinstance(dataset, list):
        raise SystemExit("Dataset precisa ser uma lista JSON.")
    result = evaluate(report, weights, dataset)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    if not result["passed"]:
        raise SystemExit("Gate de qualidade reprovado. Pesos preservados como candidato, sem publicação.")


if __name__ == "__main__":
    main()
