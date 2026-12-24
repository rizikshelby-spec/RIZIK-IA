#!/usr/bin/env python3
"""Valida procedência, direitos e isolamento dos dados antes do treinamento BACH."""
from __future__ import annotations
import argparse, hashlib, json, re, unicodedata
from datetime import date
from pathlib import Path
from urllib.parse import urlparse

# Conteúdo gerado por qualquer modelo de IA não é fonte elegível para treino.
ALLOWED_LICENSES={"CC0-1.0","CC-BY-3.0","CC-BY-4.0","CC-BY-SA-3.0","CC-BY-SA-4.0","Apache-2.0","Public-Domain-Verified","Public-Domain-Reviewed-Brazil","Official-Act-Brazil","Original-Author","Custom-Authorized"}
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



def _validate_public_domain_review(source, source_id):
    """Requires independent item-level evidence for a public-domain claim."""
    if len(str(source.get("verification_note", "")).strip()) < 20:
        raise ValueError(f"Fonte {source_id}: domínio público exige verification_note detalhada.")
    permission_reference = str(source.get("permission_reference", "")).strip()
    if len(permission_reference) < 15:
        raise ValueError(f"Fonte {source_id}: domínio público exige permission_reference verificável da revisão jurídica.")
    rights = source.get("rights_review")
    content = source.get("content_review")
    commercial = source.get("commercial_use_review")
    if not all(isinstance(item, dict) for item in (rights, content, commercial)):
        raise ValueError(f"Fonte {source_id}: domínio público exige rights_review, content_review e commercial_use_review estruturados.")

    def required_text(record, field, minimum=1):
        value = str(record.get(field, "") or "").strip()
        if len(value) < minimum:
            raise ValueError(f"Fonte {source_id}: revisão de domínio público sem {field} suficiente.")
        return value

    def valid_date(value, field):
        try:
            date.fromisoformat(value)
        except ValueError as exc:
            raise ValueError(f"Fonte {source_id}: {field} deve usar AAAA-MM-DD na revisão de domínio público.") from exc

    jurisdiction = required_text(rights, "jurisdiction")
    required_text(rights, "basis", 60)
    evidence_url = required_text(rights, "evidence_url")
    parsed_evidence = urlparse(evidence_url)
    if parsed_evidence.scheme != "https" or not parsed_evidence.netloc or parsed_evidence.username or parsed_evidence.password:
        raise ValueError(f"Fonte {source_id}: rights_review.evidence_url precisa ser HTTPS.")
    source_url = str(source.get("url", "") or "")
    if source_url:
        parsed_source = urlparse(source_url)
        if parsed_source.netloc and parsed_evidence.netloc.casefold() == parsed_source.netloc.casefold():
            raise ValueError(f"Fonte {source_id}: evidência de direitos deve ser independente da página de origem do texto.")

    legal_reviewer = required_text(rights, "reviewer")
    legal_date = required_text(rights, "review_date")
    legal_reference = required_text(rights, "reference", 15)
    valid_date(legal_date, "rights_review.review_date")
    if legal_reference != permission_reference:
        raise ValueError(f"Fonte {source_id}: permission_reference não corresponde à referência da revisão jurídica.")
    if str(rights.get("edition_review_status", "")) != "clear":
        raise ValueError(f"Fonte {source_id}: edição/tradução não foi liberada na revisão de domínio público.")
    if str(rights.get("personal_data_status", "")) != "clear":
        raise ValueError(f"Fonte {source_id}: privacidade/dados pessoais não foi liberada na revisão de domínio público.")
    if str(rights.get("third_party_status", "")) != "clear":
        raise ValueError(f"Fonte {source_id}: materiais de terceiros não foram liberados na revisão de domínio público.")
    required_text(rights, "third_party_review_note", 30)

    content_reviewer = required_text(content, "reviewer")
    content_date = required_text(content, "review_date")
    valid_date(content_date, "content_review.review_date")
    required_text(content, "notes", 30)

    if str(commercial.get("status", "")) != "approved":
        raise ValueError(f"Fonte {source_id}: uso comercial não foi aprovado separadamente.")
    commercial_reviewer = required_text(commercial, "reviewer")
    commercial_date = required_text(commercial, "review_date")
    valid_date(commercial_date, "commercial_use_review.review_date")
    required_text(commercial, "reference", 15)
    reviewers = [content_reviewer.casefold(), legal_reviewer.casefold(), commercial_reviewer.casefold()]
    if len(set(reviewers)) != 3:
        raise ValueError(f"Fonte {source_id}: revisão de conteúdo, jurídica e comercial precisam ser independentes.")

    death_year = source.get("author_death_year")
    publication_year = source.get("original_publication")
    if not isinstance(death_year, int) or isinstance(death_year, bool):
        raise ValueError(f"Fonte {source_id}: author_death_year precisa estar documentado.")
    if not isinstance(publication_year, int) or isinstance(publication_year, bool):
        raise ValueError(f"Fonte {source_id}: original_publication precisa estar documentado.")
    digest = str(source.get("sha256", "")).strip().lower()
    if not re.fullmatch(r"[0-9a-f]{64}", digest):
        raise ValueError(f"Fonte {source_id}: SHA-256 do documento precisa estar vinculado à revisão.")
    if source.get("source_document_sha256") != digest:
        raise ValueError(f"Fonte {source_id}: source_document_sha256 não corresponde ao documento revisado.")
    if source.get("review_status") != "item_level_content_and_independent_rights_reviewed":
        raise ValueError(f"Fonte {source_id}: status de revisão individual completa ausente.")
    if jurisdiction.casefold() not in {"brasil", "brazil"}:
        raise ValueError(f"Fonte {source_id}: revisão de domínio público não contempla a jurisdição brasileira.")

