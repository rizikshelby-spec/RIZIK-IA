#!/usr/bin/env python3
"""Treino conversacional supervisionado do modelo próprio BACH, sem outro modelo."""
from __future__ import annotations
import argparse, hashlib, json, math, random, re, unicodedata
from datetime import date
from pathlib import Path
import torch
from torch.nn import functional as F
from motor_generativo import BACHGPT
from tokenizador_bpe import ByteBPETokenizer
from validar_corpus import validate_conversation_corpus, conversation_messages

# Piso compartilhado entre o splitter e o preflight: cada holdout externo
# precisa conter ao menos 26 conversas, além de três famílias de autoria.
MIN_EXTERNAL_HOLDOUT_EXAMPLES = 26

SOURCE_REVIEW_ROLES = (
    ("content_review", "content_quality"),
    ("independent_rights_review", "rights_and_license"),
    ("commercial_review", "commercial_and_checkpoint_scope"),
)
SOURCE_REVIEW_BASE_FIELDS = {
    "reviewer_pseudonym", "decision", "review_date", "evidence_ref",
    "independent_from_project_owner", "document_sha256",
}
SOURCE_REVIEW_SCOPE_FIELDS = {
    "content_review": (
        "edition_integrity_verified", "third_party_materials_reviewed", "privacy_reviewed"
    ),
    "independent_rights_review": (
        "jurisdiction_brazil", "rights_verified", "training_permitted", "adaptation_permitted"
    ),
    "commercial_review": (
        "model_training_permitted", "commercial_use_permitted",
        "checkpoint_distribution_permitted"
    ),
}
SOURCE_SHA256_RE = re.compile(r"^[a-fA-F0-9]{64}$")
SOURCE_EVIDENCE_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._:-]{2,127}$")


def _independent_source_review_blockers(source, source_id):
    blockers = []
    reviewed_hash = str(source.get("reviewed_document_sha256", "")).strip().lower()
    expected_hash = str(
        source.get("dataset_file_sha256")
        or source.get("document_sha256")
        or source.get("sha256")
        or ""
    ).strip().lower()
    if not SOURCE_SHA256_RE.fullmatch(reviewed_hash):
        blockers.append(f"{source_id}: reviewed_document_sha256 ausente/inválido.")
    if not SOURCE_SHA256_RE.fullmatch(expected_hash):
        blockers.append(f"{source_id}: SHA-256 do documento-fonte exato ausente/inválido.")
    elif reviewed_hash != expected_hash:
        blockers.append(f"{source_id}: reviewed_document_sha256 não corresponde ao documento-fonte fixado.")

    reviewer_ids = []
    for field, role in SOURCE_REVIEW_ROLES:
        review = source.get(field)
        if not isinstance(review, dict):
            blockers.append(f"{source_id}: falta {field} independente ({role}).")
            continue
        missing = sorted(SOURCE_REVIEW_BASE_FIELDS - set(review))
        if missing:
            blockers.append(f"{source_id}: {field} sem campos obrigatórios: {', '.join(missing)}.")
            continue
        reviewer = str(review.get("reviewer_pseudonym", "")).strip()
        if not reviewer:
            blockers.append(f"{source_id}: {field}.reviewer_pseudonym ausente.")
        else:
            reviewer_ids.append(reviewer.casefold())
        if review.get("decision") != "approved":
            blockers.append(f"{source_id}: {field} não está aprovado.")
        try:
            date.fromisoformat(str(review.get("review_date", "")))
        except (TypeError, ValueError):
            blockers.append(f"{source_id}: {field}.review_date inválida.")
        evidence = str(review.get("evidence_ref", "")).strip()
        if not SOURCE_EVIDENCE_RE.fullmatch(evidence):
            blockers.append(f"{source_id}: {field}.evidence_ref ausente/inválida.")
        if review.get("independent_from_project_owner") is not True:
            blockers.append(f"{source_id}: {field} não confirma independência do proprietário.")
        if str(review.get("document_sha256", "")).strip().lower() != reviewed_hash:
            blockers.append(f"{source_id}: {field}.document_sha256 não corresponde ao texto revisado.")
        for scope_field in SOURCE_REVIEW_SCOPE_FIELDS[field]:
            if review.get(scope_field) is not True:
                blockers.append(f"{source_id}: {field}.{scope_field} não está aprovado.")
    if len(reviewer_ids) == len(SOURCE_REVIEW_ROLES) and len(set(reviewer_ids)) != len(SOURCE_REVIEW_ROLES):
        blockers.append(f"{source_id}: revisores de conteúdo, direitos e comercial não são três pessoas distintas.")

    owner_authorization = source.get("training_authorization")
    if not isinstance(owner_authorization, dict) or owner_authorization.get("approved") is not True or owner_authorization.get("explicit_owner_approval") is not True:
        blockers.append(f"{source_id}: autorização explícita do proprietário ausente.")
    for flag in ("training_permission", "commercial_use_allowed", "legal_reviewed"):
        if source.get(flag) is not True:
            blockers.append(f"{source_id}: {flag} não está aprovado após as revisões independentes.")
    return blockers


def build_training_provenance(data_path):
    """Vincula o checkpoint ao corpus e ao manifesto de permissões exatos."""
    data_path=Path(data_path)
    source_manifest_path=data_path.parent/"fontes.json"
    if not data_path.is_file() or not source_manifest_path.is_file():
        raise ValueError("Corpus conversacional ou manifesto de fontes ausente.")
    raw_manifest=source_manifest_path.read_bytes()
    raw_data=data_path.read_bytes()
    try:
        manifest=json.loads(raw_manifest.decode("utf-8"))
        rows=[json.loads(line) for line in raw_data.decode("utf-8").splitlines() if line.strip()]
    except (UnicodeDecodeError,json.JSONDecodeError) as exc:
        raise ValueError(f"Corpus/manifesto inválido para registrar proveniência: {exc}") from exc
    sources=manifest.get("sources") if isinstance(manifest,dict) else None
    if not isinstance(sources,list):
        raise ValueError("Manifesto de fontes precisa conter uma lista sources.")
    by_id={}
    for source in sources:
        if not isinstance(source,dict) or not str(source.get("id","")).strip():
            raise ValueError("Manifesto contém fonte sem id válido.")
        source_id=str(source["id"]).strip()
        if source_id in by_id:
            raise ValueError(f"Manifesto contém id de fonte duplicado: {source_id}.")
        by_id[source_id]=source
    used=set()
    for number,row in enumerate(rows,1):
        if not isinstance(row,dict):
            raise ValueError(f"Linha {number}: registro do corpus precisa ser um objeto.")
        source_id=str(row.get("source_id","")).strip()
        if not source_id or source_id not in by_id:
            raise ValueError(f"Linha {number}: source_id ausente ou não cadastrado.")
        used.add(source_id)
    if not used:
        raise ValueError("Corpus não contém source_id para vincular à proveniência.")
    revoked=[source_id for source_id in sorted(used) if by_id[source_id].get("training_permission") is not True]
    if revoked:
        raise ValueError("Treinamento bloqueado: permissões revogadas ou ausentes para: "+", ".join(revoked))
    review_blockers = []
    for source_id in sorted(used):
        review_blockers.extend(_independent_source_review_blockers(by_id[source_id], source_id))
    if review_blockers:
        raise ValueError(
            "Treinamento bloqueado por revisões independentes incompletas: "
            + " ".join(dict.fromkeys(review_blockers))
        )
    return {
        "dataset_sha256":hashlib.sha256(raw_data).hexdigest(),
        "source_manifest_sha256":hashlib.sha256(raw_manifest).hexdigest(),
        "training_source_ids":sorted(used),
        "training_sources":[
            {
                "id":source_id,
                "license":str(by_id[source_id].get("license","")),
                "training_permission":True,
                "reviewed_document_sha256":str(by_id[source_id]["reviewed_document_sha256"]),
                "independent_reviews_approved":True
            }
            for source_id in sorted(used)
        ]
    }

