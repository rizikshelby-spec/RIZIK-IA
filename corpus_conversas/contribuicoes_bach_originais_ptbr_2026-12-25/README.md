# Diálogos originais PT-BR para a BACH

## Conteúdo
500 pares originais de pergunta e resposta em português brasileiro, gerados por IA a pedido do proprietário e especificamente para o projeto BACH. São 10 categorias equilibradas, com 50 exemplos por categoria: saudação, apresentação, sentimentos, estudo, matemática, receita, Brasil, ciência, dia a dia e capacidades da BACH.

Formato JSONL, um par por linha, com identificador único e metadados de origem, autoria, finalidade e estrutura.

## Origem e licença confirmada
Origem: diálogos originais gerados por IA nesta contribuição, a pedido do proprietário e para o projeto BACH.

**Licença Apache-2.0 confirmada expressamente pelo proprietário para este conjunto específico**, conforme comentário registrado no PR #345 em 25/12/2026. A confirmação está refletida no manifesto, vinculada ao SHA-256 exato do JSONL:
`fc549856301fc1de6d72202108a6a8a286e62db2c5de30c81c729a8fd4458e24`.

A decisão é do proprietário. Não alegamos parecer jurídico nem revisão independente; os campos de revisões independentes permanecem nulos.

## Quarentena e controles operacionais
A confirmação da licença não ativa incorporação automática. Permanecem desativadas as permissões operacionais de treinamento, uso comercial no pipeline e distribuição de checkpoints até a revisão e liberação apropriadas. Não usar em pré-treino, SFT, embeddings, RAG ou checkpoints enquanto os indicadores correspondentes permanecerem falsos.

## Avaliação congelada
Os 31 casos congelados não foram consultados, copiados ou usados como exemplos.

## Integridade
SHA-256 do JSONL: `fc549856301fc1de6d72202108a6a8a286e62db2c5de30c81c729a8fd4458e24`.

## Testes
`python -m unittest scripts/testar_dialogos_originais_bach.py -v`
