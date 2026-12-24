# Diagnóstico da origem da geração incoerente — 24/12/2026

## Decisão

Não iniciar pré-treinamento, SFT, DPO ou qualquer atualização de pesos como tentativa de corrigir as saídas observadas no diagnóstico de 20 tarefas. Preservar todos os checkpoints, tokenizers, relatórios e os 31 casos congelados.

## Evidências observadas

- O diagnóstico comparativo de 20 tarefas produziu texto legível apenas em trechos isolados; ambos os checkpoints falharam amplamente em semântica, instruções, matemática, código, continuidade e formato.
- A base registrada no histórico de treinamento tinha 1.080.113 tokens BPE de treino para 2.215.296 parâmetros (aprox. 0,4876 tokens/parâmetro), muito abaixo do piso operacional de 20 tokens/parâmetro já aplicado pelo preflight.
- O experimento SFT anterior registrou aproximadamente 141 mil tokens-alvo assistant, abaixo do mínimo operacional atual de 500 mil. Os dois candidatos SFT anteriores reprovaram o benchmark congelado (0/31).
- A redução da loss de validação e o aumento de frequência de EOS não produziram respostas semanticamente corretas. EOS não é uma correção de capacidade linguística.

## Auditoria por camada

### Tokenização e decodificação

Os testes existentes já verificavam round-trip de UTF-8 em português, acentos e emojis, além da paridade de IDs entre Python e JavaScript. Isso não prova que o tokenizer de produção seja íntegro em todos os casos. A validação estrutural foi fortalecida para rejeitar merges com referências futuras/inválidas, bytes inconsistentes e duplicações. Não foi alterado nenhum tokenizer de checkpoint nem seu hash.

### Formato de exemplos e máscara SFT

O serializador atual usa `Usuário:\n` para entradas user e `BACH:\n` para assistant. O conteúdo recebe quebra de linha; cada resposta assistant recebe um EOS. A máscara supervisiona somente conteúdo assistant e EOS. Foram acrescentados testes para confirmar que os tokens-alvo correspondem exatamente à resposta assistant mais um EOS, sem loss nos tokens user.

### Prompts e separadores

A construção atual do prompt de validação usa os mesmos marcadores textuais do treino. Foi acrescentado teste de regressão para a sequência de prefixo user + marcador assistant. Não há evidência suficiente de que um descompasso de separadores explique a incoerência geral.

### EOS

O motor já tem teste que força EOS e confirma parada no primeiro EOS. O SFT anterior experimentou pesos EOS 1.0 e 4.0; o segundo aumentou encerramentos, mas não melhorou a qualidade semântica. Não aumentar o peso EOS como solução principal.

### Aprendizagem de relações pergunta–resposta

A evidência atual aponta subtreinamento e falta de escala/diversidade, não uma falha isolada no decodificador. Texto de pré-treino e conversas supervisionadas cumprem papéis diferentes. Não se deve tentar compensar corpus insuficiente com mais épocas, mais passos, prompts artificiais ou gabaritos dos conjuntos de avaliação.

## Critérios antes de qualquer novo treinamento

1. Ampliar apenas fontes de pré-treino com direitos, edição, proveniência e uso comercial aprovados por revisão independente por documento.
2. Ampliar separadamente diálogos humanos PT-BR originais, com consentimento explícito para treinamento e uso comercial, diversidade de autoria e revisão de privacidade.
3. Manter validação e teste separados por origem, autoria, tarefa e estrutura; nenhum holdout pode migrar para treino.
4. Recalcular tokens BPE reais e diversidade/deduplicação sobre os arquivos aprovados. O preflight de pré-treino precisa passar antes de criar o otimizador.
5. O SFT só pode ser considerado quando passar o preflight de base e os mínimos atuais de conversas, tokens assistant e holdouts.
6. Validar a geração com tarefas inéditas, revisão semântica cega e os gates independentes; não usar os 20 prompts diagnósticos nem os 31 casos congelados como exemplos de treino.

## Estado

- `training_started=false`
- `sft_started=false`
- `checkpoint_modified=false`
- `checkpoint_approved=false`
- `publication_approved=false`

Este documento registra diagnóstico e controles. Não declara a BACH conversacionalmente aprovada.


