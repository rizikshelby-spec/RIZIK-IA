#!/usr/bin/env python3
"""Treino solo da BACH: pré-treino curto + SFT de conversa, modelo pequeno.

Usa o Transformer próprio (motor_generativo.BACHGPT) e o Byte-BPE próprio.
Dados: saída de scripts/solo_baixar_dados.py (licenças claras, manifesto).
Formato de conversa igual ao runtime: "Usuário:\\n...\\nBACH:\\n...<EOS>".
Perda do SFT somente nos tokens da resposta do assistente e no EOS.
Mede perda de validação antes/depois e gera exemplos reais de conversa.
Não usa os 31 casos congelados em nenhuma etapa.
"""
from __future__ import annotations
import argparse, hashlib, json, math, random, sys, time
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import torch
from torch.nn import functional as F
from motor_generativo import BACHGPT
from tokenizador_bpe import ByteBPETokenizer

_cache_trechos = {}
def encode_rapido(tok, texto):
    """Codifica em trechos curtos com cache.

    O encode do tokenizador próprio é quadrático no tamanho do texto;
    em artigos longos isso inviabiliza o corpus. Codificar palavra a palavra com cache mantém os merges
    dentro da palavra e torna o corpus viável nesta VM.
    """
    import re as _re
    ids = []
    for trecho in _re.findall(r"\S+\s*|\s+", texto):
        if trecho not in _cache_trechos:
            _cache_trechos[trecho] = tok.encode(trecho)
        ids.extend(_cache_trechos[trecho])
    return ids

def ler_jsonl(caminho):
    return [json.loads(l) for l in Path(caminho).read_text(encoding="utf-8").splitlines() if l.strip()]

def formatar_conversa(mensagens):
    partes = []
    for msg in mensagens:
        quem = "Usuário" if msg["role"] == "user" else "BACH"
        partes.append(f"{quem}:\n{msg['content']}\n")
    return "".join(partes)

def lotes(ids, contexto, lote, gerador):
    inicios = [gerador.randrange(0, len(ids) - contexto - 1) for _ in range(lote)]
    x = torch.stack([ids[i:i + contexto] for i in inicios])
    y = torch.stack([ids[i + 1:i + contexto + 1] for i in inicios])
    return x, y

@torch.no_grad()
def perda_media(modelo, ids, contexto, lote=8, amostras=40):
    modelo.eval()
    gerador = random.Random(1234)
    total = 0.0
    for _ in range(amostras):
        x, y = lotes(ids, contexto, lote, gerador)
        logits, _ = modelo(x)
        total += F.cross_entropy(logits.view(-1, logits.size(-1)), y.reshape(-1)).item()
    modelo.train()
    return total / amostras

def salvar_checkpoint(caminho, modelo, otimizador, passo, historico, etapa):
    """Checkpoint retomável: modelo, otimizador, passo e histórico.

    Grava em arquivo temporário e renomeia, para uma queda no meio da
    gravação não destruir o checkpoint anterior.
    """
    caminho = Path(caminho)
    temporario = caminho.with_suffix(".tmp")
    torch.save({"etapa": etapa, "passo": passo, "historico": historico,
                "modelo": modelo.state_dict(),
                "otimizador": otimizador.state_dict()}, temporario)
    temporario.replace(caminho)

def carregar_checkpoint(caminho, modelo, otimizador):
    dados = torch.load(caminho, weights_only=False)
    modelo.load_state_dict(dados["modelo"])
    otimizador.load_state_dict(dados["otimizador"])
    return dados["passo"], dados.get("historico", [])

