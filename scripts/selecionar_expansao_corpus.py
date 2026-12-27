#!/usr/bin/env python3
"""Seleção e deduplicação da expansão de corpus da BACH.

Somente biblioteca padrão. Não baixa dados, não treina e não lê avaliação.
A remoção de contaminação aceita apenas assinaturas SHA-256 já calculadas.
"""
import hashlib
import json
import re
import unicodedata
from pathlib import Path

ORIGENS_PRE_TREINO_PERMITIDAS = {"HPLT/HPLT2.0_cleaned", "wikipedia-pt"}
ORIGENS_SFT_PERMITIDAS = {"Polygl0t/gigaverbo-v3-sft"}
ORIGENS_PROIBIDAS = {"FineWeb-2", "mC4", "Common Crawl", "OSCAR", "CorEGe-PT"}
PII = re.compile(r"[\w.+-]+@[\w-]+\.[\w.]+|https?://|www\.|\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b|\(\d{2}\)\s?\d{4,5}-?\d{4}")
PALAVRAS_PT = set("de a o que e do da em um para é com não uma os no se na por mais as dos como mas foi ao ele das tem à seu sua ou ser quando muito há nos já está eu também só pelo pela até isso ela entre era depois sem mesmo aos ter seus quem nas me esse eles estão você".split())


def normalizar(texto):
    texto = unicodedata.normalize("NFKC", texto).lower()
    return re.findall(r"[a-zà-ÿ']+", texto)


def assinatura(texto):
    return hashlib.sha256(" ".join(normalizar(texto)).encode("utf-8")).hexdigest()


def repeticao_4gramas(palavras):
    if len(palavras) < 4:
        return 0.0
    gramas = list(zip(palavras, palavras[1:], palavras[2:], palavras[3:]))
    return 1 - len(set(gramas)) / len(gramas)


def texto_aprovado(texto, minimo=80, maximo=3000):
    palavras = normalizar(texto)
    if not minimo <= len(palavras) <= maximo:
        return False, "tamanho"
    if PII.search(texto):
        return False, "pii_url"
    if sum(p in PALAVRAS_PT for p in palavras) / len(palavras) < 0.08:
        return False, "idioma"
    if repeticao_4gramas(palavras) > 0.08:
        return False, "repeticao"
    return True, "ok"


def selecionar(registros, uso="pre_treino", assinaturas_existentes=None, assinaturas_bloqueadas=None):
    permitidas = ORIGENS_PRE_TREINO_PERMITIDAS if uso == "pre_treino" else ORIGENS_SFT_PERMITIDAS
    vistas = set(assinaturas_existentes or [])
    bloqueadas = set(assinaturas_bloqueadas or [])
    mantidos, motivos = [], {}
    for registro in registros:
        origem = registro.get("origem", "")
        if origem in ORIGENS_PROIBIDAS or origem not in permitidas:
            motivos["licenca_origem"] = motivos.get("licenca_origem", 0) + 1
            continue
        texto = registro.get("texto", "")
        ok, motivo = texto_aprovado(texto)
        if not ok:
            motivos[motivo] = motivos.get(motivo, 0) + 1
            continue
        sig = assinatura(texto)
        if sig in bloqueadas:
            motivos["assinatura_bloqueada"] = motivos.get("assinatura_bloqueada", 0) + 1
            continue
        if sig in vistas:
            motivos["duplicado"] = motivos.get("duplicado", 0) + 1
            continue
        vistas.add(sig)
        mantidos.append({**registro, "assinatura_sha256": sig})
    return mantidos, motivos


def validar_manifesto(caminho):
    dados = json.loads(Path(caminho).read_text(encoding="utf-8"))
    assert dados["portao"]["treino_autorizado_neste_pr"] is False
    assert not (set(dados["fontes_excluidas"]) & ORIGENS_PRE_TREINO_PERMITIDAS)
    for fonte in dados["fontes_planejadas"]:
        assert fonte["licenca_declarada"]
        assert fonte["estado"] in {"planejado", "amostrado"}
    return dados


if __name__ == "__main__":
    manifesto = validar_manifesto("data/fontes_expansao_corpus_20261227.json")
    print(json.dumps({"versao": manifesto["versao"], "fontes": len(manifesto["fontes_planejadas"]), "treino": False}, ensure_ascii=False))
