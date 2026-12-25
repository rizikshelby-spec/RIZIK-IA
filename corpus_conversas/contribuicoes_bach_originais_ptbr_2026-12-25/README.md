# Diálogos originais PT-BR para a BACH

## Conteúdo

Este diretório contém 80 pares originais de pergunta e resposta, criados especificamente para o projeto BACH em 25/12/2026. Os exemplos são curtos, em português brasileiro, de turno único e distribuídos em dez temas: saudação, apresentação, sentimentos, estudo, matemática, receita, Brasil, ciência, dia a dia e capacidades da BACH.

- Dados: `conversas.jsonl`
- Proveniência e estado de direitos: `fontes.json`
- Testes: `scripts/testar_dialogos_originais_bach.py`

Cada linha contém `user`, `assistant`, `source_id`, `category`, `families` e `example_id`. A origem de autoria é única e gerada por IA; este conjunto não representa diversidade de autores humanos.

## Licença e uso

O manifesto registra a origem e a finalidade sem fingir que uma licença pública já foi validada. `BACH-ORIGINAL-PENDING-2026-12-25` é apenas um identificador interno de pendência, não uma licença.

O proprietário solicitou os exemplos para apoiar o treinamento futuro. Ainda assim, `training_permission`, `commercial_use_allowed`, `checkpoint_distribution_allowed`, `legal_reviewed` e `independent_reviews_complete` permanecem falsos. Os campos dos três pareceres permanecem nulos. Nenhum revisor ou aprovação foi inventado. O SHA-256 do JSONL deve ser calculado sobre os bytes exatos antes de qualquer revisão formal.

**Estado: QUARENTENA.** Não integrar ao corpus ativo nem usar em pré-treino, SFT, embeddings, RAG ou checkpoints até a validação dos direitos e o registro das aprovações exigidas.

## Avaliação independente

Os 31 casos congelados de avaliação não foram consultados, copiados, usados como exemplos ou incluídos nesta contribuição. Nenhum arquivo de avaliação ou fluxo de treinamento existente foi alterado.

## Testes

```bash
python -m unittest scripts/testar_dialogos_originais_bach.py -v
```