def _validate_brazil_public_domain_registry_record(source, source_id):
    """Validate the project's item-level Brazilian PD registry without claiming independent review."""
    record = source.get("rights_registry_record")
    if not isinstance(record, dict):
        raise ValueError(f"Fonte {source_id}: Public-Domain-Reviewed-Brazil exige rights_registry_record.")

    required = (
        "filename", "work_title", "author", "publication_year", "source_url",
        "work_rights_status", "translation_rights_status", "license",
        "license_evidence_url", "training_permission", "commercial_use_permission",
        "checkpoint_distribution_permission", "attribution_obligations",
        "decision", "reviewed_at", "reviewer", "rights_note",
    )
    for field in required:
        if not str(record.get(field, "") or "").strip():
            raise ValueError(f"Fonte {source_id}: registro de direitos sem {field}.")

    if record["decision"] != "approve" or record["work_rights_status"] != "verified_public_domain":
        raise ValueError(f"Fonte {source_id}: obra não está aprovada como domínio público verificado.")
    if record["translation_rights_status"] != "not_applicable" or str(record.get("translator", "")).strip():
        raise ValueError(f"Fonte {source_id}: status de tradução não está limpo.")
    if record["license"] != "Public-Domain":
        raise ValueError(f"Fonte {source_id}: licença do registro original precisa ser Public-Domain.")
    for field in ("training_permission", "commercial_use_permission", "checkpoint_distribution_permission"):
        if record[field] != "yes":
            raise ValueError(f"Fonte {source_id}: {field} não está autorizado no registro.")
    if source.get("training_permission") is not True or source.get("commercial_use_allowed") is not True:
        raise ValueError(f"Fonte {source_id}: permissões de treino/comercial ausentes no manifesto.")
    if source.get("legal_reviewed") is not True:
        raise ValueError(f"Fonte {source_id}: revisão de direitos não foi registrada.")
    if source.get("attribution_obligations") != record["attribution_obligations"]:
        raise ValueError(f"Fonte {source_id}: obrigação de atribuição diverge do registro.")
    if source.get("title") != record["work_title"] or source.get("author") != record["author"]:
        raise ValueError(f"Fonte {source_id}: título/autor diverge do registro original.")
    if source.get("url") != record["source_url"]:
        raise ValueError(f"Fonte {source_id}: URL de origem diverge do registro original.")
    if source.get("license_evidence_url") != record["license_evidence_url"]:
        raise ValueError(f"Fonte {source_id}: evidência legal diverge do registro original.")
    if source.get("authorization_evidence") != "user-authorization:chat-2026-12-15-gutenberg-batch":
        raise ValueError(f"Fonte {source_id}: evidência de autorização do lote não confere.")
    if source.get("review_status") != "owner_confirmed_item_level_rights_review":
        raise ValueError(f"Fonte {source_id}: estado de revisão precisa ser explícito e item a item.")
    try:
        date.fromisoformat(str(record["reviewed_at"]))
    except ValueError as exc:
        raise ValueError(f"Fonte {source_id}: reviewed_at precisa ser uma data ISO.") from exc
    if len(record["rights_note"]) < 100 or len(str(source.get("review_note", ""))) < 100:
        raise ValueError(f"Fonte {source_id}: justificativa de direitos insuficiente.")
    source_url = urlparse(record["source_url"])
    evidence_url = urlparse(record["license_evidence_url"])
    if source_url.scheme != "https" or evidence_url.scheme != "https" or not evidence_url.netloc:
        raise ValueError(f"Fonte {source_id}: URLs de origem/evidência precisam ser HTTPS.")
    if "planalto.gov.br" not in evidence_url.netloc.casefold():
        raise ValueError(f"Fonte {source_id}: a evidência de domínio público brasileiro precisa apontar para a lei oficial.")
    if record["filename"] != source_id:
        raise ValueError(f"Fonte {source_id}: filename do registro não corresponde ao source_id.")
    try:
        int(record["publication_year"])
    except ValueError as exc:
        raise ValueError(f"Fonte {source_id}: publication_year precisa ser numérico.") from exc


