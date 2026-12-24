# Adendo ao pacote de revisão independente — cinco fontes Gutenberg

**Data:** 24/12/2026  
**ZIP original:** `bach-review-pack-independente-2026-12-24.zip` permanece inalterado, com 39 registros e SHA-256 `a4914829cefee5e630db9dbe20085d1fc39ed5f9d85c0b50519e3ae35df8a46b`.  
**Complemento:** cinco novas fontes foram baixadas somente em runner temporário, passaram pelo cleaner oficial em quarentena e tiveram hashes bruto, corpo e texto limpo fixados. O workflow [51682750393](https://github.com/rizikshelby-spec/RIZIK-IA/actions/runs/51682750393) validou 5/5 textos limpos, sem bloqueios. Elas **não** estão dentro do ZIP original.

## Inventário

A fila de revisão passa a ter 44 alvos documentais: 23 fontes do corpus atual, 2 fontes OASST, 14 candidatos Gutenberg já incluídos no ZIP de 39 registros e estas 5 fontes suplementares. O número 44 descreve a fila de revisão combinada, não um novo ZIP entregue.

| ID | Obra | Autor | SHA-256 do texto limpo oficial | Caracteres limpos | Marcadores de imagem removidos | Créditos finais removidos | Estado |
|---|---|---|---|---:|---:|---:|---|
| PG-30341 | Contos Paraenses | João Marques de Carvalho | `5d4b803dd9572225cc39d762d47023c47bc19e900acd6d6307ff054b011bfdfc` | 131.590 | 0 | 1 | Pendente de 3 revisões |
| PG-28691 | Contos do Norte | João Marques de Carvalho | `b920a7fb4881e60b0c084b3f6add53f73961a164926a37618d94ed35f626877e` | 107.608 | 0 | 1 | Pendente de 3 revisões |
| PG-29161 | Entre as Nymphéas | João Marques de Carvalho | `51d6f8fea06fa38b52ab3ada842447a37827ec730da340c2adfbebe27839a9f9` | 88.632 | 0 | 1 | Pendente de 3 revisões |
| PG-63606 | Lupe | Affonso Celso de Assis Figueiredo | `b2691713a4ac5534b02a6326c80cc63e05844c1957022725c7dddf0879dc2d26` | 123.389 | 19 | 1 | Pendente de 3 revisões |
| PG-34750 | Mysterio do Natal | Henrique Coelho Netto | `e7738cf9db5fc058d93bf93ad43d8a284948b50359890aaf0d32be8dcd0f734d` | 93.197 | 0 | 1 | Pendente de 3 revisões |

## Como usar

- Fila CSV com 15 linhas vazias (cinco fontes × três funções): `data/gutenberg_candidates/fila_revisao_independente_complementar_5_fontes_2026-12-24.csv`.
- Relatório técnico de hashes e sobreposição: `data/gutenberg_candidates/auditoria_hashes_sobreposicao_2026-12-24.json`.
- Relatório explicativo: `docs/RESULTADO_AUDITORIA_HASHES_SOBREPOSICAO_GUTENBERG_2026-12-24.md`.
- Cada revisor deve obter a versão limpa oficial identificada em `clean_text_sha256` e examinar exatamente esses bytes. Os três papéis precisam ser ocupados por pessoas distintas e independentes do proprietário.
- O campo `reviewed_document_sha256` deve ser preenchido pelo revisor e precisa ser exatamente igual ao `clean_text_sha256` da linha; o campo começa vazio.
- `source_sha256` e `body_sha256` são preservados apenas para proveniência. Eles não substituem a vinculação ao hash do texto limpo exigida pelo gate.
- O cleaner removeu exatamente uma linha final de crédito padronizada por cada uma das cinco obras. Em *Lupe*, também removeu 19 marcadores de figuras. Essas transformações estão refletidas no `clean_text_sha256`; não copie aprovações entre versões.
- O arquivo CSV é uma fila, não um registro de aprovação e não deve ser importado diretamente para o registro de direitos aprovado.

## Estado e bloqueios

Os cinco textos limpos foram gerados no runner em quarentena. O workflow de importação [51682941800](https://github.com/rizikshelby-spec/RIZIK-IA/actions/runs/51682941800) preservou um artefato temporário de candidatos para revisão; dele foram extraídos somente estes cinco arquivos exatos para o suplemento local. Os textos não foram commitados no repositório, importados ao corpus ativo, incorporados ao RAG/embeddings ou usados em treinamento. Todas as permissões de treinamento, uso comercial e distribuição de checkpoint permanecem `false`; os itens não têm split, não foram importados para corpus/RAG/embeddings e não alteraram qualquer checkpoint.

O teste de sobreposição de sequências de sete palavras encontrou zero sinal de duplicação pelos limiares heurísticos configurados. Isso não substitui comparação editorial/manual. *Contos Paraenses*, *Contos do Norte* e *Entre as Nymphéas* permanecem uma só família de autoria para qualquer cálculo de diversidade ou split.

**Próximo gate:** receber e validar três revisões humanas distintas por fonte, cada uma vinculada ao `clean_text_sha256` exato, antes de considerar qualquer preparação de corpus.


## ZIP suplementar para as cinco fontes (separado do pacote original)

Foi gerado um arquivo suplementar independente para facilitar o trabalho dos revisores:

- Nome local: `bach-review-supplement-5-gutenberg-2026-12-24.zip`
- SHA-256: `3f92411f20c4e4155062c0ff1719da084b662271f3592124adb295e68025398b`
- Tamanho: 240.645 bytes
- Conteúdo: 5 textos limpos oficiais, 15 slots de revisão vazios, relatório de hashes limpos, comparação de sobreposição, README e SHA256SUMS internos.
- Verificação local: os cinco textos internos reproduzem exatamente seus `clean_text_sha256`; a fila contém 15 linhas e todos os campos de revisor/decisão/data/evidência/hash revisado permanecem vazios.
- Não contém o ZIP histórico de 39 registros nem os textos integrais das cinco obras.

Este arquivo é apenas um suplemento prático de revisão. O ZIP original de 39 registros mantém seu hash original e não foi reconstruído/substituído. O suplemento não constitui revisão humana nem aprovação de uso.
