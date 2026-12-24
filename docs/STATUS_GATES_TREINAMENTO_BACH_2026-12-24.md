# BACH — estado dos gates de treinamento (24/12/2026)

## Decisão

**Pré-treino e SFT continuam bloqueados.** Esta PR adiciona travas executáveis antes do tokenizer/otimizador de pré-treino e antes do carregamento do checkpoint/otimizador de SFT. CI verde confirma que a proteção funciona; não aprova dados ou direitos.

## Corpus textual atual

- 23 documentos/fontes candidatos: 12 obras Gutenberg e 11 atos oficiais.
- Partições por documento inteiro: 19 treino, 2 validação e 2 teste.
- Tokens BPE de treino: 1.676.586.
- Tokens mínimos configurados no gate experimental: 44.305.920 (2.215.296 parâmetros × 20).
- Razão atual: 0,756823 tokens/parâmetro.
- Só dois autores literários aparecem no treino; Machado concentra 88,2578% dos caracteres literários e sua família atravessa treino, validação e teste.
- As 23 fontes ainda precisam de três revisões independentes, distintas e vinculadas ao SHA-256 exato: conteúdo/privacidade/edição; direitos brasileiros; escopo comercial e distribuição de checkpoint.
- A Lei 11.340/2006 continua excluída.

## Diálogos humanos OASST

A preparação executada e mesclada pela PR #181 passou na CI como bloqueio válido:

- 411 caminhos de conversa e 1.038 mensagens elegíveis.
- 779 pares de preferência humana; 141 exemplos únicos candidatos adicionados, 626 deduplicados e 12 rejeitados.
- 665 alvos assistant selecionados, 63 autores e 277 árvores.
- Os autores formam apenas cinco componentes conectados; o maior contém 273 árvores.
- As três revisões independentes de cada uma das duas distribuições OASST continuam pendentes, vinculadas ao SHA exato.
- A preparação não criou `sft/` nem holdouts; `sft_started=false`, `training_started=false` e nenhum checkpoint foi modificado.

Não dividir árvores ou autores conectados para forçar um split. Licença Apache-2.0 e autorização do proprietário não substituem as revisões independentes de conteúdo, direitos e escopo comercial/checkpoint.

## Proteções acrescentadas nesta PR

### Pré-treino
1. `audit_source_readiness` verifica três revisões independentes, revisores distintos, evidências, direitos brasileiros, uso comercial, adaptação e SHA-256 do arquivo exato **antes de treinar o tokenizer**.
2. O tokenizer BPE é treinado apenas no split de treino; validação e teste não vazam para o vocabulário.
3. O preflight estrito conta tokens com o tokenizer efetivo, confere hashes/splits/diversidade e exige o mínimo experimental de 20 tokens BPE por parâmetro.
4. O otimizador só é criado se o relatório retornar `status=passed`. Se bloquear, o relatório é preservado e o treinamento não começa.

### SFT
1. `build_training_provenance` exige autorização e as revisões independentes de cada fonte usada; o bloqueio grava `preflight-sft.json` antes de carregar checkpoint.
2. A base de pré-treino precisa apresentar relatório estrito aprovado e hashes coincidentes de checkpoint, tokenizer e manifesto.
3. Antes do AdamW, exige 500 conversas de treino, 500.000 tokens-alvo assistant, 25 conversas em cada holdout, cinco categorias e duas fontes.
4. Verifica a disjunção de `origin`, `authorship`, `task` e `structure`.
5. Confere os 31 prompts congelados e bloqueia colisões exatas; nenhum gabarito é usado no treino, RAG, embeddings ou criação de exemplos.

## Baseline independente dos 31 casos

A execução BPE corrigida foi uma avaliação independente sem treinamento:
- 31 casos executados;
- 0/31 passaram no quality gate;
- seis verificações aprovadas, duas a menos que a medição anterior;
- nenhum SFT foi executado, então esses números são baseline, não resultado pós-treinamento.

Os 31 casos permanecem congelados e fora do treino. Uma avaliação pós-SFT só poderá acontecer depois de dados autorizados, preflight aprovado e revisão humana.

## Integridade

- `training_started=false`
- `sft_started=false`
- nenhum checkpoint foi alterado ou publicado por esta PR;
- nenhuma permissão é marcada como aprovada automaticamente.
