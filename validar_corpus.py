#!/usr/bin/env python3
"""Valida procedência, direitos e isolamento dos dados antes do treinamento BACH."""
from __future__ import annotations
import argparse, hashlib, json, re
from pathlib import Path

# Conteúdo gerado por qualquer modelo de IA não é fonte elegível para treino.
ALLOWED_LICENSES={"CC0-1.0","CC-BY-3.0","CC-BY-4.0","CC-BY-SA-3.0","CC-BY-SA-4.0","Apache-2.0","Public-Domain-Verified","Original-Author","Custom-Authorized"}
LICENSE_URLS={
    "CC0-1.0":"https://creativecommons.org/publicdomain/zero/1.0/",
    "CC-BY-3.0":"https://creativecommons.org/licenses/by/3.0/",
    "CC-BY-4.0":"https://creativecommons.org/licenses/by/4.0/",
    "CC-BY-SA-3.0":"https://creativecommons.org/licenses/by-sa/3.0/",
    "CC-BY-SA-4.0":"https://creativecommons.org/licenses/by-sa/4.0/",
    "Apache-2.0":"https://www.apache.org/licenses/LICENSE-2.0",
}
FAMILY_FIELDS=("origin","authorship","task","structure")
AI_GENERATED_FLAGS=("ai_generated","synthetic","model_generated","generated_by_model")
AI_GENERATED_METADATA_FIELDS=(
    "assistant_response_origin",
    "response_origin",
    "generation_method",
    "content_origin",
    "assistant_origin",
)
AI_GENERATED_METADATA_RE=re.compile(
    r"\b(?:synthetic|synthesized|synthesised|sint[eé]tic[oa]s?|sintetizad[oa]s?|"
    r"ai[-_ ]?generated|model[-_ ]?generated|llm[-_ ]?generated|"
    r"generated[-_ ]?(?:by|from)[-_ ]?(?:an?[-_ ]?)?(?:ai|model|llm)|"
    r"(?:ai|model|llm)[-_ ]?(?:generated|produced|synthesized|synthesised))\b"
    r"|\b(?:gerad[oa]s?|produzid[oa]s?|sintetizad[oa]s?)\s+por\s+"
    r"(?:um\s+)?(?:modelo|ia|llm)\b",
    re.IGNORECASE,
)


def _ai_generated_flags(record):
    return [field for field in AI_GENERATED_FLAGS if isinstance(record,dict) and record.get(field) is True]


def _ai_generated_metadata_fields(record):
    """Detecta declarações de origem sintética mesmo sem booleanos explícitos."""
    if not isinstance(record,dict):
        return []
    blocked=[]
    for field in AI_GENERATED_METADATA_FIELDS:
        value=record.get(field)
        if isinstance(value,str) and AI_GENERATED_METADATA_RE.search(value):
            blocked.append(field)
    return blocked


def read_manifest(path):
    path=Path(path)
    if not path.is_file():
        raise ValueError(f"Manifesto ausente: {path}. Use fontes.example.json como modelo.")
    data=json.loads(path.read_text(encoding="utf-8"))
    if data.get("schema_version")!=1 or not isinstance(data.get("sources"),list):
        raise ValueError("Manifesto inválido: esperado schema_version=1 e sources como lista.")
    sources={}
    for src in data["sources"]:
        if not isinstance(src,dict):
            raise ValueError("Cada fonte precisa ser um objeto JSON.")
        sid=str(src.get("id","")).strip()
        if not sid or sid in sources:
            raise ValueError("Cada fonte precisa de id único e não vazio.")
        generated=_ai_generated_flags(src)
        if generated:
            raise ValueError(f"Fonte {sid}: sinalizadores de conteúdo gerado/sintético não são elegíveis: {', '.join(generated)}.")
        generated_metadata=_ai_generated_metadata_fields(src)
        if generated_metadata:
            raise ValueError(
                f"Fonte {sid}: metadados declaram respostas sintéticas/geradas por modelo: {', '.join(generated_metadata)}."
            )
        for field in ("title","author","license","review_note"):
            if not str(src.get(field,"")).strip():
                raise ValueError(f"Fonte {sid}: campo obrigatório ausente: {field}.")
        if src["license"] not in ALLOWED_LICENSES:
            raise ValueError(f"Fonte {sid}: licença não permitida para treinamento: {src['license']}.")
        for flag in ("training_permission","commercial_use_allowed","legal_reviewed"):
            if src.get(flag) is not True:
                raise ValueError(f"Fonte {sid}: {flag} precisa ser true e estar documentado.")
        if src.get("license") in {"CC-BY-SA-3.0","CC-BY-SA-4.0"}:
            if src.get("sharealike_obligations_reviewed") is not True:
                raise ValueError(
                    f"Fonte {sid}: obrigações ShareAlike precisam de revisão explícita."
                )
            if len(str(src.get("sharealike_review_note","")).strip()) < 30:
                raise ValueError(
                    f"Fonte {sid}: documente como as obrigações ShareAlike serão respeitadas."
                )
        if src["license"] in LICENSE_URLS:
            if str(src.get("license_url","")).strip().rstrip("/") != LICENSE_URLS[src["license"]].rstrip("/"):
                raise ValueError(f"Fonte {sid}: license_url ausente ou incompatível com {src['license']}.")
        if src["license"]=="Public-Domain-Verified" and len(str(src.get("verification_note","")).strip())<20:
            raise ValueError(f"Fonte {sid}: domínio público exige verification_note detalhada.")
        if src["license"] in {"Original-Author","Custom-Authorized"} and len(str(src.get("permission_reference","")).strip())<10:
            raise ValueError(f"Fonte {sid}: informe permission_reference verificável.")
        sources[sid]=src
    return data,sources


