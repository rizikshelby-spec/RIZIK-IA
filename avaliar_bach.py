#!/usr/bin/env python3
"""Executa o benchmark humano e um filtro automatico verificavel da BACH."""
from __future__ import annotations
import argparse, hashlib, json, time
from datetime import datetime, timezone
from pathlib import Path
import torch
from motor_generativo import BACHGPT, CharTokenizer
from tokenizador_bpe import ByteBPETokenizer
from avaliacao.quality_gate import evaluate_report

ROOT=Path(__file__).resolve().parent
CASES=ROOT/"avaliacao"/"casos.jsonl"

def load_tokenizer(path: Path):
    raw=json.loads(path.read_text(encoding="utf-8"))
    return ByteBPETokenizer.load(path) if raw.get("type") in ("byte-bpe-v1","byte-bpe-v2") else CharTokenizer.load(path)

def file_sha256(path: Path):
    if not path.is_file():
        return None
    digest=hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024*1024), b""):
            digest.update(chunk)
    return digest.hexdigest()

def format_prompt(question: str) -> str:
    """Usa exatamente os marcadores de dialogo vistos no fine-tuning."""
    return "Usuário:\n" + str(question).strip() + "\nBACH:\n"

def encode_prompt_ids(question: str, tokenizer):
    """Codifica o prompt com as mesmas fronteiras de segmento usadas no SFT."""
    return (
        tokenizer.encode("Usuário:\n")
        + tokenizer.encode(str(question).strip() + "\n")
        + tokenizer.encode("BACH:\n")
    )

def main():
    ap=argparse.ArgumentParser(description="Benchmark reprodutivel do BACH")
    ap.add_argument("--checkpoint",default="artifacts/bach-core/bach_core.pt")
    ap.add_argument("--tokenizer",default="artifacts/bach-core/tokenizer.json")
    ap.add_argument("--max-new-tokens",type=int,default=96)
    ap.add_argument("--temperature",type=float,default=0.7)
    ap.add_argument("--top-k",type=int,default=40)
    ap.add_argument("--seed",type=int,default=20261213)
    ap.add_argument("--device",choices=["auto","cpu","cuda"],default="auto")
    args=ap.parse_args()
    checkpoint=Path(args.checkpoint); tokenizer_path=Path(args.tokenizer)
    cases=[json.loads(line) for line in CASES.read_text(encoding="utf-8").splitlines() if line.strip()]
    stamp=datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    outdir=ROOT/"avaliacao"/"resultados"; outdir.mkdir(parents=True,exist_ok=True)
    report={"benchmark":"BACH-HUMAN-PT-v1","timestamp_utc":stamp,"cases_total":len(cases),
            "checkpoint":str(checkpoint),"tokenizer":str(tokenizer_path),"seed":args.seed,
            "max_new_tokens":args.max_new_tokens,"prompt_template":"Usuário:\\n{prompt}\\nBACH:\\n","results":[]}
    if not checkpoint.is_file() or not tokenizer_path.is_file():
        report.update({"status":"skipped_no_checkpoint","reason":"Checkpoint treinado e tokenizer correspondente não encontrados. Nenhuma nota de qualidade foi calculada."})
        report["quality_gate"]={"passed":False,"reason":"skipped_no_checkpoint","manual_review_required":True}
        target=outdir/f"benchmark-{stamp}.json"; target.write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding="utf-8")
        print(json.dumps({"status":report["status"],"cases":len(cases),"report":str(target)},ensure_ascii=False))
        return
    device=("cuda" if torch.cuda.is_available() else "cpu") if args.device=="auto" else args.device
    if device=="cuda" and not torch.cuda.is_available(): raise SystemExit("CUDA foi solicitada, mas não está disponível.")
    ckpt=torch.load(checkpoint,map_location=device,weights_only=False); cfg=ckpt["config"]
    tok=load_tokenizer(tokenizer_path)
    if tok.vocab_size!=cfg["vocab_size"]: raise SystemExit("Tokenizer e checkpoint possuem vocabulários incompatíveis.")
    model=BACHGPT(cfg["vocab_size"],cfg["context"],cfg["width"],cfg["layers"],cfg["heads"],dropout=0).to(device)
    model.load_state_dict(ckpt["state_dict"],strict=True); model.eval()
    torch.manual_seed(args.seed)
    report.update({"status":"completed","device":device,"config":cfg,
                   "parameters":sum(p.numel() for p in model.parameters()),
                   "validation_loss":ckpt.get("validation_loss"),"eos_token_id":getattr(tok,"eos_token_id",None),
                   "manual_review_required":True,
                   "model_checkpoint_sha256":file_sha256(checkpoint),
                   "model_onnx_sha256":file_sha256(checkpoint.with_name("bach_core.onnx"))})
    for case in cases:
        prompt=case["prompt"]; formatted_prompt=format_prompt(prompt); ids=encode_prompt_ids(prompt,tok)
        ids=ids[-cfg["context"]:]
        if not ids:
            report["results"].append({"id":case["id"],"status":"skipped_empty_prompt"}); continue
        x=torch.tensor([ids],dtype=torch.long,device=device)
        start=time.perf_counter()
        with torch.inference_mode():
            generated=model.generate(x,max_new_tokens=args.max_new_tokens,temperature=args.temperature,top_k=args.top_k,
                                     eos_token_id=getattr(tok,"eos_token_id",None))
        elapsed=(time.perf_counter()-start)*1000
        new_ids=generated[0,len(ids):].tolist()
        report["results"].append({"id":case["id"],"category":case["category"],"prompt":prompt,
            "response":tok.decode(new_ids),"generated_tokens":len(new_ids),
            "eos_reached":bool(getattr(tok,"eos_token_id",None) is not None and new_ids and new_ids[-1]==tok.eos_token_id),
            "elapsed_ms":round(elapsed,2),"tokens_per_second":round(len(new_ids)/(elapsed/1000),2) if elapsed>0 else None,
            "human_score":None,"reviewer_notes":None,"rubric":case["rubric"]})
    quality=evaluate_report(report)
    target=outdir/f"benchmark-{stamp}.json"
    target.write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding="utf-8")
    print(json.dumps({"status":report["status"],"cases":len(report["results"]),
        "device":device,"quality_gate_passed":quality["passed"],
        "check_rate":quality["check_rate"],"case_pass_rate":quality["case_pass_rate"],
        "category_summary":quality.get("category_summary",{}),"report":str(target)},ensure_ascii=False))
if __name__=="__main__": main()
