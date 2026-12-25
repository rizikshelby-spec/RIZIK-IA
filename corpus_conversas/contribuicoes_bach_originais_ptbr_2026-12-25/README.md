# Diálogos originais PT-BR para a BACH

## Conteúdo
500 pares originais de pergunta e resposta em português brasileiro, criados por IA a pedido do proprietário e especificamente para o projeto BACH. São 10 categorias equilibradas, com 50 exemplos por categoria: saudação, apresentação, sentimentos, estudo, matemática, receita, Brasil, ciência, dia a dia e capacidades da BACH.

Formato JSONL, um par por linha, com identificador único e metadados de origem, autoria, tarefa e estrutura.

## Origem e proposta de licença
Origem: diálogos originais gerados por IA nesta contribuição, a pedido do proprietário e para o projeto BACH. O PR #337 registra a decisão do proprietário de seguir pelo caminho solo e criar diálogos originais com origem registrada.

**Proposta de licença: Apache-2.0, ainda pendente de confirmação expressa para este conjunto.** O PR #337 associa Apache-2.0 a OASST1/OASST2; essa licença não se aplica automaticamente aos diálogos originais gerados por ChatGPT. O manifesto registra a distinção e não afirma uma licença já concedida. Não há parecer jurídico nem revisão independente alegados.

## Quarentena
**QUARENTENA MANTIDA.** Os indicadores operacionais de treinamento, uso comercial e distribuição de checkpoints permanecem falsos. Não usar em pré-treino, SFT, embeddings, RAG ou checkpoints e não integrar automaticamente ao pipeline. A liberação depende de confirmação expressa da licença aplicável pelo proprietário e da verificação de conformidade.

## Avaliação congelada
Os 31 casos congelados não foram consultados, copiados ou usados como exemplos.

## Testes
`python -m unittest scripts/testar_dialogos_originais_bach.py -v`
