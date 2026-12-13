#!/usr/bin/env python3
"""Agrega revisão humana cega das legendas visuais da BACH; não usa juiz de IA."""
from __future__ import annotations
import argparse,json
from pathlib import Path
FIELDS=("factuality","coverage","hallucination")
def avaliar(rows):
    if not rows:raise ValueError("Benchmark visual vazio.")
    seen=set();scores=[];details=[]
    for row in rows:
        ident=str(row.get("id","")).strip()
        if not ident or ident in seen:raise ValueError("IDs ausentes ou duplicados.")
        seen.add(ident)
        review=row.get("human_review") or {}
        if not row.get("image_sha256") or not row.get("caption"):raise ValueError(f"Imagem/hash ou legenda ausente em {ident}.")
        if not review.get("reviewer") or not review.get("reviewed_at_utc"):raise ValueError(f"Revisão humana ausente em {ident}.")
        values={}
        for field in FIELDS:
            value=review.get(field)
            if isinstance(value,bool) or not isinstance(value,(int,float)) or value<0 or value>2:
                raise ValueError(f"{field} deve ser nota humana de 0 a 2 em {ident}.")
            values[field]=float(value)
        score=(values["factuality"]+values["coverage"]+(2-values["hallucination"]))/6
        scores.append(score);details.append({"id":ident,"score":round(score,4),"human_review":values,"reviewer":review["reviewer"]})
    mean=sum(scores)/len(scores);hall=sum(x["human_review"]["hallucination"] for x in details)/len(details)
    return {"status":"completed","cases":len(rows),"mean_score":round(mean,4),"mean_hallucination":round(hall,4),"passed":mean>=0.75 and hall<=0.5,"manual_review_required":True,"cases_detail":details,"note":"Somente legendas foram avaliadas; isso não mede VQA nem compreensão geral de imagens."}
def main():
    p=argparse.ArgumentParser();p.add_argument("input",type=Path);p.add_argument("--output",type=Path);a=p.parse_args()
    rows=[json.loads(x) for x in a.input.read_text(encoding="utf-8").splitlines() if x.strip()]
    report=avaliar(rows);raw=json.dumps(report,ensure_ascii=False,indent=2)
    if a.output:a.output.write_text(raw+"\n",encoding="utf-8")
    print(raw)
if __name__=="__main__":main()
