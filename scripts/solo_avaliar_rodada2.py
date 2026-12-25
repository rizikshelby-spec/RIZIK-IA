#!/usr/bin/env python3
"""Avaliação final nas 200 perguntas (somente medição, hash conferido).

Compara modelo anterior e modelo rodada 2 com a MESMA decodificação
escolhida na validação. Nunca treinar nestas perguntas.
"""
import hashlib, json, sys
from collections import Counter, defaultdict
from pathlib import Path
import torch
sys.path.insert(0, str(Path(__file__).resolve().parent))
from treinar_rodada2 import GPT, gerar, pontuar, ART, ART_ANT

HASH = "379889f4aaecd41c2e816517e9e8b779307a275d2a0bb1899d40162b035035db"

def avaliar(caminho_modelo, perguntas, temp, rep):
    modelo = GPT()
    modelo.load_state_dict(torch.load(caminho_modelo, weights_only=True))
    resultados, por_cat, motivos = [], defaultdict(lambda: [0, 0]), Counter()
    for item in perguntas:
        resp = gerar(modelo, item["question"], temp, rep, max_tokens=50)
        ponto, motivo = pontuar(resp, item.get("expected_answer", ""))
        motivos[motivo] += 1
        por_cat[item["category"]][0] += ponto; por_cat[item["category"]][1] += 1
        resultados.append({"id": item["id"], "categoria": item["category"],
                           "pergunta": item["question"], "resposta": resp,
                           "esperada": item.get("expected_answer", ""),
                           "ponto": ponto, "motivo": motivo})
    return {"pontos": sum(r["ponto"] for r in resultados), "total": len(resultados),
            "motivos": dict(motivos),
            "por_categoria": {k: {"pontos": v[0], "total": v[1]} for k, v in sorted(por_cat.items())},
            "resultados": resultados}

def main():
    rel = json.loads((ART / "relatorio_rodada2.json").read_text(encoding="utf-8"))
    temp = rel["decodificacao_escolhida"]["temperatura"]
    rep = rel["decodificacao_escolhida"]["penalidade_repeticao"]
    caminho = Path(__file__).resolve().parent.parent / "perguntas200.jsonl"
    digest = hashlib.sha256(caminho.read_bytes()).hexdigest()
    assert digest == HASH, digest
    perguntas = [json.loads(l) for l in caminho.read_text(encoding="utf-8").splitlines() if l.strip()]
    saida = {"hash_perguntas": digest, "uso": "somente_medicao",
             "decodificacao": {"temperatura": temp, "penalidade_repeticao": rep},
             "anterior": avaliar(ART_ANT / "modelo.pt", perguntas, temp, rep),
             "rodada2": avaliar(ART / "modelo_rodada2.pt", perguntas, temp, rep)}
    (ART / "avaliacao_200_comparativa.json").write_text(
        json.dumps(saida, ensure_ascii=False, indent=2), encoding="utf-8")
    print("anterior", saida["anterior"]["pontos"], "/200", saida["anterior"]["motivos"])
    print("rodada2 ", saida["rodada2"]["pontos"], "/200", saida["rodada2"]["motivos"])
    print("por categoria rodada2", json.dumps(saida["rodada2"]["por_categoria"], ensure_ascii=False))

if __name__ == "__main__":
    main()
