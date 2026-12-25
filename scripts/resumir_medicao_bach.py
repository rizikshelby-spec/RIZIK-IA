#!/usr/bin/env python3
"""Resume pontuações da avaliação BACH PT-BR sem alterar o conjunto de perguntas."""
import argparse,csv,json
from collections import defaultdict
from pathlib import Path
VALID={"acerto","erro","vazia"}
def main():
 p=argparse.ArgumentParser()
 p.add_argument("scores",help="CSV UTF-8 com id,status,partial,reason,reviewer")
 p.add_argument("--output",default="resumo_medicao_bach.json")
 args=p.parse_args()
 with open(args.scores,encoding="utf-8-sig",newline="") as f: rows=list(csv.DictReader(f))
 source=Path("avaliacao/bach_ptbr_200/perguntas.jsonl")
 items=[json.loads(line) for line in source.read_text(encoding="utf-8").splitlines() if line.strip()]
 byid={x["id"]:x for x in items}
 ids=[r.get("id","") for r in rows]
 if len(rows)!=200 or len(set(ids))!=200 or set(ids)!=set(byid):
  raise SystemExit("O CSV deve conter exatamente uma linha para cada um dos 200 IDs.")
 groups=defaultdict(list)
 for r in rows:
  if r.get("status") not in VALID: raise SystemExit(f"Status inválido: {r.get('status')} em {r.get('id')}")
  groups[byid[r["id"]]["category"]].append(r)
 def stats(rs):
  hit=sum(r["status"]=="acerto" for r in rs); err=sum(r["status"]=="erro" for r in rs); empty=sum(r["status"]=="vazia" for r in rs)
  partial=sum(str(r.get("partial","")).strip().lower() in {"1","true","sim"} for r in rs)
  valid=hit+err; total=len(rs)
  return {"total":total,"acertos":hit,"erros":err,"vazias":empty,"parciais_dentro_dos_erros":partial,
   "taxa_acerto_total":round(hit/total,4) if total else 0,
   "taxa_resposta_valida":round(valid/total,4) if total else 0,
   "taxa_acerto_entre_validas":round(hit/valid,4) if valid else None}
 out={"dataset":"BACH-EVAL-PTBR-200-2026-12-25","categorias":{c:stats(groups[c]) for c in sorted(groups)},"geral":stats(rows),
      "observacao":"Medição não autoriza treinamento. Respostas parciais permanecem classificadas como erro."}
 Path(args.output).write_text(json.dumps(out,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
 print(json.dumps(out,ensure_ascii=False,indent=2))
if __name__=="__main__": main()