## Adendo — alinhamento do diagnóstico de 20 tarefas (24/12/2026)

Uma inspeção posterior encontrou que `scripts/diagnosticar_transformer_independente.py` ainda codificava cada mensagem como uma string integral (`Usuário:\\n + conteúdo` ou `BACH:\\n + conteúdo`). Isso divergia das fronteiras de `encode_conversation()`: marcador e corpo são tokenizados em chamadas separadas, e respostas anteriores da BACH recebem EOS depois do newline.

Como Byte-BPE pode mesclar bytes através dessas fronteiras, o relatório anterior de 20 tarefas não deve ser tratado como uma comparação plenamente alinhada ao SFT. A função `prompt_ids()` foi corrigida para reproduzir a serialização do treino; um teste com merge BPE que atravessa a fronteira foi adicionado e incluído na CI. O workflow de diagnóstico foi habilitado também para push em `main`, usando o artefato imutável já preservado.

**Execução corrigida concluída:** workflow `51623535385` (commit `84a037d2d6908854b46786801b9ed2daeb407719`) executou as 20 tarefas sobre os checkpoints preservados, com a serialização corrigida.

| Métrica | Base preservada | Candidato SFT reprovado |
|---|---:|---:|
| Respostas não vazias | 20/20 | 20/20 |
| Heurística superficial de variedade | 20/20 | 20/20 |
| EOS alcançado | 0/20 | 0/20 |
| Marcadores lexicais encontrados | 0/57 | 1/57 |
| Razão média de tokens únicos | 0,8725 | 0,8820 |

A heurística de variedade não avalia correção semântica. A inspeção das respostas mostrou texto desconexo e sem relação confiável com os pedidos. Portanto, 20/20 respostas não vazias não representam 20 respostas corretas; os marcadores lexicais também são apenas sinais fracos. Essa execução não aprova nenhum checkpoint.

**Reexecução oficial das 23 tarefas:** workflow `51623962046` no commit `7dc760442eae0ca3f5f0e018dd8e396e5749a8dc` concluiu com sucesso operacional e preservou o relatório independente. O runtime determinístico permaneceu 23/23, mas a inferência direta do Transformer permaneceu em **0/23 na base e 0/23 no candidato SFT**. O EOS foi alcançado em 0/23 na base e 2/23 no candidato (8,70%). Os pesos do candidato diferem da base em 53/53 tensores e 2.608.511 valores, mas a pontuação neural não melhorou. O candidato segue não publicado, sem quality gate e sem aprovação humana.

**CI do commit `7dc7604`:** `Validar BACH Generative Core` (`51623962045`), `Validar BACH AI` (`51623962046`) e `pages build and deployment` (`51623960822`) concluíram com sucesso. Os testes do avaliador segmentado e da auditoria de coortes passaram.

Nenhum checkpoint foi alterado e nenhum treinamento foi iniciado durante essas medições. Os 31 casos congelados continuaram excluídos.

## Adendo — quarentena OASST PT-BR e concentração de autoria (24/12/2026)

A execução de importação `51624654944` concluiu com sucesso operacional e preservou dois artefatos:

- Candidato bruto OASST1/OASST2 PT-BR: 411 caminhos de conversa elegíveis e 779 pares de preferência humana.
- Relatório de preparação SFT: `blocked_pending_independent_reviews`, com seis bloqueadores — revisão de conteúdo, revisão independente de direitos e revisão comercial/escopo de checkpoint ainda pendentes para cada fonte.

No manifesto exato do candidato, `training_permission=false`, `commercial_use_allowed=false`, `legal_reviewed=false` e `independent_reviews_complete=false`. O relatório declara `training_started=false`, `sft_started=false`, `sft_artifacts_created=false`, `holdout_artifacts_created=false` e `checkpoints_modified=false`. Portanto, importação bem-sucedida significa apenas preparação em quarentena; não significa dados liberados nem conversas humanas próprias coletadas para o plano v2.

