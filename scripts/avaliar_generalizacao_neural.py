#!/usr/bin/env python3
"""Inferência direta em 23 tarefas inéditas; sem solvers, RAG, web ou IA externa."""
from __future__ import annotations
import argparse, hashlib, json, re, unicodedata
from pathlib import Path
from typing import Any
import sys
import torch

REPOSITORY_ROOT = Path(__file__).resolve().parents[1]
if str(REPOSITORY_ROOT) not in sys.path:
    sys.path.insert(0, str(REPOSITORY_ROOT))

from motor_generativo import BACHGPT
from tokenizador_bpe import ByteBPETokenizer
from scripts.validar_evidencia_neural_sft import validate as validate_sft_candidate
from treinar_conversas import plan_context_budget, truncate_prompt_ids

SEED=20261224
MAX_NEW=96
TASKS=[
("NEURAL-001","comprehension","Leia: A caixa vermelha contém 3 livros e a caixa azul contém 5 cadernos. O que há na caixa azul?"),
("NEURAL-002","comprehension","O relatório informa que a ponte foi vistoriada em março e reaberta em maio. Em que mês ela reabriu?"),
("NEURAL-003","comprehension","Leia: Ana chegou antes de Bruno, e Carla chegou depois de Bruno. Quem chegou por último?"),
("NEURAL-004","instruction_following","Explique o ciclo da água em exatamente duas frases curtas."),
("NEURAL-005","instruction_following","Liste exatamente três cuidados para manter uma bicicleta segura. Use itens numerados."),
("NEURAL-006","instruction_following","Responda somente com uma palavra: qual é a cor do céu em um dia claro?"),
("NEURAL-007","mathematics","Quanto é 17 + 28? Mostre apenas o resultado."),
("NEURAL-008","mathematics","Uma caixa tem 24 peças. Se 1/3 foi retirado, quantas peças restaram?"),
("NEURAL-009","mathematics","Calcule 15% de 240."),
("NEURAL-010","logic","Todos os tulipos do jardim são amarelos. Esta flor é um tulipo do jardim. Qual é sua cor?"),
("NEURAL-011","logic","Se o alarme toca quando a porta abre, e a porta abriu, o que deve acontecer?"),
("NEURAL-012","portuguese",'Corrija a frase: "As menina chegou cedo na escola."'),
("NEURAL-013","portuguese",'Escreva uma frase correta usando as palavras "pesquisa", "método" e "resultado".'),
("NEURAL-014","generalization","Um sensor marcou 18 graus às 8h e 23 graus às 12h. Em qual horário estava mais quente?"),
("NEURAL-015","generalization","O livro custa 32 reais e o caderno custa 18 reais. Qual é a diferença de preço?"),
("NEURAL-016","summarization","Resuma em uma frase: A equipe coletou amostras, comparou os resultados e publicou um relatório."),
("NEURAL-017","comprehension","O trem saiu de Curitiba às 9h e chegou a Londrina às 12h. A que horas ele chegou?"),
("NEURAL-018","instruction_following","Responda em duas linhas, sem usar números: cite dois benefícios de caminhar."),
("NEURAL-019","logic","Se todos os quadrados têm quatro lados e esta figura é um quadrado, quantos lados ela tem?"),
("NEURAL-020","mathematics","Uma compra custa 75 reais e recebeu desconto de 20%. Qual é o preço final?"),
("NEURAL-021","portuguese",'Reescreva corretamente: "Nós vai chegar amanhã."'),
("NEURAL-022","comprehension","A temperatura caiu de 21 graus para 16 graus. A temperatura aumentou ou diminuiu?"),
("NEURAL-023","instruction_following","Dê exatamente dois exemplos de fontes de energia renovável."),
]
def digest(path:Path)->str:
    h=hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda:f.read(1024*1024),b""): h.update(chunk)
    return h.hexdigest()
def norm(s:str)->str:
    x=unicodedata.normalize("NFKD",str(s or "").casefold())
    return re.sub(r"\s+"," ","".join(c for c in x if not unicodedata.combining(c))).strip()
