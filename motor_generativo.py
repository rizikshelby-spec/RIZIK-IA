#!/usr/bin/env python3
"""Treinador do BACH Generative Core: Transformer decoder-only treinado do zero.

Uso:
  python -m pip install -r requirements-motor.txt
  python motor_generativo.py --data-dir corpus --out-dir artifacts/bach-core

Cada .txt em corpus/ deve conter texto autorizado para treinamento.
O script separa documentos inteiros em treino, validação e teste independente para reduzir vazamento.
"""
from __future__ import annotations
import argparse, json, math, random, hashlib
from pathlib import Path
from typing import List
import torch
from torch import nn
from torch.nn import functional as F
from tokenizador_bpe import ByteBPETokenizer
from validar_corpus import validate_text_corpus

DEFAULT_MIN_TRAIN_TOKENS_PER_PARAMETER = 20.0
SPECIAL = ["<unk>"]
class CharTokenizer:
    def __init__(self, chars: List[str]):
        self.itos = SPECIAL + sorted(set(chars))
        self.stoi = {c:i for i,c in enumerate(self.itos)}
    @property
    def vocab_size(self): return len(self.itos)
    def encode(self, text): return [self.stoi.get(c,0) for c in text]
    def decode(self, ids): return "".join(self.itos[i] for i in ids if 0 < i < len(self.itos))
    def save(self, path): Path(path).write_text(json.dumps({"type":"char-v1","itos":self.itos},ensure_ascii=False),encoding="utf-8")
    @classmethod
    def load(cls,path):
        obj=json.loads(Path(path).read_text(encoding="utf-8"))
        t=cls([]);t.itos=obj["itos"];t.stoi={c:i for i,c in enumerate(t.itos)};return t

class CausalBlock(nn.Module):
    def __init__(self, width, heads, dropout):
        super().__init__()
        self.heads=heads; self.head_dim=width//heads
        self.ln1=nn.LayerNorm(width); self.qkv=nn.Linear(width,3*width); self.proj=nn.Linear(width,width)
        self.ln2=nn.LayerNorm(width); self.ff=nn.Sequential(nn.Linear(width,4*width),nn.GELU(),nn.Linear(4*width,width),nn.Dropout(dropout))
        self.drop=nn.Dropout(dropout)
    def _attention(self,x,past_key=None,past_value=None):
        b,t,c=x.shape
        q,k,v=self.qkv(self.ln1(x)).chunk(3,dim=-1)
        def split(z): return z.view(b,t,self.heads,self.head_dim).transpose(1,2)
        qh,kh,vh=split(q),split(k),split(v)
        past_len=0 if past_key is None else past_key.shape[2]
        if past_key is not None:
            kh=torch.cat((past_key,kh),dim=2); vh=torch.cat((past_value,vh),dim=2)
        qp=torch.arange(t,device=x.device)+past_len
        kp=torch.arange(kh.shape[2],device=x.device)
        causal=kp[None,:] <= qp[:,None]
        scores=(qh @ kh.transpose(-2,-1)) * (self.head_dim ** -0.5)
        scores=scores.masked_fill(~causal[None,None,:,:],torch.finfo(scores.dtype).min)
        weights=F.softmax(scores,dim=-1)
        a=(weights @ vh).transpose(1,2).contiguous().view(b,t,c)
        return a,kh,vh
    def forward(self,x):
        a,_,_=self._attention(x)
        x=x+self.drop(self.proj(a))
        return x+self.ff(self.ln2(x))
    def forward_cached(self,x,past_key=None,past_value=None):
        a,key,value=self._attention(x,past_key,past_value)
        x=x+self.proj(a)
        return x+self.ff(self.ln2(x)),key,value

