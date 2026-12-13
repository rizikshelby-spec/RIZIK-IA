# Treinamento conversacional próprio do BACH

Este corpus ajusta o formato de diálogo do Transformer BACH pré-treinado do zero. O fine-tuning carrega os pesos do checkpoint base e reutiliza exatamente o mesmo tokenizador BPE; não reinicializa a rede nem aprende outro vocabulário. Não usa ChatGPT, Gemini, Claude nem outro modelo para gerar respostas.

## Formato
Cada linha JSONL contém pergunta, resposta humana revisada e `source_id` cadastrado em `fontes.json`:

```json
{"user":"Como funciona a energia solar?","assistant":"A energia solar transforma luz em eletricidade...","source_id":"AUTORIA-001"}
```

Use `fontes.example.json` como modelo. Registre autoria, licença, permissão explícita para treinamento, permissão de uso comercial e revisão dos termos. Não marque permissões sem verificá-las.

## Validar e treinar
```bash
python validar_corpus.py --kind conversation --data corpus_conversas/conversas.jsonl --manifest corpus_conversas/fontes.json
python -m pip install -r requirements-motor.txt
python treinar_conversas.py --data corpus_conversas/conversas.jsonl --base-dir artifacts/bach-core --out-dir artifacts/bach-chat --epochs 30
python exportar_motor_onnx.py --checkpoint artifacts/bach-chat/bach_core.pt --tokenizer artifacts/bach-chat/tokenizer.json --out artifacts/bach-chat/bach_core.onnx
```

O treinador baixa/carrega o checkpoint e o tokenizador do pré-treino BACHGPT (artefato `bachgpt-base-model`), mantém a arquitetura e calcula loss apenas nos tokens da resposta. Perguntas inteiras são separadas entre treino, validação e teste; o conjunto de teste não participa do ajuste. O manifesto registra hashes SHA-256 do checkpoint e do tokenizador herdados.

Este corpus é ajuste conversacional, não substitui pré-treinamento geral. O modelo é pequeno; a qualidade depende da quantidade, diversidade e revisão humana dos exemplos. Não ative checkpoint sem benchmark independente.
