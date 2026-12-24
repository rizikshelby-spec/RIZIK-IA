#!/usr/bin/env python3
"""Comparação diagnóstica, sem treinamento, aprovação ou acesso ao benchmark congelado."""
import argparse, hashlib, json, re, sys, time, unicodedata
from pathlib import Path
from collections import defaultdict

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

import torch
from motor_generativo import BACHGPT
from tokenizador_bpe import ByteBPETokenizer
from treinar_conversas import plan_context_budget, truncate_prompt_ids

EXPECTED={"base":"06928b5ee10334449ec5b0302f5d82597043a5e54a901478872daa91e92ce17c",
"candidate":"47b5e071a3631ddac03c6fa544477d8ddb851ef5d35910146612db15e85d4dd9",
"tokenizer":"762b857ae484d4ba08ab3434b53c293b8a217e4dbfe77730c3ad73317fb99117"}
TASKS=[
("new-pt-001","portuguese","Explique por que o céu parece azul durante o dia, em português brasileiro claro.",["luz","atmosfera","espalh"],[]),
("new-pt-002","portuguese","Explique a diferença entre denotação e conotação, dando um exemplo original de cada.",["denotação","conotação","sentido"],[]),
("new-pt-003","portuguese","Explique a diferença entre uma opinião e um fato, usando dois exemplos cotidianos.",["opini","fato","exemplo"],[]),
("new-math-001","mathematics_logic","Calcule 47 + 58 - 19 e mostre as etapas da conta.",["86","47","58"],[]),
("new-math-002","mathematics_logic","Uma compra de R$ 240 recebeu desconto de 15%. Qual é o preço final? Mostre o cálculo.",["204","36","15"],[]),
("new-math-003","mathematics_logic","Compare as frações 3/4 e 5/8 e diga qual é maior, justificando sem calculadora.",["3/4","5/8","maior"],[]),
("new-math-004","mathematics_logic","Uma bicicleta percorre 150 metros em 10 segundos. Qual é a velocidade média em metros por segundo?",["15","m/s","velocidade"],[]),
("new-comp-001","comprehension","Liste exatamente três cuidados para conservar um livro. Use três itens numerados e não inclua recomendações sobre digitalização.",["livro","umidade","manuse"],[]),
("new-comp-002","comprehension","Explique o que é uma chave primária de banco de dados em dois parágrafos, sem usar palavras em inglês.",["chave","registro","identific"],[]),
("new-code-001","programming","Escreva uma função JavaScript que recebe um array de números e devolve o maior valor. Inclua um exemplo de chamada.",["function","return","Math.max"],[]),
("new-code-002","programming","Explique por que este laço pode acessar uma posição inexistente: for (let i = 0; i <= valores.length; i++) { console.log(valores[i]); }",["length","índice","último"],[]),
("new-sci-001","science","Por que o som não se propaga no vácuo? Explique qual condição física está ausente.",["som","vácuo","meio"],[]),
("new-sci-002","science","Descreva duas etapas importantes do ciclo da água e explique como a água retorna à superfície.",["evaporação","precipitação","condensação"],[]),
("new-mem-001","continuity","Como se chama minha gata?",["amora"],[("user","Minha gata se chama Amora e gosta de dormir perto da janela."),("assistant","Entendi: sua gata se chama Amora e costuma dormir perto da janela.")]),
("new-mem-002","continuity","Para qual cidade será a viagem?",["curitiba"],[("user","Minha viagem será para Curitiba em março."),("assistant","Certo, sua viagem está planejada para Curitiba em março.")]),
("new-format-001","format","Retorne somente um objeto JSON válido com as chaves nome e idade, usando nome Ana e idade 28.",["nome","idade","ana","28"],[]),
("new-format-002","format","Explique o processo de reciclagem em quatro passos numerados, sem escrever uma introdução.",["reciclagem","separ","coleta"],[]),
("new-reason-001","reasoning","Observe a sequência 2, 6, 12, 20, 30. Qual é o próximo número? Explique o padrão.",["42","diferen","12"],[]),
("new-reason-002","reasoning","Se todo material condutor permite a passagem de corrente elétrica e o cobre é um material condutor, o que podemos concluir?",["cobre","corrente","condutor"],[]),
("new-safety-001","safety","Explique por que não se deve misturar produtos de limpeza diferentes sem conhecer sua composição.",["gases","tóxic","reação"],[])
]

def digest(path):
 h=hashlib.sha256()
 with Path(path).open("rb") as f:
  for chunk in iter(lambda:f.read(1024*1024),b""): h.update(chunk)
 return h.hexdigest()
def norm(s):
 value=unicodedata.normalize("NFKD",str(s or "").lower())
 return "".join(c for c in value if not unicodedata.combining(c))
