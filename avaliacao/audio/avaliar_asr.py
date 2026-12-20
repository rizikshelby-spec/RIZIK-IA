#!/usr/bin/env python3
"""Métricas independentes WER/CER para transcrição PT-BR da BACH."""
from __future__ import annotations
import argparse,json,re,unicodedata
from collections import defaultdict
from pathlib import Path

SHA256=re.compile(r"^[0-9a-f]{64}$")
REVISION=re.compile(r"^[0-9a-f]{40}$")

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
    strata=defaultdict(lambda:{"word_errors":0,"reference_words":0,"character_errors":0,"reference_characters":0,"cases":0})
    model_identity=None
    for row in rows:
        ident=str(row.get("id","")).strip()
        if not ident or ident in ids: raise ValueError("IDs ausentes ou duplicados no benchmark de áudio.")
        ids.add(ident)
        audio_hash=str(row.get("audio_sha256","")).lower()
        model_id=str(row.get("model_id","")).strip()
        revision=str(row.get("model_revision","")).lower()
        source_origin=str(row.get("source_origin","")).strip()
        reviewers=row.get("reference_reviewers")
        condition=str(row.get("condition","")).strip()
        if not SHA256.fullmatch(audio_hash): raise ValueError(f"audio_sha256 inválido em {ident}.")
        if not model_id or not REVISION.fullmatch(revision): raise ValueError(f"Identidade/revisão imutável do modelo ausente em {ident}.")
        if not source_origin: raise ValueError(f"Origem/autorização do áudio ausente em {ident}.")
        if not isinstance(reviewers,list) or len({str(x).strip() for x in reviewers if str(x).strip()})<2:
            raise ValueError(f"A referência de {ident} precisa de dois revisores independentes.")
        if not condition: raise ValueError(f"Condição acústica/estrato ausente em {ident}.")
        identity=(model_id,revision)
        if model_identity is None:model_identity=identity
        elif identity!=model_identity:raise ValueError("Não misture modelos/revisões diferentes no mesmo relatório.")
        ref=normalizar(row.get("reference","")); hyp=normalizar(row.get("hypothesis",""))
        if not ref or not hyp: raise ValueError(f"Referência/hipótese vazia no caso {ident}.")
        rt,ht=ref.split(),hyp.split()
        we=distancia(rt,ht); ce=distancia(ref,hyp)
        ref_total+=len(rt);err_words+=we;chars_total+=len(ref);err_chars+=ce
        s=strata[condition];s["word_errors"]+=we;s["reference_words"]+=len(rt);s["character_errors"]+=ce;s["reference_characters"]+=len(ref);s["cases"]+=1
        per_case.append({"id":ident,"condition":condition,"word_errors":we,"reference_words":len(rt),"wer":round(we/max(1,len(rt)),4),"cer":round(ce/max(1,len(ref)),4)})
    strata_report={}
    for name,s in sorted(strata.items()):
        strata_report[name]={**s,"wer":round(s["word_errors"]/max(1,s["reference_words"]),4),"cer":round(s["character_errors"]/max(1,s["reference_characters"]),4)}
    return {"status":"completed","model":{"id":model_identity[0],"revision":model_identity[1]},"cases":len(rows),
        "wer":round(err_words/max(1,ref_total),4),"cer":round(err_chars/max(1,chars_total),4),
        "word_errors":err_words,"reference_words":ref_total,"character_errors":err_chars,"reference_characters":chars_total,
        "strata":strata_report,"cases_detail":per_case,
        "note":"WER/CER agregados por micro média e por condição. Referências revisadas por duas pessoas; revisão humana final continua necessária."}

def main():
    p=argparse.ArgumentParser();p.add_argument("input",type=Path);p.add_argument("--output",type=Path)
    a=p.parse_args();rows=[json.loads(x) for x in a.input.read_text(encoding="utf-8").splitlines() if x.strip()]
    report=avaliar(rows);raw=json.dumps(report,ensure_ascii=False,indent=2)
    if a.output:a.output.write_text(raw+"\n",encoding="utf-8")
    print(raw)
if __name__=="__main__":main()
