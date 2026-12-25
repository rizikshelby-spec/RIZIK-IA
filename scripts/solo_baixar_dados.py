#!/usr/bin/env python3
"""Pipeline solo de dados da BACH: baixa fatias de fontes com licença clara.

Fontes:
- Wikipédia em português (CC BY-SA 4.0): pré-treino em português atual.
- GigaVerbo v3 SFT, subconjuntos general/instruct sem raciocínio (Apache-2.0):
  conversa e instruções em português. Dados sintéticos, origem registrada.

Limpeza: deduplicação por hash do texto normalizado, filtro de padrões de
dados pessoais (e-mail, telefone, CPF), limites de tamanho e separação
treino/validação/teste por hash estável do identificador, sem vazamento.
Gera manifesto com fonte, licença, obrigação, revisão, contagens e SHA-256
de cada arquivo. Nenhuma fonte não comercial entra.
"""
from __future__ import annotations
import argparse, hashlib, json, re, sys, unicodedata, urllib.parse, urllib.request
from datetime import date
from pathlib import Path

API = "https://datasets-server.huggingface.co/rows"
FONTES = [
    {
        "nome": "wikipedia-pt",
        "dataset": "wikimedia/wikipedia",
        "config": "20231101.pt",
        "revisao": "b04c8d1ceb2f5cd4588862100d08de323dccfbaa",
        "licenca": "CC BY-SA 4.0",
        "obrigacao": "Atribuir à Wikipédia e aos contribuidores; redistribuir texto adaptado sob a mesma licença.",
        "uso": "pre_treino",
    },
    {
        "nome": "gigaverbo-v3-sft-general",
        "dataset": "Polygl0t/gigaverbo-v3-sft",
        "config": "general-no-reasoning",
        "revisao": "ef89c537554c59325974e2a73767fe5cb1460564",
        "licenca": "Apache-2.0",
        "obrigacao": "Manter aviso de licença Apache-2.0. Dados sintéticos gerados por modelo; origem registrada.",
        "uso": "conversa_sft",
    },
    {
        "nome": "gigaverbo-v3-sft-instruct",
        "dataset": "Polygl0t/gigaverbo-v3-sft",
        "config": "instruct-no-reasoning",
        "revisao": "ef89c537554c59325974e2a73767fe5cb1460564",
        "licenca": "Apache-2.0",
        "obrigacao": "Manter aviso de licença Apache-2.0. Dados sintéticos gerados por modelo; origem registrada.",
        "uso": "conversa_sft",
    },
    {
        "nome": "gigaverbo-v3-sft-system",
        "dataset": "Polygl0t/gigaverbo-v3-sft",
        "config": "system_prompts-no-reasoning",
        "revisao": "ef89c537554c59325974e2a73767fe5cb1460564",
        "licenca": "Apache-2.0",
        "obrigacao": "Manter aviso de licença Apache-2.0. Dados sintéticos gerados por modelo; origem registrada.",
        "uso": "conversa_sft",
    },
]
LICENCAS_PERMITIDAS = {"CC BY-SA 4.0", "Apache-2.0", "CC BY 4.0", "CC0 1.0", "Domínio público"}
PII = [
    re.compile(r"[\w.+-]+@[\w-]+\.[\w.]+"),
    re.compile(r"\b\d{3}\.\d{3}\.\d{3}-\d{2}\b"),
    re.compile(r"\(?\b\d{2}\)?\s?9?\d{4}[- ]\d{4}\b"),
]

def normalizar(texto: str) -> str:
    texto = unicodedata.normalize("NFC", texto or "")
    return re.sub(r"\s+", " ", texto).strip()

def tem_pii(texto: str) -> bool:
    return any(p.search(texto) for p in PII)

def split_de(identificador: str) -> str:
    valor = int(hashlib.sha256(identificador.encode()).hexdigest()[:8], 16) % 100
    return "treino" if valor < 90 else ("validacao" if valor < 95 else "teste")

