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
