#!/usr/bin/env python3
"""Exporta BACH para ONNX com KV Cache incremental."""
import argparse,json
from pathlib import Path
import torch
from motor_generativo import BACHGPT,CharTokenizer
from tokenizador_bpe import ByteBPETokenizer
class Wrapper(torch.nn.Module):
    def __init__(self,model): super().__init__(); self.model=model
    def forward(self,input_ids,*past):
        caches=[(past[i*2],past[i*2+1]) for i in range(len(self.model.blocks))]
        logits,presents=self.model.forward_cached(input_ids,caches)
        out=[logits]
        for k,v in presents: out.extend((k,v))
        return tuple(out)
def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--checkpoint",default="artifacts/bach-core/bach_core.pt")
    ap.add_argument("--tokenizer",default="artifacts/bach-core/tokenizer.json")
    ap.add_argument("--out",default="artifacts/bach-core/bach_core.onnx")
    a=ap.parse_args(); ck=torch.load(a.checkpoint,map_location="cpu",weights_only=False); c=ck["config"]
    model=BACHGPT(c["vocab_size"],c["context"],c["width"],c["layers"],c["heads"],dropout=0)
    model.load_state_dict(ck["state_dict"],strict=True); model.eval(); wrapper=Wrapper(model).eval()
    hd=c["width"]//c["heads"]; ids=torch.zeros((1,2),dtype=torch.long); past=[]
    ins=["input_ids"]; outs=["logits"]; axes={"input_ids":{1:"query_length"},"logits":{1:"query_length"}}
    for i in range(c["layers"]):
        for kind in ("key","value"):
            name=f"past_{kind}_{i}"; ins.append(name); past.append(torch.zeros((1,c["heads"],0,hd))); axes[name]={2:"past_sequence_length"}
        for kind in ("key","value"):
            name=f"present_{kind}_{i}"; outs.append(name); axes[name]={2:"total_sequence_length"}
    out=Path(a.out); out.parent.mkdir(parents=True,exist_ok=True)
    torch.onnx.export(wrapper,(ids,*past),str(out),input_names=ins,output_names=outs,opset_version=17,dynamo=False,do_constant_folding=True,dynamic_axes=axes)
    raw=json.loads(Path(a.tokenizer).read_text()); tok=ByteBPETokenizer.load(a.tokenizer) if raw.get("type")=="byte-bpe-v1" else CharTokenizer.load(a.tokenizer)
    if tok.vocab_size!=c["vocab_size"]: raise SystemExit("Tokenizer e checkpoint não combinam.")
    mp=out.parent/"manifest.json"; meta=json.loads(mp.read_text()) if mp.exists() else {}
    meta.update({"runtime_format":"onnx-kv-cache-v1","onnx_file":out.name,"onnx_input":"input_ids","onnx_output":"logits","onnx_opset":17,"tokenizer_file":Path(a.tokenizer).name,"tokenizer_type":raw.get("type","char-v1"),"kv_cache":True,"kv_cache_layers":c["layers"],"kv_cache_heads":c["heads"],"kv_cache_head_dim":hd,"export_verified":False})
    mp.write_text(json.dumps(meta,ensure_ascii=False,indent=2))
    print(f"ONNX KV Cache exportado: {out} ({out.stat().st_size:,} bytes)")
if __name__=="__main__": main()