def _load_conversation_rows(data_path):
    path=Path(data_path)
    if not path.is_file():
        raise ValueError(f"Corpus conversacional ausente: {path}.")
    rows=[]
    for number,line in enumerate(path.read_text(encoding="utf-8").splitlines(),1):
        if not line.strip():
            continue
        try:
            row=json.loads(line)
        except json.JSONDecodeError as exc:
            raise ValueError(f"Linha {number}: JSON inválido: {exc}") from exc
        if not isinstance(row,dict):
            raise ValueError(f"Linha {number}: cada registro precisa ser um objeto JSON.")
        rows.append((number,row))
    if len(rows)<10:
        raise ValueError("São necessárias pelo menos 10 conversas válidas.")
    return rows


def conversation_messages(row,number=0):
    """Normaliza o formato legado ou uma conversa multi-turno user/assistant."""
    raw=row.get("messages")
    if raw is None:
        user=str(row.get("user","")).strip()
        assistant=str(row.get("assistant","")).strip()
        raw=[{"role":"user","content":user},{"role":"assistant","content":assistant}]
    if not isinstance(raw,list) or len(raw)<2 or len(raw)>24:
        raise ValueError(f"Linha {number}: messages precisa ter de 2 a 24 turnos.")
    normalized=[]
    expected="user"
    total=0
    for index,item in enumerate(raw,1):
        if not isinstance(item,dict):
            raise ValueError(f"Linha {number}, turno {index}: mensagem precisa ser um objeto.")
        role=str(item.get("role","")).strip().casefold()
        content=item.get("content")
        if role!=expected:
            raise ValueError(f"Linha {number}, turno {index}: turnos devem alternar user/assistant, iniciando em user.")
        if not isinstance(content,str) or not content.strip():
            raise ValueError(f"Linha {number}, turno {index}: content precisa ser texto não vazio.")
        content=content.strip()
        if len(content)>4000:
            raise ValueError(f"Linha {number}, turno {index}: content excede 4000 caracteres.")
        total+=len(content)
        normalized.append({"role":role,"content":content})
        expected="assistant" if role=="user" else "user"
    if normalized[-1]["role"]!="assistant":
        raise ValueError(f"Linha {number}: a conversa precisa terminar com uma resposta assistant.")
    if total>16000:
        raise ValueError(f"Linha {number}: conversa excede 16000 caracteres.")
    return normalized


def _family_metadata_errors(row,number):
    errors=[]
    if not str(row.get("category","")).strip():
        errors.append(f"Linha {number}: category ausente.")
    families=row.get("families")
    if not isinstance(families,dict):
        errors.append(f"Linha {number}: families precisa ser um objeto.")
        return errors
    for field in FAMILY_FIELDS:
        if not isinstance(families.get(field),str) or not families[field].strip():
            errors.append(f"Linha {number}: família {field} ausente.")
    return errors


