# BACH — situação do corpus, escala e avaliação (23/12/2026)

## Decisão operacional

**Pré-treino e SFT permanecem bloqueados.** Este documento registra auditorias e artefatos candidatos; não autoriza treinamento, não altera o corpus ativo, não modifica checkpoints e não aprova publicação.

## Corpus literário + legislação oficial

Artefato imutável produzido pelo workflow de preparação de corpus:

- 23 documentos / 23 fontes: 12 Gutenberg e 11 atos oficiais.
- Partições por documento inteiro: 19 train, 2 validation, 2 test.
- 5.897.313 caracteres em todos os splits; 5.220.591 caracteres de treino.
- BPE v2, vocabulário 2.048, EOS 2.047; tokens incluindo EOS:
  - train: 1.676.586
  - validation: 120.331
  - test: 107.843
- Referência de escala da arquitetura: 2.215.296 parâmetros x 20 tokens = 44.305.920 tokens de treino.
- O candidato atual representa 3,784% da referência; razão efetiva 0,756823 tokens/parâmetro.

O valor de 20 tokens/parâmetro é a trava experimental definida para este projeto, não uma afirmação de que esse número isoladamente garante qualidade.

### Problemas de diversidade que bloqueiam

- Entre os 12 documentos literários, 11 são de Machado de Assis e apenas um de Lima Barreto.
- A concentração de Machado medida em caracteres literários no preflight é 88,2578%, acima do máximo de 50%.
- A família de autoria de Machado aparece em train, validation e test; isso viola o isolamento por autor.
- Há 23 fontes sem as três revisões humanas independentes obrigatórias: conteúdo/privacidade, direitos no Brasil e comercial/checkpoint.
- A Lei 11.340/2006 continua explicitamente excluída.

### Próximos candidatos literários

- PG #67535, *Triste Fim de Policarpo Quaresma*, de Lima Barreto, já está no artefato candidato atual e não deve ser contado novamente como nova obra.
- PG #30341, *Contos Paraenses*, de João Marques de Carvalho, é um novo candidato de contos regionais do Pará.
- PG #63606, *Lupe*, de Affonso Celso, é um candidato adicional classificado pelo Project Gutenberg como ficção brasileira; a edição e a biografia jurídica precisam de confirmação.

Os dois novos itens permanecem em quarentena. Não foram baixados nem adicionados ao corpus; não têm SHA-256 aprovado; todas as permissões e revisões independentes permanecem pendentes. A indicação de domínio público precisa ser conferida para a jurisdição brasileira e para a edição exata, incluindo elementos de terceiros.

## Diálogos humanos PT-BR — candidato OASST

Importação executada para quarentena, sem treinamento:

- 411 caminhos de conversa após filtros automáticos de idioma, integridade, estado da árvore, exclusão e sinais de moderação.
- 1.038 mensagens elegíveis agregadas entre OASST1 e OASST2.
- 779 pares de preferência humana mantidos em arquivo separado; nenhum treino de preferência foi iniciado.
- O relatório de divisão interno anterior indicou 266 conversas de treino, 33 de validação e 34 de teste, com 152.176 tokens-alvo do assistente no treino.
- Os mínimos de SFT permanecem 500 conversas de treino e 500.000 tokens-alvo do assistente; a auditoria anterior ficou abaixo dos dois.
- A importação atual registra as revisões independentes como pendentes; não promove os diálogos a aprovados.

A ampliação de corpus não pode remover filtros de idioma, mensagens sintéticas, mensagens removidas, PII, integridade de árvore ou divisão por famílias apenas para aumentar contagem.

## Aquisição de diálogos adicionais

SpeechData.ai informa um conjunto comercial de 2.000 horas de conversas espontâneas PT-BR, 200 falantes e transcrições verificadas por humanos, com consentimento comercial declarado pelo fornecedor. O preço listado é US$ 65/h e o material não está publicamente hospedado. Isso é apenas um candidato de aquisição: amostra/cotação e contrato escrito precisam confirmar uso em SFT textual, uso comercial do modelo, direitos sobre metadados e distribuição de checkpoints. Nada foi comprado, baixado ou incorporado.

DEBISS (não comercial), ASR-BPCSC (CC BY-NC-ND), ReDial PT-BR (texto traduzido, com direitos upstream a confirmar) e TalkEx-augmented (mistura substancialmente sintética) não são elegíveis para o SFT humano/comercial sob a política atual.

## Revisões humanas e hashes

Toda fonte candidata deve ter três revisões por pessoas distintas e independentes do proprietário do projeto. Cada decisão precisa declarar a função revisada, identidade pseudônima, data, evidência verificável e SHA-256 exato do arquivo revisado. Aprovação do proprietário, rótulo de licença e testes automáticos não substituem essas revisões.

O manifesto OASST agora deixa as três funções explicitamente pendentes e o código de SFT falha antes de carregar o modelo/otimizador quando falta revisão, autorização ou correspondência de hash.

## Avaliação dos 31 casos congelados

A execução BPE corrigida dos 31 casos terminou com sucesso como **baseline de avaliação independente**, usando o mesmo checkpoint-base preservado e a mesma semente. Não é uma avaliação pós-SFT: nenhum SFT foi executado. Os casos continuam fora de treino, RAG, embeddings e tuning; a comparação literal de prompts só é usada como gate para detectar vazamento.

Após um futuro SFT aprovado, o conjunto deverá ser executado novamente como teste externo e os resultados comparados com o baseline, sem ensinar respostas específicas.

## Gate para iniciar SFT

1. Todas as fontes usadas têm três revisões independentes e escopos de uso aprovados, vinculados ao SHA-256 exato.
2. Diversidade literária e isolamento entre train/validation/test passam.
3. Corpus de diálogos humanos autorizados atinge 500 conversas e 500.000 tokens-alvo do assistente, além dos mínimos de holdout, categorias, fontes e zero colisões com os 31 prompts congelados.
4. Preflight estrito do modelo-base atinge 20 tokens BPE por parâmetro e registra os hashes dos arquivos efetivos.
5. CI fica verde no HEAD final.

Só depois desses critérios o SFT pode ser considerado. Ao concluir SFT, ainda será necessária avaliação independente dos 31 casos e revisão humana das respostas novas. Conclusão do treino, isoladamente, nunca aprova a versão.

## Integridade

- `training_started: false`
- `sft_started: false`
- `active_corpus_modified: false`
- `checkpoint_modified: false`
- `publication_approved: false`
