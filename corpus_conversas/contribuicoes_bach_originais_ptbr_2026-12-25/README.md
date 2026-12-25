# Diálogos originais PT-BR para a BACH

## Conteúdo
500 pares originais de pergunta e resposta em português brasileiro, criados por IA a pedido do proprietário e especificamente para o projeto BACH. São 10 categorias equilibradas, com 50 exemplos por categoria: saudação, apresentação, sentimentos, estudo, matemática, receita, Brasil, ciência, dia a dia e capacidades da BACH.

Formato JSONL, um par por linha, com identificador único e metadados de origem, autoria, tarefa e estrutura.

## Origem e licença
Origem: diálogos originais gerados por IA nesta contribuição, a pedido do proprietário e para o projeto BACH. A escolha de Apache-2.0 está registrada no manifesto conforme a decisão de caminho solo do proprietário documentada no PR #337 e nos avisos de licença do projeto. Preservar o aviso Apache-2.0 e a proveniência.

Esse registro descreve a decisão do projeto. Não inventa revisores nem afirma revisão jurídica ou independente.

## Quarentena
**QUARENTENA MANTIDA.** Os indicadores operacionais de treinamento, uso comercial e distribuição de checkpoints permanecem falsos nesta contribuição. Não usar em pré-treino, SFT, embeddings, RAG ou checkpoints e não integrar automaticamente ao pipeline. A liberação exige conferência explícita do proprietário e compatibilidade com as regras do pipeline.

## Avaliação congelada
Os 31 casos congelados não foram consultados, copiados ou usados como exemplos.

## Testes
`python -m unittest scripts/testar_dialogos_originais_bach.py -v`