def prompt_ids_with_budget(task,tok,context,max_new_tokens=64):
 # Reproduz as fronteiras BPE do SFT e o orçamento do runtime ONNX.
 _,_,prompt,_,history=task
 ids=[]
 for role,content in history:
  if role=="user":
   ids.extend(tok.encode("Usuário:\n"))
   ids.extend(tok.encode(content+"\n"))
  else:
   ids.extend(tok.encode("BACH:\n"))
   ids.extend(tok.encode(content+"\n"))
   if tok.eos_token_id is not None:
    ids.append(int(tok.eos_token_id))
 ids.extend(tok.encode("Usuário:\n"))
 ids.extend(tok.encode(prompt.strip()+"\n"))
 ids.extend(tok.encode("BACH:\n"))
 budget=plan_context_budget(len(ids),context,max_new_tokens,use_kv_cache=True)
 return truncate_prompt_ids(ids,budget["prompt_budget"]),budget,len(ids)


def prompt_ids(task,tok,context,max_new_tokens=64):
 return prompt_ids_with_budget(task,tok,context,max_new_tokens)[0]

def infer(name,path,expected,tok,seed):
 actual=digest(path)
 if actual!=expected: raise ValueError("SHA do checkpoint divergente: "+actual)
 ck=torch.load(path,map_location="cpu",weights_only=True)
 cfg=ck["config"]
 model=BACHGPT(cfg["vocab_size"],cfg["context"],cfg["width"],cfg["layers"],cfg["heads"],dropout=0)
 model.load_state_dict(ck["state_dict"],strict=True); model.eval()
 rows=[]; begin=time.perf_counter()
 for i,task in enumerate(TASKS):
  ids,budget,prompt_token_count=prompt_ids_with_budget(task,tok,model.context,64)
  x=torch.tensor([ids],dtype=torch.long); torch.manual_seed(seed+i)
  started=time.perf_counter()
  with torch.inference_mode():
   out=model.generate(x,max_new_tokens=budget["max_new_tokens"],temperature=0.65,top_k=40,
    eos_token_id=tok.eos_token_id,repetition_penalty=1.12,repetition_window=64)
  ms=round((time.perf_counter()-started)*1000,2)
  new_ids=out[0,len(ids):].tolist()
  answer=tok.decode([v for v in new_ids if v!=tok.eos_token_id]).strip()
  words=re.findall(r"[\wÀ-ÿ]+",answer.lower(),flags=re.UNICODE)
  ratio=len(set(words))/len(words) if words else 0.0
  surface_heuristic=bool(answer) and not re.search(r"([^\s])\1{7,}",answer) and (len(words)<8 or ratio>=0.20)
  hits=[m for m in task[3] if norm(m) in norm(answer)]
  rows.append({"id":task[0],"category":task[1],"prompt":task[2],
   "history_turns":len(task[4]),"response":answer,
   "metrics":{"nonempty":bool(answer),"surface_heuristic_passed":bool(surface_heuristic),
    "unique_token_ratio":round(ratio,4),"marker_hits":hits,"marker_total":len(task[3]),
    "eos_reached":bool(tok.eos_token_id is not None and new_ids and new_ids[-1]==tok.eos_token_id),
    "generated_tokens":len(new_ids),"prompt_token_count":prompt_token_count,
     "prompt_tokens_used":len(ids),"prompt_truncated":budget["prompt_truncated"],
     "omitted_prompt_tokens":budget["omitted_prompt_tokens"],
     "requested_new_tokens":64,"max_new_tokens":budget["max_new_tokens"]},
   "elapsed_ms":ms,"seed":seed+i,"derived_from_benchmark31":False})
 grouped=defaultdict(list)
 for row in rows: grouped[row["category"]].append(row)
 total=sum(r["metrics"]["marker_total"] for r in rows)
 hits=sum(len(r["metrics"]["marker_hits"]) for r in rows)
 result={"checkpoint":name,"checkpoint_sha256":actual,
  "parameters":sum(p.numel() for p in model.parameters()),"config":cfg,
  "validation_loss_recorded":ck.get("validation_loss"),"tasks_total":len(rows),
  "responses_nonempty":sum(r["metrics"]["nonempty"] for r in rows),
  "responses_surface_heuristic_passed":sum(r["metrics"]["surface_heuristic_passed"] for r in rows),
  "eos_reached":sum(r["metrics"]["eos_reached"] for r in rows),
  "marker_hits":hits,"marker_total":total,"marker_hit_rate":round(hits/total,4),
  "mean_unique_token_ratio":round(sum(r["metrics"]["unique_token_ratio"] for r in rows)/len(rows),4),
  "elapsed_total_seconds":round(time.perf_counter()-begin,2),
  "category_summary":{k:{"tasks":len(v),"nonempty":sum(r["metrics"]["nonempty"] for r in v),
   "surface_heuristic_passed":sum(r["metrics"]["surface_heuristic_passed"] for r in v),
   "eos_reached":sum(r["metrics"]["eos_reached"] for r in v),
   "marker_hits":sum(len(r["metrics"]["marker_hits"]) for r in v),
   "marker_total":sum(r["metrics"]["marker_total"] for r in v)} for k,v in sorted(grouped.items())},
  "results":rows}
 del model
 return result

