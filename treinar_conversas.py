#!/usr/bin/env python3
"""Treino conversacional supervisionado do modelo próprio BACH, sem outro modelo."""
from __future__ import annotations
import argparse, hashlib, json, math, random, unicodedata
from pathlib import Path
import torch
from torch.nn import functional as F
from motor_generativo import BACHGPT
from tokenizador_bpe import ByteBPETokenizer
from validar_corpus import validate_conversation_corpus

def _normalize_key(value):
    return " ".join(unicodedata.normalize("NFKC",str(value)).casefold().split())

def load_conversations(path):
    rows=[]
    seen=set()
    for number,line in enumerate(Path(path).read_text(encoding="utf-8").splitlines(),1):
        if not line.strip(): continue
        try: obj=json.loads(line)
        except json.JSONDecodeError as exc: raise ValueError(f"Linha {number}: JSON inválido: {exc}") from exc
        if not isinstance(obj,dict): raise ValueError(f"Linha {number}: cada linha precisa ser um objeto JSON.")
        user=str(obj.get("user","")).strip()
        assistant=str(obj.get("assistant","")).strip()
        if not user or not assistant: raise ValueError(f"Linha {number}: informe user e assistant.")
        if len(user)>4000 or len(assistant)>4000: raise ValueError(f"Linha {number}: mensagem excede 4000 caracteres.")
        key=(_normalize_key(user),_normalize_key(assistant))
        if key in seen: continue
        seen.add(key)
        rows.append({"user":user,"assistant":assistant})
    if len(rows)<10: raise ValueError("Adicione pelo menos 10 conversas válidas em formato JSONL.")
    return rows

def split_conversations(rows,seed=20261213):
    # Todas as respostas para a mesma pergunta ficam no mesmo conjunto.
    groups={}
    for row in rows:
        groups.setdefault(_normalize_key(row["user"]),[]).append(row)
    keys=list(groups); random.Random(seed).shuffle(keys)
    n_test=max(1,round(len(keys)*0.1)); n_val=max(1,round(len(keys)*0.1))
    n_train=len(keys)-n_test-n_val
    if n_train<1: raise ValueError("São necessárias pelo menos três perguntas distintas para treino/validação/teste.")
    train_keys=keys[:n_train]
    val_keys=keys[n_train:n_train+n_val]
    test_keys=keys[n_train+n_val:]
    flatten=lambda selected:[row for key in selected for row in groups[key]]
    return flatten(train_keys),flatten(val_keys),flatten(test_keys)

def encode_conversation(row,tokenizer,context):
    prefix_ids=tokenizer.encode("Usuário:\n"+row["user"]+"\nBACH:\n")
    response_ids=tokenizer.encode(row["assistant"]+"\n") + ([tokenizer.eos_token_id] if tokenizer.eos_token_id is not None else [])
    if context<2: raise ValueError("Contexto precisa ter ao menos dois tokens.")
    # Prioriza manter a resposta completa; reduz o início da pergunta se faltar espaço.
    if tokenizer.eos_token_id is not None:
        response_ids=response_ids[:context-2] + [tokenizer.eos_token_id] if len(response_ids)>context-1 else response_ids + [tokenizer.eos_token_id]
    elif len(response_ids)>context-1:
        response_ids=response_ids[:context-1]
    prefix_budget=context-len(response_ids)
    prefix_ids=prefix_ids[-prefix_budget:] if prefix_budget else []
    if not prefix_ids:
        raise ValueError("Contexto insuficiente para preservar o marcador de resposta.")
    ids=prefix_ids+response_ids
    x=ids[:-1]; y=ids[1:]
    m=[0]*max(0,len(prefix_ids)-1)+[1]*len(response_ids)
    if not any(m): raise ValueError("Resposta ficou fora da janela de contexto.")
    pad=context-len(x)
    return (x+[0]*pad,y+[0]*pad,m+[0]*pad)

def batch_examples(examples,indices,device):
    xs=torch.tensor([examples[i][0] for i in indices],dtype=torch.long,device=device)
    ys=torch.tensor([examples[i][1] for i in indices],dtype=torch.long,device=device)
    masks=torch.tensor([examples[i][2] for i in indices],dtype=torch.float32,device=device)
    return xs,ys,masks