def _validate_official_act_source(source, source_id):
    """Aceita somente texto legislativo oficial sem material editorial de terceiros."""
    if source.get("official_act") is not True:
        raise ValueError(f"Fonte {source_id}: official_act precisa ser true.")
    act_type = str(source.get("act_type", "")).strip().casefold()
    if act_type not in {"lei", "constituição"}:
        raise ValueError(f"Fonte {source_id}: tipo de ato oficial não permitido.")
    act_number = re.sub(r"[^0-9./-]", "", str(source.get("act_number", "")))
    compact_number = re.sub(r"[^0-9]", "", act_number)
    if compact_number == "113402006":
        raise ValueError("Lei 11.340/2006 está explicitamente excluída desta coleta.")
    if not act_number:
        raise ValueError(f"Fonte {source_id}: act_number ausente.")
    if act_type == "lei" and act_number in {"11340/2006", "11.340/2006", "11340"}:
        raise ValueError("Lei 11.340/2006 está explicitamente excluída desta coleta.")
    source_url = str(source.get("url", "")).strip()
    parsed = urlparse(source_url)
    if parsed.scheme != "https" or parsed.hostname not in {"www.planalto.gov.br", "planalto.gov.br"}:
        raise ValueError(f"Fonte {source_id}: ato deve vir diretamente do Portal da Legislação do Planalto.")
    if parsed.username or parsed.password or parsed.query:
        raise ValueError(f"Fonte {source_id}: URL deve ser canônica, sem credenciais ou parâmetros.")
    if not parsed.path.startswith(("/ccivil_03/leis/", "/ccivil_03/constituicao/", "/ccivil_03/_ato")):
        raise ValueError(f"Fonte {source_id}: caminho fora do acervo oficial permitido.")
    basis = str(source.get("rights_basis", "")).strip()
    if "lei 9.610/1998" not in basis.casefold() or "art. 8" not in basis.casefold() or "iv" not in basis.casefold():
        raise ValueError(f"Fonte {source_id}: fundamento deve registrar Lei 9.610/1998, art. 8º, IV.")
    evidence = str(source.get("rights_evidence_url", "")).strip()
    evidence_parsed = urlparse(evidence)
    if evidence_parsed.scheme != "https" or evidence_parsed.hostname not in {"www.planalto.gov.br", "planalto.gov.br"}:
        raise ValueError(f"Fonte {source_id}: evidência jurídica precisa apontar para o texto oficial da Lei 9.610.")
    if not evidence_parsed.path.endswith("/leis/l9610.htm"):
        raise ValueError(f"Fonte {source_id}: URL de evidência jurídica inesperada.")
    for field in ("official_publication_date", "access_date"):
        try:
            date.fromisoformat(str(source.get(field, "")))
        except ValueError as exc:
            raise ValueError(f"Fonte {source_id}: {field} precisa ser uma data ISO.") from exc
    for field in ("training_permission", "commercial_use_allowed", "legal_reviewed"):
        if source.get(field) is not True:
            raise ValueError(f"Fonte {source_id}: {field} precisa ser true.")
    for field in ("third_party_assets_removed", "editorial_content_removed", "personal_data_reviewed"):
        if source.get(field) is not True:
            raise ValueError(f"Fonte {source_id}: {field} precisa estar confirmado.")
    if source.get("source_authority") != "Presidência da República — Portal da Legislação":
        raise ValueError(f"Fonte {source_id}: autoridade de origem não corresponde ao Planalto.")
    if source.get("review_status") != "official_legislative_text_verified":
        raise ValueError(f"Fonte {source_id}: status de verificação do ato oficial ausente.")
    if len(str(source.get("review_note", "")).strip()) < 80:
        raise ValueError(f"Fonte {source_id}: review_note precisa documentar escopo e limpeza.")
    if not str(source.get("publication_reference", "")).strip():
        raise ValueError(f"Fonte {source_id}: referência oficial de publicação ausente.")
    if source.get("act_number") == "11.340/2006":
        raise ValueError("Lei 11.340/2006 está explicitamente excluída desta coleta.")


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
        if src["license"]=="Public-Domain-Verified":
            _validate_public_domain_review(src, sid)
        if src["license"]=="Public-Domain-Reviewed-Brazil":
            _validate_brazil_public_domain_registry_record(src, sid)
        if src["license"]=="Official-Act-Brazil":
            _validate_official_act_source(src, sid)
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


