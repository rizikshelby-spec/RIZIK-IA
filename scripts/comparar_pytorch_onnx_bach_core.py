#!/usr/bin/env python3
"""Compara inferência greedy do checkpoint PyTorch e do ONNX BACH, sem treinar."""
from __future__ import annotations
import argparse, hashlib, json, sys
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
if not (ROOT/"motor_generativo.py").is_file():
 ROOT=Path.cwd()
if not (ROOT/"motor_generativo.py").is_file():
 raise FileNotFoundError(f"Raiz do repositório sem motor_generativo.py: cwd={Path.cwd()} script={Path(__file__).resolve()}")
sys.path.insert(0,str(ROOT))

import numpy as np
import torch
import onnxruntime as ort
from motor_generativo import BACHGPT
from tokenizador_bpe import ByteBPETokenizer
CASES=[
 ("pt-core-01","Explique em português brasileiro, em poucas frases, a diferença entre memória RAM e armazenamento SSD."),
 ("pt-core-02","Uma compra custa R$ 80 e recebe desconto de 15%. Qual é o preço final? Mostre a conta."),
 ("pt-core-03","Corrija a frase 'As crianças brinca no parque' e explique a concordância."),
 ("pt-core-04","Todos os gatos são mamíferos. Alguns mamíferos vivem na água. Podemos concluir que alguns gatos vivem na água? Explique."),
 ("pt-core-05","Responda com exatamente três itens numerados: três cuidados básicos para proteger uma senha."),
]
def digest(path:Path)->str:
 h=hashlib.sha256()
 with path.open("rb") as f:
  for chunk in iter(lambda:f.read(1024*1024),b""):h.update(chunk)
 return h.hexdigest()
def prompt_ids(tok,prompt,context,max_new):
 ids=tok.encode("Usuário:\n"+prompt+"\nBACH:\n")
 budget=max(1,context-max_new)
 if len(ids)>budget:
  head=max(1,int(budget*0.35));tail=max(1,budget-head)
  ids=ids[:head]+ids[-tail:]
 else:ids=ids[-budget:]
 return ids or [0]
