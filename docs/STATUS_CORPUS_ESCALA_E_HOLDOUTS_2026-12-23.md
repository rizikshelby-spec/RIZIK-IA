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

- Entre os 12 documentos literários, 11 são de Machado de Assis e apenas um de Lima Barreto; a auditoria oficial mediu 88,2578% dos caracteres literários de treino em Machado.
- A concentração de Machado medida em caracteres literários no preflight é 88,2578%, acima do máximo de 50%.
- A família de autoria de Machado aparece em train, validation e test; isso viola o isolamento por autor.
- Há 23 fontes sem as três revisões humanas independentes obrigatórias: conteúdo/privacidade, direitos no Brasil e comercial/checkpoint.
- A Lei 11.340/2006 continua explicitamente excluída.

### Fila de expansão literária

Já existe um lote de **14 obras adicionais em quarentena**, com hashes distintos do texto original e do texto limpo, de oito grupos autorais além dos atuais: Aluísio Azevedo, Raul Pompéia, Júlia Lopes de Almeida, Visconde de Taunay, Bernardo Guimarães, José de Alencar, Gonçalves Dias e Gregório de Matos. Entre os títulos estão *O Cortiço*, *O Atheneu*, *A Fallencia*, *Innocencia*, *A Escrava Isaura*, *A Pata da Gazella*, *Cantos*, *A Intrusa*, *Ubirajara* e os dois volumes de *O Guarany*. O pacote de revisão contém os hashes e os arquivos exatos.

A fila foi ampliada com achados do catálogo Project Gutenberg: *Contos Paraenses* (#30341) e *Contos do Norte* (#28691), de João Marques de Carvalho; *Entre as Nymphéas* (#29161), também do mesmo autor; *Lupe* (#63606), de Affonso Celso; e *Mysterio do Natal* (#34750), de Henrique Coelho Netto. Esses cinco itens ainda não foram baixados nem tiveram hash calculado; são triagem, não fontes aprovadas.

*Triste Fim de Policarpo Quaresma* (#67535), de Lima Barreto, já está no corpus candidato atual e não deve ser contado como obra nova. O projeto de split por autor é apenas uma proposta: Machado/Lima e os autores novos precisam ficar em grupos inteiros; José de Alencar e Taunay são candidatos de holdout por autoria, desde que direitos e metadados sejam aprovados. *O Guarany* volumes 1 e 2 permanecem em HOLD por reserva explícita de direitos da edição; Gregório de Matos permanece em HOLD até revisão de atribuição e biografia editorial.

Todas as permissões para os 14 textos adicionais e para os cinco achados novos permanecem false/pendentes. A indicação do Gutenberg de domínio público nos EUA não prova a situação jurídica no Brasil; revisar edição, prefácios, notas, imagens, citações e materiais de terceiros.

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

SpeechData.ai tem uma ficha no Hugging Face que descreve 2.000 horas e 200 falantes, com transcrições humanas e consentimento comercial declarado, mas o arquivo de áudio não está hospedado ali. A página comercial atual de português brasileiro, por outro lado, diz que a gravação é feita sob encomenda, que ainda não há amostra PT-BR em estoque e que o piloto seria a amostra; o preço de referência começa em US$ 65 por hora. Há, portanto, uma diferença entre a ficha do catálogo e a página comercial atual. Isso é somente um caminho de aquisição a investigar, não um corpus disponível já verificado: solicitar amostra/piloto e cotação escrita; confirmar em contrato o uso em SFT textual, operação comercial do modelo e distribuição de pesos; revisar consentimento individual, LGPD e metadados antes de importar. Nada foi comprado, baixado ou incorporado.

DEBISS (não comercial), ASR-BPCSC (CC BY-NC-ND), ReDial PT-BR (texto traduzido, com direitos upstream a confirmar) e TalkEx-augmented (mistura substancialmente sintética) não são elegíveis para o SFT humano/comercial sob a política atual.

## Pacote de revisão independente (24/12/2026)

Foi montado o pacote de revisão `bach-review-pack-independente-2026-12-24.zip`, com 39 registros: 23 fontes do corpus combinado atual, 2 fontes OASST e 14 obras Gutenberg adicionais em quarentena. Ele inclui os 23 textos atuais, a amostra processada OASST, os 14 textos candidatos e um manifesto CSV/JSON com hashes exatos e campos vazios para os revisores. SHA-256 do ZIP: `a4914829cefee5e630db9dbe20085d1fc39ed5f9d85c0b50519e3ae35df8a46b`. Nenhuma revisão foi preenchida ou aprovada pelo projeto.

## Revisões humanas e hashes

Toda fonte candidata deve ter três revisões por pessoas distintas e independentes do proprietário do projeto. Cada decisão precisa declarar a função revisada, identidade pseudônima, data, evidência verificável e SHA-256 exato do arquivo revisado. Aprovação do proprietário, rótulo de licença e testes automáticos não substituem essas revisões.

O manifesto OASST agora deixa as três funções explicitamente pendentes e o código de SFT falha antes de carregar o modelo/otimizador quando falta revisão, autorização ou correspondência de hash.

## Avaliação dos 31 casos congelados

A execução BPE corrigida dos 31 casos terminou como **baseline de avaliação independente**, usando o mesmo checkpoint-base, o mesmo ONNX, o mesmo tokenizer e a mesma semente. Não é uma avaliação pós-SFT: nenhum SFT foi executado.

O artefato de comparação (bachgpt-bpe-fixed-baseline-31) registra:
- Antes da correção: **0/31 casos** aprovados e 8/83 verificações automáticas aprovadas (9,64%).
- Depois da correção: **0/31 casos** aprovados e 6/83 verificações automáticas aprovadas (7,23%).
- Delta: nenhum caso melhorou ou regrediu; as verificações automáticas aprovadas diminuíram em duas.
- O checkpoint e os pesos permaneceram idênticos; não houve treino, troca de ONNX nem publicação.

Portanto, a consistência das fronteiras BPE foi corrigida no pipeline, mas **não gerou melhoria demonstrável na qualidade das respostas**. A geração ainda falha qualitativamente e requer novas melhorias gerais de linguagem, interpretação, estrutura de resposta e raciocínio determinístico. Os 31 casos continuam fora de treino, RAG, embeddings, ajuste de prompt e criação de exemplos.

Após um futuro SFT aprovado, o conjunto deverá ser executado novamente como teste externo e os resultados comparados com este baseline, sem ensinar respostas específicas.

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
