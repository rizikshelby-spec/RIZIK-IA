#!/usr/bin/env python3
"""Avaliação direta de generalização neural BACH; não executa solver/RAG/benchmark 31."""
from __future__ import annotations

import argparse
import hashlib
import json
import re
from pathlib import Path
from typing import Callable

TASKS = [
    ("n01", "comprehension", "Leia: A caixa vermelha contém 3 livros e a caixa azul contém 5 cadernos. O que há na caixa azul?"),
    ("n02", "comprehension", "O relatório informa que a ponte foi vistoriada em março e reaberta em maio. Em que mês ela reabriu?"),
    ("n03", "comprehension", "Leia: Ana chegou antes de Bruno, e Carla chegou depois de Bruno. Quem chegou por último?"),
    ("n04", "instruction", "Explique o ciclo da água em exatamente duas frases curtas."),
    ("n05", "instruction", "Liste exatamente três cuidados para manter uma bicicleta segura. Use itens numerados."),
    ("n06", "instruction", "Responda somente com uma palavra: qual é a cor do céu em um dia claro?"),
    ("n07", "mathematics_logic", "Quanto é 17 + 28? Mostre apenas o resultado."),
    ("n08", "mathematics_logic", "Uma caixa tem 24 peças. Se 1/3 foi retirado, quantas peças restaram?"),
    ("n09", "mathematics_logic", "Calcule 15% de 240."),
    ("n10", "logic", "Todos os tulipos do jardim são amarelos. Esta flor é um tulipo do jardim. Qual é sua cor?"),
    ("n11", "logic", "Se o alarme toca quando a porta abre, e a porta abriu, o que deve acontecer?"),
    ("n12", "portuguese", "Corrija a frase: 'As menina chegou cedo na escola.'"),
    ("n13", "portuguese", "Escreva uma frase correta usando as palavras 'pesquisa', 'método' e 'resultado'."),
    ("n14", "generalization", "Um sensor marcou 18 graus às 8h e 23 graus às 12h. Em qual horário estava mais quente?"),
    ("n15", "generalization", "O livro custa 32 reais e o caderno custa 18 reais. Qual é a diferença de preço?"),
    ("n16", "generalization", "Resuma em uma frase: A equipe coletou amostras, comparou os resultados e publicou um relatório."),
    ("n17", "comprehension", "O trem saiu de Curitiba às 9h e chegou a Londrina às 12h. A que horas ele chegou?"),
    ("n18", "instruction", "Responda em duas linhas, sem usar números: cite dois benefícios de caminhar."),
    ("n19", "logic", "Se todos os quadrados têm quatro lados e esta figura é um quadrado, quantos lados ela tem?"),
    ("n20", "mathematics_logic", "Uma compra custa 75 reais e recebeu desconto de 20%. Qual é o preço final?"),
    ("n21", "portuguese", "Reescreva corretamente: 'Nós vai chegar amanhã.'"),
    ("n22", "generalization", "A temperatura caiu de 21 graus para 16 graus. A temperatura aumentou ou diminuiu?"),
    ("n23", "instruction", "Dê exatamente dois exemplos de fontes de energia renovável."),
]


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as source:
        for chunk in iter(lambda: source.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def score_answer(task_id: str, answer: str) -> bool:
    text = answer.strip().lower()
    checks: dict[str, Callable[[], bool]] = {
        "n01": lambda: bool(re.search(r"cadernos|cinco", text)),
        "n02": lambda: "maio" in text,
        "n03": lambda: "carla" in text,
        "n04": lambda: len([part for part in re.split(r"[.!?]+", answer) if part.strip()]) == 2,
        "n05": lambda: len(re.findall(r"(?m)^\s*\d+[.)]\s+", answer)) == 3,
        "n06": lambda: re.fullmatch(r"\s*(azul|azulado)\s*[.!]?\s*", text) is not None,
        "n07": lambda: re.search(r"(?<!\d)45(?!\d)", text) is not None,
        "n08": lambda: re.search(r"(?<!\d)16(?!\d)", text) is not None,
        "n09": lambda: re.search(r"(?<!\d)36(?!\d)", text) is not None,
        "n10": lambda: "amarelo" in text or "amarela" in text,
        "n11": lambda: "alarme" in text and bool(re.search(r"tocar[aá]|soa|dispar", text)),
        "n12": lambda: "as meninas chegaram cedo na escola" in text,
        "n13": lambda: all(word in text for word in ("pesquisa", "método", "resultado")),
        "n14": lambda: bool(re.search(r"12\s*h|12 horas|meio-dia", text)),
        "n15": lambda: re.search(r"(?<!\d)14(?!\d)", text) is not None,
        "n16": lambda: all(word in text for word in ("equipe", "amostras", "resultados", "relatório")),
        "n17": lambda: bool(re.search(r"12\s*h|12 horas", text)),
        "n18": lambda: len([line for line in answer.splitlines() if line.strip()]) == 2 and not re.search(r"\d", answer),
        "n19": lambda: re.search(r"(?<!\d)4(?!\d)", text) is not None,
        "n20": lambda: re.search(r"(?<!\d)60(?!\d)", text) is not None,
        "n21": lambda: bool(re.search(r"n[oó]s\s+(?:vamos chegar|chegaremos)\s+amanh[aã]", text)),
        "n22": lambda: "diminuiu" in text or "diminuição" in text or "caiu" in text,
        "n23": lambda: bool(re.search(r"energia\s+(?:solar|eólica)", text))
                   or ("solar" in text and ("eólica" in text or "vento" in text)),
    }
    if task_id not in checks:
        raise KeyError(f"Critério inexistente para {task_id}")
    return bool(checks[task_id]())


def load_candidate(folder: Path, role: str, base_checkpoint_sha: str, base_tokenizer_sha: str):
    import torch
    from motor_generativo import BACHGPT
    from tokenizador_bpe import ByteBPETokenizer

    manifest_path = folder / "manifest.json"
    tokenizer_path = folder / "tokenizer.json"
    checkpoint_path = folder / "bach_core.pt"
    onnx_path = folder / "bach_core.onnx"
    for path in (manifest_path, tokenizer_path, checkpoint_path, onnx_path):
        if not path.is_file():
            raise FileNotFoundError(f"Artefato obrigatório ausente: {path}")

    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    tokenizer = ByteBPETokenizer.load(tokenizer_path)
    checkpoint = torch.load(checkpoint_path, map_location="cpu", weights_only=False)
    config = checkpoint.get("config") or {}
    expected_config = {
        "vocab_size": int(manifest["vocab_size"]),
        "context": int(manifest["context"]),
        "width": int(manifest["width"]),
        "layers": int(manifest["layers"]),
        "heads": int(manifest["heads"]),
    }
    config_matches = all(int(config.get(key, -1)) == value for key, value in expected_config.items())
    if not config_matches:
        raise ValueError(f"Configuração do checkpoint diverge do manifesto: {role}")

    model = BACHGPT(
        vocab_size=expected_config["vocab_size"],
        context=expected_config["context"],
        width=expected_config["width"],
        layers=expected_config["layers"],
        heads=expected_config["heads"],
        dropout=0.0,
    )
    model.load_state_dict(checkpoint["state_dict"], strict=True)
    model.eval()

    actual_checkpoint_sha = sha256(checkpoint_path)
    actual_tokenizer_sha = sha256(tokenizer_path)
    actual_onnx_sha = sha256(onnx_path)
    actual_manifest_sha = sha256(manifest_path)
    parameter_count = sum(parameter.numel() for parameter in model.parameters())

    tokenizer_consistent = (
        tokenizer.vocab_size == int(manifest["vocab_size"])
        and tokenizer.eos_token_id == int(manifest["eos_token_id"])
        and checkpoint.get("eos_token_id") == int(manifest["eos_token_id"])
    )
    onnx_consistent = actual_onnx_sha == manifest.get("onnx_sha256")
    export_verified = (
        manifest.get("export_verified") is True
        and manifest.get("export_verification", {}).get("status") == "passed"
        and manifest.get("export_verification", {}).get("method") == "onnxruntime-vs-pytorch"
    )
    if role == "bach-chat":
        base_reference_consistent = manifest.get("base_checkpoint_sha256") == base_checkpoint_sha
        base_tokenizer_consistent = manifest.get("base_tokenizer_sha256") == base_tokenizer_sha
    else:
        base_reference_consistent = actual_checkpoint_sha == base_checkpoint_sha
        base_tokenizer_consistent = actual_tokenizer_sha == base_tokenizer_sha

    if parameter_count != int(manifest.get("parameters", -1)):
        raise ValueError(f"Contagem de parâmetros diverge do manifesto: {role}")
    if not tokenizer_consistent or not onnx_consistent or not export_verified:
        raise ValueError(f"Integridade do tokenizer/ONNX/exportação reprovada: {role}")
    if not base_reference_consistent or not base_tokenizer_consistent:
        raise ValueError(f"Referência ao checkpoint/tokenizer-base não confere: {role}")

    return model, tokenizer, manifest, {
        "checkpoint_sha256": actual_checkpoint_sha,
        "tokenizer_sha256": actual_tokenizer_sha,
        "onnx_sha256": actual_onnx_sha,
        "manifest_sha256": actual_manifest_sha,
        "tokenizer_consistent": tokenizer_consistent,
        "onnx_manifest_hash_match": onnx_consistent,
        "onnx_export_verified": export_verified,
        "base_checkpoint_reference_match": base_reference_consistent,
        "base_tokenizer_reference_match": base_tokenizer_consistent,
        "parameter_count": parameter_count,
        "model_architecture": manifest.get("architecture", ""),
    }


def evaluate(model, tokenizer, max_new_tokens: int) -> list[dict]:
    import torch
    results = []
    for task_id, category, prompt in TASKS:
        rendered = f"Usuário:\n{prompt.strip()}\nBACH:\n"
        prompt_ids = tokenizer.encode(rendered)
        was_truncated = len(prompt_ids) > model.context
        prompt_ids = prompt_ids[-model.context:]
        input_ids = torch.tensor([prompt_ids], dtype=torch.long)
        with torch.inference_mode():
            generated = model.generate(
                input_ids,
                max_new_tokens=max_new_tokens,
                temperature=0.7,
                top_k=1,
                eos_token_id=tokenizer.eos_token_id,
                repetition_penalty=1.0,
                repetition_window=64,
            )[0, len(prompt_ids):].tolist()
        eos_reached = bool(generated and generated[-1] == tokenizer.eos_token_id)
        visible_ids = [token for token in generated if token != tokenizer.eos_token_id]
        answer = tokenizer.decode(visible_ids).strip()
        results.append({
            "id": task_id,
            "category": category,
            "prompt": prompt,
            "response": answer,
            "passed": score_answer(task_id, answer),
            "generated_tokens": len(generated),
            "eos_reached": eos_reached,
            "prompt_truncated": was_truncated,
            "source": "new_neural_generalization_task",
            "derived_from_benchmark31": False,
        })
    return results


def main() -> int:
    import torch

    parser = argparse.ArgumentParser()
    parser.add_argument("--base-dir", required=True, type=Path)
    parser.add_argument("--chat-dir", required=True, type=Path)
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("--max-new-tokens", type=int, default=64)
    args = parser.parse_args()
    if args.max_new_tokens < 8 or args.max_new_tokens > 256:
        raise ValueError("--max-new-tokens precisa ficar entre 8 e 256.")

    torch.set_num_threads(1)
    base_checkpoint_sha = sha256(args.base_dir / "bach_core.pt")
    base_tokenizer_sha = sha256(args.base_dir / "tokenizer.json")

    models = {}
    for role, folder in (("bach-core", args.base_dir), ("bach-chat", args.chat_dir)):
        model, tokenizer, manifest, integrity = load_candidate(
            folder, role, base_checkpoint_sha, base_tokenizer_sha
        )
        tasks = evaluate(model, tokenizer, args.max_new_tokens)
        models[role] = {
            "integrity": integrity,
            "manifest": {
                key: manifest.get(key) for key in (
                    "architecture", "trained_from_scratch", "initialized_from_pretrained",
                    "best_validation_loss", "test_loss", "base_validation_loss",
                    "validation_improvement", "optimizer_steps", "train_conversations",
                    "validation_conversations", "test_conversations",
                )
            },
            "tasks_total": len(tasks),
            "tasks_passed": sum(task["passed"] for task in tasks),
            "eos_reached": sum(task["eos_reached"] for task in tasks),
            "eos_rate": sum(task["eos_reached"] for task in tasks) / len(tasks),
            "tasks": tasks,
        }

    chat = models["bach-chat"]
    neural = {
        "passed": (
            chat["tasks_passed"] >= 19
            and chat["eos_rate"] >= 0.80
            and chat["integrity"]["tokenizer_consistent"]
            and chat["integrity"]["onnx_manifest_hash_match"]
            and chat["integrity"]["onnx_export_verified"]
            and chat["integrity"]["base_checkpoint_reference_match"]
            and chat["integrity"]["base_tokenizer_reference_match"]
        ),
        "checkpoint_sha256": chat["integrity"]["checkpoint_sha256"],
        "tokenizer_sha256": chat["integrity"]["tokenizer_sha256"],
        "manifest_sha256": chat["integrity"]["manifest_sha256"],
        "model_architecture": chat["integrity"]["model_architecture"],
        "tasks_total": chat["tasks_total"],
        "tasks_passed": chat["tasks_passed"],
        "tasks": chat["tasks"],
        "benchmark31_excluded": True,
        "reason": "Aprovação exige ao menos 19/23 tarefas, EOS em 80% ou mais e integridade completa.",
    }
    report = {
        "schema_version": 1,
        "suite": "bach-neural-generalization-23-v1",
        "decoder": "greedy top_k=1; PyTorch CPU; sem sampling estocástico",
        "solver_or_rag_used": False,
        "external_ai_used": False,
        "benchmark31_excluded": True,
        "runtime23_not_used_as_neural_evidence": True,
        "models": models,
        "neural_generalization": neural,
        "training_started": False,
        "weights_modified": False,
        "publication_approved": False,
    }
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({
        "suite": report["suite"],
        "base": {
            "tasks_passed": models["bach-core"]["tasks_passed"],
            "tasks_total": models["bach-core"]["tasks_total"],
            "eos_rate": models["bach-core"]["eos_rate"],
        },
        "chat": {
            "tasks_passed": chat["tasks_passed"],
            "tasks_total": chat["tasks_total"],
            "eos_rate": chat["eos_rate"],
        },
        "neural_generalization_passed": neural["passed"],
        "checkpoint_sha256": neural["checkpoint_sha256"],
        "tokenizer_sha256": neural["tokenizer_sha256"],
        "manifest_sha256": neural["manifest_sha256"],
        "report": str(args.output),
    }, ensure_ascii=False, indent=2))
    # Falha de qualidade é um resultado de avaliação, não erro de integridade.
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
