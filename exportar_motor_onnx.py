#!/usr/bin/env python3
"""Exporta BACH para ONNX com KV Cache incremental e valida equivalência numérica."""
import argparse,json
from pathlib import Path
import torch
import onnx
import onnxruntime as ort
from motor_generativo import BACHGPT,CharTokenizer
from tokenizador_bpe import ByteBPETokenizer

class Wrapper(torch.nn.Module):
    def __init__(self,model):
        super().__init__()
        self.model=model
    def forward(self,input_ids,*past):
        caches=[(past[i*2],past[i*2+1]) for i in range(len(self.model.blocks))]
        logits,presents=self.model.forward_cached(input_ids,caches)
        out=[logits]
        for k,v in presents:
            out.extend((k,v))
        return tuple(out)

def verify_export(model,out,cfg):
    """Compara logits e KV cache incremental entre PyTorch e ONNX Runtime."""
    graph=onnx.load(str(out))
    onnx.checker.check_model(graph)
    session=ort.InferenceSession(str(out),providers=["CPUExecutionProvider"])
    layers=int(cfg["layers"])
    heads=int(cfg["heads"])
    head_dim=int(cfg["width"])//heads
    seq=max(1,min(4,int(cfg["context"])-1))
    ids=(torch.arange(seq,dtype=torch.long).remainder(int(cfg["vocab_size"]))).reshape(1,seq)
    feed={"input_ids":ids.numpy()}
    for i in range(layers):
        empty=torch.zeros((1,heads,0,head_dim),dtype=torch.float32).numpy()
        feed[f"past_key_{i}"]=empty
        feed[f"past_value_{i}"]=empty
    names=[item.name for item in session.get_outputs()]
    with torch.inference_mode():
        expected,expected_cache=model.forward_cached(ids)
    actual=session.run(names,feed)
    actual_logits=torch.from_numpy(actual[0])
    if not torch.allclose(actual_logits,expected,atol=1e-4,rtol=1e-4):
        error=float((actual_logits-expected).abs().max().item())
        raise RuntimeError(f"ONNX diverge do PyTorch no prompt inicial (erro máximo {error:.6g}).")
    if seq < int(cfg["context"]):
        next_id=torch.tensor([[seq % int(cfg["vocab_size"])]],dtype=torch.long)
        feed_next={"input_ids":next_id.numpy()}
        for i in range(layers):
            feed_next[f"past_key_{i}"]=actual[1+i*2]
            feed_next[f"past_value_{i}"]=actual[2+i*2]
        with torch.inference_mode():
            expected_next,_=model.forward_cached(next_id,expected_cache)
        actual_next=session.run(names,feed_next)
        next_logits=torch.from_numpy(actual_next[0])
        if not torch.allclose(next_logits,expected_next,atol=1e-4,rtol=1e-4):
            error=float((next_logits-expected_next).abs().max().item())
            raise RuntimeError(f"KV cache ONNX diverge do PyTorch (erro máximo {error:.6g}).")
    return {
        "method":"onnxruntime-vs-pytorch",
        "provider":"CPUExecutionProvider",
        "initial_sequence_length":seq,
        "incremental_kv_cache_checked":seq < int(cfg["context"]),
        "atol":1e-4,
        "rtol":1e-4,
        "status":"passed"
    }

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--checkpoint",default="artifacts/bach-core/bach_core.pt")
    ap.add_argument("--tokenizer",default="artifacts/bach-core/tokenizer.json")
    ap.add_argument("--out",default="artifacts/bach-core/bach_core.onnx")
    a=ap.parse_args()
    ck=torch.load(a.checkpoint,map_location="cpu",weights_only=False)
    c=ck["config"]
    model=BACHGPT(c["vocab_size"],c["context"],c["width"],c["layers"],c["heads"],dropout=0)
    model.load_state_dict(ck["state_dict"],strict=True)
    model.eval()
    wrapper=Wrapper(model).eval()
    hd=c["width"]//c["heads"]
    ids=torch.zeros((1,2),dtype=torch.long)
    past=[]
    ins=["input_ids"]
    outs=["logits"]
    axes={"input_ids":{1:"query_length"},"logits":{1:"query_length"}}
    for i in range(c["layers"]):
        for kind in ("key","value"):
            name=f"past_{kind}_{i}"
            ins.append(name)
            past.append(torch.zeros((1,c["heads"],0,hd)))
            axes[name]={2:"past_sequence_length"}
        for kind in ("key","value"):
            name=f"present_{kind}_{i}"
            outs.append(name)
            axes[name]={2:"total_sequence_length"}
    out=Path(a.out)
    out.parent.mkdir(parents=True,exist_ok=True)
    torch.onnx.export(wrapper,(ids,*past),str(out),input_names=ins,output_names=outs,
        opset_version=17,dynamo=False,do_constant_folding=True,dynamic_axes=axes)
    raw=json.loads(Path(a.tokenizer).read_text())
    tok=ByteBPETokenizer.load(a.tokenizer) if raw.get("type") in ("byte-bpe-v1","byte-bpe-v2") else CharTokenizer.load(a.tokenizer)
    if tok.vocab_size!=c["vocab_size"]:
        raise SystemExit("Tokenizer e checkpoint não combinam.")
    verification=verify_export(model,out,c)
    mp=out.parent/"manifest.json"
    meta=json.loads(mp.read_text()) if mp.exists() else {}
    meta.update({
        "runtime_format":"onnx-kv-cache-v1",
        "onnx_file":out.name,
        "onnx_input":"input_ids",
        "onnx_output":"logits",
        "onnx_opset":17,
        "tokenizer_file":Path(a.tokenizer).name,
        "tokenizer_type":raw.get("type","char-v1"),
        "eos_token_id":getattr(tok,"eos_token_id",None),
        "kv_cache":True,
        "kv_cache_layers":c["layers"],
        "kv_cache_heads":c["heads"],
        "kv_cache_head_dim":hd,
        "export_verified":True,
        "export_verification":verification
    })
    mp.write_text(json.dumps(meta,ensure_ascii=False,indent=2)+"\n")
    print(json.dumps({"status":"verified","onnx":str(out),"bytes":out.stat().st_size,
        "verification":verification},ensure_ascii=False))

if __name__=="__main__":
    main()
