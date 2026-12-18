#!/usr/bin/env python3
"""Valida procedência e permissão dos dados antes do treinamento BACH."""
from __future__ import annotations
import argparse, hashlib, json, re
from pathlib import Path

ALLOWED_LICENSES={"CC0-1.0","CC-BY-4.0","CC-BY-SA-4.0","Public-Domain-Verified","Original-Author","Custom-Authorized","AI-Generated-Original","Apache-2.0"}
CC_LICENSE_URLS={
    "CC0-1.0":"https://creativecommons.org/publicdomain/zero/1.0/",
    "CC-BY-4.0":"https://creativecommons.org/licenses/by/4.0/",
    "CC-BY-SA-4.0":"https://creativecommons.org/licenses/by-sa/4.0/",
}

def read_manifest(path):
    path=Path(path)
    if not path.is_file(): raise ValueError(f"Manifesto ausente: {path}. Use fontes.example.json como modelo.")
    data=json.loads(path.read_text(encoding="utf-8"))
    if data.get("schema_version")!=1 or not isinstance(data.get("sources"),list):
        raise ValueError("Manifesto inválido: esperado schema_version=1 e sources como lista.")
    sources={}
    for src in data["sources"]:
        sid=str(src.get("id","")).strip()
        if not sid or sid in sources: raise ValueError("Cada fonte precisa de id único e não vazio.")
        for field in ("title","author","license","review_note"):
            if not str(src.get(field,"")).strip(): raise ValueError(f"Fonte {sid}: campo obrigatório ausente: {field}.")
        if src["license"] not in ALLOWED_LICENSES: raise ValueError(f"Fonte {sid}: licença não permitida: {src['license']}.")
        if src["license"]=="AI-Generated-Original":
            if src.get("training_permission") is not True:
                raise ValueError(f"Fonte {sid}: training_permission precisa ser true.")
            if src.get("commercial_use_allowed") is not False:
                raise ValueError(f"Fonte {sid}: conteúdo gerado por IA fica bloqueado para uso comercial até revisão.")
            if src.get("legal_reviewed") is not False:
                raise ValueError(f"Fonte {sid}: não declare revisão jurídica não realizada.")
            if len(str(src.get("permission_reference","")).strip())<20:
                raise ValueError(f"Fonte {sid}: informe a autorização/contexto de criação.")
        elif src["license"]=="Apache-2.0":
            # A licença declarada pelo publicador permite o piloto interno, mas
            # não equivale a revisão da proveniência de cada prompt/elemento de terceiro.
            if src.get("training_permission") is not True:
                raise ValueError(f"Fonte {sid}: treinamento experimental precisa estar autorizado.")
            if src.get("research_only") is not True:
                raise ValueError(f"Fonte {sid}: Apache-2.0 precisa permanecer research_only até revisão própria.")
            if src.get("commercial_use_allowed") is not False or src.get("legal_reviewed") is not False:
                raise ValueError(f"Fonte {sid}: uso comercial/publicação permanecem bloqueados até revisão própria.")
            if str(src.get("license_url","")).rstrip("/") != "https://www.apache.org/licenses/LICENSE-2.0":
                raise ValueError(f"Fonte {sid}: license_url ausente ou incompatível com Apache-2.0.")
            if not re.fullmatch(r"[0-9a-f]{40}",str(src.get("revision",""))):
                raise ValueError(f"Fonte {sid}: revisão imutável de 40 caracteres ausente.")
            if len(str(src.get("permission_reference","")).strip())<20:
                raise ValueError(f"Fonte {sid}: informe a base de autorização experimental.")
        else:
            for flag in ("training_permission","commercial_use_allowed","legal_reviewed"):
                if src.get(flag) is not True: raise ValueError(f"Fonte {sid}: {flag} precisa ser true.")
        if src["license"] in CC_LICENSE_URLS:
            if str(src.get("license_url","")).strip().rstrip("/") != CC_LICENSE_URLS[src["license"]].rstrip("/"):
                raise ValueError(f"Fonte {sid}: license_url ausente ou incompatível com {src['license']}.")
        if src["license"]=="Public-Domain-Verified" and len(str(src.get("verification_note","")).strip())<20:
            raise ValueError(f"Fonte {sid}: domínio público exige verification_note detalhada.")
        if src["license"] in {"Original-Author","Custom-Authorized"} and not str(src.get("permission_reference","")).strip():
            raise ValueError(f"Fonte {sid}: informe permission_reference.")
        sources[sid]=src
    return data,sources