O diagnóstico agregado de autoria, ainda **apenas uma análise de sensibilidade e não um filtro aplicado**, mostra a concentração:
- Limite exploratório de 20 árvores por autor: 113 árvores retidas, 54 autores, 215 mensagens-alvo assistant, 13 componentes independentes; o maior componente concentra 79 árvores (69,91%).
- Limite exploratório de 10 árvores: 88 árvores, 51 autores, 148 mensagens-alvo e 15 componentes; o maior componente concentra 42 árvores (47,73%).
- Limite exploratório de 2 árvores: 34 árvores, 28 autores, 42 mensagens-alvo e 20 componentes.

Esses números expõem um conflito entre volume supervisionado e independência de autoria: reduzir a concentração também reduz fortemente os exemplos assistant disponíveis. Não se deve escolher um limite só para fazer o split passar. A preparação seguinte deve preservar componentes de autoria/famílias inteiros entre treino, validação e teste e ampliar fontes licenciadas e revisadas antes de considerar qualquer SFT. O pacote OASST continua bloqueado; nenhuma revisão independente foi presumida a partir da licença Apache-2.0 ou da aprovação do proprietário.

## Adendo — auditoria quantitativa do candidato histórico e gate atual (24/12/2026)

O artefato histórico bachgpt-v2-oasst-candidate (Actions artifact 17445900135, workflow de origem 50815117936, de 21/12/2026) foi inspecionado sem carregar ou alterar seus pesos.

**Base de pré-treino preservada:**
- 2.215.296 parâmetros; 23 documentos no total, dos quais 17 treino, 3 validação e 3 teste.
- 920.103 bytes no split de treino.
- Exportação ONNX validada por comparação PyTorch × ONNX em CPU, incluindo passo incremental com KV cache (atol=1e-4, rtol=1e-4). Isso valida a equivalência numérica da exportação, não a qualidade das respostas.

**Candidato SFT histórico:**
- 497 conversas de treino, 66 de validação e 61 de teste.
- 246.932 tokens-alvo assistant no treino; 48.005 na validação e 28.561 no teste.
- O melhor resultado de validação ocorreu na época 1 (4,48410, melhoria de 1,16% sobre a linha de base). Nas épocas 2–5, a loss de validação subiu continuamente (4,48681, 4,48958, 4,49043, 4,49165), enquanto a loss de treino caiu de 4,60504 para 4,38838. O padrão é consistente com sobreajuste após a primeira época; não prova, isoladamente, uma causa única.
- O artefato não registra sft_preflight_status nem os campos de mínimos atuais. Ele antecede o gate estrito que está no código presente.
- O benchmark histórico registrou 0/31 casos aprovados, 7/83 verificações (8,43%), EOS em 1/31 casos e EOS em 0/10 prévias. O candidato ficou preservado e não publicado.

O gate atual em treinar_conversas.py exige, antes da criação do otimizador, no mínimo **500 conversas de treino**, **500.000 tokens-alvo assistant**, 5 categorias, 2 fontes e holdouts internos mínimos. Portanto, esse candidato histórico fica abaixo dos mínimos atuais em 3 conversas e 253.068 tokens assistant. Não deve ser retomado como candidato de publicação.

**Preparação OASST executada na main (51624654944):** o manifesto preparacao.json registra 411 conversas-base e 779 pares de preferência, mas estado blocked_pending_independent_reviews. Há seis bloqueadores: revisão independente de conteúdo, direitos e escopo comercial para cada uma das duas fontes. O relatório exige três revisões humanas independentes por fonte, vinculadas ao SHA-256 exato, antes de gerar SFT ou holdouts. A execução confirmou training_started=false, sft_started=false, sft_artifacts_created=false, holdout_artifacts_created=false e checkpoints_modified=false.

A preparação OASST atual também não alcança, sozinha, o mínimo de 500 conversas de treino, mesmo antes de reservar validação/teste. Pares de preferência não devem ser contados como conversas SFT. A prioridade, portanto, é concluir as revisões independentes e ampliar dados humanos PT-BR autorizados com diversidade real de autoria e privacidade revisada. **Nenhum SFT novo deve começar** até os direitos, a diversidade, a escala e o preflight estrito passarem.

Essa auditoria é diagnóstica. Não altera pesos, não cria holdouts, não libera o pacote OASST e não aprova a BACH neuralmente.


## Adendo — paridade BPE, orçamento de contexto e reavaliação (24/12/2026)

### Correções técnicas verificadas

