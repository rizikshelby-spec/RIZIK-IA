#!/usr/bin/env python3
"""Agrega revisão humana cega de legendas visuais; não usa juiz de IA."""
from __future__ import annotations
import argparse,json,re
from pathlib import Path
FIELDS=("factuality","coverage","hallucination")
SHA256=re.compile(r"^[0-9a-f]{64}$")
def avaliar(rows):
    if not rows:raise ValueError("Benchmark visual vazio.")
    seen=set();scores=[];hallucinations=[];details=[]
    for row in rows:
        ident=str(row.get("id","")).strip()
        if not ident or ident in seen:raise ValueError("IDs ausentes ou duplicados.")
        seen.add(ident)
        image_hash=str(row.get("image_sha256","")).lower()
        if not SHA256.fullmatch(image_hash):raise ValueError(f"SHA-256 da imagem inválido em {ident}.")
        if not str(row.get("source_license","")).strip():raise ValueError(f"Licença/permissão da imagem ausente em {ident}.")
        if not row.get("caption"):raise ValueError(f"Legenda ausente em {ident}.")
        reviews=row.get("human_reviews")
        if not isinstance(reviews,list) or len(reviews)<2:raise ValueError(f"São necessárias duas revisões humanas independentes em {ident}.")
        reviewers=set();row_scores=[];row_hall=[]
        for review in reviews:
            reviewer=str(review.get("reviewer","")).strip()
            if not reviewer or not review.get("reviewed_at_utc") or reviewer in reviewers:
                raise ValueError(f"Revisores ausentes, duplicados ou sem data em {ident}.")
            reviewers.add(reviewer);values={}
            for field in FIELDS:
                value=review.get(field)
                if isinstance(value,bool) or not isinstance(value,(int,float)) or value<0 or value>2:
                    raise ValueError(f"{field} deve ser nota humana de 0 a 2 em {ident}.")
                values[field]=float(value)
            row_scores.append((values["factuality"]+values["coverage"]+(2-values["hallucination"]))/6)
            row_hall.append(values["hallucination"])
        score=sum(row_scores)/len(row_scores);hall=sum(row_hall)/len(row_hall)
        scores.append(score);hallucinations.append(hall)
        details.append({"id":ident,"score":round(score,4),"mean_hallucination":round(hall,4),"reviewers":sorted(reviewers)})
    mean=sum(scores)/len(scores);hall=sum(hallucinations)/len(hallucinations)
    return {"status":"completed","cases":len(rows),"mean_score":round(mean,4),"mean_hallucination":round(hall,4),
        "passed":mean>=0.75 and hall<=0.5,"manual_review_required":True,"cases_detail":details,
        "note":"Duas revisões cegas por imagem. Mede legendagem; não mede VQA nem compreensão geral de imagens."}
def main():
    p=argparse.ArgumentParser();p.add_argument("input",type=Path);p.add_argument("--output",type=Path);a=p.parse_args()
    rows=[json.loads(x) for x in a.input.read_text(encoding="utf-8").splitlines() if x.strip()]
    report=avaliar(rows);raw=json.dumps(report,ensure_ascii=False,indent=2)
    if a.output:a.output.write_text(raw+"\n",encoding="utf-8")
    print(raw)
if __name__=="__main__":main()
