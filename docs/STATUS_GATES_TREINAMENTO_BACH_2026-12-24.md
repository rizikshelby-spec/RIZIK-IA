# BACH — estado dos gates de treinamento (24/12/2026)

## Decisão

**Pré-treino e SFT continuam bloqueados.** Esta atualização adiciona travas executáveis antes do tokenizer/otimizador de pré-treino e antes do carregamento do checkpoint/otimizador de SFT. CI verde significa que o bloqueio foi detectado e aplicado corretamente; não significa que o corpus foi aprovado.

## Corpus textual atual

- 23 documentos/fontes candidatos: 12 obras Gutenberg e 11 atos oficiais.
- Divisão por documento inteiro: 19 treino, 2 validação, 2 teste.
- Tokens BPE de treino: 1.676.586.
- Tokens mínimos exigidos pelo gate experimental: 44.305.920 (2.215.296 parâmetros × 20).
- Razão atual: 0,756823 tokens/parâmetro; abaixo do mínimo 20.
- Apenas dois autores literários aparecem no treino; Machado concentra 88,2578% dos caracteres literários e sua família atravessa as três partições.
- As 23 fontes ainda precisam das três revisões independentes, distintas e vinculadas ao SHA-256 exato: conteúdo/privacidade/edição; direitos brasileiros; escopo comercial e distribuição de checkpoint.
- A Lei 11.340/2006 continua excluída.

## Diálogos humanos OASST

A preparação executada na PR #181 foi mesclada e passou na CI:

- 411 caminhos de conversa e 1.038 mensagens elegíveis;
- 779 pares de preferência humana, com 141 exemplos únicos candidatos adicionados, 626 deduplicados e 12 rejeitados;
- 665 alvos de resposta assistant selecionados, 63 autores e 277 árvores;
- somente cinco componentes conectados de autoria assistant; o maior contém 273 árvores;
- revisão independente das duas distribuições OASST continua pendente: três funções por arquivo-fonte/hash;
- resultado da preparação: bloqueado por revisões e diversidade de autoria; nenhum arquivo `sft/` ou holdout foi criado.

Não separar árvores nem quebrar autores conectados para forçar aprovação. A licença Apache-2.0 registrada e a autorização do proprietário não substituem as revisões independentes do arquivo imutável.

## Travas adicionadas nesta PR

### Pré-treino
1. `scripts/preflight_strict_pretraining.py` exige as três revisões independentes, com revisores distintos, evidências e o SHA-256 exato do documento.
2. `motor_generativo.py` executa `audit_source_readiness` antes de treinar o tokenizer BPE.
3. Depois de carregar o tokenizer efetivo e medir os mesmos documentos/splits que alimentariam o treinamento, executa o preflight estrito de hashes, autoria, diversidade e 20 tokens/parâmetro.
4. O otimizador só pode ser criado depois de `status=passed`; o relatório é preservado quando bloqueia.

### SFT
1. `treinar_conversas.py` exige checkpoint, tokenizer, manifesto e `preflight-strict-pretraining.json` com hashes coincidentes e aprovação registrada.
2. Antes do otimizador SFT, exige no mínimo 500 conversas de treino, 500.000 tokens-alvo assistant, 25 conversas em cada holdout interno, cinco categorias e duas fontes.
3. Verifica disjunção de `origin`, `authorship`, `task` e `structure`.
4. Verifica exatamente 31 prompts congelados e zero colisões exatas; os prompts/gabaritos não são adicionados a treino, RAG, embeddings ou geração de exemplos.
5. Registra `preflight-sft.json` com os bloqueios, sem copiar o conteúdo dos casos congelados.

## Baseline independente dos 31 casos

O baseline pós-correção BPE foi executado exclusivamente para avaliação, sem treino:
- 31 casos executados;
- 0/31 casos aprovados pelo quality gate;
- 6 verificações aprovadas na medição posterior à correção, contra 8 na medição anterior (variação −2);
- nenhum SFT foi executado, portanto estes números são baseline, não resultado pós-treinamento.

Os 31 casos permanecem congelados e fora de treino. A avaliação final só será feita depois de um SFT autorizado e aprovado pelos gates.

## Integridade

- `training_started=false`
- `sft_started=false`
- nenhum checkpoint foi alterado ou publicado por esta PR;
- nenhuma permissão foi marcada como aprovada automaticamente.
