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

## Como revisar

1. Verifique o SHA-256 do ZIP antes de extrair.
2. Confira `SHA256SUMS.txt` e cada hash dos arquivos individuais.
3. Para cada fonte, preencha os três papéis distintos: conteúdo/privacidade, direitos no Brasil, comercial/checkpoint. Cada papel exige revisor diferente, independente do proprietário, data, decisão, evidência e SHA-256 idêntico ao arquivo revisado.
4. Para OASST, use os arquivos upstream fixados por revisão e hash; a conversa filtrada contida no pacote serve apenas para inspecionar o resultado do pipeline e não substitui a revisão do arquivo de origem.
5. Não altere `training_permission`, `commercial_use_allowed` ou distribuição de checkpoint para verdadeiro antes de todas as aprovações correspondentes.
6. Após as revisões, revalide os hashes. Qualquer alteração de bytes exige revisão novamente.

## Estado

O pacote é material de revisão humana, não uma autorização. Todos os 39 registros permanecem pendentes. As 14 obras adicionais não foram incorporadas ao corpus ativo. Não houve pré-treinamento, SFT, mudança de checkpoint ou publicação. Os 31 casos congelados não estão incluídos no pacote e continuam somente para avaliação independente.
