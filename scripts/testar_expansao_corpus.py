#!/usr/bin/env python3
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from selecionar_expansao_corpus import selecionar, validar_manifesto, assinatura

frases = [
 "A BACH aprende com textos em português e responde com cuidado para as pessoas",
 "O rio corre pela mata e leva água para a cidade durante o verão quente",
 "A escola abre cedo e as crianças leem livros com a professora na sala",
 "O homem trabalha no campo e planta milho feijão e arroz para a família",
 "A mulher cozinha em casa e conversa com os amigos sobre o dia de trabalho",
 "O céu fica azul quando o sol aparece e as nuvens passam devagar",
 "A história do Brasil tem muitos povos línguas e costumes diferentes em cada região",
 "A ciência ajuda a entender a natureza o corpo humano e o mundo ao redor",
 "O trem passa pela ponte e chega na estação com pessoas de várias cidades",
 "A música toca na praça e o povo dança com alegria durante a festa",
 "O livro conta uma aventura de viagem pelo mar e pela floresta antiga",
 "A conversa boa nasce da escuta da atenção e do respeito entre as pessoas",
]
texto = " ".join(frases)
registros = [
    {"origem": "HPLT/HPLT2.0_cleaned", "texto": texto},
    {"origem": "HPLT/HPLT2.0_cleaned", "texto": texto},
    {"origem": "Common Crawl", "texto": texto + " diferente"},
    {"origem": "wikipedia-pt", "texto": "contato pessoa@exemplo.com " + texto},
]
mantidos, motivos = selecionar(registros)
assert len(mantidos) == 1, (mantidos, motivos)
assert motivos["duplicado"] == 1
assert motivos["licenca_origem"] == 1
assert motivos["pii_url"] == 1
mantidos2, motivos2 = selecionar([registros[0]], assinaturas_bloqueadas={assinatura(texto)})
assert mantidos2 == [] and motivos2["assinatura_bloqueada"] == 1
manifesto = validar_manifesto(Path(__file__).parents[1] / "data/fontes_expansao_corpus_20261227.json")
assert manifesto["faltam_tokens"] == 330366056
print("expansao corpus: 7 verificacoes OK")
