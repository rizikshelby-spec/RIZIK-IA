#!/usr/bin/env python3
"""Treina embeddings neurais próprios por Skip-Gram com Negative Sampling.

Não usa modelo pré-treinado nem serviço externo. Aprende coocorrência lexical
em documentos autorizados. Os vetores são estáticos por palavra, não embeddings
contextuais de sentenças. Requer corpus validado com fontes.json.
"""
from __future__ import annotations
import argparse, hashlib, json, math, random, re, unicodedata
from collections import Counter
from pathlib import Path
import torch
from torch import nn
from validar_corpus import validate_text_corpus

TOKEN_RE = re.compile(r"[\wÀ-ÿ]+", re.UNICODE)
SPECIAL = ["<pad>", "<unk>"]

def tokenize(text):
    return TOKEN_RE.findall(unicodedata.normalize("NFKC", text).casefold())

def load_documents(data_dir, manifest_path):
    validate_text_corpus(data_dir, manifest_path)
    root = Path(data_dir).resolve()
    manifest = json.loads(Path(manifest_path).read_text(encoding="utf-8"))
    docs = []
    for item in manifest["documents"]:
        path = (root / item["path"]).resolve()
        docs.append((item["path"], tokenize(path.read_text(encoding="utf-8"))))
    return docs

def split_documents(docs, seed=20261213):
    if len(docs) < 3:
        raise ValueError("Embeddings exigem ao menos 3 documentos autorizados.")
    rows = list(docs)
    random.Random(seed).shuffle(rows)
    n_test = max(1, round(len(rows) * .15))
    n_val = max(1, round(len(rows) * .15))
    n_train = len(rows) - n_test - n_val
    if n_train < 1:
        raise ValueError("Corpus insuficiente para treino/validação/teste.")
    return rows[:n_train], rows[n_train:n_train+n_val], rows[n_train+n_val:]

def build_vocab(train_docs, min_count=2, max_vocab=30000):
    counts = Counter(token for _, doc in train_docs for token in doc)
    words = [w for w, n in counts.most_common() if n >= min_count][:max_vocab-len(SPECIAL)]
    vocab = SPECIAL + words
    return {w:i for i,w in enumerate(vocab)}, counts

def make_pairs(docs, stoi, window, max_pairs, seed):
    rng = random.Random(seed)
    pairs = []
    for _, words in docs:
        ids = [stoi[w] for w in words if w in stoi and stoi[w] >= 2]
        for i, center in enumerate(ids):
            radius = rng.randint(1, window)
            for j in range(max(0, i-radius), min(len(ids), i+radius+1)):
                if i != j:
                    pairs.append((center, ids[j]))
    if len(pairs) > max_pairs:
        pairs = rng.sample(pairs, max_pairs)
    return pairs

class SkipGramNS(nn.Module):
    def __init__(self, vocab_size, dim):
        super().__init__()
        self.input = nn.Embedding(vocab_size, dim, padding_idx=0)
        self.output = nn.Embedding(vocab_size, dim, padding_idx=0)
        nn.init.uniform_(self.input.weight, -0.5/dim, 0.5/dim)
        nn.init.zeros_(self.output.weight)
    def loss(self, center, positive, negative):
        v = self.input(center)
        pos = self.output(positive)
        neg = self.output(negative)
        pos_score = (v * pos).sum(-1)
        neg_score = torch.bmm(neg, v.unsqueeze(-1)).squeeze(-1)
        return -(torch.nn.functional.logsigmoid(pos_score) +
                 torch.nn.functional.logsigmoid(-neg_score).sum(-1)).mean()

def evaluate(model, pairs, noise, device, batch_size=1024):
    if not pairs: return {"loss": None, "ranking_accuracy": None}
    model.eval(); losses=[]; correct=0; total=0
    with torch.no_grad():
        for start in range(0, len(pairs), batch_size):
            batch=pairs[start:start+batch_size]
            c=torch.tensor([x[0] for x in batch],device=device)
            p=torch.tensor([x[1] for x in batch],device=device)
            n=torch.multinomial(noise, len(batch), replacement=True).to(device)
            v=model.input(c); ps=(v*model.output(p)).sum(-1)
            ns=(v*model.output(n)).sum(-1)
            losses.append(float((-(torch.nn.functional.logsigmoid(ps)+torch.nn.functional.logsigmoid(-ns))).mean()))
            correct += int((ps>ns).sum()); total += len(batch)
    model.train()
    return {"loss":sum(losses)/len(losses),"ranking_accuracy":correct/max(1,total)}