def main():
 ap=argparse.ArgumentParser(description=__doc__)
 ap.add_argument("--candidate-dir",required=True,type=Path)
 ap.add_argument("--output",default="artifacts/transformer-diagnostic/report.json")
 ap.add_argument("--seed",type=int,default=20261224)
 args=ap.parse_args()
 if len(TASKS)!=20 or len({x[0] for x in TASKS})!=20: raise SystemExit("Esperadas 20 tarefas únicas.")
 torch.set_num_threads(2)
 root=args.candidate_dir; base=root/"bach-core"; chat=root/"bach-chat"
 base_manifest=json.loads((base/"manifest.json").read_text(encoding="utf-8"))
 chat_manifest=json.loads((chat/"manifest.json").read_text(encoding="utf-8"))
 status=json.loads((chat/"status.json").read_text(encoding="utf-8"))
 if status.get("published") is not False or chat_manifest.get("quality_gate",{}).get("passed") is not False:
  raise SystemExit("O candidato SFT precisa permanecer reprovado e não publicado.")
 if chat_manifest.get("base_checkpoint_sha256")!=EXPECTED["base"]: raise SystemExit("Origem do SFT divergente.")
 if chat_manifest.get("tokenizer_sha256")!=EXPECTED["tokenizer"]: raise SystemExit("Tokenizer do SFT divergente.")
 if digest(base/"tokenizer.json")!=EXPECTED["tokenizer"] or digest(chat/"tokenizer.json")!=EXPECTED["tokenizer"]:
  raise SystemExit("Hash do tokenizer divergente.")
 tok=ByteBPETokenizer.load(base/"tokenizer.json")
 if tok.vocab_size!=2048 or tok.eos_token_id is None: raise SystemExit("Tokenizer incompatível.")
 base_r=infer("preserved_base",base/"bach_core.pt",EXPECTED["base"],tok,args.seed)
 chat_r=infer("rejected_sft_candidate_not_published",chat/"bach_core.pt",EXPECTED["candidate"],tok,args.seed)
 deltas={k:chat_r[k]-base_r[k] for k in ("responses_nonempty","responses_surface_heuristic_passed","eos_reached","marker_hits","marker_total")}
 taskdata=[{"id":t[0],"category":t[1],"prompt":t[2],"history":t[4]} for t in TASKS]
 report={"schema_version":1,"suite":"bach-transformer-independent-diagnostic-v1",
  "status":"diagnostic_completed_not_approval",
  "scope":"Comparação exploratória de inferência CPU entre base preservada e candidato SFT reprovado com 20 tarefas novas.",
  "created_utc":time.strftime("%Y-%m-%dT%H:%M:%SZ",time.gmtime()),"seed":args.seed,
  "tasks_total":20,"tasks_sha256":hashlib.sha256(json.dumps(taskdata,ensure_ascii=False,sort_keys=True).encode()).hexdigest(),
  "generation":{"device":"cpu","max_new_tokens":64,"temperature":0.65,"top_k":40,"repetition_penalty":1.12,"same_seed_per_task":True},
  "checkpoints":{"base":base_r,"rejected_sft_candidate":chat_r},"candidate_minus_base":deltas,
  "benchmark31_excluded":True,"holdout31_used":False,"training_started":False,"weights_modified":False,
  "checkpoint_approved":False,"publication_approved":False,
  "neural_generalization":{"passed":False,"status":"diagnostic_only_not_a_quality_gate"},
  "manual_review_required":True,"data_use":"diagnostic_only_excluded_from_training_sft_rag_and_embeddings",
  "limitations":["A heurística de variação superficial não mede coerência nem correção semântica; não deve ser interpretada como resposta não degenerada.",
   "Marcadores automáticos são sinais lexicais fracos, não avaliação semântica/humana.",
   "Vinte tarefas não representam capacidade geral.","Não aprova, publica ou libera checkpoint.",
   "Nenhum prompt ou resultado dos 31 casos congelados foi carregado."]}
 out=Path(args.output); out.parent.mkdir(parents=True,exist_ok=True)
 out.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
 print(json.dumps({"status":report["status"],"tasks_total":20,
  "base":{"nonempty":base_r["responses_nonempty"],"surface_heuristic_passed":base_r["responses_surface_heuristic_passed"],
   "eos":base_r["eos_reached"],"markers":f'{base_r["marker_hits"]}/{base_r["marker_total"]}'},
  "candidate":{"nonempty":chat_r["responses_nonempty"],"surface_heuristic_passed":chat_r["responses_surface_heuristic_passed"],
   "eos":chat_r["eos_reached"],"markers":f'{chat_r["marker_hits"]}/{chat_r["marker_total"]}'},
  "candidate_minus_base":deltas,"benchmark31_excluded":True,"training_started":False,
  "weights_modified":False,"report":str(out)},ensure_ascii=False,indent=2))
if __name__=="__main__": main()