def _normalize_key(value):
    return " ".join(unicodedata.normalize("NFKC",str(value)).casefold().split())

SFT_MIN_TRAIN_CONVERSATIONS = 500
SFT_MIN_TRAIN_ASSISTANT_TOKENS = 500_000
SFT_MIN_VALIDATION_CONVERSATIONS = MIN_EXTERNAL_HOLDOUT_EXAMPLES
SFT_MIN_TEST_CONVERSATIONS = MIN_EXTERNAL_HOLDOUT_EXAMPLES
SFT_MIN_CATEGORIES = 5
SFT_MIN_SOURCES = 2
SFT_EXPECTED_FROZEN_PROMPTS = 31


def validate_base_pretraining_approval(base_dir):
    """Aceita SFT somente sobre uma base cujo preflight estrito e hashes foram preservados."""
    root = Path(base_dir)
    manifest_path = root / "manifest.json"
    checkpoint_path = root / "bach_core.pt"
    tokenizer_path = root / "tokenizer.json"
    sources_path = root / "fontes.json"
    preflight_path = root / "preflight-strict-pretraining.json"
    required_paths = (manifest_path, checkpoint_path, tokenizer_path, sources_path, preflight_path)
    missing = [str(path) for path in required_paths if not path.is_file()]
    if missing:
        raise ValueError("SFT bloqueado: faltam artefatos da base aprovada: " + ", ".join(missing))

    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    preflight = json.loads(preflight_path.read_text(encoding="utf-8"))
    sources_hash = hashlib.sha256(sources_path.read_bytes()).hexdigest()
    checkpoint_hash = hashlib.sha256(checkpoint_path.read_bytes()).hexdigest()
    tokenizer_hash = hashlib.sha256(tokenizer_path.read_bytes()).hexdigest()
    preflight_hash = hashlib.sha256(preflight_path.read_bytes()).hexdigest()

    expected = {
        "strict_preflight_status": "passed",
        "strict_preflight_sha256": preflight_hash,
        "strict_preflight_source_manifest_sha256": sources_hash,
        "split_manifest_sha256": sources_hash,
        "checkpoint_sha256": checkpoint_hash,
        "tokenizer_sha256": tokenizer_hash,
    }
    mismatches = [key for key, value in expected.items() if manifest.get(key) != value]
    if mismatches:
        raise ValueError(
            "SFT bloqueado: manifesto da base não corresponde ao preflight/arquivos reais: "
            + ", ".join(mismatches)
        )
    if preflight.get("source_manifest_sha256") != sources_hash:
        raise ValueError("SFT bloqueado: preflight não corresponde ao manifesto de fontes real.")
    if preflight.get("status") != "passed":
        raise ValueError("SFT bloqueado: preflight estrito da base não está aprovado.")
    if any(preflight.get(flag) is not False for flag in ("training_started", "sft_started", "checkpoint_modified")):
        raise ValueError("SFT bloqueado: relatório estrito da base contém estado de treino/checkpoint inesperado.")
    if manifest.get("minimum_train_scale_gate_passed") is not True:
        raise ValueError("SFT bloqueado: manifesto da base não registra o gate mínimo de escala aprovado.")
    ratio = manifest.get("train_tokens_per_parameter")
    if not isinstance(ratio, (int, float)) or isinstance(ratio, bool) or ratio < 20.0:
        raise ValueError("SFT bloqueado: base não atingiu 20 tokens BPE por parâmetro.")
    summary = preflight.get("summary") or {}
    if summary.get("train_tokens") != manifest.get("train_tokens"):
        raise ValueError("SFT bloqueado: tokens do preflight divergem do manifesto da base.")
    if summary.get("parameter_count") != manifest.get("parameters"):
        raise ValueError("SFT bloqueado: parâmetros do preflight divergem do manifesto da base.")
    if summary.get("tokens_per_parameter") != ratio:
        raise ValueError("SFT bloqueado: razão tokens/parâmetro diverge do preflight.")
    return {
        "status": "passed",
        "checkpoint_sha256": checkpoint_hash,
        "tokenizer_sha256": tokenizer_hash,
        "source_manifest_sha256": sources_hash,
        "strict_preflight_sha256": preflight_hash,
        "train_tokens": manifest["train_tokens"],
        "parameters": manifest["parameters"],
        "train_tokens_per_parameter": ratio,
    }


