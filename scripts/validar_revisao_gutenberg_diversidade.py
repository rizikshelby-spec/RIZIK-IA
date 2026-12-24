#!/usr/bin/env python3
"""Fail-closed validation for BACH's quarantined Gutenberg review proposal."""
from __future__ import annotations
import argparse, json
from pathlib import Path

def validate(path: str | Path) -> dict:
    data=json.loads(Path(path).read_text(encoding="utf-8"))
    if data.get("status") != "quarantined_pending_human_review":
        raise ValueError("A proposta deve permanecer em quarentena.")
    for key in ("training_permission","commercial_use_allowed","legal_reviewed","checkpoint_distribution_permission"):
        if data.get("legal_screening",{}).get(key) is not False:
            raise PermissionError(f"{key} precisa permanecer false.")
    for key in ("candidate_texts_added_to_active_corpus","training_started","sft_started","weights_modified","checkpoints_modified","publication_approved"):
        if data.get("safety_state",{}).get(key) is not False:
            raise PermissionError(f"{key} precisa permanecer false.")
    splits=data.get("proposed_splits",{})
    if splits.get("status") != "proposal_only_after_item_level_human_approval":
        raise PermissionError("Splits são propostas, não partições autorizadas.")
    train=splits.get("train",[]); val=splits.get("validation",[]); test=splits.get("test",[]); hold=splits.get("hold",[])
    all_rows=train+val+test+hold
    ids=[str(x.get("ebook_id","")) for x in all_rows]
    if len(ids)!=14 or len(set(ids))!=14 or "" in ids:
        raise ValueError("Esperados 14 eBooks únicos, todos classificados.")
    train_ids={str(x["ebook_id"]) for x in train}
    val_ids={str(x["ebook_id"]) for x in val}
    test_ids={str(x["ebook_id"]) for x in test}
    hold_ids={str(x["ebook_id"]) for x in hold}
    if train_ids!={"68541","69229","68635","74475","74854","67594","62896","62525"}:
        raise ValueError("Lista de treino proposta divergente.")
    if val_ids!={"67831"} or test_ids!={"69187"}:
        raise ValueError("Autores de validation/test precisam permanecer holdouts.")
    if not {"67724","67725"}.issubset(hold_ids):
        raise ValueError("Os volumes de O Guarany devem permanecer juntos em HOLD.")
    train_authors={x["author"] for x in train}
    if any(x["author"] in train_authors for x in val+test):
        raise ValueError("Validation/test devem conter autorias inéditas em relação ao treino.")
    chars=sum(int(x["clean_characters"]) for x in train)
    projections=data["projections"]
    if chars!=projections.get("candidate_train_clean_characters"):
        raise ValueError("Projeção de caracteres do treino divergente.")
    baseline=int(projections["baseline_train_literary_characters"])
    machado=int(projections["baseline_machado_train_characters"])
    lima=int(projections["baseline_lima_train_characters"])
    dominant=max(machado,lima,*[sum(int(x["clean_characters"]) for x in train if x["author"]==a) for a in train_authors])
    share=dominant/(baseline+chars)
    if round(share,4)!=round(float(projections["projected_dominant_author_share"]),4):
        raise ValueError("Projeção de concentração autoral divergente.")
    evidence=data.get("author_evidence",[])
    if len([x for x in evidence if x.get("source")])<7:
        raise ValueError("Faltam fontes biográficas independentes para as sete autorias.")
    for row in evidence:
        if "death_date" in row and "public_domain_screening_from" in row:
            expected=int(row["death_date"][:4])+71
            if row["public_domain_screening_from"] != f"{expected}-01-01":
                raise ValueError(f"Cálculo do prazo divergente para {row['author']}.")
    return {"status":"valid_quarantined_review_proposal","candidate_works":14,"proposed_train_works":len(train),"proposed_train_clean_characters":chars,"proposed_train_author_count":len(train_authors)+2,"projected_dominant_author_share":round(share,4),"training_started":False,"sft_started":False,"active_corpus_modified":False}

if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__); parser.add_argument("manifest",type=Path); args=parser.parse_args()
    print(json.dumps(validate(args.manifest),ensure_ascii=False,indent=2))
