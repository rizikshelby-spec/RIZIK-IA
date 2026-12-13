# Auditoria de qualidade do corpus

Antes de treinar, valide a procedência e gere um relatório de qualidade:

```bash
python validar_corpus.py --kind text --data corpus --manifest corpus/fontes.json
python auditar_corpus.py --kind text --data corpus --manifest corpus/fontes.json --out auditoria-texto.json
python validar_corpus.py --kind conversation --data corpus_conversas/conversas.jsonl --manifest corpus_conversas/fontes.json
python auditar_corpus.py --kind conversation --data corpus_conversas/conversas.jsonl --manifest corpus_conversas/fontes.json --out auditoria-dialogos.json
```

A auditoria informa volumes, fontes, duplicatas exatas e avisos de codificação. Ela não imprime os textos, não altera arquivos e não decide se uma fonte é juridicamente válida. Duplicatas e avisos exigem revisão humana antes do treinamento.
