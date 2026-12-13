# Treinamento conversacional próprio do BACH

Este corpus ajusta o Transformer BACH pré-treinado do zero. O fine-tuning carrega os pesos do checkpoint-base e reutiliza exatamente o mesmo tokenizador BPE. Não usa ChatGPT, Gemini, Claude nem outro modelo como cérebro.

## Lote inicial

`conversas.jsonl` contém exemplos originais produzidos para este projeto nesta sessão. O lote cobre português, conceitos de IA e software, matemática, lógica, programação, depuração, segurança, pesquisa, avaliação, memória e honestidade.

A fonte está registrada em `fontes.json`. Como o material foi gerado por IA, o manifesto permite treinamento experimental, mas bloqueia uso comercial e registra que a revisão jurídica ainda não foi realizada. Não altere essas permissões sem revisão apropriada. O conteúdo também precisa de revisão humana de qualidade antes de ser tratado como corpus de referência.

## Formato

Cada linha JSONL contém pergunta, resposta e `source_id` cadastrado em `fontes.json`:

```json
{"user":"Como funciona a energia solar?","assistant":"A energia solar transforma luz em eletricidade...","source_id":"BACH-ORIGINAL-001"}
```

## Validar e treinar

```bash
python validar_corpus.py --kind conversation --data corpus_conversas/conversas.jsonl --manifest corpus_conversas/fontes.json
python -m unittest scripts.testar_validar_corpus -v
python -m unittest scripts.testar_treino_conversas -v
python treinar_conversas.py --data corpus_conversas/conversas.jsonl --base-dir artifacts/bach-core --out-dir artifacts/bach-chat --epochs 30
python exportar_motor_onnx.py --checkpoint artifacts/bach-chat/bach_core.pt --tokenizer artifacts/bach-chat/tokenizer.json --out artifacts/bach-chat/bach_core.onnx
```

O treinador reutiliza o checkpoint e tokenizador base, calcula loss apenas nos tokens da resposta e separa perguntas inteiras entre treino, validação e teste. O teste não participa do ajuste.

Este é um primeiro lote experimental, não um pré-treinamento geral. O modelo continua pequeno e o lote é insuficiente para alegar inteligência geral. Não ative o checkpoint sem benchmark independente e revisão humana.

## Banco de candidatos para expansão (não treinável ainda)

O arquivo `candidatos-revisao.jsonl` contém 30 exemplos originais adicionais, categorizados em ciências, português, lógica, matemática, programação, pesquisa e problemas multidisciplinares. Cada registro está marcado como `review_status: pending_human`.

**Importante:** esse arquivo é uma fila de revisão, não faz parte de `conversas.jsonl` e não deve ser passado ao treinador. Os exemplos foram redigidos para ampliar a cobertura, mas ainda precisam de revisão humana factual, pedagógica, linguística e de segurança. Corrija ou descarte itens inadequados e registre revisor/notas antes de promover qualquer linha ao corpus ativo. A fonte de conteúdo original por IA mantém as restrições já descritas neste README e em `fontes.json`.