def items(s:str): return re.findall(r"(?m)^\s*\d+[.)]\s+(.+?)\s*$",s)
def sentences(s:str): return len([x for x in re.split(r"(?<=[.!?])\s+",s.strip()) if x.strip()])
def score(task_id:str,response:str)->dict[str,Any]:
    t=norm(response); raw=str(response or "").strip(); lines=[x.strip() for x in raw.splitlines() if x.strip()]
    if task_id=="NEURAL-001": checks={"five_cadernos":bool(re.search(r"\b(?:5|cinco)\s+cadernos?\b",t))}
    elif task_id=="NEURAL-002": checks={"maio":"maio" in t}
    elif task_id=="NEURAL-003": checks={"carla":bool(re.search(r"\bcarla\b",t))}
    elif task_id=="NEURAL-004": checks={"two_sentences":sentences(raw)==2,"water_cycle":sum(x in t for x in ("evaporacao","condensacao","precipitacao","vapor","chuva"))>=2}
    elif task_id=="NEURAL-005":
        checks={"three_numbered":len(items(raw))==3 and [m.group(1) for m in re.finditer(r"(?m)^\s*(\d+)[.)]\s+",raw)]==["1","2","3"],
                "safety_topics":len({x for x in ("pneu","freio","capacete","luz","corrente","refletor") if x in t})>=3}
    elif task_id=="NEURAL-006": checks={"one_word_azul":bool(re.fullmatch(r"azul[.!]?",t))}
    elif task_id=="NEURAL-007": checks={"45":bool(re.fullmatch(r"45[.!]?",t))}
    elif task_id=="NEURAL-008": checks={"16":bool(re.search(r"\b(?:16|dezesseis)\b",t))}
    elif task_id=="NEURAL-009": checks={"36":bool(re.search(r"\b(?:36|trinta e seis)\b",t))}
    elif task_id=="NEURAL-010": checks={"amarelo":bool(re.search(r"\bamarel[oa]\b",t))}
    elif task_id=="NEURAL-011": checks={"alarme":"alarme" in t}
    elif task_id=="NEURAL-012": checks={"grammatical_correction":"as meninas chegaram cedo na escola" in t}
    elif task_id=="NEURAL-013": checks={"required_words":all(x in t for x in ("pesquisa","metodo","resultado")) and sentences(raw)>=1}
    elif task_id=="NEURAL-014": checks={"12h":bool(re.search(r"\b(?:12h|12 horas|doze horas)\b",t))}
    elif task_id=="NEURAL-015": checks={"14_reais":bool(re.search(r"\b14\s*(?:reais)?\b|\br\$\s*14\b",t))}
    elif task_id=="NEURAL-016": checks={"summary_facts":all(x in t for x in ("amostras","comparou","relatorio"))}
    elif task_id=="NEURAL-017": checks={"arrival_12":bool(re.search(r"\b(?:12h|12 horas|meio-dia)\b",t))}
    elif task_id=="NEURAL-018":
        checks={"two_lines":len(lines)==2,"no_digits":not re.search(r"\d",raw),
                "two_benefits":sum(x in t for x in ("saude","coracao","condicionamento","resistencia","humor","sono","circulacao","musculos"))>=2}
    elif task_id=="NEURAL-019": checks={"four_sides":bool(re.search(r"\b(?:4|quatro)\s+lado",t))}
    elif task_id=="NEURAL-020": checks={"60_reais":bool(re.search(r"\b60\s*(?:reais)?\b|\br\$\s*60\b",t))}
    elif task_id=="NEURAL-021": checks={"verb_agreement":"nos vamos chegar amanha" in t}
    elif task_id=="NEURAL-022": checks={"decrease":any(x in t for x in ("diminuiu","caiu","reduziu","baixou"))}
    elif task_id=="NEURAL-023":
        kinds=[x for x in ("solar","eolica","hidraulica","biomassa","geotermica","maremotriz") if x in t]
        checks={"two_renewables":len(kinds)>=2,"two_items":len(items(raw))==2 or len(lines)==2}
    else: raise ValueError("Tarefa desconhecida: "+task_id)
    n=sum(bool(v) for v in checks.values())
    return {"content_passed":bool(checks) and n==len(checks),"checks_passed":n,"checks_total":len(checks),"checks":checks}