def baixar_linhas(dataset: str, config: str, total: int):
    linhas, offset = [], 0
    while len(linhas) < total:
        tamanho = min(100, total - len(linhas))
        url = API + "?" + urllib.parse.urlencode(
            {"dataset": dataset, "config": config, "split": "train",
             "offset": offset, "length": tamanho})
        with urllib.request.urlopen(url, timeout=60) as resposta:
            dados = json.load(resposta)
        lote = [item["row"] for item in dados.get("rows", [])]
        if not lote:
            break
        linhas.extend(lote)
        offset += len(lote)
    return linhas

def processar_wikipedia(linhas):
    vistos, saida = set(), []
    for linha in linhas:
        titulo = normalizar(linha.get("title", ""))
        texto = normalizar(linha.get("text", ""))
        if len(texto) < 500 or len(texto) > 20000 or tem_pii(texto):
            continue
        chave = hashlib.sha256(texto.lower().encode()).hexdigest()
        if chave in vistos:
            continue
        vistos.add(chave)
        ident = str(linha.get("id") or chave)
        saida.append({"id": ident, "titulo": titulo, "texto": texto,
                      "split": split_de("wiki:" + ident)})
    return saida

def processar_conversas(linhas, prefixo):
    vistos, saida = set(), []
    for linha in linhas:
        mensagens = linha.get("messages") or []
        pares = []
        for msg in mensagens:
            papel = msg.get("role")
            conteudo = normalizar(msg.get("content", ""))
            if papel in ("user", "assistant") and conteudo:
                pares.append({"role": papel, "content": conteudo})
        if len(pares) < 2 or pares[0]["role"] != "user" or pares[-1]["role"] != "assistant":
            continue
        texto_total = "\n".join(m["content"] for m in pares)
        if len(texto_total) < 40 or len(texto_total) > 3000 or tem_pii(texto_total):
            continue
        chave = hashlib.sha256(texto_total.lower().encode()).hexdigest()
        if chave in vistos:
            continue
        vistos.add(chave)
        ident = str(linha.get("id") or chave)
        saida.append({"id": ident, "messages": pares,
                      "split": split_de(prefixo + ":" + ident)})
    return saida

def gravar_jsonl(caminho: Path, registros):
    caminho.parent.mkdir(parents=True, exist_ok=True)
    with caminho.open("w", encoding="utf-8") as arq:
        for registro in registros:
            arq.write(json.dumps(registro, ensure_ascii=False) + "\n")
    return hashlib.sha256(caminho.read_bytes()).hexdigest()

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--saida", default="dados_solo")
    parser.add_argument("--wikipedia", type=int, default=6000)
    parser.add_argument("--conversas", type=int, default=4000,
                        help="linhas por subconjunto do GigaVerbo")
    args = parser.parse_args()
    saida = Path(args.saida)
    manifesto = {"data": date.today().isoformat(), "caminho": "solo",
                 "revisao_independente": False, "fontes": []}
    for fonte in FONTES:
        if fonte["licenca"] not in LICENCAS_PERMITIDAS:
            raise SystemExit(f"Licença não permitida no caminho solo: {fonte['licenca']}")
        total = args.wikipedia if fonte["uso"] == "pre_treino" else args.conversas
        print(f"Baixando {fonte['nome']}: até {total} linhas...", flush=True)
        linhas = baixar_linhas(fonte["dataset"], fonte["config"], total)
        if fonte["uso"] == "pre_treino":
            registros = processar_wikipedia(linhas)
        else:
            registros = processar_conversas(linhas, fonte["nome"])
        arquivo = saida / f"{fonte['nome']}.jsonl"
        digest = gravar_jsonl(arquivo, registros)
        contagens = {s: sum(1 for r in registros if r["split"] == s)
                     for s in ("treino", "validacao", "teste")}
        caracteres = sum(len(json.dumps(r, ensure_ascii=False)) for r in registros)
        manifesto["fontes"].append({**fonte, "arquivo": arquivo.name,
            "sha256": digest, "linhas_baixadas": len(linhas),
            "registros_aceitos": len(registros), "splits": contagens,
            "caracteres_aproximados": caracteres})
        print(f"  aceitos {len(registros)} de {len(linhas)}; splits {contagens}")
    (saida / "manifesto.json").write_text(
        json.dumps(manifesto, ensure_ascii=False, indent=2), encoding="utf-8")
    print("Manifesto gravado em", saida / "manifesto.json")

if __name__ == "__main__":
    main()