- A comparação Python/JavaScript do Byte-BPE v2 ganhou vetores de regressão para UTF-8, acentos, emojis, EOS e fronteiras entre segmentos. O teste real com Node.js passou no workflow do núcleo generativo (run `51625703748`, commit `a3c098cbf6c7cf2f2dc98dacb23b45fa3f2c6475`).
- O avaliador direto de 23 tarefas (`scripts/avaliar_generalizacao_neural.py`) e o diagnóstico de 20 tarefas (`scripts/diagnosticar_transformer_independente.py`) agora usam as mesmas funções de orçamento/corte que o runtime ONNX: `plan_context_budget()` e `truncate_prompt_ids()`, do treinamento conversacional.
- Os prompts são tokenizados nas mesmas fronteiras do SFT. O histórico assistant recebe EOS; o orçamento reserva tokens para a resposta e o corte, quando necessário, preserva cabeça e cauda.
- Três testes novos cobrem prompt curto, prompt acima do contexto, corte head-tail e histórico multi-turno com EOS. O workflow independente de 20 tarefas executou esses testes antes de gerar o relatório.

### Reavaliação independente após o alinhamento

**20 tarefas inéditas, comparação da base preservada com o candidato SFT rejeitado** (workflow run `51625778226`, commit `69bcec1eacb0ac0d8a757f1a1be7f87cac9a860b`):

| Métrica | Base | Candidato SFT |
|---|---:|---:|
| Respostas não vazias | 20/20 | 20/20 |
| Heurística superficial de variedade | 20/20 | 20/20 |
| EOS alcançado | 0/20 | 0/20 |
| Marcadores lexicais | 0/57 | 1/57 |
| Prompts truncados | 0/20 | 0/20 |

A heurística de variedade superficial não mede coerência, correção ou cumprimento de instruções. Os marcadores são sinais lexicais fracos, não uma avaliação semântica. O diagnóstico não aprovou o candidato.

**23 tarefas neurais diretas**, executadas novamente no workflow principal (run `51625848971`, commit `1676b1ba871caac2c35cf7a15e6d414a547aa59d`):

- Camada determinística: 23/23.
- Transformer base: 0/23; EOS 0/23.
- Candidato SFT: 0/23; EOS 2/23 (8,70%).
- Conteúdo correto no candidato: 0/23.
- Pesos do SFT diferentes em 53/53 tensores e 2.608.511 valores; mudança sem ganho mensurável nas tarefas.
- Prompts truncados: 0/23; a entrada completa coube no contexto nas 23 tarefas.
- Candidato não publicado; quality gate e revisão humana permanecem falsos.

Os textos gerados continuam sem sentido semântico em exemplos de compreensão, matemática, português, lógica e instruções. Como os dois conjuntos foram executados sem truncamento, a perda de contexto não explica o fracasso observado. A correção BPE evita divergência de representação; o orçamento evita que a entrada consuma o espaço reservado à saída. Nenhuma das duas correções cria capacidade linguística ou conhecimento que não foram aprendidos pelos pesos.

### Estado de CI e segurança

No commit `1676b1ba871caac2c35cf7a15e6d414a547aa59d`, os workflows `Validar BACH AI` (run `51625848971`) e `pages build and deployment` (run `51625847432`) terminaram com sucesso. A aprovação da CI confirma os testes de código, não a aprovação neural.

- `training_started=false`
- `sft_started=false`
- `weights_modified=false` durante esta auditoria
- `checkpoint_approved=false`
- `publication_approved=false`
- Os 31 casos congelados permaneceram fora dos diagnósticos e não foram alterados.

### Próxima causa a resolver

A evidência atual aponta para insuficiência de dados e generalização: o pré-treino autorizado está muito abaixo do piso de escala do projeto e concentrado em poucos autores; o candidato SFT histórico está abaixo dos mínimos atuais de conversas e tokens-alvo, e sua loss de validação começou a piorar após a primeira época. O pacote OASST continua bloqueado por revisão independente de direitos/escopo e por poucos componentes de autoria. A correção não é repetir treino, aumentar EOS ou afrouxar os gates. A próxima etapa é completar revisões humanas por hash, ampliar fontes e diálogos humanos efetivamente autorizados e diversificados, reexecutar o preflight e só considerar SFT depois de todos os mínimos passarem.