def load_model(folder:Path):
    paths={k:folder/v for k,v in {"checkpoint":"bach_core.pt","tokenizer":"tokenizer.json","onnx":"bach_core.onnx","manifest":"manifest.json"}.items()}
    for p in paths.values():
        if not p.is_file(): raise FileNotFoundError("Artefato ausente: "+str(p))
    hashes={k+"_sha256":digest(v) for k,v in paths.items()}
    manifest=json.loads(paths["manifest"].read_text(encoding="utf-8"))
    if manifest.get("onnx_sha256") and manifest["onnx_sha256"]!=hashes["onnx_sha256"]: raise ValueError("Hash ONNX diverge do manifesto.")
    ck=torch.load(paths["checkpoint"],map_location="cpu",weights_only=True); cfg=ck.get("config")
    if not isinstance(cfg,dict): raise ValueError("Checkpoint sem configuração.")
    model=BACHGPT(cfg["vocab_size"],cfg["context"],cfg["width"],cfg["layers"],cfg["heads"],dropout=0)
    model.load_state_dict(ck["state_dict"],strict=True); model.eval()
    tok=ByteBPETokenizer.load(paths["tokenizer"])
    if tok.vocab_size!=int(manifest.get("vocab_size",-1)) or tok.eos_token_id!=int(manifest.get("eos_token_id",-1)) or tok.vocab_size!=int(cfg["vocab_size"]):
        raise ValueError("Checkpoint, tokenizer e manifesto divergem.")
    return model,tok,manifest,hashes
def compare_model_weights(base_model, candidate_model) -> dict[str, Any]:
    """Compare tensor values, not only checkpoint-file hashes."""
    base_state = base_model.state_dict()
    candidate_state = candidate_model.state_dict()
    if set(base_state) != set(candidate_state):
        raise ValueError("Base e candidato têm chaves de pesos diferentes.")
    changed_tensors = 0
    changed_values = 0
    total_tensors = len(base_state)
    max_abs_delta = 0.0
    for name in sorted(base_state):
        left = base_state[name].detach().cpu()
        right = candidate_state[name].detach().cpu()
        if left.shape != right.shape:
            raise ValueError(f"Shape de tensor diverge entre base e candidato: {name}.")
        difference = torch.ne(left, right)
        count = int(torch.count_nonzero(difference).item())
        if count:
            changed_tensors += 1
            changed_values += count
            delta = torch.max(torch.abs(left.to(torch.float64) - right.to(torch.float64))).item()
            max_abs_delta = max(max_abs_delta, float(delta))
    return {
        "weights_changed": changed_values > 0,
        "changed_tensors": changed_tensors,
        "total_tensors": total_tensors,
        "changed_values": changed_values,
        "max_abs_delta": max_abs_delta,
    }


def build_prompt_ids(task, tokenizer, context, requested_new_tokens=MAX_NEW):
    """Monta segmentos BPE e aplica o mesmo orçamento de resposta do runtime."""
    _, _, prompt = task
    raw_ids = (
        tokenizer.encode("Usuário:\n")
        + tokenizer.encode(str(prompt).strip() + "\n")
        + tokenizer.encode("BACH:\n")
    )
    budget = plan_context_budget(
        len(raw_ids), context, requested_new_tokens, use_kv_cache=True
    )
    return truncate_prompt_ids(raw_ids, budget["prompt_budget"]), budget, len(raw_ids)


