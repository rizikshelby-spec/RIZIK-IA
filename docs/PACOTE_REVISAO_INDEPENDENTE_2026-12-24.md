# Pacote de revisão independente — 24/12/2026

Arquivo entregue ao proprietário no ambiente de trabalho:

`bach-review-pack-independente-2026-12-24.zip`

- SHA-256 do ZIP: `a4914829cefee5e630db9dbe20085d1fc39ed5f9d85c0b50519e3ae35df8a46b`
- Tamanho: 4.324.841 bytes
- Itens: 42 arquivos, incluindo manifesto JSON/CSV e arquivo de checksums
- Registros de fonte: 39, distribuídos em:
  - 23 documentos do corpus literário/legal atualmente auditado;
  - 2 fontes OASST (as amostras processadas estão incluídas; a revisão dos direitos também precisa conferir os arquivos compactados imutáveis upstream);
  - 14 obras Gutenberg adicionais em quarentena.

## Complemento posterior — cinco fontes Gutenberg

O ZIP acima continua com 39 registros e seu SHA-256 não mudou. Em 24/12/2026, cinco fontes adicionais foram hash-pinned em runner temporário e registradas separadamente. Elas não foram acrescentadas retroativamente ao ZIP de 39 registros.

- Fila suplementar: `data/gutenberg_candidates/fila_revisao_independente_complementar_5_fontes_2026-12-24.csv` (15 campos de revisão vazios: três funções para cada uma das cinco fontes; cada linha traz `clean_text_sha256`).
- Resultado técnico: `data/gutenberg_candidates/auditoria_hashes_sobreposicao_2026-12-24.json`.
- Adendo: `docs/PACOTE_REVISAO_INDEPENDENTE_ADENDO_5_FONTES_2026-12-24.md`.

A fila combinada passa a conter 44 alvos documentais (23 corpus atual + 2 OASST + 14 Gutenberg do ZIP original + 5 Gutenberg suplementares). **Isso não significa que exista um ZIP atualizado de 44 registros.** Nenhuma das cinco fontes suplementares foi aprovada ou importada. O cleaner oficial passou 5/5 e o hash de revisão agora é `clean_text_sha256`; o campo `reviewed_document_sha256` deve ser exatamente igual a ele.

## Como revisar

1. Verifique o SHA-256 do ZIP antes de extrair.
2. Confira `SHA256SUMS.txt` e cada hash dos arquivos individuais.
3. Para cada fonte, preencha os três papéis distintos: conteúdo/privacidade, direitos no Brasil, comercial/checkpoint. Cada papel exige revisor diferente, independente do proprietário, data, decisão, evidência e SHA-256 idêntico ao texto limpo. Para as cinco fontes suplementares, use `clean_text_sha256` e repita esse valor em `reviewed_document_sha256` após examinar os bytes.
4. Para OASST, use os arquivos upstream fixados por revisão e hash; a conversa filtrada contida no pacote serve apenas para inspecionar o resultado do pipeline e não substitui a revisão do arquivo de origem.
5. Não altere `training_permission`, `commercial_use_allowed` ou distribuição de checkpoint para verdadeiro antes de todas as aprovações correspondentes.
6. Após as revisões, revalide os hashes. Qualquer alteração de bytes exige revisão novamente.

## Estado

O pacote é material de revisão humana, não uma autorização. Todos os 39 registros originais permanecem pendentes; as cinco fontes suplementares também estão pendentes, elevando a fila documental para 44 alvos. As 19 obras Gutenberg adicionais continuam fora do corpus ativo. Não houve pré-treinamento, SFT, mudança de checkpoint ou publicação. Os 31 casos congelados não estão incluídos no pacote e continuam somente para avaliação independente.
