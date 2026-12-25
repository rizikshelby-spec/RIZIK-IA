#!/usr/bin/env python3
"""Rodada 2 de conversa da BACH: mesmo tamanho que aprende (1,02M parâmetros,
vocabulário 1536, contexto 256), mistura auditada de respostas curtas,
currículo simples, checkpoint retomável e decodificação medida na validação.

Implementação própria desta rodada; pesos anteriores carregados com
weights_only=True. Dados licenciados já manifestados: GigaVerbo SFT
Apache-2.0 (general/instruct) e 500 diálogos originais Apache-2.0.
Avaliação de 200 perguntas: somente medição final, nunca treino nem
seleção de hiperparâmetro. 31 casos congelados fora de tudo.
Sem mensagem pronta: a resposta vem do modelo generativo.
"""
from __future__ import annotations
import hashlib, json, math, random, re, time, unicodedata
from collections import Counter, defaultdict
from pathlib import Path
import torch
import torch.nn as nn
from torch.nn import functional as F

BASE = Path(__file__).resolve().parent
DADOS = BASE.parent / "dados_solo"
ART_ANT = BASE.parent / "artifacts-escala"
ART = BASE / "artifacts"
ART.mkdir(parents=True, exist_ok=True)
torch.set_num_threads(3)
random.seed(123); torch.manual_seed(123)

# ---------- tokenizador BPE (leitura do JSON manifestado) ----------
_tok = json.loads((ART_ANT / "tokenizer.json").read_text(encoding="utf-8"))
TOKENS = [bytes(t) for t in _tok["tokens"]]
EOS = _tok["eos_token_id"]
_rank = {}
for i, m in enumerate(_tok["merges"]):
    a, b = m[0], m[1]
    _rank[(a, b)] = i
_pair_id = {}
for i, t in enumerate(TOKENS):
    _pair_id[t] = i
_cache = {}

def encode(texto: str):
    ids = []
    for trecho in re.findall(r"\S+\s*|\s+", texto):
        if trecho in _cache:
            ids.extend(_cache[trecho]); continue
        seq = list(trecho.encode("utf-8"))
        while len(seq) > 1:
            pares = [(_rank.get((seq[i], seq[i+1]), 10**9), i) for i in range(len(seq)-1)]
            melhor, pos = min(pares)
            if melhor == 10**9:
                break
            novo = _pair_id[TOKENS[seq[pos]] + TOKENS[seq[pos+1]]]
            seq = seq[:pos] + [novo] + seq[pos+2:]
        _cache[trecho] = seq
        ids.extend(seq)
    return ids

def decode(ids):
    return b"".join(TOKENS[i] for i in ids if i < len(TOKENS)).decode("utf-8", errors="replace")