class BACHGPT(nn.Module):
    def __init__(self,vocab_size,context=256,width=128,layers=4,heads=4,dropout=0.1):
        super().__init__()
        if width%heads: raise ValueError("width precisa ser divisível por heads")
        self.context=context
        self.token=nn.Embedding(vocab_size,width)
        self.position=nn.Embedding(context,width)
        self.blocks=nn.Sequential(*[CausalBlock(width,heads,dropout) for _ in range(layers)])
        self.norm=nn.LayerNorm(width)
        self.head=nn.Linear(width,vocab_size,bias=False)
        self.head.weight=self.token.weight
        self.apply(self._init)
    @staticmethod
    def _init(m):
        if isinstance(m,nn.Linear): nn.init.normal_(m.weight,mean=0.0,std=0.02); nn.init.zeros_(m.bias) if m.bias is not None else None
        if isinstance(m,nn.Embedding): nn.init.normal_(m.weight,mean=0.0,std=0.02)
    def forward(self,idx,targets=None):
        b,t=idx.shape
        if t>self.context: idx=idx[:,-self.context:]; t=idx.shape[1]
        pos=torch.arange(t,device=idx.device)
        x=self.token(idx)+self.position(pos)[None,:,:]
        logits=self.head(self.norm(self.blocks(x)))
        loss=F.cross_entropy(logits.reshape(-1,logits.size(-1)),targets[:,-t:].reshape(-1)) if targets is not None else None
        return logits,loss
    def forward_cached(self,idx,past_key_values=None):
        _,t=idx.shape
        past_key_values=past_key_values or [None]*len(self.blocks)
        past_len=0 if past_key_values[0] is None else past_key_values[0][0].shape[2]
        if past_len+t>self.context: raise ValueError("KV Cache excede o contexto máximo.")
        pos=torch.arange(past_len,past_len+t,device=idx.device)
        x=self.token(idx)+self.position(pos)[None,:,:]
        presents=[]
        for block,past in zip(self.blocks,past_key_values):
            pk,pv=(None,None) if past is None else past
            x,key,value=block.forward_cached(x,pk,pv); presents.append((key,value))
        return self.head(self.norm(x)),presents
    @torch.no_grad()
    def generate(
        self,
        idx,
        max_new_tokens=300,
        temperature=0.8,
        top_k=40,
        eos_token_id=None,
        repetition_penalty=1.12,
        repetition_window=64,
    ):
        """Gera tokens com KV Cache e amostragem alinhada ao runtime JavaScript.

        A penalidade considera somente tokens já gerados nesta resposta, não o
        prompt. Isso mantém o comportamento igual ao bach_runtime.js.
        """
        self.eval()
        if idx.ndim != 2 or idx.shape[0] < 1 or idx.shape[1] < 1:
            raise ValueError("idx precisa ter formato [batch, sequência] não vazia.")
        if isinstance(max_new_tokens, bool) or int(max_new_tokens) != max_new_tokens or max_new_tokens < 0:
            raise ValueError("max_new_tokens precisa ser um inteiro não negativo.")

        try:
            temperature = float(temperature)
        except (TypeError, ValueError):
            temperature = 0.8
        if not math.isfinite(temperature) or temperature == 0:
            temperature = 0.8
        temperature = max(temperature, 0.05)

        try:
            top_k = int(top_k)
        except (TypeError, ValueError):
            top_k = 40
        if top_k <= 0:
            top_k = 40
        top_k = max(1, min(top_k, self.head.out_features))

        try:
            repetition_penalty = float(repetition_penalty)
        except (TypeError, ValueError):
            repetition_penalty = 1.12
        if not math.isfinite(repetition_penalty):
            repetition_penalty = 1.12
        repetition_penalty = max(1.0, min(2.0, repetition_penalty))

        try:
            repetition_window = int(float(repetition_window))
        except (TypeError, ValueError):
            repetition_window = 64
        if repetition_window <= 0:
            repetition_window = 64
        repetition_window = max(8, min(256, repetition_window))

        idx = idx[:, -self.context:]
        prompt_length = idx.shape[1]
        if max_new_tokens == 0:
            return idx

        logits, cache = self.forward_cached(idx)
        for step in range(int(max_new_tokens)):
            next_logits = logits[:, -1, :] / temperature

            # Mesma regra do runtime JavaScript: penaliza apenas IDs já
            # produzidos nesta resposta, dentro da janela recente.
            if repetition_penalty > 1.0 and idx.shape[1] > prompt_length:
                history = idx[:, prompt_length:][:, -repetition_window:]
                next_logits = next_logits.clone()
                for batch_index in range(idx.shape[0]):
                    seen = torch.unique(history[batch_index])
                    if seen.numel() == 0:
                        continue
                    previous_scores = next_logits[batch_index, seen]
                    next_logits[batch_index, seen] = torch.where(
                        previous_scores < 0,
                        previous_scores * repetition_penalty,
                        previous_scores / repetition_penalty,
                    )

            if top_k < next_logits.size(-1):
                vals, inds = torch.topk(next_logits, top_k)
                filtered = torch.full_like(next_logits, float("-inf"))
                filtered.scatter_(1, inds, vals)
                next_logits = filtered

            probs = F.softmax(next_logits, dim=-1)
            if not torch.isfinite(probs).all() or torch.any(probs.sum(dim=-1) <= 0):
                raise RuntimeError("Distribuição de amostragem inválida durante a geração.")
            nxt = torch.multinomial(probs, 1)
            idx = torch.cat((idx, nxt), dim=1)

            if eos_token_id is not None and bool(torch.all(nxt.eq(int(eos_token_id)))):
                break
            if step + 1 < max_new_tokens:
                cached_length = cache[0][0].shape[2]
                if cached_length >= self.context:
                    # O embedding posicional é relativo à janela: ao deslizá-la,
                    # reconstruímos o cache com os últimos tokens do contexto.
                    logits, cache = self.forward_cached(idx[:, -self.context:])
                else:
                    logits, cache = self.forward_cached(nxt, cache)
        return idx