def load_base_model(base_dir,device,target_context=None):
    """Carrega pesos e BPE; amplia posições por interpolação apenas se solicitado."""
    root=Path(base_dir)
    checkpoint_path=root/"bach_core.pt"
    tokenizer_path=root/"tokenizer.json"
    if not checkpoint_path.is_file() or not tokenizer_path.is_file():
        raise ValueError(f"Checkpoint/tokenizador base ausente em {root}. Baixe o artefato bachgpt-base-model.")
    checkpoint=torch.load(checkpoint_path,map_location=device,weights_only=False)
    cfg=dict(checkpoint.get("config") or {})
    required=("vocab_size","context","width","layers","heads")
    if any(k not in cfg for k in required):
        raise ValueError("Configuração do checkpoint base incompleta.")
    original_context=int(cfg["context"])
    requested_context=original_context if target_context is None else int(target_context)
    if requested_context<original_context:
        raise ValueError(f"Não reduza o contexto durante o fine-tuning: base={original_context}, solicitado={requested_context}.")
    if requested_context>2048:
        raise ValueError("Extensão experimental limitada a 2048 tokens para evitar consumo excessivo de memória.")
    tokenizer=ByteBPETokenizer.load(tokenizer_path)
    if tokenizer.vocab_size!=int(cfg["vocab_size"]):
        raise ValueError("Tokenizador BPE não corresponde ao vocabulário do checkpoint base.")
    if tokenizer.eos_token_id is None:
        raise ValueError("O BACHGPT 2 exige byte-bpe-v2 com EOS. Refaça o pré-treinamento do núcleo antes do fine-tuning.")
    state=dict(checkpoint["state_dict"])
    if requested_context>original_context:
        old=state.get("position.weight")
        if old is None or old.ndim!=2 or old.shape[0]!=original_context:
            raise ValueError("Embedding posicional do checkpoint não corresponde ao contexto declarado.")
        # Interpolação linear preserva o conhecimento posicional aprendido como ponto de partida.
        state["position.weight"]=torch.nn.functional.interpolate(
            old.detach().float().T.unsqueeze(0),size=requested_context,mode="linear",align_corners=True
        ).squeeze(0).T.to(dtype=old.dtype)
    cfg["context"]=requested_context
    model=BACHGPT(cfg["vocab_size"],cfg["context"],cfg["width"],cfg["layers"],cfg["heads"]).to(device)
    model.load_state_dict(state,strict=True)
    hashes={
        "base_checkpoint_sha256":hashlib.sha256(checkpoint_path.read_bytes()).hexdigest(),
        "base_tokenizer_sha256":hashlib.sha256(tokenizer_path.read_bytes()).hexdigest(),
        "base_context":original_context,
        "context_extension_method":"linear_position_interpolation" if requested_context>original_context else "none"
    }
    return model,tokenizer,cfg,hashes