def audit_sft_readiness(train_rows, validation_rows, test_rows, train_windows, frozen_cases_path):
    """Verifica os gates operacionais sem usar o benchmark congelado como material de treino."""
    blockers = []
    train_tokens = sum(int(sum(window[2])) for window in train_windows)
    train_sources = {str(row.get("source_id", "")).strip() for row in train_rows}
    train_categories = {str(row.get("category", "")).strip() for row in train_rows}
    train_sources.discard("")
    train_categories.discard("")

    if len(train_rows) < SFT_MIN_TRAIN_CONVERSATIONS:
        blockers.append(
            f"Conversas internas de treino: {len(train_rows)}; mínimo {SFT_MIN_TRAIN_CONVERSATIONS}."
        )
    if train_tokens < SFT_MIN_TRAIN_ASSISTANT_TOKENS:
        blockers.append(
            f"Tokens-alvo assistant: {train_tokens}; mínimo {SFT_MIN_TRAIN_ASSISTANT_TOKENS}."
        )
    if len(validation_rows) < SFT_MIN_VALIDATION_CONVERSATIONS:
        blockers.append(
            f"Holdout interno de validação: {len(validation_rows)}; mínimo {SFT_MIN_VALIDATION_CONVERSATIONS}."
        )
    if len(test_rows) < SFT_MIN_TEST_CONVERSATIONS:
        blockers.append(
            f"Holdout interno de teste: {len(test_rows)}; mínimo {SFT_MIN_TEST_CONVERSATIONS}."
        )
    if len(train_categories) < SFT_MIN_CATEGORIES:
        blockers.append(
            f"Categorias no treino: {len(train_categories)}; mínimo {SFT_MIN_CATEGORIES}."
        )
    if len(train_sources) < SFT_MIN_SOURCES:
        blockers.append(
            f"Fontes distintas no treino: {len(train_sources)}; mínimo {SFT_MIN_SOURCES}."
        )

    family_overlaps = []
    for field in ("origin", "authorship", "task", "structure"):
        partitions = []
        for rows in (train_rows, validation_rows, test_rows):
            values = {
                _normalize_key(row.get("families", {}).get(field, ""))
                for row in rows
                if isinstance(row.get("families"), dict)
            }
            values.discard("")
            partitions.append(values)
        for left, right, left_name, right_name in (
            (partitions[0], partitions[1], "train", "validation"),
            (partitions[0], partitions[2], "train", "test"),
            (partitions[1], partitions[2], "validation", "test"),
        ):
            overlap = left.intersection(right)
            if overlap:
                family_overlaps.append({"field": field, "left": left_name, "right": right_name, "count": len(overlap)})
    if family_overlaps:
        blockers.append("Famílias de proveniência atravessam splits internos.")

    frozen_path = Path(frozen_cases_path)
    if not frozen_path.is_file():
        blockers.append("Arquivo dos 31 casos congelados ausente; não foi possível executar a checagem de integridade.")
        frozen_case_count = 0
        collision_count = 0
    else:
        frozen_prompts = set()
        for number, line in enumerate(frozen_path.read_text(encoding="utf-8").splitlines(), 1):
            if not line.strip():
                continue
            try:
                item = json.loads(line)
            except json.JSONDecodeError as exc:
                raise ValueError(f"Benchmark congelado inválido na linha {number}: {exc}") from exc
            prompt = _normalize_key(item.get("prompt", ""))
            if not prompt:
                raise ValueError(f"Benchmark congelado sem prompt na linha {number}.")
            frozen_prompts.add(prompt)
        frozen_case_count = len(frozen_prompts)
        if frozen_case_count != SFT_EXPECTED_FROZEN_PROMPTS:
            blockers.append(
                f"Casos congelados encontrados: {frozen_case_count}; esperado {SFT_EXPECTED_FROZEN_PROMPTS}."
            )
        training_prompts = set()
        all_rows = list(train_rows) + list(validation_rows) + list(test_rows)
        for row in all_rows:
            messages = row.get("messages") or [{"role": "user", "content": row.get("user", "")}]
            training_prompts.update(
                _normalize_key(item.get("content", ""))
                for item in messages
                if item.get("role") == "user" and _normalize_key(item.get("content", ""))
            )
        collision_count = len(frozen_prompts.intersection(training_prompts))
        if collision_count:
            blockers.append(
                f"Colisões exatas com prompts dos casos congelados: {collision_count}."
            )

    return {
        "schema_version": 1,
        "status": "passed" if not blockers else "blocked",
        "blockers": blockers,
        "train_conversations": len(train_rows),
        "validation_conversations": len(validation_rows),
        "test_conversations": len(test_rows),
        "train_assistant_tokens": train_tokens,
        "train_sources": sorted(train_sources),
        "train_categories": sorted(train_categories),
        "family_overlaps": family_overlaps,
        "frozen_case_count": frozen_case_count,
        "frozen_prompt_collisions": collision_count,
        "training_started": False,
        "optimizer_created": False,
        "checkpoint_modified": False,
    }



def load_conversations(path):
    rows=[]
    seen=set()
    for number,line in enumerate(Path(path).read_text(encoding="utf-8").splitlines(),1):
        if not line.strip():
            continue
        try:
            obj=json.loads(line)
        except json.JSONDecodeError as exc:
            raise ValueError(f"Linha {number}: JSON inválido: {exc}") from exc
        if not isinstance(obj,dict):
            raise ValueError(f"Linha {number}: cada linha precisa ser um objeto JSON.")
        messages=conversation_messages(obj,number)
        user="\n".join(item["content"] for item in messages if item["role"]=="user")
        assistant="\n".join(item["content"] for item in messages if item["role"]=="assistant")
        source_id=str(obj.get("source_id","")).strip()
        category=str(obj.get("category","")).strip()
        families=obj.get("families")
        if not source_id or not category:
            raise ValueError(f"Linha {number}: source_id e category são obrigatórios.")
        if not isinstance(families,dict) or any(not isinstance(families.get(field),str) or not families[field].strip()
                                                 for field in ("origin","authorship","task","structure")):
            raise ValueError(f"Linha {number}: informe families.origin/authorship/task/structure.")
        family_key=tuple((field,_normalize_key(families[field])) for field in ("origin","authorship","task","structure"))
        transcript_key=tuple((item["role"],_normalize_key(item["content"])) for item in messages)
        key=(transcript_key,source_id,category,family_key)
        if key in seen:
            continue
        seen.add(key)
        source_record_ids=obj.get("source_record_ids", [])
        if not isinstance(source_record_ids, list) or any(
            not isinstance(value, str) or not value.strip() for value in source_record_ids
        ):
            raise ValueError(f"Linha {number}: source_record_ids precisa ser uma lista de identificadores textuais.")
        training_signal=obj.get("training_signal")
        if training_signal is not None and training_signal not in {"human_rank_0"}:
            raise ValueError(f"Linha {number}: training_signal não permitido: {training_signal!r}.")
        normalized_row={
            "user":user,
            "assistant":assistant,
            "messages":messages,
            "source_id":source_id,
            "category":category,
            "families":{field:str(families[field]).strip() for field in ("origin","authorship","task","structure")}
        }
        if source_record_ids:
            normalized_row["source_record_ids"]=list(source_record_ids)
        if training_signal is not None:
            normalized_row["training_signal"]=training_signal
        rows.append(normalized_row)
    if len(rows)<10:
        raise ValueError("Adicione pelo menos 10 conversas válidas em formato JSONL.")
    return rows