def treinar_fluxo(modelo, ids_treino, ids_val, contexto, passos, lote, lr, rotulo,
                  checkpoint=None, retomar=False):
    otimizador = torch.optim.AdamW(modelo.parameters(), lr=lr, weight_decay=0.01)
    gerador = random.Random(42)
    historico = []
    inicio = time.time()
    passo_inicial = 0
    if retomar and checkpoint and Path(checkpoint).is_file():
        passo_inicial, historico = carregar_checkpoint(checkpoint, modelo, otimizador)
        print(f"[{rotulo}] retomando do passo {passo_inicial}", flush=True)
    for passo in range(passo_inicial + 1, passos + 1):
        x, y = lotes(ids_treino, contexto, lote, gerador)
        logits, _ = modelo(x)
        perda = F.cross_entropy(logits.view(-1, logits.size(-1)), y.reshape(-1))
        otimizador.zero_grad(set_to_none=True)
        perda.backward()
        torch.nn.utils.clip_grad_norm_(modelo.parameters(), 1.0)
        otimizador.step()
        if passo % 100 == 0 or passo == passos:
            val = perda_media(modelo, ids_val, contexto)
            historico.append({"passo": passo, "perda_treino": round(perda.item(), 4),
                              "perda_validacao": round(val, 4)})
            print(f"[{rotulo}] passo {passo}/{passos} treino {perda.item():.4f} "
                  f"validação {val:.4f} ({time.time()-inicio:.0f}s)", flush=True)
        if checkpoint and (passo % 250 == 0 or passo == passos):
            salvar_checkpoint(checkpoint, modelo, otimizador, passo, historico, rotulo)
    return historico

def exemplos_sft(registros, tok, contexto):
    """Pares usuário/assistente que cabem no contexto, perda só na resposta.

    Usa cada par da conversa separadamente e corta o prompt pela esquerda
    quando necessário, para aproveitar muito mais exemplos em contexto curto.
    """
    exemplos = []
    for registro in registros:
        mensagens = registro["messages"]
        for i in range(len(mensagens) - 1):
            if mensagens[i]["role"] != "user" or mensagens[i + 1]["role"] != "assistant":
                continue
            ids_prompt = encode_rapido(tok, f"Usuário:\n{mensagens[i]['content']}\nBACH:\n")
            ids_resposta = encode_rapido(tok, mensagens[i + 1]["content"]) + [tok.eos_token_id]
            if len(ids_resposta) > contexto - 32 or len(ids_resposta) < 2:
                continue
            limite_prompt = contexto + 1 - len(ids_resposta)
            ids_prompt = ids_prompt[-limite_prompt:]
            ids = ids_prompt + ids_resposta
            mascara = [0] * len(ids_prompt) + [1] * len(ids_resposta)
            exemplos.append((ids, mascara))
    return exemplos

def treinar_sft(modelo, exemplos_treino, exemplos_val, contexto, passos, lote, lr,
                checkpoint=None, retomar=False):
    otimizador = torch.optim.AdamW(modelo.parameters(), lr=lr, weight_decay=0.0)
    gerador = random.Random(7)
    historico = []
    inicio = time.time()
    passo_inicial = 0
    def montar(exemplos):
        maior = max(len(ids) for ids, _ in exemplos)
        x = torch.zeros(len(exemplos), maior - 1, dtype=torch.long)
        y = torch.full((len(exemplos), maior - 1), -100, dtype=torch.long)
        for i, (ids, mascara) in enumerate(exemplos):
            x[i, :len(ids) - 1] = torch.tensor(ids[:-1])
            alvo = [ids[j + 1] if mascara[j + 1] else -100 for j in range(len(ids) - 1)]
            y[i, :len(alvo)] = torch.tensor(alvo)
        return x, y
    @torch.no_grad()
    def perda_val():
        modelo.eval(); total = 0.0; n = 0
        for i in range(0, min(len(exemplos_val), 256), lote):
            x, y = montar(exemplos_val[i:i + lote])
            logits, _ = modelo(x)
            total += F.cross_entropy(logits.view(-1, logits.size(-1)),
                                     y.reshape(-1), ignore_index=-100).item()
            n += 1
        modelo.train()
        return total / max(n, 1)
    if retomar and checkpoint and Path(checkpoint).is_file():
        passo_inicial, historico = carregar_checkpoint(checkpoint, modelo, otimizador)
        print(f"[sft] retomando do passo {passo_inicial}", flush=True)
    print(f"[sft] perda de validação inicial {perda_val():.4f}", flush=True)
    for passo in range(passo_inicial + 1, passos + 1):
        lote_ex = [exemplos_treino[gerador.randrange(len(exemplos_treino))]
                   for _ in range(lote)]
        x, y = montar(lote_ex)
        logits, _ = modelo(x)
        perda = F.cross_entropy(logits.view(-1, logits.size(-1)),
                                y.reshape(-1), ignore_index=-100)
        otimizador.zero_grad(set_to_none=True)
        perda.backward()
        torch.nn.utils.clip_grad_norm_(modelo.parameters(), 1.0)
        otimizador.step()
        if passo % 100 == 0 or passo == passos:
            val = perda_val()
            historico.append({"passo": passo, "perda_treino": round(perda.item(), 4),
                              "perda_validacao": round(val, 4)})
            print(f"[sft] passo {passo}/{passos} treino {perda.item():.4f} "
                  f"validação {val:.4f} ({time.time()-inicio:.0f}s)", flush=True)
        if checkpoint and (passo % 250 == 0 or passo == passos):
            salvar_checkpoint(checkpoint, modelo, otimizador, passo, historico, "sft")
    return historico

