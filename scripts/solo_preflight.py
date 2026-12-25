#!/usr/bin/env python3
"""Preflight do caminho solo da BACH.

Diferença para o desenho antigo: em vez de exigir revisores independentes,
barra qualquer fonte sem licença clara e registrada. O histórico antigo não
é apagado; este preflight vale somente para o caminho solo decidido pelo
proprietário em 2026-12-25. Nunca afirma revisão independente.
"""
from __future__ import annotations
import argparse, hashlib, json, sys
from pathlib import Path

LICENCAS_PERMITIDAS = {"CC BY-SA 4.0", "CC BY 4.0", "CC0 1.0",
                       "Apache-2.0", "MIT", "Domínio público"}

def verificar(manifesto: dict, base: Path) -> list[str]:
    erros = []
    if manifesto.get("revisao_independente") is not False:
        erros.append("manifesto solo não pode afirmar revisão independente")
    fontes = manifesto.get("fontes") or []
    if not fontes:
        erros.append("manifesto sem fontes")
    for fonte in fontes:
        nome = fonte.get("nome", "?")
        if fonte.get("licenca") not in LICENCAS_PERMITIDAS:
            erros.append(f"{nome}: licença ausente ou não permitida: {fonte.get('licenca')}")
        if not fonte.get("obrigacao"):
            erros.append(f"{nome}: obrigação de licença não registrada")
        if not fonte.get("revisao"):
            erros.append(f"{nome}: revisão da fonte não fixada")
        arquivo = base / str(fonte.get("arquivo", ""))
        if not arquivo.is_file():
            erros.append(f"{nome}: arquivo ausente: {arquivo.name}")
            continue
        digest = hashlib.sha256(arquivo.read_bytes()).hexdigest()
        if digest != fonte.get("sha256"):
            erros.append(f"{nome}: SHA-256 diverge do manifesto")
        splits = fonte.get("splits") or {}
        if splits.get("treino", 0) <= 0 or splits.get("validacao", 0) <= 0:
            erros.append(f"{nome}: treino/validação vazios")
    return erros

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--dados", default="dados_solo")
    args = parser.parse_args()
    base = Path(args.dados)
    manifesto = json.loads((base / "manifesto.json").read_text(encoding="utf-8"))
    erros = verificar(manifesto, base)
    if erros:
        print("PREFLIGHT SOLO BLOQUEADO:")
        for erro in erros:
            print("-", erro)
        return 1
    print("PREFLIGHT SOLO APROVADO: fontes com licença clara, hashes conferidos, "
          "sem afirmação de revisão independente.")
    return 0

if __name__ == "__main__":
    sys.exit(main())
