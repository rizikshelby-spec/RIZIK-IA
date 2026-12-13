#!/usr/bin/env python3
"""Exporta um checkpoint BACH treinado para ONNX compatível com o runtime web."""
from __future__ import annotations
import argparse, json
from pathlib import Path
import torch
from motor_generativo import BACHGPT, CharTokenizer
from tokenizador_bpe import ByteBPETokenizer

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--checkpoint",default="artifacts/bach-core/bach_core.pt")
    ap.add_argument("--tokenizer",default="artifacts/bach-core/tokenizer.json")
    ap.add_argument("--out",default="artifacts/bach-core/bach_core.onnx")
    args=ap.parse_args()
    ckpt=torch.load(args.checkpoint,map_location="cpu")
    cfg=ckpt["config"]
    model=BACHGPT(cfg["vocab_size"],cfg["context"],cfg["width"],cfg["layers"],cfg["heads"],dropout=0.0)
    model.load_state_dict(ckpt["state_dict"],strict=True)
    model.eval()
    class ExportWrapper(torch.nn.Module):
        def __init__(self, inner):
            super().__init__()
            self.inner=inner
        def forward(self, input_ids):
            logits,_=self.inner(input_ids)
            return logits

    wrapper=ExportWrapper(model).eval()
    dummy=torch.zeros((1,cfg["context"]),dtype=torch.long)
    out=Path(args.out);out.parent.mkdir(parents=True,exist_ok=True)
    torch.onnx.export(
        wrapper,(dummy,),str(out),
        input_names=["input_ids"],output_names=["logits"],
        opset_version=17,dynamo=False,
        do_constant_folding=True,
        dynamic_axes={"input_ids":{1:"sequence_length"},"logits":{1:"sequence_length"}}
    )
    tok_data=json.loads(Path(args.tokenizer).read_text(encoding="utf-8"))
    tok=ByteBPETokenizer.load(args.tokenizer) if tok_data.get("type")=="byte-bpe-v1" else CharTokenizer.load(args.tokenizer)
    if tok.vocab_size != cfg["vocab_size"]:
        raise SystemExit("Tokenizer e checkpoint não combinam: tamanho do vocabulário diferente.")
    meta_path=out.parent/"manifest.json"
    meta=json.loads(meta_path.read_text(encoding="utf-8")) if meta_path.exists() else {}
    meta.update({
        "runtime_format":"onnx-dynamic-context-v1",
        "onnx_file":out.name,
        "onnx_input":"input_ids",
        "onnx_output":"logits",
        "onnx_opset":17,
        "tokenizer_file":Path(args.tokenizer).name,
        "tokenizer_type":tok_data.get("type","char-v1"),
        "export_verified":False
    })
    meta_path.write_text(json.dumps(meta,ensure_ascii=False,indent=2),encoding="utf-8")
    print(f"Exportado: {out} ({out.stat().st_size:,} bytes)")
    print("A exportação precisa passar pelo teste de inferência no navegador antes de ser ativada.")

if __name__=="__main__": main()