def main():
 ap=argparse.ArgumentParser()
 ap.add_argument("--checkpoint",default="artifacts/bach-core/bach_core.pt")
 ap.add_argument("--onnx",default="artifacts/bach-core/bach_core.onnx")
 ap.add_argument("--tokenizer",default="artifacts/bach-core/tokenizer.json")
 ap.add_argument("--manifest",default="artifacts/bach-core/manifest.json")
 ap.add_argument("--browser-report")
 ap.add_argument("--out",default="avaliacao/resultados/pytorch-onnx-parity.json")
 ap.add_argument("--max-new-tokens",type=int,default=48)
 ap.add_argument("--atol",type=float,default=1e-4)
 ap.add_argument("--rtol",type=float,default=1e-4)
 a=ap.parse_args()
 paths={k:Path(v) for k,v in {"checkpoint":a.checkpoint,"onnx":a.onnx,"tokenizer":a.tokenizer,"manifest":a.manifest}.items()}
 missing=[f"{k}={p}" for k,p in paths.items() if not p.is_file()]
 out=Path(a.out);out.parent.mkdir(parents=True,exist_ok=True)
 if missing:
  report={"schema":"bach-core-pytorch-onnx-parity-v1","status":"blocked_missing_artifact",
   "missing":missing,"message":"Nenhum peso foi criado ou reconstruído. Recupere o checkpoint original correspondente ao ONNX."}
  out.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
  print(json.dumps(report,ensure_ascii=False));return 2
 meta=json.loads(paths["manifest"].read_text(encoding="utf-8"))
 if meta.get("runtime_format")!="onnx-kv-cache-v1" or meta.get("export_verified") is not True:
  raise SystemExit("Manifesto não identifica exportação KV aprovada.")
 if meta.get("export_verification",{}).get("status")!="passed":
  raise SystemExit("Manifesto sem verificação numérica aprovada.")
 ck=torch.load(paths["checkpoint"],map_location="cpu",weights_only=False)
 cfg=ck["config"]
 tok=ByteBPETokenizer.load(paths["tokenizer"])
 if tok.vocab_size!=cfg["vocab_size"] or tok.vocab_size!=meta["vocab_size"]:
  raise SystemExit("Checkpoint, tokenizer e manifesto não têm o mesmo vocabulário.")
 model=BACHGPT(cfg["vocab_size"],cfg["context"],cfg["width"],cfg["layers"],cfg["heads"],dropout=0)
 model.load_state_dict(ck["state_dict"],strict=True);model.eval()
 parameters=sum(p.numel() for p in model.parameters())
 if parameters!=int(meta["parameters"]):raise SystemExit("Contagem de parâmetros diverge do manifesto.")
 session=ort.InferenceSession(str(paths["onnx"]),providers=["CPUExecutionProvider"])
 names=[x.name for x in session.get_outputs()]
 layers=int(cfg["layers"]);heads=int(cfg["heads"]);head_dim=int(cfg["width"])//heads
 requested=max(1,min(512,a.max_new_tokens));max_new=min(requested,max(1,int(cfg["context"])-8))
 results=[];all_ok=True
 for case_id,prompt in CASES:
  ids=prompt_ids(tok,prompt,int(cfg["context"]),max_new)
  x=torch.tensor([ids],dtype=torch.long)
  feed={"input_ids":x.numpy()}
  for layer in range(layers):
   empty=np.zeros((1,heads,0,head_dim),dtype=np.float32)
   feed[f"past_key_{layer}"]=empty;feed[f"past_value_{layer}"]=empty
  with torch.inference_mode():pt_logits,pt_cache=model.forward_cached(x)
  onnx_out=session.run(names,feed)
  generated=[];max_abs=0.0;steps_ok=True
  for step in range(max_new):
   p=pt_logits[:,-1,:].cpu().numpy()
   q=onnx_out[0][:,-1,:]
   err=float(np.max(np.abs(p-q)));max_abs=max(max_abs,err)
   if not np.allclose(p,q,atol=a.atol,rtol=a.rtol):steps_ok=False
   next_id=int(np.argmax(p));onnx_id=int(np.argmax(q))
   if next_id!=onnx_id:steps_ok=False
   generated.append(next_id)
   if step+1>=max_new:break
   nxt=torch.tensor([[next_id]],dtype=torch.long)
   feed={"input_ids":nxt.numpy()}
   for layer in range(layers):
    feed[f"past_key_{layer}"]=onnx_out[1+layer*2]
    feed[f"past_value_{layer}"]=onnx_out[2+layer*2]
   with torch.inference_mode():pt_logits,pt_cache=model.forward_cached(nxt,pt_cache)
   onnx_out=session.run(names,feed)
  response=tok.decode(generated)
  results.append({"id":case_id,"prompt":prompt,"response":response,"generated_tokens":len(generated),
   "max_abs_logit_error":max_abs,"logits_within_tolerance":steps_ok})
  all_ok=all_ok and steps_ok
 browser_match=None
 if a.browser_report:
  browser=json.loads(Path(a.browser_report).read_text(encoding="utf-8"))
  browser_results={r["id"]:r for r in browser.get("results",[])}
  browser_match=[]
  for item in results:
   other=browser_results.get(item["id"])
   match=bool(other and other.get("response")==item["response"])
   browser_match.append({"id":item["id"],"exact_response_match":match})
   all_ok=all_ok and match
 report={"schema":"bach-core-pytorch-onnx-parity-v1","status":"passed" if all_ok else "failed",
  "weights":{"checkpoint_sha256":digest(paths["checkpoint"]),"onnx_sha256":digest(paths["onnx"]),
   "tokenizer_sha256":digest(paths["tokenizer"]),"manifest_sha256":digest(paths["manifest"]),
   "parameters":parameters,"config":cfg},
  "generation":{"prompt_template":"Usuário:\n{prompt}\nBACH:\n","max_new_tokens":max_new,
   "temperature":0.05,"top_k":1,"selection":"argmax/topK=1","atol":a.atol,"rtol":a.rtol},
  "browser_exact_response_matches":browser_match,"results":results}
 out.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
 print(json.dumps({"status":report["status"],"cases":len(results),"max_logit_error":max(x["max_abs_logit_error"] for x in results),
  "browser_exact_response_matches":browser_match,"report":str(out)},ensure_ascii=False))
 return 0 if all_ok else 1
if __name__=="__main__":sys.exit(main())