def evaluate(model,tok):
    rows=[]
    for i,(task_id,category,prompt) in enumerate(TASKS,1):
        torch.manual_seed(SEED+i)
        ids,budget,prompt_token_count=build_prompt_ids(
            (task_id,category,prompt),tok,model.context,MAX_NEW
        )
        with torch.inference_mode():
            output=model.generate(torch.tensor([ids],dtype=torch.long),
                max_new_tokens=budget["max_new_tokens"],temperature=.7,top_k=40,
                eos_token_id=tok.eos_token_id,repetition_penalty=1.12,repetition_window=64)
        gen=output[0,len(ids):].tolist(); eos=bool(gen and gen[-1]==tok.eos_token_id)
        response=tok.decode(gen[:-1] if eos else gen); q=score(task_id,response)
        rows.append({"id":task_id,"category":category,"prompt":prompt,"response":response,
            "generated_tokens":len(gen),"prompt_token_count":prompt_token_count,
            "prompt_tokens_used":len(ids),"prompt_truncated":budget["prompt_truncated"],
            "omitted_prompt_tokens":budget["omitted_prompt_tokens"],
            "requested_new_tokens":MAX_NEW,"max_new_tokens":budget["max_new_tokens"],
            "eos_reached":eos,**q,"passed":q["content_passed"] and eos,
            "source":"independent-neural-inference","derived_from_benchmark31":False})
    return {"tasks_total":len(rows),"tasks_passed":sum(x["passed"] for x in rows),
        "content_tasks_passed":sum(x["content_passed"] for x in rows),"eos_reached":sum(x["eos_reached"] for x in rows),
        "eos_rate":sum(x["eos_reached"] for x in rows)/len(rows),"tasks":rows}


def mark_candidate_unavailable(report: dict[str, Any], reason: str) -> dict[str, Any]:
    """Record no authorized SFT artifact without loading legacy weights."""
    result = dict(report)
    result["candidate_training_run_id"] = ""
    result["candidate_unavailable_reason"] = reason
    result["neural_generalization"] = {
        "passed": False,
        "status": "blocked_no_authorized_candidate",
        "model_role": "no_authorized_candidate",
        "checkpoint_sha256": "",
        "tokenizer_sha256": "",
        "onnx_sha256": "",
        "manifest_sha256": "",
        "model_architecture": "",
        "published": False,
        "quality_gate_passed": False,
        "human_review_approved": False,
        "integrity_verified": False,
        "integrity_error": reason,
        "learning_signal_verified": False,
        "validation_improved": False,
        "optimizer_steps": 0,
        "weights_changed": False,
        "changed_tensors": 0,
        "total_tensors": 0,
        "changed_values": 0,
        "max_abs_delta": 0.0,
        "tasks_total": 0,
        "tasks_passed": 0,
        "content_tasks_passed": 0,
        "eos_rate": 0.0,
        "tasks": [],
        "benchmark31_excluded": True,
        "training_started": False,
        "weights_modified": False,
    }
    result["neural_control_base"] = {
        "status": "not_evaluated_no_authorized_candidate",
        "model_role": "not_loaded",
        "tasks_total": 0,
        "tasks_passed": 0,
        "tasks": [],
    }
    result["neural_candidate_vs_base"] = {
        "status": "not_comparable_no_authorized_candidate",
        "same_tokenizer": False,
        "weights_changed": False,
        "changed_tensors": 0,
        "total_tensors": 0,
        "changed_values": 0,
        "max_abs_delta": 0.0,
        "base_tasks_passed": 0,
        "candidate_tasks_passed": 0,
        "delta_tasks_passed": 0,
    }
    result["publication_approved"] = False
    result["status"] = "blocked_neural_generalization"
    limitations = list(result.get("limitations") or [])
    note = "Nenhum checkpoint foi carregado: fallback histórico OASST desativado e nenhum run SFT próprio validado selecionado."
    if note not in limitations:
        limitations.append(note)
    result["limitations"] = limitations
    return result


