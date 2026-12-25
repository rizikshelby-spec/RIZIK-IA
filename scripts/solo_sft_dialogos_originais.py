#!/usr/bin/env python3
"""SFT extra nos 500 diálogos originais PT-BR (Apache-2.0, PR 345).

Licença Apache-2.0 confirmada pelo proprietário Rizik em 2026-12-25,
registrada nos PRs 345 e 337. Hash do arquivo original conferido:
fc549856301fc1de6d72202108a6a8a286e62db2c5de30c81c729a8fd4458e24.
Roda depois do SFT principal, com checkpoint retomável, e mede a conversa
nas mesmas 10 perguntas próprias (fora dos 31 casos congelados).
"""
from __future__ import annotations
import argparse, json, random, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import torch
from motor_generativo import BACHGPT
from tokenizador_bpe import ByteBPETokenizer
from solo_treinar_conversa import exemplos_sft, gerar, ler_jsonl, treinar_sft

PERGUNTAS = ["Oi, tudo bem?", "Qual é o seu nome?", "O que você sabe fazer?",
             "Me conta uma curiosidade sobre o Brasil.", "Quanto é 17 mais 25?",
             "Como faço um bolo de cenoura simples?", "Estou triste hoje.",
             "Me explica o que é fotossíntese em uma frase.",
             "Qual a capital da França?", "Me ajuda a estudar matemática?"]

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--dados", default="dados_solo")
    parser.add_argument("--saida", default="artifacts/bach-solo")
    parser.add_argument("--passos", type=int, default=600)
    parser.add_argument("--lote", type=int, default=16)
    parser.add_argument("--retomar", action="store_true")
    args = parser.parse_args()
    torch.manual_seed(123); random.seed(123); torch.set_num_threads(2)
    dados, saida = Path(args.dados), Path(args.saida)
    tok = ByteBPETokenizer.load(saida / "tokenizer.json")
    modelo = BACHGPT(tok.vocab_size, context=256, width=128, layers=4, heads=4, dropout=0.1)
    modelo.load_state_dict(torch.load(saida / "modelo.pt"))
    registros = ler_jsonl(dados / "dialogos-originais-ptbr.jsonl")
    treino = [r for r in registros if r["split"] == "treino"]
    val = [r for r in registros if r["split"] == "validacao"]
    ex_treino = exemplos_sft(treino, tok, 256)
    ex_val = exemplos_sft(val, tok, 256)
    print(f"diálogos originais: treino {len(treino)} val {len(val)}; "
          f"exemplos utilizáveis treino {len(ex_treino)} val {len(ex_val)}", flush=True)
    relatorio = {"antes_dialogos": {p: gerar(modelo, tok, p) for p in PERGUNTAS}}
    relatorio["historico"] = treinar_sft(
        modelo, ex_treino, ex_val, 256, args.passos, args.lote, 8e-5,
        checkpoint=saida / "checkpoint_dialogos.pt", retomar=args.retomar)
    relatorio["depois_dialogos"] = {p: gerar(modelo, tok, p) for p in PERGUNTAS}
    torch.save(modelo.state_dict(), saida / "modelo.pt")
    (saida / "sft_dialogos_originais.json").write_text(
        json.dumps(relatorio, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(relatorio["depois_dialogos"], ensure_ascii=False, indent=2))

if __name__ == "__main__":
    main()
