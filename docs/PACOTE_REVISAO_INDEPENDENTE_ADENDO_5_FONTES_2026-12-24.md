# Adendo ao pacote de revisão independente — cinco fontes Gutenberg

**Data:** 24/12/2026  
**ZIP original:** `bach-review-pack-independente-2026-12-24.zip` permanece inalterado, com 39 registros e SHA-256 `a4914829cefee5e630db9dbe20085d1fc39ed5f9d85c0b50519e3ae35df8a46b`.  
**Complemento:** cinco novas fontes foram baixadas somente em runner temporário, tiveram os hashes fixados e receberam campos vazios para três revisões independentes. A revalidação posterior (workflow [51681287088](https://github.com/rizikshelby-spec/RIZIK-IA/actions/runs/51681287088)) baixou novamente os cinco arquivos e confirmou que os SHA-256 bruto e do corpo continuam idênticos aos pins. Elas **não** estão dentro do ZIP original.

## Inventário

A fila de revisão passa a ter 44 alvos documentais: 23 fontes do corpus atual, 2 fontes OASST, 14 candidatos Gutenberg já incluídos no ZIP de 39 registros e estas 5 fontes suplementares. O número 44 descreve a fila de revisão combinada, não um novo ZIP entregue.

| ID | Obra | Autor | SHA-256 do corpo | Status |
|---|---|---|---|---|
| PG-30341 | Contos Paraenses | João Marques de Carvalho | `1d3947123b44f65009fd9da770fca7d689b519db046314e63da1d4e63935b90e` | Quarentena |
| PG-28691 | Contos do Norte | João Marques de Carvalho | `1a8762b7e3079a3a6e9f52527cc6ce30e43b3033099332a1cb9c2ae15cfeb1a1` | Quarentena |
| PG-29161 | Entre as Nymphéas | João Marques de Carvalho | `b218e757e75aa4d6aa43a23b684bd92f25639a9df505323540700a792295e8c7` | Quarentena |
| PG-63606 | Lupe | Affonso Celso de Assis Figueiredo | `d4875c6e06a7c04c46042e02d2544cb2809ff2355574b70b3a0b729b5311d2ee` | Quarentena |
| PG-34750 | Mysterio do Natal | Henrique Coelho Netto | `e4e8806f2fbc1d3e682af2f14b77f58fb876f9729fd7b84eedec97eff465322c` | Quarentena |

## Como usar

- Fila CSV com 15 linhas vazias (cinco fontes × três funções): `data/gutenberg_candidates/fila_revisao_independente_complementar_5_fontes_2026-12-24.csv`.
- Relatório técnico de hashes e sobreposição: `data/gutenberg_candidates/auditoria_hashes_sobreposicao_2026-12-24.json`.
- Relatório explicativo: `docs/RESULTADO_AUDITORIA_HASHES_SOBREPOSICAO_GUTENBERG_2026-12-24.md`.
- Cada revisor deve obter o arquivo indicado, validar o SHA-256 do corpo e preencher sua própria decisão, data e evidência. Os três papéis precisam ser ocupados por pessoas distintas e independentes do proprietário.
- A coluna `reviewed_document_sha256` fica vazia até o revisor confirmar que examinou os bytes correspondentes ao `body_sha256` registrado.
- Caso a preparação/limpeza editorial altere os bytes, o novo texto limpo exige hash e revisão próprios; não copiar automaticamente a aprovação do corpo original.
- O arquivo CSV é uma fila, não um registro de aprovação e não deve ser importado diretamente para o registro de direitos aprovado.

## Estado e bloqueios

Nenhum dos cinco textos foi commitado ou anexado ao pacote de revisão. O relatório preserva somente metadados, hashes e métricas. Todas as permissões de treinamento, uso comercial e distribuição de checkpoint permanecem `false`; os itens não têm split, não foram importados para corpus/RAG/embeddings e não alteraram qualquer checkpoint.

O teste de sobreposição de sequências de sete palavras encontrou zero sinal de duplicação pelos limiares heurísticos configurados. Isso não substitui comparação editorial/manual. *Contos Paraenses*, *Contos do Norte* e *Entre as Nymphéas* permanecem uma só família de autoria para qualquer cálculo de diversidade ou split.

**Próximo gate:** receber e validar três revisões humanas distintas por fonte, vinculadas ao SHA-256 exato, antes de considerar qualquer preparação de corpus.


## ZIP suplementar para as cinco fontes (separado do pacote original)

Foi gerado um arquivo suplementar independente para facilitar o trabalho dos revisores:

- Nome local: `bach-review-supplement-5-gutenberg-2026-12-24.zip`
- SHA-256: `b9cb675abbff9bc9befe45a2237b65e5301f1e7573b306d07c9df03539292e6a`
- Tamanho: 5.025 bytes
- Conteúdo: README de instruções, CSV com 15 slots de revisão vazios e JSON com os hashes/métricas da auditoria.
- Não contém o ZIP histórico de 39 registros nem os textos integrais das cinco obras.

Este arquivo é apenas um suplemento prático de revisão. O ZIP original de 39 registros mantém seu hash original e não foi reconstruído/substituído. O suplemento não constitui revisão humana nem aprovação de uso.