def validate_text_corpus(data_dir,manifest_path):
    root=Path(data_dir).resolve(); manifest,sources=read_manifest(manifest_path)
    documents=manifest.get("documents")
    if not isinstance(documents,list): raise ValueError("Manifesto precisa conter documents como lista.")
    listed={}
    for doc in documents:
        rel=str(doc.get("path","")).strip(); sid=str(doc.get("source_id","")).strip()
        p=(root/rel).resolve()
        if not rel or root not in p.parents or p.suffix.lower()!=".txt": raise ValueError(f"Caminho inválido: {rel}")
        if rel in listed: raise ValueError(f"Documento duplicado: {rel}")
        if sid not in sources: raise ValueError(f"source_id inexistente em {rel}: {sid}")
        if not p.is_file(): raise ValueError(f"Documento não encontrado: {rel}")
        raw=p.read_bytes()
        if len(raw)<500: raise ValueError(f"Documento menor que 500 bytes: {rel}")
        expected=str(doc.get("sha256","")).strip().lower()
        if not re.fullmatch(r"[0-9a-f]{64}",expected):
            raise ValueError(f"Documento {rel}: SHA-256 ausente ou inválido no manifesto.")
        actual=hashlib.sha256(raw).hexdigest()
        if actual!=expected:
            raise ValueError(f"Documento {rel}: SHA-256 não corresponde ao conteúdo; arquivo alterado ou corrompido.")
        try: text=raw.decode("utf-8")
        except UnicodeDecodeError as exc: raise ValueError(f"Documento {rel}: arquivo não é UTF-8 válido.") from exc
        if len(text.strip())<500: raise ValueError(f"Documento menor que 500 caracteres: {rel}")
        listed[rel]=sid
    actual={str(p.relative_to(root)) for p in root.rglob("*.txt")}
    if actual-set(listed): raise ValueError("Arquivos sem origem declarada: "+", ".join(sorted(actual-set(listed))))
    if set(listed)-actual: raise ValueError("Documentos declarados inexistentes: "+", ".join(sorted(set(listed)-actual)))
    if len(actual)<3: raise ValueError("São necessários pelo menos 3 documentos .txt com fontes verificadas.")
    return {"documents":len(actual),"sources":len(sources)}

def is_non_reasoning_subset(value):
    subset=str(value or "").casefold().replace("_","-")
    return subset.endswith(("-no-reasoning","-no-cot","-instruct"))

def validate_conversation_corpus(data_path,manifest_path):
    path=Path(data_path); _,sources=read_manifest(manifest_path)
    if not sources: raise ValueError("Nenhuma fonte/autoria autorizada cadastrada.")
    raw=path.read_bytes()
    try: text=raw.decode("utf-8")
    except UnicodeDecodeError as exc: raise ValueError("Corpus conversacional não é UTF-8 válido.") from exc
    count=0; seen_samples=set()
    for number,line in enumerate(text.splitlines(),1):
        if not line.strip(): continue
        try: row=json.loads(line)
        except json.JSONDecodeError as exc: raise ValueError(f"Linha {number}: JSON inválido: {exc}") from exc
        sid=str(row.get("source_id","")).strip()
        if sid not in sources: raise ValueError(f"Linha {number}: source_id ausente ou não cadastrado.")
        if not str(row.get("user","")).strip() or not str(row.get("assistant","")).strip():
            raise ValueError(f"Linha {number}: user/assistant obrigatórios.")
        if any(marker in str(row.get("assistant","")).lower() for marker in ("<think>","</think>")):
            raise ValueError(f"Linha {number}: rastros <think> não são aceitos no SFT.")
        source=sources[sid]
        if source.get("license")=="Apache-2.0":
            sample_id=str(row.get("sample_id","")).strip()
            family_id=str(row.get("family_id","")).strip()
            subset=str(row.get("subset","")).strip()
            if not sample_id or sample_id in seen_samples:
                raise ValueError(f"Linha {number}: sample_id ausente ou duplicado.")
            if not re.fullmatch(r"[0-9a-f]{24}",family_id):
                raise ValueError(f"Linha {number}: family_id ausente ou inválido.")
            if subset not in source.get("subsets",[]) or not is_non_reasoning_subset(subset):
                raise ValueError(f"Linha {number}: subconjunto não autorizado para este piloto: {subset}.")
            if row.get("quality_status")!="upstream_llm_filtered_not_human_reviewed":
                raise ValueError(f"Linha {number}: estado de qualidade/procedência ausente ou inesperado.")
            seen_samples.add(sample_id)
        count+=1
    if count<10: raise ValueError("São necessárias pelo menos 10 conversas válidas.")
    for source in sources.values():
        if source.get("license")=="Apache-2.0":
            expected=str(source.get("dataset_sha256","")).lower()
            if not re.fullmatch(r"[0-9a-f]{64}",expected):
                raise ValueError("Fonte Apache-2.0: dataset_sha256 ausente ou inválido.")
            actual=hashlib.sha256(raw).hexdigest()
            if actual!=expected:
                raise ValueError("Corpus GigaVerbo alterado: SHA-256 não corresponde ao manifesto.")
    return {"conversations":count,"sources":len(sources)}

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--kind",choices=["text","conversation"],required=True)
    ap.add_argument("--data",required=True); ap.add_argument("--manifest",required=True)
    args=ap.parse_args()
    result=validate_text_corpus(args.data,args.manifest) if args.kind=="text" else validate_conversation_corpus(args.data,args.manifest)
    print(json.dumps({"status":"approved_for_training_pipeline","kind":args.kind,**result},ensure_ascii=False))
if __name__=="__main__": main()
