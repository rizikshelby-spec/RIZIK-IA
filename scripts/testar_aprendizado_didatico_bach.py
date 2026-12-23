#!/usr/bin/env python3
"""Smoke test didático do caminho SFT: máscara -> gradiente -> geração livre.

Este teste usa um único exemplo sintético em memória, não lê corpus nem benchmark,
não grava checkpoint e não mede capacidade conversacional geral. Seu único objetivo
é provar que o caminho mínimo do BACH consegue memorizar uma resposta curta nova.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

# Executado como script dentro de scripts/: inclui a raiz do repositório.
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import torch

from motor_generativo import BACHGPT
from tokenizador_bpe import ByteBPETokenizer
from treinar_conversas import encode_conversation, masked_loss_components


def run_didactic_smoke() -> dict:
    torch.set_num_threads(1)
    torch.manual_seed(20261223)

    question = "Diga exatamente: PINGO."
    answer = "PINGO."
    messages = [
        {"role": "user", "content": question},
        {"role": "assistant", "content": answer},
    ]
    full_text = f"Usuário:\n{question}\nBACH:\n{answer}\n"

    # O tokenizer é criado apenas com esta frase de diagnóstico; nada é persistido.
    tokenizer = ByteBPETokenizer.train([full_text], vocab_size=280)
    probe = "ação, coração, português, crianças e emojis 🙂"
    if tokenizer.decode(tokenizer.encode(probe)) != probe:
        raise AssertionError("Round-trip UTF-8 falhou no probe PT-BR.")

    context = 64
    prompt = f"Usuário:\n{question}\nBACH:\n"
    prompt_ids = tokenizer.encode(prompt)
    answer_ids = tokenizer.encode(answer + "\n")
    if len(prompt_ids) + len(answer_ids) + 1 > context:
        raise AssertionError("O exemplo didático excedeu o contexto configurado.")

    windows = encode_conversation({"messages": messages}, tokenizer, context)
    if len(windows) != 1:
        raise AssertionError(f"Esperada uma janela didática; recebidas {len(windows)}.")
    x = torch.tensor([windows[0][0]], dtype=torch.long)
    y = torch.tensor([windows[0][1]], dtype=torch.long)
    mask = torch.tensor([windows[0][2]], dtype=torch.float32)

    expected_supervised = len(answer_ids) + 1  # resposta + quebra de linha + EOS
    actual_supervised = int(mask.sum().item())
    if actual_supervised != expected_supervised:
        raise AssertionError(
            f"Máscara assistant-only incorreta: {actual_supervised} != {expected_supervised}."
        )

    model = BACHGPT(
        vocab_size=tokenizer.vocab_size,
        context=context,
        width=32,
        layers=1,
        heads=2,
        dropout=0.0,
    )
    model.train()
    initial_state = {
        name: parameter.detach().clone()
        for name, parameter in model.state_dict().items()
    }
    optimizer = torch.optim.AdamW(model.parameters(), lr=0.01, weight_decay=0.0)

    def current_loss() -> float:
        with torch.no_grad():
            loss_sum, token_count = masked_loss_components(model, x, y, mask)
            return float((loss_sum / token_count.clamp_min(1)).item())

    initial_loss = current_loss()
    steps = 1200
    for step in range(steps):
        optimizer.zero_grad(set_to_none=True)
        loss_sum, token_count = masked_loss_components(model, x, y, mask)
        loss = loss_sum / token_count.clamp_min(1)
        if not torch.isfinite(loss):
            raise AssertionError(f"Loss não finita no passo {step}.")
        loss.backward()
        torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
        optimizer.step()
        if step >= 99 and (step + 1) % 25 == 0 and current_loss() < 0.01:
            steps = step + 1
            break

    final_loss = current_loss()
    changed = any(
        not torch.equal(initial_state[name], parameter.detach())
        for name, parameter in model.state_dict().items()
    )
    if not changed:
        raise AssertionError("Nenhum peso foi atualizado pelo otimizador.")
    if not final_loss < initial_loss * 0.10:
        raise AssertionError(
            f"Loss didática não caiu o suficiente: {initial_loss:.4f} -> {final_loss:.4f}."
        )

    model.eval()
    with torch.inference_mode():
        generated = model.generate(
            torch.tensor([prompt_ids], dtype=torch.long),
            max_new_tokens=len(answer_ids) + 3,
            temperature=1.0,
            top_k=1,
            eos_token_id=tokenizer.eos_token_id,
            repetition_penalty=1.0,
        )
    generated_ids = generated[0, len(prompt_ids):].tolist()
    if not generated_ids or generated_ids[-1] != tokenizer.eos_token_id:
        raise AssertionError("Geração livre não encerrou com o EOS aprendido.")
    if generated_ids[:-1] != answer_ids:
        actual = tokenizer.decode(generated_ids)
        raise AssertionError(
            f"Geração livre divergiu da resposta didática: {actual!r}."
        )

    return {
        "status": "passed",
        "scope": "one_synthetic_example_only",
        "tokenizer_round_trip": True,
        "assistant_targets_supervised": actual_supervised,
        "initial_loss": round(initial_loss, 6),
        "final_loss": round(final_loss, 6),
        "optimizer_steps": steps,
        "weights_updated": changed,
        "free_generation_exact": True,
        "eos_learned": True,
        "checkpoint_written": False,
        "benchmark_read": False,
        "training_corpus_read": False,
    }


if __name__ == "__main__":
    print(json.dumps(run_didactic_smoke(), ensure_ascii=False, indent=2))