def _conversation_fingerprint(messages):
    """Hash estável do diálogo completo, ignorando caixa e diferenças de espaços."""
    canonical = tuple(
        (
            item["role"],
            re.sub(r"\s+", " ", unicodedata.normalize("NFKC", item["content"]).casefold()).strip(),
        )
        for item in messages
    )
    return hashlib.sha256(
        json.dumps(canonical, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    ).hexdigest()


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
    seen_transcripts={}
    duplicate_conversations=[]
    for number,row in rows:
        fingerprint=_conversation_fingerprint(conversation_messages(row,number))
        previous=seen_transcripts.get(fingerprint)
        if previous is not None:
            duplicate_conversations.append({"first_line":previous,"duplicate_line":number})
        else:
            seen_transcripts[fingerprint]=number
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
    if duplicate_conversations:
        blockers.append(
            f"{len(duplicate_conversations)} conversas completas duplicadas após normalização; peso de amostras repetidas bloqueado."
        )
    # Deduplica mensagens de bloqueio para relatório compacto.
    blockers=list(dict.fromkeys(blockers))
    return {
        "conversations":len(rows),
        "sources":len(sources),
        "family_metadata_missing":metadata_missing,
        "duplicate_conversations":len(duplicate_conversations),
        "duplicate_conversation_lines":duplicate_conversations,
        "training_authorized":not blockers,
        "training_blockers":blockers,
        "status":"approved_for_training" if not blockers else "blocked_for_training",
    }


def validate_conversation_corpus(data_path,manifest_path):
    _,sources=read_manifest(manifest_path)
    if not sources:
        raise ValueError("Nenhuma fonte/autoria autorizada cadastrada.")
    rows=_load_conversation_rows(data_path)
    # Não permita que a mesma conversa completa seja contada mais de uma vez
    # só porque recebeu source_id, categoria ou famílias diferentes.
    seen_transcripts = {}
    for number, row in rows:
        messages = conversation_messages(row, number)
        fingerprint = _conversation_fingerprint(messages)
        previous = seen_transcripts.get(fingerprint)
        if previous is not None:
            raise ValueError(
                f"Linha {number}: conversa duplicada após normalização; "
                f"também aparece na linha {previous} (independente de source_id/famílias)."
            )
        seen_transcripts[fingerprint] = number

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
