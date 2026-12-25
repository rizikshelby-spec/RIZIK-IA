#!/usr/bin/env python3
"""Testes offline do pipeline solo: filtros, splits e preflight de licença."""
import hashlib, json, sys, tempfile
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from solo_baixar_dados import processar_conversas, processar_wikipedia, split_de, tem_pii
from solo_preflight import verificar

def main():
    assert tem_pii("meu e-mail é alguem@exemplo.com")
    assert tem_pii("cpf 123.456.789-00")
    assert not tem_pii("texto comum sobre o Brasil e sua história")
    assert split_de("x") == split_de("x")
    wiki = processar_wikipedia([
        {"id": "1", "title": "Brasil", "text": "O Brasil é um país. " * 60},
        {"id": "2", "title": "Curto", "text": "oi"},
        {"id": "3", "title": "Dup", "text": "O Brasil é um país. " * 60},
        {"id": "4", "title": "PII", "text": ("contato alguem@exemplo.com " * 40)},
    ])
    assert len(wiki) == 1 and wiki[0]["titulo"] == "Brasil", wiki
    conv = processar_conversas([
        {"id": "a", "messages": [{"role": "user", "content": "Oi, tudo bem com você hoje?"},
                                 {"role": "assistant", "content": "Tudo bem, obrigado por perguntar!"}]},
        {"id": "b", "messages": [{"role": "assistant", "content": "começa errado"},
                                 {"role": "user", "content": "oi"}]},
    ], "teste")
    assert len(conv) == 1, conv
    with tempfile.TemporaryDirectory() as tmp:
        base = Path(tmp)
        arquivo = base / "fonte.jsonl"
        arquivo.write_text('{"id":"1"}\n', encoding="utf-8")
        fonte = {"nome": "fonte", "licenca": "Apache-2.0", "obrigacao": "manter aviso",
                 "revisao": "abc", "arquivo": "fonte.jsonl",
                 "sha256": hashlib.sha256(arquivo.read_bytes()).hexdigest(),
                 "splits": {"treino": 10, "validacao": 2, "teste": 1}}
        manifesto = {"revisao_independente": False, "fontes": [fonte]}
        assert verificar(manifesto, base) == []
        ruim = json.loads(json.dumps(manifesto))
        ruim["fontes"][0]["licenca"] = "CC BY-NC 4.0"
        assert any("licença" in e for e in verificar(ruim, base))
        falso = json.loads(json.dumps(manifesto))
        falso["revisao_independente"] = True
        assert verificar(falso, base)
    print("testar_solo_pipeline: OK")

if __name__ == "__main__":
    main()
