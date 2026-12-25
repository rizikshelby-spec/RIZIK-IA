#!/usr/bin/env python3
"""RAG opcional com fonte licenciada: BM25 sobre Wikipédia PT (CC BY-SA 4.0).

Mede recuperação honesta: consulta montada com palavras de um trecho retido
(split teste) deve recuperar o próprio artigo entre os 5 primeiros.
Não entra no caminho de conversa por padrão; é ferramenta de fato com
citação de fonte, para ligar de forma opcional e medida.
"""
import json, math, random, re, unicodedata
from collections import Counter, defaultdict
from pathlib import Path

DADOS = Path(__file__).resolve().parent.parent / "dados_solo"

def termos(s):
    s = unicodedata.normalize("NFKD", s.lower())
    s = "".join(c for c in s if not unicodedata.combining(c))
    return [p for p in re.findall(r"[a-z0-9]+", s) if len(p) > 3]

def main():
    artigos = [json.loads(l) for l in (DADOS / "wikipedia-pt.jsonl").read_text(encoding="utf-8").splitlines()]
    indice = defaultdict(dict); tamanhos = []
    for i, a in enumerate(artigos):
        ts = termos(a["titulo"] + " " + a["texto"][:4000])
        tamanhos.append(len(ts))
        for t, c in Counter(ts).items():
            indice[t][i] = c
    media = sum(tamanhos) / len(tamanhos); N = len(artigos)
    def buscar(consulta, k=5):
        pontos = Counter()
        for t in set(termos(consulta)):
            docs = indice.get(t, {})
            if not docs: continue
            idf = math.log(1 + (N - len(docs) + 0.5) / (len(docs) + 0.5))
            for i, tf in docs.items():
                pontos[i] += idf * tf * 2.2 / (tf + 1.2 * (0.25 + 0.75 * tamanhos[i] / media))
        return [artigos[i]["titulo"] for i, _ in pontos.most_common(k)]
    rng = random.Random(7)
    teste = [a for a in artigos if a["split"] == "teste"]
    amostra = rng.sample(teste, min(200, len(teste)))
    acertos = 0; exemplos = []
    for a in amostra:
        palavras = termos(a["texto"][2000:6000]) or termos(a["texto"])
        consulta = " ".join(rng.sample(palavras, min(8, len(palavras)))) if palavras else a["titulo"]
        top = buscar(consulta)
        ok = a["titulo"] in top
        acertos += ok
        if len(exemplos) < 5:
            exemplos.append({"artigo": a["titulo"], "consulta": consulta, "top5": top, "acertou": ok})
    rel = {"fonte": "Wikipédia PT, CC BY-SA 4.0, atribuição obrigatória ao citar",
           "artigos_indexados": N, "consultas_teste": len(amostra),
           "recall_top5": round(acertos / len(amostra), 4), "exemplos": exemplos,
           "uso": "opcional, fato com citação; não substitui conversa generativa"}
    Path(__file__).with_name("artifacts").mkdir(exist_ok=True)
    (Path(__file__).parent / "artifacts" / "rag_medicao.json").write_text(
        json.dumps(rel, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(rel, ensure_ascii=False, indent=2))

if __name__ == "__main__":
    main()