@torch.no_grad()
def gerar(modelo, tok, pergunta, max_tokens=60, temperatura=0.7):
    modelo.eval()
    prompt = f"Usuário:\n{pergunta}\nBACH:\n"
    ids = encode_rapido(tok, prompt)
    gerados = []
    for _ in range(max_tokens):
        entrada = torch.tensor([ids[-modelo.context:]], dtype=torch.long)
        logits = modelo(entrada)[0][0, -1] / temperatura
        probs = F.softmax(logits, dim=-1)
        proximo = int(torch.multinomial(probs, 1))
        if proximo == tok.eos_token_id:
            break
        gerados.append(proximo)
        ids.append(proximo)
    modelo.train()
    return tok.decode_bytes(gerados).decode("utf-8", errors="replace").strip()

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--dados", default="dados_solo")
    parser.add_argument("--saida", default="artifacts/bach-solo")
    parser.add_argument("--passos-pre", type=int, default=1200)
    parser.add_argument("--passos-sft", type=int, default=800)
    parser.add_argument("--vocab", type=int, default=2048)
    parser.add_argument("--contexto", type=int, default=256)
    parser.add_argument("--largura", type=int, default=160)
    parser.add_argument("--camadas", type=int, default=4)
    parser.add_argument("--lote", type=int, default=16)
    parser.add_argument("--retomar-pre", action="store_true", help="reaproveita modelo_pre.pt e pula o pré-treino")
    parser.add_argument("--retomar", action="store_true",
                        help="retoma pré-treino/SFT dos checkpoints retomáveis, se existirem")
    args = parser.parse_args()
    torch.manual_seed(42); random.seed(42)
    torch.set_num_threads(2)
    dados = Path(args.dados); saida = Path(args.saida)
    saida.mkdir(parents=True, exist_ok=True)
    wiki = ler_jsonl(dados / "wikipedia-pt.jsonl")
    conversas = []
    for arquivo in sorted(list(dados.glob("gigaverbo-*.jsonl")) + list(dados.glob("dialogos-originais*.jsonl"))):
        conversas.extend(ler_jsonl(arquivo))
    textos_treino = [r["titulo"] + "\n" + r["texto"] for r in wiki if r["split"] == "treino"]
    textos_val = [r["titulo"] + "\n" + r["texto"] for r in wiki if r["split"] == "validacao"]
    conv_treino = [r for r in conversas if r["split"] == "treino"]
    conv_val = [r for r in conversas if r["split"] == "validacao"]
    print(f"wiki treino {len(textos_treino)} val {len(textos_val)}; "
          f"conversas treino {len(conv_treino)} val {len(conv_val)}", flush=True)
    # Amostra limitada: o treinador BPE próprio é O(merges x corpus).
    if (saida / "tokenizer.json").is_file():
        tok = ByteBPETokenizer.load(saida / "tokenizer.json")
        print("tokenizador reaproveitado de", saida / "tokenizer.json", flush=True)
    else:
        amostra_tok = [t[:3000] for t in textos_treino[:80]] + \
            [formatar_conversa(r["messages"])[:1500] for r in conv_treino[:80]]
        tok = ByteBPETokenizer.train(amostra_tok, vocab_size=args.vocab)
        tok.save(saida / "tokenizer.json")
    print("vocabulário", tok.vocab_size, "eos", tok.eos_token_id, flush=True)
    def fluxo(textos):
        ids = []
        for texto in textos:
            ids.extend(encode_rapido(tok, texto))
            ids.append(tok.eos_token_id)
        return torch.tensor(ids, dtype=torch.long)
    ids_treino = fluxo(textos_treino)
    ids_val = fluxo(textos_val)
    print(f"tokens pré-treino: treino {len(ids_treino)} validação {len(ids_val)}", flush=True)
    modelo = BACHGPT(tok.vocab_size, context=args.contexto, width=args.largura,
                     layers=args.camadas, heads=4, dropout=0.1)
    parametros = sum(p.numel() for p in modelo.parameters())
    print(f"parâmetros {parametros}; tokens/parâmetro {len(ids_treino)/parametros:.2f}", flush=True)
    perguntas = ["Oi, tudo bem?", "Qual é o seu nome?", "O que você sabe fazer?",
                 "Me conta uma curiosidade sobre o Brasil.", "Quanto é 17 mais 25?",
                 "Como faço um bolo de cenoura simples?", "Estou triste hoje.",
                 "Me explica o que é fotossíntese em uma frase.",
                 "Qual a capital da França?", "Me ajuda a estudar matemática?"]
    relatorio = {"parametros": parametros, "vocabulario": tok.vocab_size,
                 "tokens_pre_treino": int(len(ids_treino)),
                 "tokens_por_parametro": round(len(ids_treino) / parametros, 3),
                 "conversas_treino": len(conv_treino), "conversas_validacao": len(conv_val)}
    relatorio["antes"] = {p: gerar(modelo, tok, p) for p in perguntas}
    if args.retomar_pre and (saida / "modelo_pre.pt").is_file():
        modelo.load_state_dict(torch.load(saida / "modelo_pre.pt"))
        relatorio["pre_treino"] = [{"nota": "pré-treino reaproveitado de modelo_pre.pt"}]
        print("pré-treino reaproveitado", flush=True)
    else:
        relatorio["pre_treino"] = treinar_fluxo(modelo, ids_treino, ids_val, args.contexto,
                                                args.passos_pre, args.lote, 3e-4, "pre",
                                                checkpoint=saida / "checkpoint_pre.pt",
                                                retomar=args.retomar)
    torch.save(modelo.state_dict(), saida / "modelo_pre.pt")
    relatorio["depois_pre"] = {p: gerar(modelo, tok, p) for p in perguntas}
    ex_treino = exemplos_sft(conv_treino, tok, args.contexto)
    ex_val = exemplos_sft(conv_val, tok, args.contexto)
    print(f"exemplos SFT utilizáveis: treino {len(ex_treino)} val {len(ex_val)}", flush=True)
    relatorio["exemplos_sft_treino"] = len(ex_treino)
    relatorio["exemplos_sft_validacao"] = len(ex_val)
    relatorio["sft"] = treinar_sft(modelo, ex_treino, ex_val, args.contexto,
                                   args.passos_sft, args.lote, 1.5e-4,
                                   checkpoint=saida / "checkpoint_sft.pt",
                                   retomar=args.retomar)
    relatorio["depois_sft"] = {p: gerar(modelo, tok, p) for p in perguntas}
    torch.save(modelo.state_dict(), saida / "modelo.pt")
    manifesto_dados = json.loads((dados / "manifesto.json").read_text(encoding="utf-8"))
    integridade = {
        "arquitetura": "BACHGPT decoder-only próprio, caminho solo",
        "parametros": parametros, "vocabulario": tok.vocab_size,
        "contexto": args.contexto, "largura": args.largura, "camadas": args.camadas,
        "fontes": [{k: f[k] for k in ("nome", "dataset", "config", "revisao",
                                      "licenca", "obrigacao", "sha256")}
                   for f in manifesto_dados["fontes"]],
        "revisao_independente": False,
        "casos_congelados_usados": False,
        "modelo_sha256": hashlib.sha256((saida / "modelo.pt").read_bytes()).hexdigest(),
        "tokenizer_sha256": hashlib.sha256((saida / "tokenizer.json").read_bytes()).hexdigest(),
    }
    (saida / "integrity.json").write_text(json.dumps(integridade, ensure_ascii=False, indent=2),
                                          encoding="utf-8")
    (saida / "relatorio_treino.json").write_text(
        json.dumps(relatorio, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(relatorio["depois_sft"], ensure_ascii=False, indent=2))

if __name__ == "__main__":
    main()