def train(args):
    random.seed(args.seed); torch.manual_seed(args.seed)
    docs=load_documents(args.data,args.manifest)
    train_docs,val_docs,test_docs=split_documents(docs,args.seed)
    stoi,counts=build_vocab(train_docs,args.min_count,args.max_vocab)
    train_pairs=make_pairs(train_docs,stoi,args.window,args.max_pairs,args.seed)
    val_pairs=make_pairs(val_docs,stoi,args.window,max(1000,args.max_pairs//10),args.seed+1)
    test_pairs=make_pairs(test_docs,stoi,args.window,max(1000,args.max_pairs//10),args.seed+2)
    if len(train_pairs)<100: raise SystemExit("Poucos pares de treino; amplie o corpus autorizado.")
    device="cuda" if torch.cuda.is_available() else "cpu"
    model=SkipGramNS(len(stoi),args.dim).to(device)
    freq=torch.tensor([counts.get(w,0) for w in [SPECIAL[0],SPECIAL[1]]+list(stoi.keys())[2:]],dtype=torch.float)
    noise=(freq.pow(.75)); noise[:2]=0
    noise=noise/noise.sum()
    optimizer=torch.optim.Adam(model.parameters(),lr=args.lr)
    history=[]
    for epoch in range(1,args.epochs+1):
        random.shuffle(train_pairs); losses=[]
        model.train()
        for start in range(0,len(train_pairs),args.batch):
            batch=train_pairs[start:start+args.batch]
            c=torch.tensor([x[0] for x in batch],device=device)
            p=torch.tensor([x[1] for x in batch],device=device)
            n=torch.multinomial(noise,args.batch*args.negatives,replacement=True).view(len(batch),args.negatives).to(device)
            loss=model.loss(c,p,n)
            optimizer.zero_grad(set_to_none=True);loss.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(),1.0);optimizer.step()
            losses.append(float(loss.detach()))
        val=evaluate(model,val_pairs,noise,device)
        history.append({"epoch":epoch,"train_loss":sum(losses)/len(losses),**val})
        print(json.dumps(history[-1],ensure_ascii=False))
    test=evaluate(model,test_pairs,noise,device)
    # Média dos vetores de entrada e saída reduz a assimetria Skip-Gram.
    vectors=(model.input.weight.detach()+model.output.weight.detach())/2
    vectors=torch.nn.functional.normalize(vectors,p=2,dim=1).cpu().tolist()
    out=Path(args.out);out.parent.mkdir(parents=True,exist_ok=True)
    payload={"schema_version":1,"algorithm":"bach-skipgram-negative-sampling-v1",
      "trained_from_scratch":True,"dimension":args.dim,"vocabulary":list(stoi.keys()),
      "vectors":vectors,"corpus_documents":len(docs),"train_documents":len(train_docs),
      "validation_documents":len(val_docs),"test_documents":len(test_docs),
      "train_pairs":len(train_pairs),"validation_pairs":len(val_pairs),"test_pairs":len(test_pairs),
      "test_metrics":test,"history":history,"seed":args.seed,
      "notice":"Vetores estáticos aprendidos por coocorrência; não são embeddings contextuais nem prova de compreensão."}
    raw=json.dumps(payload,ensure_ascii=False,separators=(",",":")).encode()
    out.write_bytes(raw)
    manifest={"algorithm":payload["algorithm"],"dimension":args.dim,"vocabulary_size":len(stoi),
      "documents":len(docs),"train_pairs":len(train_pairs),"test_metrics":test,
      "sha256":hashlib.sha256(raw).hexdigest(),"output":str(out)}
    print(json.dumps(manifest,ensure_ascii=False,indent=2))
    return payload

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--data",default="corpus");p.add_argument("--manifest",default="corpus/fontes.json")
    p.add_argument("--out",default="artifacts/bach-embeddings/embeddings.json")
    p.add_argument("--dim",type=int,default=64);p.add_argument("--window",type=int,default=4)
    p.add_argument("--min-count",type=int,default=2);p.add_argument("--max-vocab",type=int,default=30000)
    p.add_argument("--max-pairs",type=int,default=500000);p.add_argument("--epochs",type=int,default=5)
    p.add_argument("--batch",type=int,default=1024);p.add_argument("--negatives",type=int,default=5)
    p.add_argument("--lr",type=float,default=0.003);p.add_argument("--seed",type=int,default=20261213)
    a=p.parse_args()
    if min(a.dim,a.window,a.max_vocab,a.max_pairs,a.epochs,a.batch,a.negatives)<1:
        raise SystemExit("Todos os parâmetros de treino devem ser positivos.")
    train(a)
if __name__=="__main__": main()