def split_conversations(rows,seed=20261213):
    """Separa componentes por cada turno user e por todas as famílias de proveniência.

    Comparar apenas row["user"] (a concatenação dos turnos) deixa escapar
    perguntas repetidas quando duas conversas têm históricos diferentes.
    Cada turno user precisa pertencer a um único split.
    """
    if not isinstance(rows,list) or len(rows)<3:
        raise ValueError("São necessárias pelo menos três conversas independentes.")
    parent=list(range(len(rows)))
    rank=[0]*len(rows)

    def find(item):
        while parent[item]!=item:
            parent[item]=parent[parent[item]]
            item=parent[item]
        return item

    def union(left,right):
        a,b=find(left),find(right)
        if a==b:
            return
        if rank[a]<rank[b]:
            a,b=b,a
        parent[b]=a
        if rank[a]==rank[b]:
            rank[a]+=1

    owners={}
    for index,row in enumerate(rows):
        messages=row.get("messages")
        if isinstance(messages,list) and messages:
            questions=[
                _normalize_key(item.get("content",""))
                for item in messages
                if isinstance(item,dict) and item.get("role")=="user"
            ]
        else:
            questions=[_normalize_key(row.get("user",""))]
        questions=[question for question in questions if question]
        if not questions:
            raise ValueError(f"Registro {index}: pergunta vazia não pode ser separada.")
        keys=[("question",question) for question in set(questions)]
        families=row.get("families")
        if not isinstance(families,dict):
            raise ValueError(f"Registro {index}: metadados families ausentes.")
        for field in ("origin","authorship","task","structure"):
            value=families.get(field)
            if not isinstance(value,str) or not value.strip():
                raise ValueError(f"Registro {index}: família {field} ausente.")
            keys.append(("family:"+field,_normalize_key(value)))
        for key in keys:
            if key in owners:
                union(index,owners[key])
            else:
                owners[key]=index

    components={}
    for index,row in enumerate(rows):
        components.setdefault(find(index),[]).append(row)
    groups=list(components.values())
    if len(groups)<3:
        raise ValueError(
            f"Isolamento independente bloqueado: apenas {len(groups)} famílias conectadas; "
            "são necessárias pelo menos 3 para treino, validação e teste."
        )
    rng = random.Random(seed)
    rng.shuffle(groups)

    minimum_groups_per_split = 3
    minimum_train_examples = 10
    minimum_holdout_examples = MIN_EXTERNAL_HOLDOUT_EXAMPLES

    if len(groups) < minimum_groups_per_split * 3:
        raise ValueError(
            f"Isolamento independente bloqueado: apenas {len(groups)} componentes; "
            f"são necessários pelo menos {minimum_groups_per_split * 3} "
            "(3 por partição)."
        )

    # Aloca componentes inteiros aos dois holdouts até que cada um tenha
    # pelo menos três componentes e 26 exemplos. A seleção best-fit evita
    # reservar apenas grupos unitários quando existem componentes médios.
    # Empates dependem da semente; nenhum grupo é dividido ou compartilhado.
    remaining = list(groups)
    holdouts = {
        "validation": [],
        "test": [],
    }
    holdout_sizes = {"validation": 0, "test": 0}
    tie_order = ["validation", "test"]
    rng.shuffle(tie_order)

    def holdout_complete(name):
        return (
            len(holdouts[name]) >= minimum_groups_per_split
            and holdout_sizes[name] >= minimum_holdout_examples
        )

    def choose_holdout_component(name):
        current_size = holdout_sizes[name]
        deficit = max(0, minimum_holdout_examples - current_size)
        if current_size < minimum_holdout_examples:
            fitting = [group for group in remaining if len(group) <= deficit]
            if fitting:
                # Prefere o menor componente que cabe no déficit. Assim,
                # famílias grandes permanecem no treino quando os grupos
                # pequenos independentes já bastam para os holdouts.
                return min(fitting, key=len)
            # Nenhum grupo cabe no déficit: escolhe o menor excesso possível.
            return min(remaining, key=len)
        # Já atingiu o tamanho; só faltam componentes independentes.
        return min(remaining, key=len)

    while not all(holdout_complete(name) for name in ("validation", "test")):
        incomplete = [
            name for name in ("validation", "test")
            if not holdout_complete(name)
        ]
        name = min(
            incomplete,
            key=lambda item: (
                min(
                    len(holdouts[item]) / minimum_groups_per_split,
                    holdout_sizes[item] / minimum_holdout_examples,
                ),
                tie_order.index(item),
            ),
        )
        group = choose_holdout_component(name)
        remaining.remove(group)
        holdouts[name].append(group)
        holdout_sizes[name] += len(group)

    if (
        len(remaining) < minimum_groups_per_split
        or sum(len(group) for group in remaining) < minimum_train_examples
    ):
        raise ValueError(
            "Treino bloqueado: holdouts independentes deixariam apenas "
            f"{len(remaining)} componentes e "
            f"{sum(len(group) for group in remaining)} exemplos; "
            f"mínimo operacional {minimum_groups_per_split} componentes e "
            f"{minimum_train_examples} exemplos."
        )

    train_groups = remaining
    val_groups = holdouts["validation"]
    test_groups = holdouts["test"]
    flatten=lambda selected:[row for group in selected for row in group]
    return flatten(train_groups),flatten(val_groups),flatten(test_groups)