def load_docs(folder):
    files=sorted(Path(folder).rglob("*.txt"))
    docs=[]
    for p in files:
        text=p.read_text(encoding="utf-8",errors="replace").strip()
        if len(text)>=500: docs.append((str(p),text))
    if len(docs)<3: raise SystemExit("Inclua ao menos 3 arquivos .txt com 500 caracteres ou mais em corpus/ (treino/validação/teste por documento).")
    return docs

def split_documents(docs, split_assignments=None):
    """Separa obras inteiras; respeita atribuições explícitas e verificadas do manifesto."""
    docs=list(docs)
    if len(docs)<3:
        raise ValueError("São necessários pelo menos 3 documentos para treino, validação e teste separados.")
    if split_assignments is not None:
        if not isinstance(split_assignments,dict):
            raise ValueError("Atribuições explícitas de split precisam ser um mapa caminho -> split.")
        keys=[path for path,_ in docs]
        if len(set(keys))!=len(keys) or set(keys)!=set(split_assignments):
            raise ValueError("Manifesto de splits não corresponde exatamente aos documentos carregados.")
        invalid={value for value in split_assignments.values() if value not in {"train","validation","test"}}
        if invalid:
            raise ValueError(f"Manifesto contém divisões inválidas: {sorted(invalid)}")
        partitions={
            name:[item for item in docs if split_assignments[item[0]]==name]
            for name in ("train","validation","test")
        }
        if len(partitions["train"])<3 or not partitions["validation"] or not partitions["test"]:
            raise ValueError("Split explícito exige ao menos 3 obras no treino e uma obra em validação e teste.")
        flattened=[item[0] for name in ("train","validation","test") for item in partitions[name]]
        if len(flattened)!=len(keys) or set(flattened)!=set(keys):
            raise AssertionError("Atribuição explícita perdeu ou duplicou uma obra.")
        return partitions["train"],partitions["validation"],partitions["test"]

    n_val=max(1,round(len(docs)*0.15))
    n_test=max(1,round(len(docs)*0.15))
    n_train=len(docs)-n_val-n_test
    if n_train<1:
        raise ValueError("Corpus insuficiente para separar treino, validação e teste.")
    return docs[:n_train],docs[n_train:n_train+n_val],docs[n_train+n_val:]


def batches(data,batch,context,device):
    if len(data)<=context+1:
        raise ValueError("Sequência de dados menor que o contexto do modelo.")
    ix=torch.randint(0,len(data)-context-1,(batch,))
    x=torch.stack([data[i:i+context] for i in ix]).to(device)
    y=torch.stack([data[i+1:i+context+1] for i in ix]).to(device)
    return x,y

