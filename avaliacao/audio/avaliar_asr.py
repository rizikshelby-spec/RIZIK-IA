#!/usr/bin/env python3
"""Métricas independentes WER/CER para transcrição PT-BR da BACH."""
from __future__ import annotations
import argparse,json,re,unicodedata
from pathlib import Path

def normalizar(texto:str)->str:
    t=unicodedata.normalize("NFKD",str(texto or "").casefold())
    t="".join(c for c in t if not unicodedata.combining(c))
    t=re.sub(r"[^a-z0-9]+"," ",t)
    return re.sub(r"\s+"," ",t).strip()

def distancia(a,b):
    prev=list(range(len(b)+1))
    for i,ca in enumerate(a,1):
        cur=[i]
        for j,cb in enumerate(b,1):
            cur.append(min(cur[-1]+1,prev[j]+1,prev[j-1]+(ca!=cb)))
        prev=cur
    return prev[-1]

def avaliar(rows):
    if not rows: raise ValueError("Benchmark de áudio vazio; não há acurácia a declarar.")
    ids=set(); ref_total=err_words=chars_total=err_chars=0; per_case=[]
    for row in rows:
        ident=str(row.get("id","")).strip()
        if not ident or ident in ids: raise ValueError("IDs ausentes ou duplicados no benchmark de áudio.")
        ids.add(ident)
        ref=normalizar(row.get("reference","")); hyp=normalizar(row.get("hypothesis",""))
        if not ref or not hyp: raise ValueError(f"Referência/hipótese vazia no caso {ident}.")
        rt,ht=ref.split(),hyp.split()
        we=distancia(rt,ht); ce=distancia(ref,hyp)
        ref_total+=len(rt);err_words+=we;chars_total+=len(ref);err_chars+=ce
        per_case.append({"id":ident,"word_errors":we,"reference_words":len(rt),"wer":round(we/max(1,len(rt)),4),"cer":round(ce/max(1,len(ref)),4)})
    return {"status":"completed","cases":len(rows),"wer":round(err_words/max(1,ref_total),4),"cer":round(err_chars/max(1,chars_total),4),"word_errors":err_words,"reference_words":ref_total,"character_errors":err_chars,"reference_characters":chars_total,"cases_detail":per_case,"note":"WER/CER agregados por micro média; revisão humana continua necessária."}

def main():
    p=argparse.ArgumentParser();p.add_argument("input",type=Path);p.add_argument("--output",type=Path)
    a=p.parse_args();rows=[json.loads(x) for x in a.input.read_text(encoding="utf-8").splitlines() if x.strip()]
    report=avaliar(rows);raw=json.dumps(report,ensure_ascii=False,indent=2)
    if a.output:a.output.write_text(raw+"\n",encoding="utf-8")
    print(raw)
if __name__=="__main__":main()
