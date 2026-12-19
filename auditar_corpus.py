#!/usr/bin/env python3
"""Gera relatório local de qualidade do corpus sem expor trechos do conteúdo."""
from __future__ import annotations
import argparse, hashlib, json, unicodedata
from collections import Counter
from pathlib import Path
from validar_corpus import validate_text_corpus, audit_conversation_corpus

def norm(text):
    return " ".join(unicodedata.normalize("NFKC",text).casefold().split())

def audit_text(data_dir,manifest_path):
    validate_text_corpus(data_dir,manifest_path)
    root=Path(data_dir); manifest=json.loads(Path(manifest_path).read_text(encoding="utf-8"))
    docs=[]; hashes=Counter(); paragraphs=Counter(); warnings=[]
    for item in manifest["documents"]:
        p=root/item["path"]; raw=p.read_text(encoding="utf-8"); digest=hashlib.sha256(raw.encode("utf-8")).hexdigest()
        hashes[digest]+=1
        clean=[norm(x) for x in raw.splitlines() if norm(x)]
        paragraphs.update(clean)
        if "\ufffd" in raw: warnings.append({"type":"replacement_character","document":item["path"]})
        if "\x00" in raw: warnings.append({"type":"null_byte","document":item["path"]})
        docs.append({"path":item["path"],"source_id":item["source_id"],"characters":len(raw),"bytes":len(raw.encode("utf-8")),"paragraphs":len(clean),"sha256":digest})
    duplicate_docs=sum(n-1 for n in hashes.values() if n>1)
    repeated=[(paragraph,n) for paragraph,n in paragraphs.items() if n>1]
    duplicate_paragraphs=sum(n-1 for _,n in repeated)
    # Repetições curtas (falas, títulos, nomes) são comuns em literatura e não
    # devem reprovar o corpus. Revisar apenas duplicações substanciais (>=80 chars).
    substantive=[(paragraph,n) for paragraph,n in repeated if len(paragraph)>=80]
    duplicate_substantive=sum(n-1 for _,n in substantive)
    duplicate_short=duplicate_paragraphs-duplicate_substantive
    return {"kind":"text","documents":len(docs),"sources":len(manifest["sources"]),
            "total_characters":sum(d["characters"] for d in docs),"total_bytes":sum(d["bytes"] for d in docs),
            "duplicate_documents":duplicate_docs,"duplicate_paragraphs":duplicate_paragraphs,
            "duplicate_short_paragraphs":duplicate_short,
            "duplicate_substantive_paragraphs":duplicate_substantive,
            "substantive_duplicate_min_characters":80,
            "documents_detail":docs,"warnings":warnings,
            "status":"review_required" if duplicate_docs or duplicate_substantive or warnings else "clean"}

def audit_conversations(data_path,manifest_path):
    # Auditoria de qualidade não pode exigir aprovação: deve conseguir relatar
    # duplicatas e lacunas em material que continua bloqueado para treinamento.
    gate=audit_conversation_corpus(data_path,manifest_path)
    rows=[json.loads(line) for line in Path(data_path).read_text(encoding="utf-8").splitlines() if line.strip()]
    pairs=Counter((norm(r["user"]),norm(r["assistant"])) for r in rows)
    questions=Counter(norm(r["user"]) for r in rows)
    sources=Counter(r["source_id"] for r in rows)
    duplicates=sum(n-1 for n in pairs.values() if n>1)
    return {"kind":"conversation","conversations":len(rows),"sources":dict(sources),
            "unique_questions":len(questions),"duplicate_pairs":duplicates,
            "questions_with_multiple_answers":sum(1 for q,n in questions.items() if n>1),
            "average_user_characters":round(sum(len(r["user"]) for r in rows)/len(rows),2),
            "average_assistant_characters":round(sum(len(r["assistant"]) for r in rows)/len(rows),2),
            "training_authorized":gate["training_authorized"],
            "training_blockers":gate["training_blockers"],
            "status":"review_required" if duplicates or not gate["training_authorized"] else "clean"}

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--kind",choices=["text","conversation"],required=True)
    ap.add_argument("--data",required=True); ap.add_argument("--manifest",required=True)
    ap.add_argument("--out",default="relatorio_auditoria_corpus.json")
    args=ap.parse_args()
    result=audit_text(args.data,args.manifest) if args.kind=="text" else audit_conversations(args.data,args.manifest)
    Path(args.out).write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding="utf-8")
    print(json.dumps({"status":result["status"],"kind":result["kind"],"report":args.out},ensure_ascii=False))
if __name__=="__main__": main()