def encode_conversation(row,tokenizer,context):
    """Produz janelas sem sobreposição de alvos; toda fala assistant recebe loss."""
    if context<2:
        raise ValueError("Contexto precisa ter ao menos dois tokens.")
    messages=row.get("messages")
    if not messages:
        messages=[{"role":"user","content":row["user"]},{"role":"assistant","content":row["assistant"]}]
    ids=[]; trainable=[]
    for item in messages:
        role=item["role"]
        marker="Usuário:\n" if role=="user" else "BACH:\n"
        marker_ids=tokenizer.encode(marker)
        content_ids=tokenizer.encode(item["content"]+"\n")
        ids.extend(marker_ids); trainable.extend([0]*len(marker_ids))
        if role=="assistant":
            ids.extend(content_ids); trainable.extend([1]*len(content_ids))
            eos_id=getattr(tokenizer,"eos_token_id",None)
            if eos_id is not None:
                ids.append(int(eos_id)); trainable.append(1)
        else:
            ids.extend(content_ids); trainable.extend([0]*len(content_ids))
    if not any(trainable):
        raise ValueError("A conversa não contém resposta assistant.")
    # Janelas sobrepostas preservam contexto entre blocos longos. O início
    # dos alvos avança metade do contexto e cada alvo recebe loss exatamente uma vez.
    windows=[]
    stride=max(1,context//2)
    next_target_start=1
    for start in range(0,len(ids)-1,stride):
        end=min(len(ids),start+context+1)
        x=ids[start:end-1]
        y=ids[start+1:end]
        mask=[
            trainable[position] if position>=next_target_start else 0
            for position in range(start+1,end)
        ]
        if not any(mask):
            if end>=len(ids):
                break
            continue
        pad=context-len(x)
        windows.append((x+[0]*pad,y+[0]*pad,mask+[0]*pad))
        next_target_start=end
        if end>=len(ids):
            break
    if not windows:
        raise ValueError("Nenhuma janela contém tokens assistant treináveis.")
    return windows

def batch_examples(examples,indices,device):
    xs=torch.tensor([examples[i][0] for i in indices],dtype=torch.long,device=device)
    ys=torch.tensor([examples[i][1] for i in indices],dtype=torch.long,device=device)
    masks=torch.tensor([examples[i][2] for i in indices],dtype=torch.float32,device=device)
    return xs,ys,masks

def evaluate_masked_loss(model,data,batch_size,device,eos_token_id,eos_loss_weight):
    """Avalia com a mesma ponderação de EOS usada no objetivo de treino."""
    was_training=model.training
    model.eval()
    loss_total=0.0
    token_total=0.0
    try:
        with torch.no_grad():
            for start in range(0,len(data),batch_size):
                indices=list(range(start,min(start+batch_size,len(data))))
                x,y,mask=batch_examples(data,indices,device)
                loss_sum,token_count=masked_loss_components(
                    model,x,y,mask,eos_token_id,eos_loss_weight
                )
                loss_total+=float(loss_sum.item())
                token_total+=float(token_count.item())
    finally:
        model.train(was_training)
    return loss_total/max(1,token_total)

def load_base_model(base_dir,device,target_context=None):
    """Carrega pesos e BPE; amplia posições por interpolação apenas se solicitado."""
    root=Path(base_dir)
    checkpoint_path=root/"bach_core.pt"
    tokenizer_path=root/"tokenizer.json"
    if not checkpoint_path.is_file() or not tokenizer_path.is_file():
        raise ValueError(f"Checkpoint/tokenizador base ausente em {root}. Baixe o artefato bachgpt-base-model.")
    checkpoint=torch.load(checkpoint_path,map_location=device,weights_only=False)
    cfg=dict(checkpoint.get("config") or {})
    required=("vocab_size","context","width","layers","heads")
    if any(k not in cfg for k in required):
        raise ValueError("Configuração do checkpoint base incompleta.")
    original_context=int(cfg["context"])
    requested_context=original_context if target_context is None else int(target_context)
    if requested_context<original_context:
        raise ValueError(f"Não reduza o contexto durante o fine-tuning: base={original_context}, solicitado={requested_context}.")
    if requested_context>2048:
        raise ValueError("Extensão experimental limitada a 2048 tokens para evitar consumo excessivo de memória.")
    tokenizer=ByteBPETokenizer.load(tokenizer_path)
    if tokenizer.format_type!="byte-bpe-v2" or tokenizer.eos_token_id is None:
        raise ValueError("SFT bloqueado: o modelo-base precisa de Byte-BPE v2 com EOS treinado. Refaça o pré-treino; não reaproveite pesos v1.")
    if checkpoint.get("tokenizer_type")!="byte-bpe-v2" or int(checkpoint.get("eos_token_id",-1))!=int(tokenizer.eos_token_id):
        raise ValueError("Checkpoint-base e tokenizer não registram o mesmo token EOS.")
    if tokenizer.vocab_size!=int(cfg["vocab_size"]):
        raise ValueError("Tokenizador BPE não corresponde ao vocabulário do checkpoint base.")
    state=dict(checkpoint["state_dict"])
    if requested_context>original_context:
        old=state.get("position.weight")
        if old is None or old.ndim!=2 or old.shape[0]!=original_context:
            raise ValueError("Embedding posicional do checkpoint não corresponde ao contexto declarado.")
        # Interpolação linear preserva o conhecimento posicional aprendido como ponto de partida.
        state["position.weight"]=torch.nn.functional.interpolate(
            old.detach().float().T.unsqueeze(0),size=requested_context,mode="linear",align_corners=True
        ).squeeze(0).T.to(dtype=old.dtype)
    cfg["context"]=requested_context
    model=BACHGPT(cfg["vocab_size"],cfg["context"],cfg["width"],cfg["layers"],cfg["heads"]).to(device)
    model.load_state_dict(state,strict=True)
    hashes={
        "base_checkpoint_sha256":hashlib.sha256(checkpoint_path.read_bytes()).hexdigest(),
        "base_tokenizer_sha256":hashlib.sha256(tokenizer_path.read_bytes()).hexdigest(),
        "base_context":original_context,
        "context_extension_method":"linear_position_interpolation" if requested_context>original_context else "none"
    }
    return model,tokenizer,cfg,hashes

def masked_token_weights(targets,mask,eos_token_id=None,eos_loss_weight=1.0):
    """Aplica peso extra somente ao EOS nos alvos assistant, sem alterar o mask original."""
    weight=float(eos_loss_weight)
    if not math.isfinite(weight) or weight<1.0 or weight>10.0:
        raise ValueError("eos_loss_weight precisa estar entre 1.0 e 10.0.")
    if eos_token_id is None or weight==1.0:
        return mask
    multiplier=torch.where(
        targets.eq(int(eos_token_id)),
        torch.full_like(mask,weight),
        torch.ones_like(mask)
    )
    return mask*multiplier

def effective_example_target_count(example,eos_token_id=None,eos_loss_weight=1.0):
    """Conta tokens treináveis ponderando EOS para acumulação correta de gradientes."""
    weight=float(eos_loss_weight)
    if not math.isfinite(weight) or weight<1.0 or weight>10.0:
        raise ValueError("eos_loss_weight precisa estar entre 1.0 e 10.0.")
    targets,mask=example[1],example[2]
    total=float(sum(mask))
    if eos_token_id is None or weight==1.0:
        return total
    eos_count=sum(1 for token,enabled in zip(targets,mask) if enabled and int(token)==int(eos_token_id))
    return total+(weight-1.0)*eos_count

def masked_loss_components(model,x,y,mask,eos_token_id=None,eos_loss_weight=1.0):
    logits,_=model(x)
    raw=F.cross_entropy(logits.reshape(-1,logits.size(-1)),y.reshape(-1),reduction="none").view_as(y)
    weights=masked_token_weights(y,mask,eos_token_id,eos_loss_weight)
    return (raw*weights).sum(),weights.sum()

def masked_loss(model,x,y,mask,eos_token_id=None,eos_loss_weight=1.0):
    loss_sum,token_count=masked_loss_components(model,x,y,mask,eos_token_id,eos_loss_weight)
    return loss_sum/token_count.clamp_min(1)


def plan_context_budget(prompt_token_count, context_size, requested_new_tokens, use_kv_cache=True):
    """Replica as coerções numéricas e o orçamento de bach_runtime.js."""
    def js_number(value, fallback):
        try:
            number = float(value)
        except (TypeError, ValueError):
            return fallback
        return fallback if math.isnan(number) or number == 0 else number

    def js_floor(value):
        return math.floor(value) if math.isfinite(value) else value

    context_value = js_number(context_size, 256.0)
    context = max(1, js_floor(context_value))
    requested_value = js_number(requested_new_tokens, 160.0)
    requested = max(1, min(512, js_floor(requested_value)))
    prompt_value = js_number(prompt_token_count, 0.0)
    prompt_tokens = max(0, js_floor(prompt_value))
    if not use_kv_cache:
        prompt_budget = context
        max_new_tokens = requested
    else:
        minimum_reply = min(requested, max(1, min(32, js_floor(context / 8))))
        available_reply = context - min(prompt_tokens, context - minimum_reply)
        max_new_tokens = min(requested, max(minimum_reply, available_reply))
        prompt_budget = max(1, context - max_new_tokens)
    return {
        "max_new_tokens": max_new_tokens,
        "prompt_budget": prompt_budget,
        "prompt_truncated": prompt_tokens > prompt_budget,
        "omitted_prompt_tokens": max(0, prompt_tokens - prompt_budget),
    }


def truncate_prompt_ids(prompt_ids, prompt_budget):
    """Aplica o mesmo corte head/tail do runtime JS, preservando a ordem."""
    ids = list(prompt_ids)
    budget = max(1, int(prompt_budget))
    if len(ids) <= budget:
        return ids
    head_count = min(budget, max(1, math.floor(budget * 0.35)))
    tail_count = budget - head_count
    return ids[:head_count] + (ids[-tail_count:] if tail_count else [])


def fingerprint_state_dict(state_dict):
    """Hash determinístico dos nomes, formas, tipos e bytes dos tensores."""
    digest = hashlib.sha256()
    for name in sorted(state_dict):
        value = state_dict[name]
        if not torch.is_tensor(value):
            raise TypeError(f"Estado neural contém valor não tensor: {name}.")
        tensor = value.detach().cpu().contiguous()
        digest.update(name.encode("utf-8"))
        digest.update(bytes([0]))
        digest.update(str(tensor.dtype).encode("ascii"))
        digest.update(bytes([0]))
        digest.update(json.dumps(list(tensor.shape), separators=(",", ":")).encode("ascii"))
        digest.update(bytes([0]))
        digest.update(tensor.numpy().tobytes(order="C"))
    return digest.hexdigest()


def measure_neural_update(base_state, candidate_state):
    """Prova mudança efetiva dos pesos sem confundir exportação com aprendizagem."""
    base_keys = set(base_state)
    candidate_keys = set(candidate_state)
    if base_keys != candidate_keys:
        missing = sorted(base_keys - candidate_keys)
        extra = sorted(candidate_keys - base_keys)
        raise ValueError(
            "Estado neural mudou de estrutura; "
            f"ausentes={missing[:5]}, adicionais={extra[:5]}."
        )

    total_parameters = 0
    changed_parameters = 0
    changed_tensors = 0
    squared_delta = 0.0
    for name in sorted(base_keys):
        before = base_state[name]
        after = candidate_state[name]
        if not torch.is_tensor(before) or not torch.is_tensor(after):
            raise TypeError(f"Estado neural contém valor não tensor: {name}.")
        if tuple(before.shape) != tuple(after.shape):
            raise ValueError(f"Forma do tensor mudou durante o SFT: {name}.")
        left = before.detach().cpu().to(dtype=torch.float64)
        right = after.detach().cpu().to(dtype=torch.float64)
        delta = right - left
        changed = int(torch.count_nonzero(delta).item())
        total_parameters += delta.numel()
        changed_parameters += changed
        if changed:
            changed_tensors += 1
        squared_delta += float(torch.sum(delta * delta).item())

    delta_l2 = math.sqrt(squared_delta)
    initial_hash = fingerprint_state_dict(base_state)
    candidate_hash = fingerprint_state_dict(candidate_state)
    weights_changed = changed_parameters > 0 and delta_l2 > 0.0 and initial_hash != candidate_hash
    return {
        "initial_state_dict_sha256": initial_hash,
        "candidate_state_dict_sha256": candidate_hash,
        "parameters_total": total_parameters,
        "parameters_changed": changed_parameters,
        "parameters_changed_fraction": changed_parameters / max(1, total_parameters),
        "tensors_changed": changed_tensors,
        "parameter_delta_l2": delta_l2,
        "weights_changed": weights_changed,
    }


def select_validation_preview_rows(rows, count):
    """Seleciona prompts distintos e bem formados, preservando a ordem."""
    limit = max(0, int(count))
    if limit == 0:
        return []
    selected = []
    seen_prompts = set()
    for index, row in enumerate(rows):
        if not isinstance(row, dict):
            continue
        messages = row.get("messages") or [
            {"role": "user", "content": row.get("user", "")}
        ]
        if not isinstance(messages, list):
            continue
        prompt = next(
            (str(item.get("content", "")) for item in reversed(messages)
             if isinstance(item, dict) and item.get("role") == "user"),
            "",
        )
        key = _normalize_key(prompt)
        if not key or key in seen_prompts:
            continue
        seen_prompts.add(key)
        selected.append((index, row))
        if len(selected) >= limit:
            break
    return selected


def generate_validation_previews(model,rows,tokenizer,context,device,count=5,max_new_tokens=96):
    """Gera amostras distintas do split de validação para inspeção humana."""
    previews=[]
    eos_id=getattr(tokenizer,"eos_token_id",None)
    was_training=model.training
    model.eval()
    for index,row in select_validation_preview_rows(rows, count):
        messages=row.get("messages") or [
            {"role":"user","content":row.get("user","")},
            {"role":"assistant","content":row.get("assistant","")}
        ]
        history=messages[:-1] if messages and messages[-1].get("role")=="assistant" else messages
        prompt_ids=[]
        for item in history:
            role=item.get("role")
            marker="Usuário:\n" if role=="user" else "BACH:\n"
            # Mesmo limite de tokenização usado por encode_conversation: marcador e conteúdo são segmentos distintos.
            prompt_ids.extend(tokenizer.encode(marker))
            prompt_ids.extend(tokenizer.encode(str(item.get("content",""))+"\n"))
            if role=="assistant" and eos_id is not None:
                prompt_ids.append(int(eos_id))
        prompt_ids.extend(tokenizer.encode("BACH:\n"))
        context_plan = plan_context_budget(len(prompt_ids), context, max_new_tokens, use_kv_cache=True)
        prompt_ids = truncate_prompt_ids(prompt_ids, context_plan["prompt_budget"])
        if not prompt_ids:
            continue
        x=torch.tensor([prompt_ids],dtype=torch.long,device=device)
        generated=model.generate(x,max_new_tokens=context_plan["max_new_tokens"],temperature=0.7,top_k=1,eos_token_id=eos_id)
        new_ids=generated[0,len(prompt_ids):].tolist()
        previews.append({
            "validation_index":index,
            "prompt":next((item.get("content","") for item in reversed(history) if item.get("role")=="user"),""),
            "response":tokenizer.decode(new_ids),
            "generated_tokens":len(new_ids),
            "eos_reached":bool(eos_id is not None and new_ids and new_ids[-1]==eos_id)
        })
    model.train(was_training)
    return previews

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--data",default="corpus_conversas/conversas.jsonl")
    ap.add_argument("--out-dir",default="artifacts/bach-chat")
    ap.add_argument("--base-dir",default="artifacts/bach-core")
    ap.add_argument("--epochs",type=int,default=5); ap.add_argument("--batch",type=int,default=16)
    ap.add_argument("--context",type=int,default=None); ap.add_argument("--vocab-size",type=int,default=None)
    ap.add_argument("--lr",type=float,default=5e-5); ap.add_argument("--seed",type=int,default=20261213)
    ap.add_argument("--preview-count",type=int,default=5)
    ap.add_argument("--preview-tokens",type=int,default=96)
    ap.add_argument("--grad-accumulation",type=int,default=1)
    ap.add_argument("--warmup-ratio",type=float,default=0.05)
    ap.add_argument("--min-lr-ratio",type=float,default=0.1)
    ap.add_argument("--patience",type=int,default=8)
    ap.add_argument("--eos-loss-weight",type=float,default=1.0)
    args=ap.parse_args()
    if args.epochs<1 or args.batch<1 or args.grad_accumulation<1 or args.patience<1:
        raise SystemExit("epochs, batch, grad-accumulation e patience devem ser positivos.")
    if not math.isfinite(args.eos_loss_weight) or not 1.0<=args.eos_loss_weight<=10.0:
        raise SystemExit("eos-loss-weight deve ficar entre 1.0 e 10.0.")
    if not math.isfinite(args.lr) or args.lr<=0 or not 0<=args.warmup_ratio<1 or not 0<=args.min_lr_ratio<=1:
        raise SystemExit("lr deve ser positiva; warmup-ratio deve ficar em [0,1) e min-lr-ratio em [0,1].")
    random.seed(args.seed); torch.manual_seed(args.seed)
    validate_conversation_corpus(args.data,Path(args.data).parent/"fontes.json")
    training_provenance=build_training_provenance(args.data)
    rows=load_conversations(args.data); train_rows,val_rows,test_rows=split_conversations(rows,args.seed)
    try:
        # Confirma o preflight estrito e os hashes antes de desserializar o checkpoint.
        base_preflight=validate_base_pretraining_approval(args.base_dir)
    except (OSError,ValueError,KeyError) as exc:
        raise SystemExit(f"SFT BLOQUEADO: base sem preflight estrito aprovado: {exc}") from exc
    device="cuda" if torch.cuda.is_available() else "cpu"
    model,tokenizer,cfg,base_hashes=load_base_model(args.base_dir,device,args.context)
    initial_state={name:value.detach().cpu().clone() for name,value in model.state_dict().items()}
    base_state_dict_sha256=fingerprint_state_dict(initial_state)
    if args.vocab_size is not None and args.vocab_size!=cfg["vocab_size"]:
        raise SystemExit(f"vocab_size incompatível com o modelo base: {cfg['vocab_size']}.")
    context=cfg["context"]
    train=[window for r in train_rows for window in encode_conversation(r,tokenizer,context)]
    val=[window for r in val_rows for window in encode_conversation(r,tokenizer,context)]
    test=[window for r in test_rows for window in encode_conversation(r,tokenizer,context)]
    total_train_assistant_tokens=sum(sum(window[2]) for window in train)
    total_val_assistant_tokens=sum(sum(window[2]) for window in val)
    total_test_assistant_tokens=sum(sum(window[2]) for window in test)
    out=Path(args.out_dir)
    out.mkdir(parents=True,exist_ok=True)
    try:
        sft_preflight=audit_sft_readiness(
            train_rows, val_rows, test_rows, train,
            Path(__file__).resolve().parent/"avaliacao"/"casos.jsonl",
        )
    except (OSError,ValueError,KeyError) as exc:
        raise SystemExit(f"SFT BLOQUEADO: preflight conversacional inválido: {exc}") from exc
    sft_preflight.update({
        "dataset_sha256":training_provenance["dataset_sha256"],
        "source_manifest_sha256":training_provenance["source_manifest_sha256"],
        "base_checkpoint_sha256":base_hashes["base_checkpoint_sha256"],
        "base_preflight_sha256":base_preflight["strict_preflight_sha256"],
        "minimum_train_conversations":SFT_MIN_TRAIN_CONVERSATIONS,
        "minimum_train_assistant_tokens":SFT_MIN_TRAIN_ASSISTANT_TOKENS,
        "minimum_validation_conversations":SFT_MIN_VALIDATION_CONVERSATIONS,
        "minimum_test_conversations":SFT_MIN_TEST_CONVERSATIONS,
    })
    sft_preflight_path=out/"preflight-sft.json"
    sft_preflight_path.write_text(
        json.dumps(sft_preflight,ensure_ascii=False,indent=2)+"\n",
        encoding="utf-8",
    )
    print("PRE-FLIGHT SFT BACH:\n"+json.dumps(sft_preflight,ensure_ascii=False,indent=2),flush=True)
    if sft_preflight["status"]!="passed":
        raise SystemExit(
            "SFT BLOQUEADO ANTES DO OTIMIZADOR: "
            + f"{len(sft_preflight['blockers'])} gate(s) não passaram. "
            "Consulte preflight-sft.json."
        )
    micro_batches=math.ceil(len(train)/args.batch)
    total_steps=max(1,math.ceil(micro_batches/args.grad_accumulation)*args.epochs)
    warmup_steps=int(total_steps*args.warmup_ratio)
    opt=torch.optim.AdamW(model.parameters(),lr=args.lr,weight_decay=0.01)
    def lr_scale(step):
        if warmup_steps and step<warmup_steps:
            return (step+1)/warmup_steps
        progress=min(1.0,max(0.0,(step-warmup_steps)/max(1,total_steps-warmup_steps)))
        return args.min_lr_ratio+(1-args.min_lr_ratio)*0.5*(1+math.cos(math.pi*progress))
    scheduler=torch.optim.lr_scheduler.LambdaLR(opt,lr_scale)
    best=float("inf"); best_state=None; best_epoch=0; patience=0; history=[]
    out=Path(args.out_dir); out.mkdir(parents=True,exist_ok=True)
    def evaluate(data):
        return evaluate_masked_loss(
            model,data,args.batch,device,tokenizer.eos_token_id,args.eos_loss_weight
        )
    baseline_validation_loss=evaluate(val)
    optimizer_steps=0
    total_train_assistant_tokens=sum(sum(window[2]) for window in train)
    total_val_assistant_tokens=sum(sum(window[2]) for window in val)
    total_test_assistant_tokens=sum(sum(window[2]) for window in test)
    for epoch in range(1,args.epochs+1):
        model.train(); order=list(range(len(train))); random.shuffle(order)
        group_size=args.batch*args.grad_accumulation
        epoch_loss_sum=0.0; epoch_token_count=0.0
        for group_start in range(0,len(order),group_size):
            group=[order[offset:offset+args.batch] for offset in range(group_start,min(len(order),group_start+group_size),args.batch)]
            group_token_count=sum(effective_example_target_count(train[i],tokenizer.eos_token_id,args.eos_loss_weight) for indices in group for i in indices)
            if group_token_count<=0:
                continue
            opt.zero_grad(set_to_none=True)
            for indices in group:
                x,y,m=batch_examples(train,indices,device)
                loss_sum,token_count=masked_loss_components(model,x,y,m,tokenizer.eos_token_id,args.eos_loss_weight)
                (loss_sum/group_token_count).backward()
                epoch_loss_sum+=float(loss_sum.detach().item())
                epoch_token_count+=float(token_count.item())
            torch.nn.utils.clip_grad_norm_(model.parameters(),1.0)
            opt.step(); scheduler.step(); optimizer_steps+=1
        vl=evaluate(val); tl=epoch_loss_sum/max(1,epoch_token_count)
        history.append({"epoch":epoch,"train_loss":tl,"validation_loss":vl,
          "train_effective_tokens":round(epoch_token_count,3),"eos_loss_weight":args.eos_loss_weight,
          "learning_rate":scheduler.get_last_lr()[0]})
        print(f"epoch={epoch} optimizer_steps={optimizer_steps}/{total_steps} train_loss={tl:.4f} val_loss={vl:.4f} effective_tokens={epoch_token_count:.1f} eos_weight={args.eos_loss_weight:g} lr={scheduler.get_last_lr()[0]:.6g}",flush=True)
        if math.isfinite(vl) and vl<best-1e-5:
            best=vl; best_epoch=epoch
            best_state={k:v.detach().cpu().clone() for k,v in model.state_dict().items()}; patience=0
            torch.save({"state_dict":best_state,"config":cfg,"validation_loss":best,
              "initialized_from_pretrained":True,"tokenizer_type":tokenizer.format_type,
              "eos_token_id":tokenizer.eos_token_id,**base_hashes},out/"bach_core.partial.pt")
        else:
            patience+=1
            if patience>=args.patience: break
    if best_state is None: raise SystemExit("Nenhum checkpoint válido foi produzido.")
    model.load_state_dict(best_state); test_loss=evaluate(test)
    previews=generate_validation_previews(model,val_rows,tokenizer,context,device,args.preview_count,args.preview_tokens)
    preview_path=out/"generation_previews.jsonl"
    preview_path.write_text("".join(json.dumps(item,ensure_ascii=False)+"\n" for item in previews),encoding="utf-8")
    torch.save({"state_dict":model.cpu().state_dict(),"config":cfg,"validation_loss":best,
      "initialized_from_pretrained":True,"tokenizer_type":tokenizer.format_type,
      "eos_token_id":tokenizer.eos_token_id,**base_hashes},out/"bach_core.pt")
    tokenizer.save(out/"tokenizer.json")
    checkpoint_sha256=hashlib.sha256((out/"bach_core.pt").read_bytes()).hexdigest()
    tokenizer_sha256=hashlib.sha256((out/"tokenizer.json").read_bytes()).hexdigest()
    update_metrics=measure_neural_update(initial_state,model.state_dict())
    validation_improved=bool(math.isfinite(baseline_validation_loss) and best < baseline_validation_loss - 1e-8)
    weights_updated=bool(optimizer_steps > 0 and update_metrics["weights_changed"])
    neural_update={
      "schema_version":1,
      "status":"weights_updated_validation_improved" if weights_updated and validation_improved else "neural_update_not_proven",
      "weights_updated":weights_updated,
      "learning_signal_verified":bool(weights_updated and validation_improved),
      "optimizer_steps":optimizer_steps,
      "base_checkpoint_sha256":base_hashes["base_checkpoint_sha256"],
      "base_tokenizer_sha256":base_hashes["base_tokenizer_sha256"],
      "checkpoint_sha256":checkpoint_sha256,
      "tokenizer_sha256":tokenizer_sha256,
      "base_state_dict_sha256":base_state_dict_sha256,
      "validation_improved":validation_improved,
      "base_validation_loss":baseline_validation_loss,
      "candidate_validation_loss":best,
      **update_metrics
    }
    meta={"architecture":"BACHGPT-byte-bpe-chat-v2","base_architecture":"BACHGPT-byte-bpe-decoder-v2",
      "tokenizer_type":"byte-bpe-v2","eos_token_id":tokenizer.eos_token_id,
      "trained_from_scratch":False,"initialized_from_pretrained":True,
      **base_hashes,"training_objective":"assistant-only next-token loss with explicit EOS target","documents":len(rows),
      "train_conversations":len(train_rows),"validation_conversations":len(val_rows),
      "test_conversations":len(test_rows),"parameters":sum(p.numel() for p in model.parameters()),
      **cfg,"base_validation_loss":baseline_validation_loss,"best_validation_loss":best,"best_epoch":best_epoch,"test_loss":test_loss,
      "neural_update":neural_update,
      "validation_improvement":(baseline_validation_loss-best)/max(abs(baseline_validation_loss),1e-12),
      "train_assistant_tokens":total_train_assistant_tokens,"validation_assistant_tokens":total_val_assistant_tokens,
      "test_assistant_tokens":total_test_assistant_tokens,
      "device":device,"optimizer_steps":optimizer_steps,"gradient_accumulation":args.grad_accumulation,
      "learning_rate":args.lr,"epochs_requested":args.epochs,"epochs_completed":len(history),"early_stopping_patience":args.patience,
       "eos_loss_weight":args.eos_loss_weight,"eos_weighting_applied_to_training_only":args.eos_loss_weight>1.0,
      "scheduler":"linear-warmup-cosine","warmup_ratio":args.warmup_ratio,"min_lr_ratio":args.min_lr_ratio,
      "generation_preview_file":preview_path.name,"generation_preview_count":len(previews),"generation_preview_tokens":args.preview_tokens,
      "sft_preflight_status":sft_preflight["status"],
      "sft_preflight_sha256":hashlib.sha256(sft_preflight_path.read_bytes()).hexdigest(),
      "base_strict_preflight_sha256":base_preflight["strict_preflight_sha256"],
      **training_provenance,"history":history,
      "warning":"SFT herda o conhecimento do pré-treino. Previews de validação, loss e benchmark precisam ser verificados antes de considerar o checkpoint para publicação."}
    manifest_path=out/"manifest.json"
    manifest_path.write_text(json.dumps(meta,ensure_ascii=False,indent=2),encoding="utf-8")
    integrity={
      "schema_version":1,
      "checkpoint_sha256":checkpoint_sha256,
      "tokenizer_sha256":tokenizer_sha256,
      "manifest_sha256":hashlib.sha256(manifest_path.read_bytes()).hexdigest(),
      "base_checkpoint_sha256":base_hashes["base_checkpoint_sha256"],
      "base_tokenizer_sha256":base_hashes["base_tokenizer_sha256"],
      "training_dataset_sha256":training_provenance.get("dataset_sha256"),
      "source_manifest_sha256":training_provenance.get("source_manifest_sha256"),
      "neural_update":neural_update
    }
    (out/"integrity.json").write_text(json.dumps(integrity,ensure_ascii=False,indent=2)+chr(10),encoding="utf-8")
    print(json.dumps({
      "train_conversations":meta["train_conversations"],
      "validation_conversations":meta["validation_conversations"],
      "test_conversations":meta["test_conversations"],
      "train_assistant_tokens":meta["train_assistant_tokens"],
      "validation_assistant_tokens":meta["validation_assistant_tokens"],
      "best_validation_loss":meta["best_validation_loss"],
      "test_loss":meta["test_loss"],
      "optimizer_steps":optimizer_steps,
      "neural_update":neural_update,
      "integrity":integrity
    },ensure_ascii=False,indent=2))

if __name__=="__main__": main()
