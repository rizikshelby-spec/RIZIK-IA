# Resultado do preflight estrito no corpus-base real da BACH
**Data:** 23/12/2026  
**Workflow:** run `51277668473` — BACH preflight estrito do corpus-base imutável  
**Job:** `158397353437` — concluído com sucesso ao confirmar o bloqueio  
**Artefato:** `bach-strict-preflight-real-corpus-audit`, ID `17639471038`  
**SHA-256 do ZIP:** `6281bf93e72cfbc957ad21c24a344346abc4714e1a059465be553792554a15f6`  
**Corpus-fonte:** artifact `bach-approved-pretraining-corpus-candidate`, run `51275665607`.

## Decisão

`status = blocked`. O workflow terminou com sucesso técnico porque confirmou o bloqueio esperado. Isso não significa que o preflight passou.

## Resultado real

| Gate | Resultado | Decisão |
|---|---|---|
| Proveniência/hash | 23 documentos; 23 hashes únicos | PASS |
| Treino/validação/teste | 19 / 2 / 2 documentos | PASS estrutural |
| Revisão independente por fonte | 0/23 fontes têm os três registros independentes; 69 revisões ausentes | BLOCK |
| Família/autoria entre splits | Machado de Assis aparece em treino, validação e teste | BLOCK |
| Tokens BPE de treino | 1.676.586 | BLOCK |
| Tokens/parâmetro | 0,756823 | BLOCK |
| Piso de escala | 44.305.920 tokens necessários (20 por parâmetro) | BLOCK |
| Autores literários no treino | 2; mínimo 4 | BLOCK |
| Autor dominante | Machado de Assis = 88,2578%; máximo 50% | BLOCK |
| Autor inédito em validation | nenhum | BLOCK |
| Autor inédito em test | nenhum | BLOCK |

Déficit de tokens: **42.629.334 BPE** para o modelo de referência com 2.215.296 parâmetros.

### Revisões independentes

As 12 fontes Gutenberg antigas usam revisão com `project_owner_confirmed` e não contêm os campos exigidos para revisão independente de conteúdo/edição, direitos/licença e escopo comercial/distribuição de checkpoint. Os 11 atos oficiais têm proveniência oficial verificada, mas não contêm essas três decisões independentes.

Resultado: 23 fontes, 69 decisões independentes ausentes. Nenhuma permissão foi inventada ou preenchida automaticamente.

### Autoria e separação

A auditoria detectou a família de autoria literária Machado de Assis atravessando train, validation e test. Isso é vazamento de autoria para o holdout. Além disso, validation e test não contêm autores literários inéditos relativamente ao treino.

### Estado de segurança

- `training_started=false`
- `sft_started=false`
- `checkpoint_modified=false`
- `publication_approved=false`
- Corpus ativo: não alterado
- Checkpoints históricos: preservados
- Benchmark congelado de 31 casos: não executado, não modificado, exclusivo do avaliador independente

## Próximas condições

1. Obter três revisões humanas distintas por fonte, com evidências verificáveis, incluindo uso comercial e distribuição de checkpoints.
2. Reconstituir splits de literatura por autor, mantendo autores inteiramente inéditos em validation e test.
3. Expandir o corpus autorizado até atingir o piso BPE, quatro autores no treino e concentração máxima de 50%.
4. Reexecutar o preflight no novo artefato imutável. Só um relatório `status=passed`, com `blockers=[]`, poderá liberar a próxima etapa de pré-treino.
5. O SFT ainda precisa atingir os gates independentes de 500 conversas e 500.000 tokens assistant, com consentimentos verificáveis por todos os participantes.

Este relatório documenta um bloqueio real confirmado por CI. Não constitui autorização para treino ou parecer jurídico.


## Atualização independente — 24/12/2026

O preflight real do corpus imutável foi repetido no workflow oficial (execução 51622809358) após integrar o gate antes do BPE. Resultado: **blocked**, com saída de auditoria preservada. A execução terminou verde porque confirmou o bloqueio esperado; não significa aprovação do corpus.

- 23 documentos e 23 fontes auditados; 19 train, 2 validation e 2 test.
- As três revisões independentes por fonte continuam ausentes: 69 decisões pendentes no total (conteúdo, direitos no Brasil e uso comercial/checkpoint para cada uma das 23 fontes).
- 1.676.586 tokens BPE de treino para 2.215.296 parâmetros: 0,756823 tokens/parâmetro, contra o piso operacional 20 (44.305.920 tokens).
- Apenas dois autores literários no treino; Machado de Assis representa 88,2578% dos caracteres literários de treino.
- A autoria de Machado cruza train/validation/test; não há autoria literária inédita em validation nem em test.
- `training_started=false`, `sft_started=false`, `checkpoint_modified=false` e `publication_approved=false`.

A trava bloqueia antes de treinar tokenizer BPE e antes de criar o otimizador. O déficit de escala e a concentração de autoria não podem ser corrigidos por mais épocas, e os 31 casos congelados continuam fora do treino.

A atualização de 24/12 também corrigiu quatro fixtures/asserções da auditoria de coortes: o teste lexical agora registra as duas coortes usadas; a comparação estrutural usa textos com o mesmo bucket de comprimento; a expectativa de classificação estrutural verifica o rótulo completo; e a mensagem de namespace esperada corresponde ao validador atual. Isso preserva a regra de que similaridade lexical/estrutural gera revisão humana, não reprovação semântica automática.

A branch do gate foi atualizada sobre a `main` de 24/12 que contém as correções das fixtures de autoria e similaridade da coleta humana. Os testes agora registram explicitamente as coortes usadas e distinguem igualdade estrutural aproximada de duplicação semântica; nenhuma dessas filas de revisão reprova conteúdo automaticamente.

Rebase final da PR #251 sobre a `main` de 24/12: os testes de auditoria lexical agora usam duas coortes do mesmo split de treino, mantendo o foco em similaridade sem introduzir um cruzamento train/validation na fixture. O relatório de preflight e a decisão de bloqueio não foram alterados.

## CI da proteção — 24/12/2026

Na execução da PR #251, o preflight de direitos terminou verde confirmando o bloqueio esperado; os testes do treinamento conversacional e a suíte completa do Generative Core também passaram. A execução não treinou tokenizer, não iniciou SFT e não modificou checkpoint. A validação geral da interface foi cancelada por concorrência e será reexecutada separadamente; ela não altera a decisão do preflight.
