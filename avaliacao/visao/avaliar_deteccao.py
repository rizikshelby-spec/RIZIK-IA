#!/usr/bin/env python3
"""Métrica independente de detecção de objetos: mAP@IoU=0.50."""
from __future__ import annotations
import argparse,json,math,re
from pathlib import Path
SHA256=re.compile(r"^[0-9a-f]{64}$")
def iou(a,b):
    ax1,ay1,ax2,ay2=[float(a[k]) for k in ("xmin","ymin","xmax","ymax")]
    bx1,by1,bx2,by2=[float(b[k]) for k in ("xmin","ymin","xmax","ymax")]
    inter=max(0,min(ax2,bx2)-max(ax1,bx1))*max(0,min(ay2,by2)-max(ay1,by1))
    aa=max(0,ax2-ax1)*max(0,ay2-ay1);bb=max(0,bx2-bx1)*max(0,by2-by1)
    return inter/max(1e-12,aa+bb-inter)
def validar_box(box):
    if not isinstance(box,dict):raise ValueError("Caixa delimitadora ausente.")
    vals=[box.get(k) for k in ("xmin","ymin","xmax","ymax")]
    if any(isinstance(v,bool) or not isinstance(v,(int,float)) or not math.isfinite(v) for v in vals):raise ValueError("Coordenadas inválidas.")
    if vals[2]<=vals[0] or vals[3]<=vals[1]:raise ValueError("Caixa precisa ter largura e altura positivas.")
def ap_101(recalls,precisions):
    return sum(max([p for r,p in zip(recalls,precisions) if r>=level],default=0.0) for level in (i/100 for i in range(101)))/101
def avaliar(rows,iou_threshold=0.5,minimum_map50=0.5):
    if not rows:raise ValueError("Benchmark de detecção vazio.")
    ids=set();gt_by_class={};pred_by_class={};gt_total=0
    for row in rows:
        ident=str(row.get("id","")).strip()
        if not ident or ident in ids:raise ValueError("IDs ausentes ou duplicados.")
        ids.add(ident)
        if not SHA256.fullmatch(str(row.get("image_sha256","")).lower()):raise ValueError(f"SHA-256 inválido em {ident}.")
        if not str(row.get("source_origin","")).strip():raise ValueError(f"Origem/autorização ausente em {ident}.")
        gt=row.get("ground_truth");pred=row.get("predictions")
        if not isinstance(gt,list) or not isinstance(pred,list):raise ValueError(f"ground_truth/predictions precisam ser listas em {ident}.")
        for obj in gt:
            label=str(obj.get("label","")).strip()
            if not label:raise ValueError("Classe real ausente.")
            validar_box(obj.get("box"));gt_by_class.setdefault(label,{}).setdefault(ident,[]).append(obj["box"]);gt_total+=1
        for obj in pred:
            label=str(obj.get("label","")).strip();score=obj.get("score")
            if not label or isinstance(score,bool) or not isinstance(score,(int,float)) or not math.isfinite(score) or not 0<=score<=1:raise ValueError("Classe/confiança prevista inválida.")
            validar_box(obj.get("box"));pred_by_class.setdefault(label,[]).append({"image_id":ident,"score":float(score),"box":obj["box"]})
    if gt_total==0:raise ValueError("O conjunto precisa conter ao menos uma caixa real anotada.")
    per_class={};aps=[];tp_total=fp_total=0
    for label,images in sorted(gt_by_class.items()):
        total_gt=sum(map(len,images.values()));matched={ident:set() for ident in images}
        predictions=sorted(pred_by_class.get(label,[]),key=lambda x:x["score"],reverse=True)
        tp=[];fp=[]
        for p in predictions:
            boxes=images.get(p["image_id"],[]);best_iou=0;best_idx=None
            for idx,box in enumerate(boxes):
                if idx in matched.get(p["image_id"],set()):continue
                score=iou(p["box"],box)
                if score>best_iou:best_iou=score;best_idx=idx
            if best_idx is not None and best_iou>=iou_threshold:matched[p["image_id"]].add(best_idx);tp.append(1);fp.append(0)
            else:tp.append(0);fp.append(1)
        cum_tp=cum_fp=0;recalls=[];precisions=[]
        for t,f in zip(tp,fp):
            cum_tp+=t;cum_fp+=f;recalls.append(cum_tp/total_gt);precisions.append(cum_tp/max(1,cum_tp+cum_fp))
        ap=ap_101(recalls,precisions);aps.append(ap);tp_total+=sum(tp);fp_total+=sum(fp)
        per_class[label]={"ground_truth":total_gt,"predictions":len(predictions),"true_positives":sum(tp),"false_positives":sum(fp),"average_precision":round(ap,4)}
    mean_ap=sum(aps)/len(aps) if aps else 0;recall=tp_total/max(1,gt_total);precision=tp_total/max(1,tp_total+fp_total)
    return {"status":"completed","cases":len(rows),"iou_threshold":iou_threshold,"map50":round(mean_ap,4),"precision":round(precision,4),"recall":round(recall,4),"ground_truth_objects":gt_total,"true_positives":tp_total,"false_positives":fp_total,"per_class":per_class,"minimum_map50":minimum_map50,"passed":mean_ap>=minimum_map50 and recall>=0.5,"manual_review_required":True,"note":"mAP@0.50 mede classes/caixas anotadas; não comprova compreensão visual geral nem VQA."}
def main():
    p=argparse.ArgumentParser();p.add_argument("input",type=Path);p.add_argument("--output",type=Path);a=p.parse_args()
    rows=[json.loads(x) for x in a.input.read_text(encoding="utf-8").splitlines() if x.strip()]
    report=avaliar(rows);raw=json.dumps(report,ensure_ascii=False,indent=2)
    if a.output:a.output.write_text(raw+"\n",encoding="utf-8")
    print(raw)
if __name__=="__main__":main()
