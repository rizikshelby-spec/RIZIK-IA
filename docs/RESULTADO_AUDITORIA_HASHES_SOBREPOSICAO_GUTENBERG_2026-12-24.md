# Resultado da auditoria de hashes e sobreposição Gutenberg — 24/12/2026

**Workflow:** [51680943483](https://github.com/rizikshelby-spec/RIZIK-IA/actions/runs/51680943483)  
**Artefato do relatório:** `17806328278` — somente métricas e hashes; nenhum texto-fonte foi preservado.  
**Estado:** diagnóstico concluído; todas as cinco obras continuam em quarentena.

## Hashes e volume obtidos

Os arquivos foram baixados do formato Plain Text UTF-8 do Project Gutenberg em armazenamento temporário do GitHub Actions. O SHA-256 bruto cobre os bytes exatos do download. O SHA-256 do corpo cobre somente os bytes UTF-8 entre os marcadores START e END do Project Gutenberg, sem cabeçalho nem licença final.

| ID | Obra | Autoria | Bytes brutos | Tokens do corpo | SHA-256 bruto | SHA-256 do corpo |
|---|---|---|---:|---:|---|---|
| PG-30341 | Contos Paraenses | João Marques de Carvalho | 156.728 | 21.228 | `3f901da61b1a337b6ce91218691db895fa6424a2f4db52e688fd5b9e1c220792` | `1d3947123b44f65009fd9da770fca7d689b519db046314e63da1d4e63935b90e` |
| PG-28691 | Contos do Norte | João Marques de Carvalho | 131.584 | 16.956 | `eef73e2ac0645a8bbd6480a1063337ea7fae9f84312eccd9281ccfdab179a6d7` | `1a8762b7e3079a3a6e9f52527cc6ce30e43b3033099332a1cb9c2ae15cfeb1a1` |
| PG-29161 | Entre as Nymphéas | João Marques de Carvalho | 112.199 | 14.108 | `1b8fa9975f5fcaa85bf94c5c1963d59b83036fe0c0ccf7878fa6940ec9b18a17` | `b218e757e75aa4d6aa43a23b684bd92f25639a9df505323540700a792295e8c7` |
| PG-63606 | Lupe | Affonso Celso de Assis Figueiredo | 149.168 | 18.924 | `25d6701bd244a7b5f554e6a2d2d6e4e3930f8652fdf0c30ecb978894d49d0497` | `d4875c6e06a7c04c46042e02d2544cb2809ff2355574b70b3a0b729b5311d2ee` |
| PG-34750 | Mysterio do Natal | Henrique Coelho Netto | 116.820 | 15.402 | `124618cd3f291c8ebe0776e44661ed264121cb013cd926a6325022fc306b6b3e` | `e4e8806f2fbc1d3e682af2f14b77f58fb876f9729fd7b84eedec97eff465322c` |

## Comparação entre obras do mesmo autor

A comparação normalizou Unicode, caixa e diacríticos, tokenizou palavras e comparou conjuntos de sequências únicas de sete tokens.

| Par | Sequências compartilhadas | Jaccard | Contenção do menor conjunto | Sinal de duplicação |
|---|---:|---:|---:|---|
| PG-30341 × PG-28691 | 1 | 0,00002624 | 0,00005903 | Não |
| PG-30341 × PG-29161 | 1 | 0,00002836 | 0,00007095 | Não |
| PG-28691 × PG-29161 | 47 | 0,00151672 | 0,00333452 | Não |

Nenhum par atingiu os limiares heurísticos configurados (Jaccard ≥ 0,50 ou contenção ≥ 0,80). Isso não prova que não existam passagens reutilizadas, revisão editorial ou relações entre versões; apenas não apareceu sinal de cópia extensa por esse teste. As três obras continuam agrupadas como uma única família de autoria.

## Correções de proveniência

A leitura dos front matters nos textos exatos confirmou dados de edição que estavam incompletos no catálogo: *Contos do Norte* identifica Belém do Pará, Typographia Elzeviriana, 1907, 2.ª edição; *Mysterio do Natal* identifica Porto, Livraria Chardron / Lello & Irmão, 1911. Esses dados foram atualizados no manifesto de quarentena.

## Controles preservados

- As permissões de treino, uso comercial e distribuição de checkpoint continuam `false`.
- Nenhuma das cinco obras foi importada, incorporada ao RAG/embeddings ou atribuída a train/validation/test.
- Nenhum texto-fonte foi commitado ou incluído no artefato; somente métricas e hashes foram preservados.
- Nenhum treinamento/SFT foi iniciado e nenhum checkpoint foi modificado.
- Os três revisores humanos independentes, vinculados aos hashes exatos, continuam pendentes por obra.

**Conclusão:** os cinco candidatos agora têm arquivos exatos hash-pinned para revisão humana. Isso remove a lacuna de identidade do arquivo, não a lacuna de autorização.
