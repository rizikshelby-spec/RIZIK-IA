# Fila de revisões independentes da BACH — 25/12/2026

## Estado verificável
- **44 documentos-alvo**; **132 slots de revisão** (três funções por documento).
- **0 pareceres concluídos; 132 pendentes.**
- Planilha exata desta fila: `bach-review-queue-44-documents-132-slots.csv`.
- SHA-256 da planilha: `8284a5249688a0d499f589fbdde5130f01881739cf82bbae9288603df185ad15`.

Composição: 23 documentos do corpus-base atual (12 Gutenberg e 11 atos oficiais), 14 obras Gutenberg em quarentena, 5 obras Gutenberg suplementares hash-pinned e 2 arquivos upstream imutáveis OASST1/OASST2.

Referências:
- `docs/PACOTE_REVISAO_INDEPENDENTE_2026-12-24.md`
- `docs/PACOTE_REVISAO_INDEPENDENTE_ADENDO_5_FONTES_2026-12-24.md`
- `docs/REVISAO_INDEPENDENTE_DIALOGOS_OASST.md`
- `data/gutenberg_candidates/fila_revisao_independente_complementar_5_fontes_2026-12-24.csv`

## Três funções obrigatórias
1. `content_review`: integridade da edição, materiais de terceiros e privacidade.
2. `independent_rights_review`: direitos no Brasil, titularidade, treinamento e adaptação.
3. `commercial_review`: treinamento do modelo, uso comercial e distribuição de pesos/checkpoints.

Cada documento exige três pessoas diferentes, independentes do proprietário. Cada parecer deve incluir pseudônimo estável, decisão, data ISO, evidência verificável, declaração de independência e `reviewed_document_sha256` igual ao hash exato esperado. OASST usa o SHA-256 do arquivo compactado upstream; textos Gutenberg usam o hash do texto limpo.

**Não preencher nomes, datas, decisões, evidências, hashes revisados ou permissões por automação.** A fila não é uma aprovação.

## Escala e diversidade
O corpus-base atual tem 1.676.586 tokens BPE-v2 de treino para 2.215.296 parâmetros (0,756823 token/parâmetro). O workflow exige 20 tokens/parâmetro (44.305.920 tokens), pelo menos quatro autores literários no treino, concentração máxima de 50% para o autor dominante e autores literários inéditos em validação e teste. O corpus atual não passa.

As 19 obras Gutenberg adicionais representam candidatos de autores diferentes, mas continuam fora do corpus até aprovação individual. OASST também tem somente cinco componentes independentes de autoria; o splitter exige pelo menos nove. O lote local de conversas gerado por IA está bloqueado para SFT.

## Bloqueio operacional
Todas as permissões de treinamento, uso comercial e distribuição de checkpoint permanecem false. Nenhum pré-treino/SFT foi iniciado e nenhum checkpoint foi modificado. Os 31 casos congelados continuam fora de treino, RAG, embeddings e ajuste.

A CI desta PR executará a auditoria somente leitura do preflight e preservará os bloqueadores reais. CI verde valida controles; não substitui os pareceres humanos nem libera treinamento.