def validate_text_corpus(data_dir,manifest_path):
    root=Path(data_dir).resolve()
    manifest,sources=read_manifest(manifest_path)
    documents=manifest.get("documents")
    if not isinstance(documents,list):
        raise ValueError("Manifesto precisa conter documents como lista.")
    listed={}
    for doc in documents:
        if not isinstance(doc,dict):
            raise ValueError("Cada documento do manifesto precisa ser um objeto.")
        rel=str(doc.get("path","")).strip()
        sid=str(doc.get("source_id","")).strip()
        p=(root/rel).resolve()
        if not rel or root not in p.parents or p.suffix.lower()!=".txt":
            raise ValueError(f"Caminho inválido: {rel}")
        if rel in listed:
            raise ValueError(f"Documento duplicado: {rel}")
        if sid not in sources:
            raise ValueError(f"source_id inexistente em {rel}: {sid}")
        generated=_ai_generated_flags(doc)
        if generated:
            raise ValueError(f"Documento {rel}: sinalizadores de conteúdo gerado/sintético não são elegíveis: {', '.join(generated)}.")
        generated_metadata=_ai_generated_metadata_fields(doc)
        if generated_metadata:
            raise ValueError(
                f"Documento {rel}: metadados declaram conteúdo sintético/gerado por modelo: {', '.join(generated_metadata)}."
            )
        if not p.is_file():
            raise ValueError(f"Documento não encontrado: {rel}")
        raw=p.read_bytes()
        if len(raw)<500:
            raise ValueError(f"Documento menor que 500 bytes: {rel}")
        expected=str(doc.get("sha256","")).strip().lower()
        if not re.fullmatch(r"[0-9a-f]{64}",expected):
            raise ValueError(f"Documento {rel}: SHA-256 ausente ou inválido no manifesto.")
        actual=hashlib.sha256(raw).hexdigest()
        if actual!=expected:
            raise ValueError(f"Documento {rel}: SHA-256 não corresponde ao conteúdo; arquivo alterado ou corrompido.")
        try:
            text=raw.decode("utf-8")
        except UnicodeDecodeError as exc:
            raise ValueError(f"Documento {rel}: arquivo não é UTF-8 válido.") from exc
        if len(text.strip())<500:
            raise ValueError(f"Documento menor que 500 caracteres: {rel}")
        listed[rel]=sid
    actual={str(p.relative_to(root)) for p in root.rglob("*.txt")}
    if actual-set(listed):
        raise ValueError("Arquivos sem origem declarada: "+", ".join(sorted(actual-set(listed))))
    if set(listed)-actual:
        raise ValueError("Documentos declarados inexistentes: "+", ".join(sorted(set(listed)-actual)))
    if len(actual)<3:
        raise ValueError("São necessários pelo menos 3 documentos .txt com fontes verificadas.")
    return {"documents":len(actual),"sources":len(sources)}


def audit_conversation_corpus(data_path,manifest_path):
    """Auditoria estrutural sem conceder permissão ou preparar dados para treino."""
    manifest_path=Path(manifest_path)
    if not manifest_path.is_file():
        raise ValueError(f"Manifesto ausente: {manifest_path}.")
    manifest=json.loads(manifest_path.read_text(encoding="utf-8"))
    if manifest.get("schema_version")!=1 or not isinstance(manifest.get("sources"),list):
        raise ValueError("Manifesto inválido: esperado schema_version=1 e sources como lista.")
    sources={}
    blockers=[]
    for src in manifest["sources"]:
        if not isinstance(src,dict):
            raise ValueError("Cada fonte precisa ser um objeto JSON.")
        sid=str(src.get("id","")).strip()
        if not sid or sid in sources:
            raise ValueError("Cada fonte precisa de id único e não vazio.")
        sources[sid]=src
        generated=_ai_generated_flags(src)
        if generated:
            blockers.append(f"Fonte {sid}: sinalizadores de conteúdo gerado/sintético não são elegíveis: {', '.join(generated)}.")
        generated_metadata=_ai_generated_metadata_fields(src)
        if generated_metadata:
            blockers.append(
                f"Fonte {sid}: metadados declaram respostas sintéticas/geradas por modelo: {', '.join(generated_metadata)}."
            )
        if src.get("license")=="AI-Generated-Original":
            blockers.append(f"Fonte {sid}: conteúdo gerado por IA não pode ser usado em treinamento.")
        for flag in ("training_permission","commercial_use_allowed","legal_reviewed"):
            if src.get(flag) is not True:
                blockers.append(f"Fonte {sid}: {flag} não está aprovado.")
        if src.get("license") not in ALLOWED_LICENSES:
            blockers.append(f"Fonte {sid}: licença não está aprovada para treinamento.")
    rows=_load_conversation_rows(data_path)
    metadata_missing=0
    for number,row in rows:
        sid=str(row.get("source_id","")).strip()
        if sid not in sources:
            raise ValueError(f"Linha {number}: source_id ausente ou não cadastrado.")
        conversation_messages(row,number)
        generated=_ai_generated_flags(row)
        if generated:
            blockers.append(f"Linha {number}: sinalizadores de conteúdo gerado/sintético não são elegíveis: {', '.join(generated)}.")
        generated_metadata=_ai_generated_metadata_fields(row)
        if generated_metadata:
            blockers.append(
                f"Linha {number}: metadados declaram resposta sintética/gerada por modelo: {', '.join(generated_metadata)}."
            )
        errors=_family_metadata_errors(row,number)
        if errors:
            metadata_missing+=1
    if metadata_missing:
        blockers.append(
            f"{metadata_missing} conversas sem category/families completos; não há isolamento independente demonstrado."
        )
    # Deduplica mensagens de bloqueio para relatório compacto.
    blockers=list(dict.fromkeys(blockers))
    return {
        "conversations":len(rows),
        "sources":len(sources),
        "family_metadata_missing":metadata_missing,
        "training_authorized":not blockers,
        "training_blockers":blockers,
        "status":"approved_for_training" if not blockers else "blocked_for_training",
    }


