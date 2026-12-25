#!/usr/bin/env python3
"""Mede o modelo solo nas 200 perguntas PT-BR do PR 346.

Uso somente para medição: nunca treinar, ajustar ou gerar exemplos a partir
desta avaliação. Hash conferido do arquivo de perguntas:
379889f4aaecd41c2e816517e9e8b779307a275d2a0bb1899d40162b035035db.
Pontuação simples e honesta: resposta não vazia, sem caracteres quebrados,
sem repetição forte e com alguma palavra de conteúdo da resposta esperada.
Isso não substitui julgamento humano; serve para comparar rodadas.
"""
from __future__ import annotations
import argparse, hashlib, json, re, sys, unicodedata
from collections import Counter, defaultdict
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import torch
from motor_generativo import BACHGPT
from tokenizador_bpe import ByteBPETokenizer
from solo_treinar_conversa import gerar, ler_jsonl

HASH_ESPERADO = "379889f4aaecd41c2e816517e9e8b779307a275d2a0bb1899d40162b035035db"
PARADAS = {"a", "o", "e", "de", "do", "da", "em", "um", "uma", "para", "com",
           "que", "é", "se", "por", "ao", "os", "as", "no", "na", "eu", "você"}

def palavras(texto):
    texto = unicodedata.normalize("NFKD", texto.lower())
    texto = "".join(c for c in texto if not unicodedata.combining(c))
    return [p for p in re.findall(r"[a-z0-9]+", texto) if p not in PARADAS and len(p) > 2]

def pontuar(resposta, esperada):
    if not resposta.strip():
        return 0, "vazia"
    if "�" in resposta:
        return 0, "caractere_quebrado"
    tokens = palavras(resposta)
    if len(tokens) >= 8 and len(set(tokens)) / len(tokens) < 0.45:
        return 0, "repeticao_forte"
    esperadas = set(palavras(esperada))
    if esperadas and esperadas & set(tokens):
        return 1, "palavra_esperada_presente"
    return 0, "sem_palavra_esperada"

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--perguntas", required=True)
    parser.add_argument("--saida-modelo", default="artifacts/bach-solo")
    parser.add_argument("--relatorio", default="avaliacao_200.json")
    parser.add_argument("--limite", type=int, default=200)
    args = parser.parse_args()
    caminho = Path(args.perguntas)
    digest = hashlib.sha256(caminho.read_bytes()).hexdigest()
    if digest != HASH_ESPERADO:
        raise SystemExit(f"Hash da avaliação difere do esperado: {digest}")
    torch.manual_seed(42); torch.set_num_threads(2)
    saida = Path(args.saida_modelo)
    tok = ByteBPETokenizer.load(saida / "tokenizer.json")
    modelo = BACHGPT(tok.vocab_size, context=256, width=128, layers=4, heads=4, dropout=0.0)
    modelo.load_state_dict(torch.load(saida / "modelo.pt"))
    perguntas = ler_jsonl(caminho)[:args.limite]
    resultados, por_categoria, motivos = [], defaultdict(lambda: [0, 0]), Counter()
    for item in perguntas:
        resposta = gerar(modelo, tok, item["question"], max_tokens=50, temperatura=0.7)
        ponto, motivo = pontuar(resposta, item.get("expected_answer", ""))
        motivos[motivo] += 1
        por_categoria[item["category"]][0] += ponto
        por_categoria[item["category"]][1] += 1
        resultados.append({"id": item["id"], "categoria": item["category"],
                           "pergunta": item["question"], "resposta": resposta,
                           "esperada": item.get("expected_answer", ""),
                           "ponto": ponto, "motivo": motivo})
    total = sum(r["ponto"] for r in resultados)
    relatorio = {"perguntas": len(resultados), "pontos": total,
                 "taxa": round(total / max(len(resultados), 1), 4),
                 "motivos": dict(motivos),
                 "por_categoria": {k: {"pontos": v[0], "total": v[1]}
                                   for k, v in sorted(por_categoria.items())},
                 "hash_perguntas": digest, "uso": "somente_medicao",
                 "resultados": resultados}
    Path(args.relatorio).write_text(json.dumps(relatorio, ensure_ascii=False, indent=2),
                                    encoding="utf-8")
    print(f"avaliação 200: {total}/{len(resultados)} pontos; motivos {dict(motivos)}")

if __name__ == "__main__":
    main()