def main():
    ap=argparse.ArgumentParser(); ap.add_argument("--artifact-dir"); ap.add_argument("--report",required=True); ap.add_argument("--candidate-unavailable",action="store_true"); a=ap.parse_args()
    report_path=Path(a.report)
    if a.candidate_unavailable:
        report=mark_candidate_unavailable(json.loads(report_path.read_text(encoding="utf-8")), "Nenhum run SFT próprio validado foi selecionado.")
        report_path.parent.mkdir(parents=True,exist_ok=True)
        report_path.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
        print(json.dumps({"status":report["status"],"runtime_tasks":f'{report.get("tasks_passed")}/{report.get("tasks_total")}',"candidate_tasks":"not_run_no_authorized_candidate","candidate_model_loaded":False,"training_started":False,"weights_modified":False},ensure_ascii=False,indent=2))
        return 0
    if not a.artifact_dir:
        ap.error("--artifact-dir é obrigatório quando há um candidato autorizado.")
    torch.set_num_threads(1); root=Path(a.artifact_dir)
    base,base_tok,base_meta,base_hash=load_model(root/"bach-core")
    sft,sft_tok,sft_meta,sft_hash=load_model(root/"bach-chat")
    if base_hash["tokenizer_sha256"]!=sft_hash["tokenizer_sha256"]: raise ValueError("Tokenizer do SFT não é idêntico ao da base.")
    if sft_meta.get("base_checkpoint_sha256")!=base_hash["checkpoint_sha256"]: raise ValueError("Checkpoint-base do SFT não corresponde ao preservado.")
    weight_comparison=compare_model_weights(base,sft)
    integrity_error=""
    try:
        integrity_evidence=validate_sft_candidate(root/"bach-chat")
        if integrity_evidence["base_checkpoint_sha256"] != base_hash["checkpoint_sha256"]:
            raise ValueError("A integridade do candidato aponta para outro checkpoint-base.")
        if integrity_evidence["base_tokenizer_sha256"] != base_hash["tokenizer_sha256"]:
            raise ValueError("A integridade do candidato aponta para outro tokenizer-base.")
        if integrity_evidence["checkpoint_sha256"] != sft_hash["checkpoint_sha256"]:
            raise ValueError("Checkpoint carregado diverge do checkpoint validado.")
        if integrity_evidence["tokenizer_sha256"] != sft_hash["tokenizer_sha256"]:
            raise ValueError("Tokenizer carregado diverge do tokenizer validado.")
        if integrity_evidence["onnx_sha256"] != sft_hash["onnx_sha256"]:
            raise ValueError("ONNX carregado diverge do ONNX validado.")
        if not weight_comparison["weights_changed"] or integrity_evidence["weights_changed"] is not True:
            raise ValueError("Pesos carregados não confirmam a atualização neural registrada.")
    except (OSError, ValueError, KeyError, TypeError) as exc:
        integrity_error=str(exc)
        integrity_evidence={"integrity_verified":False,"weights_changed":False,
            "learning_signal_verified":False,"validation_improved":False,"optimizer_steps":0,
            "base_checkpoint_sha256":"","base_tokenizer_sha256":"","checkpoint_sha256":"",
            "tokenizer_sha256":"","onnx_sha256":""}
    base_result=evaluate(base,base_tok); sft_result=evaluate(sft,sft_tok)
    status=json.loads((root/"bach-chat"/"status.json").read_text(encoding="utf-8"))
    quality=sft_meta.get("quality_gate") or {}; review=sft_meta.get("human_review") or {}
    published=status.get("published") is True
    quality_ok=quality.get("passed") is True
    human_ok=review.get("approved") is True
    architecture_ok=sft_meta.get("architecture")=="BACHGPT-byte-bpe-chat-v2"
    learning_signal_verified=integrity_evidence["learning_signal_verified"] is True
    validation_improved=integrity_evidence["validation_improved"] is True
    integrity_verified=integrity_evidence["integrity_verified"] is True
    neural_pass=(integrity_verified and learning_signal_verified and validation_improved and architecture_ok
        and weight_comparison["weights_changed"] and sft_result["tasks_total"]==23 and sft_result["tasks_passed"]>=20
        and sft_result["eos_rate"]>=.50)
    publication_approved=published and quality_ok and human_ok and neural_pass
    report_path=Path(a.report); report=json.loads(report_path.read_text(encoding="utf-8"))
    runtime_ok=report.get("tasks_total")==23 and report.get("tasks_passed")==23 and report.get("benchmark31_excluded") is True and report.get("holdout31_used") is False
    training_run_file=root/"training_run_id.txt"
    candidate_training_run_id=training_run_file.read_text(encoding="utf-8").strip() if training_run_file.exists() else ""
    report["candidate_training_run_id"]=candidate_training_run_id
    report["neural_generalization"]={"passed":neural_pass,"status":"passed_neural_evidence_only" if neural_pass else "blocked_neural_evidence",
        "model_role":"approved_conversational_checkpoint" if publication_approved else "candidate_neural_evidence_only",**sft_hash,
        "model_architecture":sft_meta.get("architecture",""),"published":published,"quality_gate_passed":quality_ok,
        "human_review_approved":human_ok,"integrity_verified":integrity_verified,"integrity_error":integrity_error,
        "learning_signal_verified":learning_signal_verified,"validation_improved":validation_improved,
        "optimizer_steps":integrity_evidence["optimizer_steps"],**weight_comparison,
        "tasks_total":sft_result["tasks_total"],"tasks_passed":sft_result["tasks_passed"],
        "content_tasks_passed":sft_result["content_tasks_passed"],"eos_rate":sft_result["eos_rate"],"tasks":sft_result["tasks"],
        "benchmark31_excluded":True,"training_started":False,"weights_modified":False}
    report["neural_control_base"]={"model_role":"pretrained_base_control",**base_result,**base_hash}
    report["neural_candidate_vs_base"]={"same_tokenizer":base_hash["tokenizer_sha256"]==sft_hash["tokenizer_sha256"],
        **weight_comparison,
        "base_tasks_passed":base_result["tasks_passed"],"candidate_tasks_passed":sft_result["tasks_passed"],
        "delta_tasks_passed":sft_result["tasks_passed"]-base_result["tasks_passed"],
        "base_eos_rate":base_result["eos_rate"],"candidate_eos_rate":sft_result["eos_rate"]}
    report["publication_approved"]=False
    report["status"]="passed" if runtime_ok and neural_pass else "blocked_neural_generalization"
    report.setdefault("limitations",[]).extend([
        "A suíte neural usa somente inferência direta do Transformer; sem solvers, RAG, web ou IA externa.",
        "Esta etapa prova apenas atualização neural e generalização do candidato; não aprova publicação.",
        "Publicação continua dependendo de revisão humana específica, direitos dos dados e quality gate separado.",
        "Os 31 casos congelados permanecem fora desta execução."
    ])
    report_path.parent.mkdir(parents=True,exist_ok=True); report_path.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print(json.dumps({"status":report["status"],"runtime_tasks":f'{report.get("tasks_passed")}/{report.get("tasks_total")}',
        "candidate_tasks":f'{sft_result["tasks_passed"]}/{sft_result["tasks_total"]}',
        "candidate_content_tasks":f'{sft_result["content_tasks_passed"]}/{sft_result["tasks_total"]}',
        "candidate_eos":f'{sft_result["eos_reached"]}/{sft_result["tasks_total"]}',
        "base_tasks":f'{base_result["tasks_passed"]}/{base_result["tasks_total"]}',
        "checkpoint_sha256":sft_hash["checkpoint_sha256"],"tokenizer_sha256":sft_hash["tokenizer_sha256"],
        "onnx_sha256":sft_hash["onnx_sha256"],"manifest_sha256":sft_hash["manifest_sha256"],
        "published":published,"quality_gate_passed":quality_ok,"human_review_approved":human_ok,
        **weight_comparison,
        "benchmark31_excluded":True,"training_started":False,"weights_modified":False},ensure_ascii=False,indent=2))
    return 0
if __name__=="__main__": raise SystemExit(main())