def evaluation_starts(data_length,context,max_batches=64):
    """Janelas fixas e espaçadas: avaliação reproduzível, sem amostragem aleatória."""
    if context<1 or data_length<=context+1:
        raise ValueError("Sequência de avaliação menor que o contexto do modelo.")
    if max_batches<1:
        raise ValueError("max_batches precisa ser positivo.")
    starts=list(range(0,data_length-context-1,context))
    if len(starts)<=max_batches:
        return starts
    if max_batches==1:
        return [starts[len(starts)//2]]
    indices=[round(i*(len(starts)-1)/(max_batches-1)) for i in range(max_batches)]
    return [starts[i] for i in indices]


@torch.no_grad()
def evaluate_model(model,data,context,device,max_batches=64):
    """Calcula loss em janelas fixas de toda a sequência, preservando o modo anterior."""
    starts=evaluation_starts(len(data),context,max_batches)
    was_training=model.training
    model.eval()
    total_loss=0.0
    total_tokens=0
    for start in starts:
        x=data[start:start+context].unsqueeze(0).to(device)
        y=data[start+1:start+context+1].unsqueeze(0).to(device)
        _,loss=model(x,y)
        if not torch.isfinite(loss):
            raise ValueError("Loss não finita durante avaliação.")
        total_loss+=float(loss.item())*context
        total_tokens+=context
    model.train(was_training)
    return total_loss/max(1,total_tokens)


def evaluate_train_validation(model, train_data, validation_data, context, device, max_batches=64):
    """Mede treino e validação com a mesma métrica determinística e janelas fixas."""
    train_loss = evaluate_model(model, train_data, context, device, max_batches=max_batches)
    validation_loss = evaluate_model(model, validation_data, context, device, max_batches=max_batches)
    return {
        "train_loss": float(train_loss),
        "validation_loss": float(validation_loss),
        "evaluation_batches": int(max_batches),
        "evaluation_method": "deterministic_fixed_windows_same_method"
    }


def validation_improved(candidate_loss, baseline_loss, min_delta=1e-4):
    """Só aceita checkpoint quando a validação melhora sobre o estado inicial."""
    values=(candidate_loss,baseline_loss,min_delta)
    if any(isinstance(value,bool) or not isinstance(value,(int,float)) for value in values):
        return False
    if not all(math.isfinite(float(value)) for value in values) or min_delta<0:
        return False
    return float(candidate_loss)<float(baseline_loss)-float(min_delta)


def evaluate_pretraining_splits(model, train_data, validation_data, test_data, context, device, max_batches=64):
    """Avalia os três splits com a mesma métrica determinística após selecionar o checkpoint."""
    return {
        "train_loss": float(evaluate_model(model, train_data, context, device, max_batches=max_batches)),
        "validation_loss": float(evaluate_model(model, validation_data, context, device, max_batches=max_batches)),
        "test_loss": float(evaluate_model(model, test_data, context, device, max_batches=max_batches)),
        "evaluation_method": "deterministic_fixed_windows_same_method",
        "evaluation_batches": int(max_batches),
    }


def summarize_training_data(train_tokens,validation_tokens,test_tokens,parameters,
                            optimizer_steps,batch_size,context,reference_tokens_per_parameter=20.0):
    """Mede tokens únicos do corpus e exposição nominal durante a otimização.

    A referência de 20 tokens/parâmetro é apenas uma heurística de escala,
    não um gate de aprovação nem uma meta universal para modelos pequenos.
    """
    values=(train_tokens,validation_tokens,test_tokens,parameters,optimizer_steps,batch_size,context)
    if any(isinstance(value,bool) or int(value)!=value for value in values):
        raise ValueError("Contagens de tokens, parâmetros, passos, batch e contexto devem ser inteiros.")
    if min(values)<0 or parameters<1 or batch_size<1 or context<1:
        raise ValueError("Contagens não podem ser negativas; parâmetros, batch e contexto devem ser positivos.")
    reference=float(reference_tokens_per_parameter)
    if not math.isfinite(reference) or reference<=0:
        raise ValueError("A referência tokens/parâmetro deve ser finita e positiva.")
    exposures=int(optimizer_steps)*int(batch_size)*int(context)
    return {
        "train_tokens":int(train_tokens),
        "validation_tokens":int(validation_tokens),
        "test_tokens":int(test_tokens),
        "train_tokens_per_parameter":round(int(train_tokens)/int(parameters),6),
        "reference_tokens_per_parameter":reference,
        "reference_train_tokens":int(math.ceil(int(parameters)*reference)),
        "train_corpus_fraction_of_reference":round(int(train_tokens)/max(1,math.ceil(int(parameters)*reference)),6),
        "reference_is_diagnostic_only":True,
        "training_optimizer_steps":int(optimizer_steps),
        "training_batch_size":int(batch_size),
        "training_context":int(context),
        "nominal_training_token_exposures":exposures,
        "nominal_exposures_per_parameter":round(exposures/int(parameters),6),
        "scaling_note":"A referência Chinchilla é orientativa, derivada de estudos em modelos muito maiores; não é critério de aprovação para este modelo."
    }


def enforce_minimum_training_scale(train_tokens, parameters, minimum_ratio):
    """Bloqueia início do otimizador quando a escala configurada não foi atingida.

    O limite é definido pelo workflow chamador. Zero desativa o bloqueio.
    Não é uma regra universal de Chinchilla nem certifica qualidade linguística.
    """
    values = (train_tokens, parameters)
    if any(isinstance(value, bool) or int(value) != value for value in values):
        raise ValueError("Tokens e parâmetros precisam ser inteiros.")
    if train_tokens < 0 or parameters < 1:
        raise ValueError("Tokens não podem ser negativos e parâmetros precisam ser positivos.")
    minimum = float(minimum_ratio)
    if not math.isfinite(minimum) or minimum < 0:
        raise ValueError("O limite tokens/parâmetro precisa ser finito e não negativo.")
    actual = int(train_tokens) / int(parameters)
    required = int(math.ceil(int(parameters) * minimum))
    passed = minimum == 0 or actual >= minimum
    if not passed:
        raise ValueError(
            "PRÉ-TREINO BLOQUEADO ANTES DO OTIMIZADOR: "
            f"{int(train_tokens):,} tokens BPE de treino / {int(parameters):,} parâmetros "
            f"= {actual:.6f} tokens/parâmetro; limite configurado {minimum:g}. "
            f"São necessários pelo menos {required:,} tokens no corpus aprovado. "
            "Amplie os dados autorizados; não aumente apenas os passos."
        )
    return {
        "train_tokens_per_parameter": round(actual, 6),
        "minimum_train_tokens_per_parameter": minimum,
        "minimum_train_scale_gate_passed": True,
        "minimum_train_tokens_required": required,
    }



def execute_strict_pretraining_preflight(
    data_dir,
    splits,
    tokenizer,
    *,
    parameter_count,
    min_tokens_per_parameter=20.0,
    report_path=None,
):
    """Build the exact per-document BPE budget and audit it before optimizer creation."""
    import hashlib
    import json
    from pathlib import Path
    from scripts.preflight_strict_pretraining import (
        audit_preflight,
        audit_source_rights_before_tokenizer,
    )

    data_root = Path(data_dir)
    manifest_path = data_root / "fontes.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    early_rights = audit_source_rights_before_tokenizer(data_root, manifest_path)
    if early_rights["status"] != "passed":
        early_rights["summary"] = {"documents": early_rights.get("documents_checked", 0)}
        if report_path is not None:
            report_path = Path(report_path)
            report_path.parent.mkdir(parents=True, exist_ok=True)
            report_path.write_text(
                json.dumps(early_rights, ensure_ascii=False, indent=2) + "\n",
                encoding="utf-8",
            )
        return early_rights
    split_by_absolute_path = {}
    for split_name, items in splits.items():
        for path, _text in items:
            split_by_absolute_path[str(Path(path).resolve())] = split_name

    token_documents = []
    totals = {"train": 0, "validation": 0, "test": 0}
    for document in manifest.get("documents", []):
        relative_path = str(document.get("path", ""))
        file_path = data_root / relative_path
        if not file_path.is_file():
            raise ValueError(f"Documento do manifesto ausente: {relative_path}")
        split_name = split_by_absolute_path.get(str(file_path.resolve()))
        if split_name != document.get("split"):
            raise ValueError(f"Split carregado diverge do manifesto: {relative_path}")
        # Match load_docs() exactly: the model receives stripped document text.
        text = file_path.read_text(encoding="utf-8", errors="replace").strip()
        token_count = len(tokenizer.encode(text, add_eos=True))
        totals[split_name] += token_count
        token_documents.append({
            "path": relative_path,
            "sha256": str(document.get("sha256", "")),
            "act_split": split_name,
            "tokens_including_eos": token_count,
        })

    token_budget = {
        "schema_version": 1,
        "source_manifest_sha256": hashlib.sha256(manifest_path.read_bytes()).hexdigest(),
        "source_validation": {
            "documents": len(manifest.get("documents", [])),
            "sources": len(manifest.get("sources", [])),
        },
        "tokenizer": {
            "type": "byte-bpe-v2",
            "vocab_size": int(tokenizer.vocab_size),
            "eos_token_id": int(tokenizer.eos_token_id),
        },
        "parameter_count_reference": int(parameter_count),
        "splits": {
            name: {"tokens_including_eos": int(count)}
            for name, count in totals.items()
        },
        "documents": token_documents,
    }
    if report_path is None:
        token_budget_path = data_root / "preflight-token-budget.json"
    else:
        report_path = Path(report_path)
        report_path.parent.mkdir(parents=True, exist_ok=True)
        token_budget_path = report_path.with_name("preflight-token-budget.json")
    token_budget_path.write_text(
        json.dumps(token_budget, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    report = audit_preflight(
        data_root,
        manifest_path,
        token_budget_path,
        min_tokens_per_parameter=min_tokens_per_parameter,
    )
    report["manifest_sha256"] = token_budget["source_manifest_sha256"]
    report["token_budget_sha256"] = hashlib.sha256(
        token_budget_path.read_bytes()
    ).hexdigest()
    train_genres = sorted({
        str(row.get("genre", "")).strip()
        for row in manifest.get("documents", [])
        if isinstance(row, dict)
        and row.get("split") == "train"
        and row.get("content_family") == "literature"
        and str(row.get("genre", "")).strip()
    })
    report["summary"]["train_literary_genres"] = train_genres
    report["summary"]["train_literary_genre_count"] = len(train_genres)
    if report_path is not None:
        report_path.write_text(
            json.dumps(report, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )
    return report


def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--data-dir",default="corpus");ap.add_argument("--out-dir",default="artifacts/bach-core")
    ap.add_argument("--steps",type=int,default=3000);ap.add_argument("--batch",type=int,default=32)
    ap.add_argument("--context",type=int,default=220);ap.add_argument("--vocab-size",type=int,default=2048);ap.add_argument("--width",type=int,default=192)
    ap.add_argument("--layers",type=int,default=4);ap.add_argument("--heads",type=int,default=6)
    ap.add_argument("--lr",type=float,default=3e-4);ap.add_argument("--seed",type=int,default=20261213)
    ap.add_argument("--eval-interval",type=int,default=100)
    ap.add_argument("--eval-batches",type=int,default=64)
    ap.add_argument("--min-train-tokens-per-parameter",type=float,default=DEFAULT_MIN_TRAIN_TOKENS_PER_PARAMETER,
                    help="O preflight estrito impõe piso imutável de 20 tokens por parâmetro; valores menores são rejeitados, inclusive em workflows.")
    args=ap.parse_args()
    if args.eval_interval < 1 or args.eval_batches < 1:
        raise SystemExit("eval-interval e eval-batches precisam ser positivos.")
    random.seed(args.seed);torch.manual_seed(args.seed)
    data_root=Path(args.data_dir)
    out=Path(args.out_dir)
    out.mkdir(parents=True,exist_ok=True)
    if (out/"bach_core.pt").exists():
        raise SystemExit("Saída já contém bach_core.pt; use um diretório novo para não confundir checkpoint antigo com candidato desta execução.")
    from scripts.preflight_strict_pretraining import audit_source_rights_before_tokenizer
    source_manifest_path=data_root/"fontes.json"
    source_rights_report=audit_source_rights_before_tokenizer(data_root,source_manifest_path)
    source_rights_report_path=out/"preflight-source-rights.json"
    if source_rights_report_path.exists():
        raise SystemExit(
            "Saída já contém preflight-source-rights.json; escolha um diretório novo para preservar artefatos."
        )
    source_rights_report_path.write_text(
        json.dumps(source_rights_report,ensure_ascii=False,indent=2)+"\n",
        encoding="utf-8"
    )
    print(
        "PRE-FLIGHT DE DIREITOS ANTES DO TOKENIZER:\n"
        + json.dumps(source_rights_report,ensure_ascii=False,indent=2),
        flush=True,
    )
    if source_rights_report["status"]!="passed":
        raise SystemExit(
            "PRÉ-TREINO BLOQUEADO ANTES DO TOKENIZER: "
            + f"{len(source_rights_report['blockers'])} pendência(s) de direitos, autoria, diversidade ou hash."
        )
    validate_text_corpus(args.data_dir,source_manifest_path)
    docs=load_docs(args.data_dir);random.shuffle(docs)
    source_manifest=json.loads((data_root/"fontes.json").read_text(encoding="utf-8"))
    manifest_docs=source_manifest.get("documents",[])
    has_explicit_splits=[isinstance(row,dict) and "split" in row for row in manifest_docs]
    if any(has_explicit_splits) and not all(has_explicit_splits):
        raise SystemExit("Manifesto precisa declarar split para todos os documentos ou para nenhum.")
    split_assignments=None
    if manifest_docs and all(has_explicit_splits):
        split_assignments={str(data_root/row["path"]):row["split"] for row in manifest_docs}
    try: train_docs,val_docs,test_docs=split_documents(docs,split_assignments)
    except ValueError as e: raise SystemExit(str(e))
    try:
        from scripts.preflight_strict_pretraining import audit_loaded_source_readiness
        loaded_readiness = audit_loaded_source_readiness(
            data_root,
            {"train": train_docs, "validation": val_docs, "test": test_docs},
        )
    except (OSError, ValueError, KeyError) as exc:
        raise SystemExit(f"PRÉ-TREINO BLOQUEADO ANTES DO TOKENIZER: auditoria do conteúdo carregado inválida: {exc}") from exc
    loaded_readiness_path = out / "preflight-loaded-source-readiness.json"
    if loaded_readiness_path.exists():
        raise SystemExit(
            "Saída já contém preflight-loaded-source-readiness.json; escolha um diretório novo para preservar artefatos."
        )
    loaded_readiness_path.write_text(
        json.dumps(loaded_readiness, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(
        "PRE-FLIGHT DO CONTEÚDO CARREGADO ANTES DO TOKENIZER:\n"
        + json.dumps(loaded_readiness, ensure_ascii=False, indent=2),
        flush=True,
    )
    if loaded_readiness["status"] != "passed":
        raise SystemExit(
            "PRÉ-TREINO BLOQUEADO ANTES DO TOKENIZER: "
            + f"{len(loaded_readiness['blockers'])} pendência(s) no conteúdo efetivamente carregado."
        )
    train_text="\n\n".join(t for _,t in train_docs)
    val_text="\n\n".join(t for _,t in val_docs)
    test_text="\n\n".join(t for _,t in test_docs)
    # O BPE aprende merges somente no conjunto de treino; validação/teste não vazam para o vocabulário.
    tok=ByteBPETokenizer.train([train_text],vocab_size=args.vocab_size)
    def encode_documents(selected):
        ids=[]
        for _,document in selected:
            ids.extend(tok.encode(document,add_eos=True))
        return torch.tensor(ids,dtype=torch.long)
    train=encode_documents(train_docs)
    val=encode_documents(val_docs)
    test=encode_documents(test_docs)
    if len(train)<args.context*4 or len(val)<args.context*2 or len(test)<args.context*2:
        raise SystemExit("Corpus insuficiente: treino precisa de 4x contexto e validação/teste de 2x contexto.")
    device="cuda" if torch.cuda.is_available() else "cpu"
    model=BACHGPT(tok.vocab_size,args.context,args.width,args.layers,args.heads).to(device)
    parameter_count=sum(p.numel() for p in model.parameters())
    strict_preflight_path=out/"preflight-strict-pretraining.json"
    strict_preflight=execute_strict_pretraining_preflight(
        data_root,
        {"train":train_docs,"validation":val_docs,"test":test_docs},
        tok,
        parameter_count=parameter_count,
        min_tokens_per_parameter=args.min_train_tokens_per_parameter,
        report_path=strict_preflight_path,
    )
    print(
        "PRE-FLIGHT ESTRITO ANTES DO OTIMIZADOR:\n"
        + json.dumps(strict_preflight,ensure_ascii=False,indent=2),
        flush=True,
    )
    if strict_preflight["status"]!="passed":
        raise SystemExit(
            "PRÉ-TREINO BLOQUEADO ANTES DO OTIMIZADOR: "
            + f"{len(strict_preflight['blockers'])} pendência(s) no corpus, direitos, autoria, diversidade ou escala BPE."
        )
    try:
        scale_gate=enforce_minimum_training_scale(
            len(train),parameter_count,args.min_train_tokens_per_parameter
        )
    except ValueError as exc:
        raise SystemExit(str(exc)) from exc
    minimum_ratio=scale_gate["minimum_train_tokens_per_parameter"]
    patience=0;max_patience=8;min_delta=1e-4
    loss_curve=[]
    train_bytes=max(1,sum(len(document.encode("utf-8")) for _,document in train_docs))
    validation_bytes=max(1,sum(len(document.encode("utf-8")) for _,document in val_docs))
    test_bytes=max(1,sum(len(document.encode("utf-8")) for _,document in test_docs))
    baseline=evaluate_train_validation(
        model,train,val,args.context,device,max_batches=args.eval_batches
    )
    baseline["train_bits_per_byte"]=baseline["train_loss"]*len(train)/train_bytes/math.log(2)
    baseline["validation_bits_per_byte"]=baseline["validation_loss"]*len(val)/validation_bytes/math.log(2)
    loss_curve.append({"step":0,**baseline,"last_minibatch_loss":None})
    best=float(baseline["validation_loss"])
    if not math.isfinite(best):
        raise SystemExit("Validação inicial não finita; pré-treinamento bloqueado.")
    opt=torch.optim.AdamW(model.parameters(),lr=args.lr,weight_decay=0.1)
    print(
        f"step=0 train_loss={baseline['train_loss']:.4f} "
        f"val_loss={baseline['validation_loss']:.4f} (baseline)",
        flush=True
    )
    optimizer_steps=0
    for step in range(1,args.steps+1):
        optimizer_steps=step
        x,y=batches(train,args.batch,args.context,device)
        _,loss=model(x,y);opt.zero_grad(set_to_none=True);loss.backward()
        torch.nn.utils.clip_grad_norm_(model.parameters(),1.0);opt.step()
        if step%args.eval_interval==0 or step==args.steps:
            metrics=evaluate_train_validation(
                model,train,val,args.context,device,max_batches=args.eval_batches
            )
            train_loss=metrics["train_loss"]
            vl=metrics["validation_loss"]
            metrics["train_bits_per_byte"]=train_loss*len(train)/train_bytes/math.log(2)
            metrics["validation_bits_per_byte"]=vl*len(val)/validation_bytes/math.log(2)
            point={
                "step":step,**metrics,
                "last_minibatch_loss":float(loss.detach().item())
            }
            loss_curve.append(point)
            print(
                f"step={step} train_loss={train_loss:.4f} "
                f"val_loss={vl:.4f} last_minibatch_loss={point['last_minibatch_loss']:.4f}",
                flush=True
            )
            if validation_improved(vl,best,min_delta):
                best=vl;patience=0
                torch.save({"state_dict":{k:v.detach().cpu().clone() for k,v in model.state_dict().items()},"config":{"vocab_size":tok.vocab_size,"context":args.context,"width":args.width,"layers":args.layers,"heads":args.heads},"validation_loss":best,"tokenizer_type":tok.format_type,"eos_token_id":tok.eos_token_id},out/"bach_core.pt")
            else:
                patience+=1
                if patience>=max_patience:
                    print(f"Early stopping: validação não melhorou por {max_patience} avaliações.")
                    break
    curve_payload={
        "schema_version":1,
        "metric":"mean next-token cross-entropy",
        "train_and_validation_method":"same deterministic fixed-window evaluation",
        "max_batches_per_split":args.eval_batches,
        "points":loss_curve
    }
    (out/"loss_curve.json").write_text(
        json.dumps(curve_payload,ensure_ascii=False,indent=2)+"\n",encoding="utf-8"
    )
    if not (out/"bach_core.pt").is_file():
        raise SystemExit("Nenhum checkpoint válido foi produzido.")
    best_ckpt=torch.load(out/"bach_core.pt",map_location=device)
    model.load_state_dict(best_ckpt["state_dict"],strict=True)
    final_metrics=evaluate_pretraining_splits(
        model,train,val,test,args.context,device,max_batches=args.eval_batches
    )
    best_train_loss=final_metrics["train_loss"]
    best_validation_loss=final_metrics["validation_loss"]
    test_loss=final_metrics["test_loss"]
    tok.save(out/"tokenizer.json")
    parameter_count=sum(p.numel() for p in model.parameters())
    data_metrics=summarize_training_data(
        len(train),len(val),len(test),parameter_count,optimizer_steps,
        args.batch,args.context
    )
    data_metrics.update(scale_gate)
    tokenizer_probe_terms=[
        "ação","coração","inteligência","português","brasileiro",
        "conhecimento","aprendizado","não","está","crianças",
        "programação","computador","experiência","história","informação"
    ]
    tokenizer_probe=[
        {
            "text":term,
            "token_count":len(tok.encode(term)),
            "utf8_bytes":len(term.encode("utf-8")),
            "round_trip_ok":tok.decode(tok.encode(term))==term
        }
        for term in tokenizer_probe_terms
    ]
    meta={"architecture":"BACHGPT-byte-bpe-decoder-v2","tokenizer_type":"byte-bpe-v2","eos_token_id":tok.eos_token_id,"trained_from_scratch":True,"parameters":parameter_count,"documents":len(docs),"train_documents":len(train_docs),"validation_documents":len(val_docs),"test_documents":len(test_docs),"train_bytes":len(train_text.encode("utf-8")),"validation_bytes":len(val_text.encode("utf-8")),"test_bytes":len(test_text.encode("utf-8")),"vocab_size":tok.vocab_size,"context":args.context,"width":args.width,"layers":args.layers,"heads":args.heads,"best_validation_loss":best,"test_loss":test_loss,"device":device,"training_steps_requested":args.steps,"training_steps_completed":optimizer_steps,"best_train_loss":best_train_loss,"best_validation_loss_same_window_eval":best_validation_loss,"train_bits_per_byte":best_train_loss*len(train)/train_bytes/math.log(2),"validation_bits_per_byte":best_validation_loss*len(val)/validation_bytes/math.log(2),"test_bits_per_byte":test_loss*len(test)/test_bytes/math.log(2),"encoded_train_bytes":train_bytes,"encoded_validation_bytes":validation_bytes,"encoded_test_bytes":test_bytes,"train_tokens_per_byte":len(train)/train_bytes,"validation_tokens_per_byte":len(val)/validation_bytes,"train_bytes_per_token":train_bytes/len(train),"validation_bytes_per_token":validation_bytes/len(val),"tokenizer_probe_ptbr":tokenizer_probe,"evaluation_interval":args.eval_interval,"evaluation_batches_per_split":args.eval_batches,"loss_curve_file":"loss_curve.json","loss_curve_points":loss_curve,"train_loss_metric":"deterministic_fixed_window_mean_cross_entropy","validation_loss_metric":"deterministic_fixed_window_mean_cross_entropy",**data_metrics,"corpus_sha256":hashlib.sha256((train_text+"\n"+val_text+"\n"+test_text).encode()).hexdigest(),"split_assignment_method":"approved_source_manifest" if split_assignments is not None else "document_order_85_15_15","split_manifest_sha256":hashlib.sha256((data_root/"fontes.json").read_bytes()).hexdigest(),"source_rights_preflight_sha256":hashlib.sha256(source_rights_report_path.read_bytes()).hexdigest(),"strict_preflight_sha256":hashlib.sha256(strict_preflight_path.read_bytes()).hexdigest(),"token_budget_sha256":hashlib.sha256(strict_preflight_path.with_name("preflight-token-budget.json").read_bytes()).hexdigest(),"train_document_paths":[path for path,_ in train_docs],"validation_document_paths":[path for path,_ in val_docs],"test_document_paths":[path for path,_ in test_docs]}
    (out/"manifest.json").write_text(json.dumps(meta,ensure_ascii=False,indent=2),encoding="utf-8")
    print(json.dumps(meta,ensure_ascii=False,indent=2))
if __name__=="__main__": main()
