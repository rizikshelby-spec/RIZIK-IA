#!/usr/bin/env python3
"""Resume pontuações humanas da avaliação BACH PT-BR sem alterar as perguntas."""
import argparse,csv,json
from collections import defaultdict
from pathlib import Path
VALID={"acerto","erro","vazia"}
REQUIRED={"id","response","status","partial","reason","reviewer"}
def main():
 p=argparse.ArgumentParser()
 p.add_argument("scores",help="CSV UTF-8 com id,response,status,partial,reason,reviewer")
 p.add_argument("--output",default="resumo_medicao_bach.json")
 args=p.parse_args()
 with open(args.scores,encoding="utf-8-sig",newline="") as f:
  reader=csv.DictReader(f)
  if not reader.fieldnames or not REQUIRED.issubset(reader.fieldnames):
   raise SystemExit("CSV precisa das colunas: id,response,status,partial,reason,reviewer.")
  rows=list(reader)
 source=Path("avaliacao/bach_ptbr_200/perguntas.jsonl")
 items=[json.loads(line) for line in source.read_text(encoding="utf-8").splitlines() if line.strip()]
 byid={x["id"]:x for x in items}
 ids=[r.get("id","") for r in rows]
 if len(rows)!=200 or len(set(ids))!=200 or set(ids)!=set(byid):
  raise SystemExit("O CSV deve conter exatamente uma linha para cada um dos 200 IDs.")
 groups=defaultdict(list)
 for r in rows:
  status=r.get("status","").strip()
  if status not in VALID: raise SystemExit(f"Status inválido: {status} em {r.get('id')}")
  response=r.get("response","")
  partial=r.get("partial","").strip().lower() in {"1","true","sim"}
  if status=="vazia" and response.strip(): raise SystemExit(f"Resposta marcada vazia contém texto: {r['id']}")
  if status in {"acerto","erro"} and not response.strip(): raise SystemExit(f"Resposta não vazia sem conteúdo: {r['id']}")
  if partial and status!="erro": raise SystemExit(f"Resposta parcial deve ser classificada como erro: {r['id']}")
  if not r.get("reason","").strip() or not r.get("reviewer","").strip():
   raise SystemExit(f"Justificativa e revisor são obrigatórios: {r['id']}")
  groups[byid[r["id"]]["category"]].append(r)
 def stats(rs):
  hit=sum(r["status"]=="acerto" for r in rs); err=sum(r["status"]=="erro" for r in rs); empty=sum(r["status"]=="vazia" for r in rs)
  partial=sum(r["partial"].strip().lower() in {"1","true","sim"} for r in rs)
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
