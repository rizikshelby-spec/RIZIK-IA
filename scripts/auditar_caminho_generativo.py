#!/usr/bin/env python3
"""Auditoria do caminho generativo completo da BACH.

Uso (sem treinar):
  python scripts/auditar_caminho_generativo.py --checkpoint artifacts/bach-core/bach_core.pt --tokenizer artifacts/bach-core/tokenizer.json

Verifica:
- Carregamento de checkpoint + tokenizer
- Tokenização de prompt de teste
- Geração com KV cache
- Parada em EOS (se presente)
- Decodificação para texto legível
- Métricas básicas de coerência superficial
"""
from __future__ import annotations
import argparse, json
from pathlib import Path
import torch
from motor_generativo import BACHGPT
from tokenizador_bpe import ByteBPETokenizer

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--checkpoint", required=True)
    ap.add_argument("--tokenizer", required=True)
    ap.add_argument("--prompt", default="Usuário:\nOlá, como você está?\nBACH:\n")
    ap.add_argument("--max-new", type=int, default=64)
    args = ap.parse_args()

    device = "cuda" if torch.cuda.is_available() else "cpu"
    tok = ByteBPETokenizer.load(args.tokenizer)
    ckpt = torch.load(args.checkpoint, map_location=device, weights_only=False)
    cfg = ckpt.get("config") or {}
    model = BACHGPT(
        cfg["vocab_size"], cfg["context"], cfg["width"], cfg["layers"], cfg["heads"]
    ).to(device)
    model.load_state_dict(ckpt["state_dict"], strict=True)
    model.eval()

    prompt_ids = tok.encode(args.prompt)
    print(f"Prompt tokens: {len(prompt_ids)}")
    print(f"Vocab: {tok.vocab_size} | EOS: {tok.eos_token_id} | Contexto: {cfg.get('context')}")

    x = torch.tensor([prompt_ids], dtype=torch.long, device=device)
    with torch.no_grad():
        generated = model.generate(
            x,
            max_new_tokens=args.max_new,
            temperature=0.7,
            top_k=40,
            eos_token_id=tok.eos_token_id,
        )
    new_ids = generated[0, len(prompt_ids):].tolist()
    text = tok.decode(new_ids)
    eos_reached = bool(tok.eos_token_id is not None and new_ids and new_ids[-1] == tok.eos_token_id)

    print("\n=== Saída ===")
    print(repr(text))
    print(f"Tokens gerados: {len(new_ids)} | EOS alcançado: {eos_reached}")

    # Diagnóstico superficial
    words = text.split()
    unique_ratio = len(set(words)) / max(1, len(words))
    print(f"Palavras: {len(words)} | Razão únicas: {unique_ratio:.2f}")
    if unique_ratio < 0.3 and len(words) > 8:
        print("ALERTA: alta repetição detectada.")
    if len(text.strip()) < 5:
        print("ALERTA: saída muito curta ou vazia.")

    report = {
        "prompt_tokens": len(prompt_ids),
        "generated_tokens": len(new_ids),
        "eos_reached": eos_reached,
        "output_preview": text[:200],
        "unique_word_ratio": round(unique_ratio, 3),
    }
    print("\nJSON:")
    print(json.dumps(report, ensure_ascii=False, indent=2))

if __name__ == "__main__":
    main()