def masked_loss(model,x,y,mask):
    logits,_=model(x)
    raw=F.cross_entropy(logits.reshape(-1,logits.size(-1)),y.reshape(-1),reduction="none").view_as(y)
    return (raw*mask).sum()/mask.sum().clamp_min(1)

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--data",default="corpus_conversas/conversas.jsonl")
    ap.add_argument("--out-dir",default="artifacts/bach-chat")
    ap.add_argument("--base-dir",default="artifacts/bach-core")
    ap.add_argument("--epochs",type=int,default=30); ap.add_argument("--batch",type=int,default=16)
    ap.add_argument("--context",type=int,default=None); ap.add_argument("--vocab-size",type=int,default=None)
    ap.add_argument("--lr",type=float,default=2e-4); ap.add_argument("--seed",type=int,default=20261213)
    args=ap.parse_args()
    if args.epochs<1 or args.batch<1: raise SystemExit("epochs e batch devem ser positivos.")
    random.seed(args.seed); torch.manual_seed(args.seed)
    validate_conversation_corpus(args.data,Path(args.data).parent/"fontes.json")
    rows=load_conversations(args.data); train_rows,val_rows,test_rows=split_conversations(rows,args.seed)
    device="cuda" if torch.cuda.is_available() else "cpu"
    model,tokenizer,cfg,base_hashes=load_base_model(args.base_dir,device,args.context)
    if args.vocab_size is not None and args.vocab_size!=cfg["vocab_size"]:
        raise SystemExit(f"vocab_size incompatível com o modelo base: {cfg['vocab_size']}.")
    context=cfg["context"]
    train=[encode_conversation(r,tokenizer,context) for r in train_rows]
    val=[encode_conversation(r,tokenizer,context) for r in val_rows]
    test=[encode_conversation(r,tokenizer,context) for r in test_rows]
    opt=torch.optim.AdamW(model.parameters(),lr=args.lr,weight_decay=0.1)
    best=float("inf"); best_state=None; patience=0; history=[]
    def evaluate(data):
        model.eval(); values=[]
        with torch.no_grad():
            for start in range(0,len(data),args.batch):
                idx=list(range(start,min(start+args.batch,len(data))))
                x,y,m=batch_examples(data,idx,device); values.append((masked_loss(model,x,y,m).item(),float(m.sum().item())))
        model.train()
        denom=sum(n for _,n in values)
        return sum(loss*n for loss,n in values)/max(1,denom)
    for epoch in range(1,args.epochs+1):
        model.train(); order=list(range(len(train))); random.shuffle(order); losses=[]
        for offset in range(0,len(order),args.batch):
            idx=order[offset:offset+args.batch]; x,y,m=batch_examples(train,idx,device)
            loss=masked_loss(model,x,y,m); opt.zero_grad(set_to_none=True); loss.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(),1.0); opt.step(); losses.append(loss.item())
        vl=evaluate(val); tl=sum(losses)/max(1,len(losses))
        history.append({"epoch":epoch,"train_loss":tl,"validation_loss":vl})
        print(f"epoch={epoch} train_loss={tl:.4f} val_loss={vl:.4f}")
        if math.isfinite(vl) and vl<best-1e-5:
            best=vl; best_state={k:v.detach().cpu().clone() for k,v in model.state_dict().items()}; patience=0
        else:
            patience+=1
            if patience>=8: break
    if best_state is None: raise SystemExit("Nenhum checkpoint válido foi produzido.")
    model.load_state_dict(best_state); test_loss=evaluate(test)
    out=Path(args.out_dir); out.mkdir(parents=True,exist_ok=True)
    torch.save({"state_dict":model.cpu().state_dict(),"config":cfg,"validation_loss":best,
      "initialized_from_pretrained":True,**base_hashes},out/"bach_core.pt")
    tokenizer.save(out/"tokenizer.json")
    digest=hashlib.sha256(Path(args.data).read_bytes()).hexdigest()
    meta={"architecture":"BACHGPT-byte-bpe-chat-v2","base_architecture":"BACHGPT-byte-bpe-decoder-v2",
      "tokenizer_type":tokenizer.format_type,"eos_token_id":tokenizer.eos_token_id,"trained_from_scratch":False,"initialized_from_pretrained":True,
      **base_hashes,"training_objective":"assistant-only next-token loss with explicit EOS target","documents":len(rows),
      "train_conversations":len(train_rows),"validation_conversations":len(val_rows),
      "test_conversations":len(test_rows),"parameters":sum(p.numel() for p in model.parameters()),
      **cfg,"best_validation_loss":best,"test_loss":test_loss,"device":device,
      "dataset_sha256":digest,"history":history,
      "warning":"Fine-tuning herda o pré-treino BACHGPT. Modelo pequeno; qualidade depende de dados humanos diversos e deve ser avaliada antes da ativação."}
    (out/"manifest.json").write_text(json.dumps(meta,ensure_ascii=False,indent=2),encoding="utf-8")
    print(json.dumps({k:meta[k] for k in ("train_conversations","validation_conversations","test_conversations","best_validation_loss","test_loss","parameters","initialized_from_pretrained")},ensure_ascii=False,indent=2))

if __name__=="__main__": main()