def validate_conversation_corpus(data_path,manifest_path):
    _,sources=read_manifest(manifest_path)
    if not sources:
        raise ValueError("Nenhuma fonte/autoria autorizada cadastrada.")
    rows=_load_conversation_rows(data_path)
    for number,row in rows:
        generated=_ai_generated_flags(row)
        if generated:
            raise ValueError(f"Linha {number}: sinalizadores de conteúdo gerado/sintético não são elegíveis: {', '.join(generated)}.")
        generated_metadata=_ai_generated_metadata_fields(row)
        if generated_metadata:
            raise ValueError(
                f"Linha {number}: metadados declaram resposta sintética/gerada por modelo: {', '.join(generated_metadata)}."
            )
        sid=str(row.get("source_id","")).strip()
        if sid not in sources:
            raise ValueError(f"Linha {number}: source_id ausente ou não cadastrado.")
        conversation_messages(row,number)
        errors=_family_metadata_errors(row,number)
        if errors:
            raise ValueError(" ".join(errors))
    for field in FAMILY_FIELDS:
        unique={str(row["families"][field]).strip() for _,row in rows}
        if len(unique)<3:
            raise ValueError(f"Diversidade insuficiente: menos de 3 famílias independentes em {field}.")
    categories={str(row["category"]).strip() for _,row in rows}
    if len(categories)<2:
        raise ValueError("Diversidade insuficiente: são necessárias pelo menos duas categorias.")
    return {"conversations":len(rows),"sources":len(sources),"categories":len(categories)}


def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--kind",choices=["text","conversation"],required=True)
    ap.add_argument("--data",required=True)
    ap.add_argument("--manifest",required=True)
    ap.add_argument("--audit-only",action="store_true",help="Audita estrutura sem aprovar ou liberar treinamento.")
    ap.add_argument("--expect-training-blocked",action="store_true",help="Exige que a auditoria confirme bloqueio de treinamento.")
    args=ap.parse_args()
    if args.expect_training_blocked and not args.audit_only:
        raise SystemExit("--expect-training-blocked exige --audit-only.")
    if args.audit_only:
        if args.kind!="conversation":
            raise SystemExit("--audit-only está disponível somente para kind=conversation.")
        result=audit_conversation_corpus(args.data,args.manifest)
        if args.expect_training_blocked and result["training_authorized"]:
            raise SystemExit("Falha: o corpus deveria permanecer bloqueado para treinamento.")
        print(json.dumps(result,ensure_ascii=False,indent=2))
        return
    result=validate_text_corpus(args.data,args.manifest) if args.kind=="text" else validate_conversation_corpus(args.data,args.manifest)
    print(json.dumps({"status":"approved_for_training_pipeline","kind":args.kind,**result},ensure_ascii=False))


if __name__=="__main__":
    main()