# ---------- modelo (mesma arquitetura dos pesos anteriores) ----------
class Bloco(nn.Module):
    def __init__(self, largura=128, cabecas=4):
        super().__init__()
        self.ln1 = nn.LayerNorm(largura); self.ln2 = nn.LayerNorm(largura)
        self.qkv = nn.Linear(largura, 3*largura); self.proj = nn.Linear(largura, largura)
        self.ff = nn.Sequential(nn.Linear(largura, 4*largura), nn.GELU(), nn.Linear(4*largura, largura))
        self.cabecas = cabecas; self.largura = largura
        self.register_buffer("mascara", torch.tril(torch.ones(256, 256)).view(1, 1, 256, 256), persistent=False)
    def forward(self, x):
        B, T, C = x.shape; h = self.cabecas
        q, k, v = self.qkv(self.ln1(x)).chunk(3, dim=-1)
        q = q.view(B, T, h, C//h).transpose(1, 2); k = k.view(B, T, h, C//h).transpose(1, 2)
        v = v.view(B, T, h, C//h).transpose(1, 2)
        att = (q @ k.transpose(-2, -1)) / math.sqrt(C//h)
        att = att.masked_fill(self.mascara[:, :, :T, :T] == 0, float("-inf"))
        x = x + self.proj((F.softmax(att, dim=-1) @ v).transpose(1, 2).contiguous().view(B, T, C))
        return x + self.ff(self.ln2(x))

class GPT(nn.Module):
    def __init__(self, vocab=1536, contexto=256, largura=128, camadas=4):
        super().__init__()
        self.context = contexto
        self.token = nn.Embedding(vocab, largura)
        self.position = nn.Embedding(contexto, largura)
        self.blocks = nn.ModuleList([Bloco(largura) for _ in range(camadas)])
        self.norm = nn.LayerNorm(largura)
        self.head = nn.Linear(largura, vocab, bias=False)
    def forward(self, idx):
        x = self.token(idx) + self.position(torch.arange(idx.size(1), device=idx.device))
        for b in self.blocks:
            x = b(x)
        return self.head(self.norm(x))

# ---------- mistura auditada ----------
def normalizar(s):
    s = unicodedata.normalize("NFKD", s.lower())
    return re.sub(r"[^a-z0-9 ]", " ", "".join(c for c in s if not unicodedata.combining(c))).split()

def coletar(split, max_resp=70):
    pares, fontes = [], Counter()
    arquivos = [("gigaverbo-general", "gigaverbo-v3-sft-general.jsonl", 1),
                ("gigaverbo-instruct", "gigaverbo-v3-sft-instruct.jsonl", 1),
                ("dialogos-originais", "dialogos-originais-ptbr.jsonl", 3)]
    vistos, aberturas = set(), Counter()
    rejeitados = Counter()
    for fonte, nome, peso in arquivos:
        for linha in (DADOS / nome).read_text(encoding="utf-8").splitlines():
            r = json.loads(linha)
            if r.get("split") != split:
                continue
            msgs = r["messages"]
            for i in range(len(msgs) - 1):
                if msgs[i]["role"] != "user" or msgs[i+1]["role"] != "assistant":
                    continue
                u, a = msgs[i]["content"].strip(), msgs[i+1]["content"].strip()
                uw, aw = u.split(), a.split()
                if not (1 <= len(uw) <= 90): rejeitados["pergunta_longa"] += 1; continue
                if not (3 <= len(aw) <= max_resp): rejeitados["resposta_fora_tamanho"] += 1; continue
                a = a.replace("**", "")
                if "http" in a or a.count("\n") > 4 or a.startswith("#"):
                    rejeitados["formatacao"] += 1; continue
                chave = " ".join(normalizar(a))
                if chave in vistos: rejeitados["duplicada"] += 1; continue
                abertura = " ".join(normalizar(a)[:3])
                if aberturas[abertura] >= 40: rejeitados["abertura_repetida"] += 1; continue
                vistos.add(chave); aberturas[abertura] += 1
                for _ in range(peso):
                    pares.append((u, a, fonte))
                fontes[fonte] += 1
    return pares, dict(fontes), dict(rejeitados), aberturas.most_common(8)

def exemplos(pares):
    ex = []
    for u, a, _ in pares:
        prompt = encode(f"Usuário:\n{u}\nBACH:\n")
        resp = encode(a) + [EOS]
        if len(prompt) + len(resp) > 256 or len(resp) < 3:
            continue
        ids = prompt + resp
        mascara = [0]*len(prompt) + [1]*len(resp)
        ex.append((ids, mascara))
    return ex

def montar(lote_ex):
    maior = max(len(ids) for ids, _ in lote_ex)
    x = torch.zeros(len(lote_ex), maior-1, dtype=torch.long)
    y = torch.full((len(lote_ex), maior-1), -100, dtype=torch.long)
    for i, (ids, mascara) in enumerate(lote_ex):
        x[i, :len(ids)-1] = torch.tensor(ids[:-1])
        alvo = [ids[j+1] if mascara[j+1] else -100 for j in range(len(ids)-1)]
        y[i, :len(alvo)] = torch.tensor(alvo)
    return x, y

@torch.no_grad()
def perda_val(modelo, ex_val, lote=16):
    modelo.eval(); total = n = 0
    for i in range(0, min(len(ex_val), 512), lote):
        x, y = montar(ex_val[i:i+lote])
        total += F.cross_entropy(modelo(x).view(-1, 1536), y.reshape(-1), ignore_index=-100).item(); n += 1
    modelo.train()
    return total / max(n, 1)

def treinar(modelo, ex, ex_val, passos, lr, rotulo, checkpoint):
    ot = torch.optim.AdamW(modelo.parameters(), lr=lr, weight_decay=0.0)
    esc = torch.optim.lr_scheduler.CosineAnnealingLR(ot, T_max=passos, eta_min=lr*0.1)
    ger = random.Random(99); hist = []; inicio = time.time(); passo0 = 0
    if checkpoint.is_file():
        d = torch.load(checkpoint, weights_only=True)
        if d.get("rotulo") == rotulo and d["passo"] < passos:
            modelo.load_state_dict(d["modelo"]); ot.load_state_dict(d["otimizador"])
            passo0, hist = d["passo"], d["historico"]
            print(f"[{rotulo}] retomando do passo {passo0}", flush=True)
    print(f"[{rotulo}] validação inicial {perda_val(modelo, ex_val):.4f} exemplos {len(ex)}", flush=True)
    for passo in range(passo0+1, passos+1):
        lote_ex = [ex[ger.randrange(len(ex))] for _ in range(16)]
        x, y = montar(lote_ex)
        perda = F.cross_entropy(modelo(x).view(-1, 1536), y.reshape(-1), ignore_index=-100)
        ot.zero_grad(set_to_none=True); perda.backward()
        torch.nn.utils.clip_grad_norm_(modelo.parameters(), 1.0)
        ot.step(); esc.step()
        if passo % 100 == 0 or passo == passos:
            val = perda_val(modelo, ex_val)
            hist.append({"passo": passo, "treino": round(perda.item(), 4), "validacao": round(val, 4)})
            print(f"[{rotulo}] {passo}/{passos} treino {perda.item():.4f} val {val:.4f} ({time.time()-inicio:.0f}s)", flush=True)
        if passo % 250 == 0 or passo == passos:
            tmp = checkpoint.with_suffix(".tmp")
            torch.save({"rotulo": rotulo, "passo": passo, "historico": hist,
                        "modelo": modelo.state_dict(), "otimizador": ot.state_dict()}, tmp)
            tmp.replace(checkpoint)
    return hist

@torch.no_grad()
def gerar(modelo, pergunta, temperatura=0.5, rep=1.15, max_tokens=50, semente=42):
    modelo.eval()
    g = torch.Generator().manual_seed(semente)
    ids = encode(f"Usuário:\n{pergunta}\nBACH:\n"); gerados = []
    for _ in range(max_tokens):
        logits = modelo(torch.tensor([ids[-256:]]))[0, -1].clone()
        if rep != 1.0:
            for t in set(gerados):
                logits[t] = logits[t] / rep if logits[t] > 0 else logits[t] * rep
        if temperatura == 0:
            proximo = int(torch.argmax(logits))
        else:
            probs = F.softmax(logits / temperatura, dim=-1)
            proximo = int(torch.multinomial(probs, 1, generator=g))
        if proximo == EOS:
            break
        gerados.append(proximo); ids.append(proximo)
    modelo.train()
    return decode(gerados).strip()

PARADAS = {"a","o","e","de","do","da","em","um","uma","para","com","que","é","se","por","ao","os","as","no","na","eu","você"}
def pontuar(resposta, esperada):
    if not resposta.strip(): return 0, "vazia"
    if "�" in resposta: return 0, "caractere_quebrado"
    toks = [p for p in normalizar(resposta) if p not in PARADAS and len(p) > 2]
    if len(toks) >= 8 and len(set(toks))/len(toks) < 0.45: return 0, "repeticao_forte"
    esp = {p for p in normalizar(esperada) if p not in PARADAS and len(p) > 2}
    return (1, "palavra_esperada_presente") if esp & set(toks) else (0, "sem_palavra_esperada")

def main():
    pares_tr, fontes_tr, rej_tr, abert = coletar("treino", 70)
    pares_va, fontes_va, rej_va, _ = coletar("validacao", 70)
    curtos = [p for p in pares_tr if len(p[1].split()) <= 30]
    ex_curto, ex_todo, ex_val = exemplos(curtos), exemplos(pares_tr), exemplos(pares_va)
    auditoria = {"treino_fontes": fontes_tr, "validacao_fontes": fontes_va,
                 "rejeitados_treino": rej_tr, "aberturas_mais_comuns": abert,
                 "pares_treino_com_peso": len(pares_tr), "pares_curtos": len(curtos),
                 "exemplos_curto": len(ex_curto), "exemplos_todo": len(ex_todo),
                 "exemplos_validacao": len(ex_val),
                 "excluidos": "rewriting/summarization/translation/system (respostas longas/roboticas), PR 349 reprovado"}
    print(json.dumps(auditoria, ensure_ascii=False), flush=True)
    modelo = GPT()
    modelo.load_state_dict(torch.load(ART_ANT / "modelo.pt", weights_only=True))
    print("parâmetros", sum(p.numel() for p in modelo.parameters()), flush=True)
    hist_a = treinar(modelo, ex_curto, ex_val, 800, 1e-4, "curriculo-curtas", ART / "checkpoint_a.pt")
    hist_b = treinar(modelo, ex_todo, ex_val, 2000, 7e-5, "curriculo-todas", ART / "checkpoint_b.pt")
    torch.save(modelo.state_dict(), ART / "modelo_rodada2.pt")
    # decodificação escolhida na validação (nunca na avaliação 200)
    amostra_val = pares_va[::max(1, len(pares_va)//120)][:120]
    grade = {}
    for temp in (0.0, 0.3, 0.5, 0.7):
        for rep in (1.0, 1.15):
            pts = sum(pontuar(gerar(modelo, u, temp, rep), a)[0] for u, a, _ in amostra_val)
            grade[f"temp{temp}_rep{rep}"] = pts
            print("decodificação validação", temp, rep, pts, "/", len(amostra_val), flush=True)
    melhor = max(grade, key=grade.get)
    temp = float(re.search(r"temp([\d.]+)", melhor).group(1))
    rep = float(re.search(r"rep([\d.]+)", melhor).group(1))
    perguntas = ["Oi, tudo bem?", "Qual é o seu nome?", "O que você sabe fazer?",
                 "Me conta uma curiosidade sobre o Brasil.", "Quanto é 17 mais 25?",
                 "Como faço um bolo de cenoura simples?", "Estou triste hoje.",
                 "Me explica o que é fotossíntese em uma frase.",
                 "Qual a capital da França?", "Me ajuda a estudar matemática?"]
    exemplos_reais = {p: gerar(modelo, p, temp, rep) for p in perguntas}
    rel = {"auditoria_mistura": auditoria, "historico_a": hist_a, "historico_b": hist_b,
           "grade_decodificacao_validacao": grade, "decodificacao_escolhida": {"temperatura": temp, "penalidade_repeticao": rep},
           "exemplos_reais": exemplos_reais,
           "modelo_sha256": hashlib.sha256((ART / "modelo_rodada2.pt").read_bytes()).hexdigest()}
    (ART / "relatorio_rodada2.json").write_text(json.dumps(rel, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(exemplos_reais, ensure_ascii=False, indent=2))

if __name__ == "__main__":
    main()
