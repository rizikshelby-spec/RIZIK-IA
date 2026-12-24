# Auditoria de diversidade OASST + Carolina — 23/12/2026

## Decisão

**O SFT continua bloqueado.** OASST1/OASST2 oferece conversas humanas autorizadas, mas a concentração de autoria deixa os holdouts externos muito pequenos. O Corpus Carolina acrescenta um candidato de volume relevante para pré-treinamento linguístico, mas seus 15 documentos continuam em quarentena: a taxonomia `public_domain_works` não é prova suficiente de direitos no Brasil nem de autorização de treinamento, uso comercial ou distribuição de checkpoints.

Nenhum dos artefatos descritos abaixo foi promovido ao corpus ativo. Nenhum pré-treino, SFT ou alteração de pesos/checkpoints foi executado nesta auditoria.

## 1. OASST1 + OASST2 — artefato real

Artefato de importação:
- Workflow run: `51281168848`
- Artifact: `17639738170` (`bach-openassistant-ptbr-candidate`)
- SHA-256 do ZIP recebido: `886f9a00d345e9866b200fc46d6951619ff55d419c7c6f73237aacfbc872281b`
- SHA-256 do JSONL de conversas: `9ed8389fd6d0362228501d33c1ca12fad18ec46f93eb3d970ddf221c87a23865`
- SHA-256 das preferências: `7775807146dc2bccaa5d6db8d82d85a8d48aa2a32fa30c78afebbb5391827f65`

Contagens do artefato:
- 411 caminhos de conversa elegíveis;
- 1.038 mensagens elegíveis;
- 724 pares de preferência humana, mantidos em arquivo separado do SFT;
- 55 autores de respostas assistant;
- 408 árvores com autores de resposta identificados;
- 10 componentes conectados por autoria.

Concentração, recalculada a partir do relatório e das famílias opacas exportadas:
- maior componente: 386 de 408 árvores (94,6078%);
- autor assistant mais recorrente: 239 de 408 árvores (58,5784%);
- maior componente no JSONL exportado: 400 de 411 caminhos (97,3236%).

A regra correta é manter juntas todas as árvores ligadas pelo mesmo autor de resposta. Não dividir esse componente, não trocar a seed para forçar holdouts e não usar autores de prompt como substitutos de autores assistant.

### Preflight real de preparação

Artefato do relatório:
- Workflow run: `51281168848`
- Artifact: `17639398876`
- SHA-256 do ZIP recebido: `0dae48bac911ac786e6adfacfbd5aadc136f1a12529b21dfe1769252d9df7a14`

Resultado: `blocked_insufficient_author_holdouts`.

| Medida | Resultado |
|---|---:|
| Conversas de entrada após composição | 516 |
| Pares humanos vistos | 724 |
| Exemplos de preferência adicionados após deduplicação | 105 |
| Preferências duplicadas | 609 |
| Preferências rejeitadas | 10 |
| Treino externo | 513 |
| Validação externa | 2 |
| Teste externo | 1 |
| Mínimo operacional por holdout | 26 |

O preflight terminou antes de escrever `sft/conversas.jsonl` ou os holdouts. O relatório confirma `sft_started=false`, `training_started=false`, `checkpoint_modified=false`, `quality_approval=false` e `publication_approval=false`.

**Interpretação:** a falha é de diversidade/concentração de autoria e volume supervisionado independente. Não é correto fragmentar o componente maior ou reduzir os mínimos para obter uma aprovação artificial. A próxima expansão de SFT precisa vir de mais diálogos originais com autores de respostas independentes, consentimento explícito e revisão humana.

## 2. Carolina 2.0.1 — candidato de pré-treinamento, não SFT

Artefato de quarentena:
- Workflow run: `51281168920`
- Artifact: `17639684022` (`bach-carolina-review-candidates`)
- SHA-256 do ZIP recebido: `8ac585d45b2237ff0f37d9b5536d39e59a9edf6bbd2a03fa4cb42b5537901e7b`
- Dataset: `carolina-c4ai/corpus-carolina`
- Versão: `2.0.1 (Bea)`
- Commit imutável resolvido: `55e63a519393c70a48dcfa14a558499c6bb0583b`

### Taxonomia public_domain_works

- 26 registros lidos;
- 15 documentos candidatos aceitos para quarentena;
- 7 rejeitados por possível dado pessoal;
- 4 rejeitados por excesso de tamanho;
- 1.104.245 caracteres nos 15 arquivos de texto exportados;
- 7 valores de autoria distintos nos metadados;
- SHA-256 de todos os 15 arquivos de texto recalculado e correspondente ao manifesto.

Distribuição de caracteres por autoria declarada:

| Autoria do metadado | Documentos | Caracteres | Participação |
|---|---:|---:|---:|
| Salomão Rovedo | 9 | 746.863 | 67,64% |
| Sylvia Senny | 1 | 136.244 | 12,34% |
| Achilles Cleto Cabral da Luz | 1 | 133.997 | 12,13% |
| Priscila Lima Rovedo | 1 | 46.565 | 4,22% |
| Angela Maciel Nogueira | 1 | 29.772 | 2,70% |
| Alberte Momán | 1 | 9.586 | 0,87% |
| Isabel Lima | 1 | 1.218 | 0,11% |
| **Total** | **15** | **1.104.245** | **100%** |

A concentração de 67,64% em Salomão Rovedo deve permanecer visível na auditoria. Não se deve contar somente o número de autores ou títulos; a medição por caracteres e, depois, por tokens do tokenizer oficial é necessária.

### Limite de licença e situação de uso

O cabeçalho do Carolina declara CC BY 4.0, mas os textos originais têm licenças heterogêneas. Nesta exportação, a taxonomia `pub` não trouxe licença individual dentro de `biblFull`; os itens foram classificados apenas como `Public-Domain-Candidate`. O próprio importador mantém `training_permission=false`, `commercial_use_allowed=false` e `legal_reviewed=false` para cada documento.

Portanto:
- a licença geral CC BY do cabeçalho não é aplicada automaticamente ao texto original;
- o rótulo `Public-Domain-Candidate` não equivale a domínio público confirmado no Brasil;
- é necessária revisão por documento de autoria, data, coautoria, edição, tradução, notas, imagens, terceiros e referência original;
- os sete registros rejeitados por possível dado pessoal permanecem excluídos;
- a taxonomia `wik` foi corretamente rejeitada: 1.088 registros, todos sem licença de fonte em `biblFull`, zero documentos aceitos.

Este pacote é uma fila de revisão, não um corpus autorizado.

## 3. Projeção de diversidade — apenas diagnóstico aritmético

A proposta literária atual registra:
- caracteres de treino-base: 3.397.461;
- caracteres atribuídos a Machado de Assis: 2.998.523;
- novas obras propostas no split canônico: 1.552.077 caracteres;
- total projetado antes de Carolina: 4.949.538 caracteres;
- participação projetada de Machado: 60,5819%.

O volume de Carolina recebido em quarentena (1.104.245 caracteres) é numericamente maior que os 1.047.508 caracteres adicionais necessários para reduzir essa participação para menos de 50%, caso todos os seus caracteres fossem válidos e pertencessem a autorias distintas de Machado. Nessa hipótese puramente aritmética, a participação de Machado seria 49,5313%.

**Essa hipótese não é um resultado de diversidade aprovado.** Os direitos dos 15 documentos não foram confirmados, a autoria precisa de revisão, a concentração dentro do próprio Carolina é elevada e a contagem de caracteres não substitui tokens BPE, auditoria de duplicação, split por autor nem preflight real.

A fila separada de cinco novas obras Gutenberg também continua pendente de revisão item a item; seus caracteres ainda não foram somados à projeção.

## 4. Trabalho de implementação e controles

A branch de preparação acrescenta ao relatório OASST métricas explícitas de:
- participação do maior autor assistant nas árvores;
- proporção de árvores no maior componente de autoria;
- proporção dos caminhos efetivamente exportados no maior componente;
- distribuição de tamanho dos componentes por árvore e por conversa exportada.

O relatório continua sem exportar identificadores pessoais. A Carolina passa a registrar contagem de caracteres e hash do conteúdo em cada documento, além da distribuição por autoria. Essas métricas são diagnósticas; não promovem registros nem liberam treinamento.

## 5. Próximas condições de saída

1. Revisão humana e jurídica individual dos 15 documentos Carolina; excluir qualquer item sem prova suficiente de direitos no Brasil e do escopo de uso pretendido.
2. Conferir o fac-símile ou fonte oficial e a integridade de cada edição; revisar PII, OCR, conteúdo de terceiros e qualidade do português.
3. Medir novamente caracteres e tokens BPE somente dos itens que forem realmente aprovados.
4. Recalcular diversidade de autoria e duplicação sobre o corpus combinado e reconstruir splits por obra/autoria.
5. Coletar conversas humanas originais de novos autores assistant, com consentimento explícito e revisões independentes; manter OASST e novas fontes em quarentena até passar o preflight completo.
6. Executar o preflight real somente com os arquivos, hashes e permissões finais. Se qualquer gate falhar, não executar SFT.
7. Manter os 31 casos congelados fora de treino, RAG, geração de exemplos e ajustes específicos; retomar a avaliação reservada somente após a etapa independente de generalização.

**Estado final desta auditoria:** nenhum documento Carolina aprovado para treino; nenhum SFT iniciado; nenhum peso/checkpoint alterado; nenhuma versão conversacional aprovada ou publicada.


### Revalidação dos artefatos na última execução da PR #174

A conferência foi repetida com os artefatos vinculados ao commit atual da PR:
- OASST: run `51281168848`, artifact `17639738170`; o ZIP foi recebido e os hashes de `conversas.jsonl` e `preferencias.jsonl` conferem com o relatório.
- Preflight: run `51281168848`, artifact `17639398876`; resultado segue `blocked_insufficient_author_holdouts`, 513/2/1 e mínimo 26.
- Carolina: run `51281168920`, artifact `17639684022`; 15 documentos, 1.104.245 caracteres e sete autorias declaradas.
- Os 15 arquivos de texto Carolina foram verificados individualmente: SHA-256 do arquivo, SHA-256 do conteúdo e contagem de caracteres conferem com o manifesto. Foram encontrados zero erros de integridade.
- As demais taxonomias Carolina inspecionadas nesta execução (dat, jud, leg, uni e wik) tiveram zero documentos aceitos, pois os metadados individuais de fonte não continham licença em `biblFull`; não foram promovidas por causa da licença geral do cabeçalho.

### Estado de CI desta rodada

No commit `4f2ba1d4bd5b4b37668b5d3946e0bc709c882de8`, terminaram com sucesso: validação BACH AI, validação do núcleo generativo, importação OASST, importação Carolina, testes do pipeline de fine-tuning, preparação de expansão Gutenberg e validação da proposta de revisão Gutenberg. A execução do baseline dos 31 casos ficou pendente/sem job e não foi usada como evidência de generalização nesta rodada.



### Correção de histórico — baseline BPE dos 31 casos executado automaticamente antes do gate manual

A execução `51282341304` (workflow `BACHGPT — baseline pós-correção BPE nos 31 casos`, artifact `17639424802`) terminou com sucesso técnico em 23/12/2026. Ela foi disparada automaticamente antes da alteração do workflow para execução manual. O artefato compara o mesmo checkpoint, ONNX, tokenizer e seed, sem treinamento:

| Medida | Antes | Depois da correção BPE |
|---|---:|---:|
| Casos aprovados | 0/31 | 0/31 |
| Checks automáticos | 8/83 | 6/83 |
| Taxa de checks | 9,64% | 7,23% |
| Geração EOS | — | 0/31 |

Cada caso atingiu o limite de 96 tokens gerados; nenhum recebeu nota humana. Não houve melhoria de casos nem regressões por ID, porque ambos os lados ficaram em 0/31. A comparação é apenas diagnóstica da fronteira de tokenização, **não comprova aprendizagem, generalização ou aprovação conversacional**. O relatório do workflow registra `training_started=false`, `checkpoints_modified=false` e `published=false`.

A execução mais recente do mesmo workflow, run `51282711322`, foi cancelada após a atualização do branch; o workflow foi então alterado para `workflow_dispatch` apenas. Agora exige caminho e SHA-256 de um relatório aprovado da suíte independente de generalização. O validador `scripts/validar_gate_generalizacao.py` rejeita relatório sem quatro áreas (compreensão, matemática/lógica, português e generalização), tarefas falhas, hash divergente, uso dos 31 casos, treino, alteração de pesos ou publicação. Testes do gate foram adicionados à validação BACH. Nenhuma nova execução dos 31 casos deve ocorrer até que exista esse relatório independente aprovado.



### Suíte independente de generalização do runtime — nova etapa

Foi acrescentado o runner `scripts/avaliar_generalizacao_independente.mjs`, com 23 tarefas novas em quatro áreas: compreensão, matemática/lógica, português e integração/roteamento. O runner escreve `avaliacao/resultados/generalizacao-independente.json` e a validação BACH preserva o resultado como artefato `bach-independent-generalization-report`.

A classificação do relatório não pode ser confundida com aprovação neural:
- quando os 23 testes do runtime passarem, o status será `runtime_passed_neural_pending`;
- o runner não carrega nem mede o Transformer, não treina e não altera pesos;
- portanto, esse resultado isolado não satisfaz o gate dos 31 casos.

O validador `scripts/validar_gate_generalizacao.py` agora exige, além do SHA-256 e das quatro categorias runtime, um bloco separado de evidência neural aprovado: checkpoint identificado por SHA-256, no mínimo 20 tarefas neurais inéditas aprovadas, sem uso/derivação dos 31 casos. O workflow manual dos 31 casos baixa o artefato de uma execução anterior, confere o SHA-256, confirma que o JSON foi produzido pelo workflow oficial `Validar BACH AI` e que seu `run_id` corresponde ao informado no disparo manual; só então executa o gate antes de baixar o checkpoint ou iniciar a comparação.

**Estado atual:** a suíte foi adicionada ao código e ao workflow; sua execução/artefato ainda precisa ser confirmada pela CI. Nenhuma generalização neural foi declarada. O baseline de 31 casos não deve ser repetido até passar a evidência neural independente.
## Revalidação da PR #174 em 24/12/2026

A branch foi atualizada sobre a main em 8e065223dac33cb380a081ead853b146ed609cf7, preservando as alterações da auditoria e dos gates. A PR permanece em rascunho; não foi mesclada.

### Suíte independente e CI

- Commit validado: 86176f3c462d5e0328b6a2d3af29f5e685b198b8.
- Run 51612465253 — Validar BACH AI: sucesso.
- Artifact 17778798821 — bach-independent-generalization-report.
- SHA-256 do relatório: 3dacb13668e849ef9f535cb73cb6b30f9c9cc5637259c6ef50112a7dd71c4032.
- Resultado do runtime: runtime_passed_neural_pending; 23 tarefas passaram de 23.
- neural_generalization_passed=false; benchmark31_excluded=true; training_started=false.
- Os testes unitários do gate passaram, inclusive o teste que rejeita um relatório apenas de runtime sem evidência neural.
- Run 51612465501 — Validar BACH Generative Core: sucesso.
- Run 51612465234 — testes de fine-tuning: sucesso; foi execução de testes, não treinamento.
- Runs 51612465371 (revisão Gutenberg) e 51612465298 (validação da fila de autores): sucesso.

A aprovação de runtime não comprova generalização do Transformer. Ainda é necessário produzir evidência neural independente, com checkpoint e hash identificados, antes de liberar a avaliação reservada dos 31 casos.

### Revalidação OASST e bloqueio de SFT

- Run 51612465218; artifacts 17778504586 (bach-openassistant-ptbr-candidate) e 17778572142 (bach-oasst-v2-prepared-sft-candidate).
- 411 conversas-base; 516 conversas consideradas na composição do preflight.
- 724 pares de preferência humana; 105 exemplos adicionados após deduplicação, 609 duplicados e 10 rejeitados.
- Famílias independentes detectadas: origem 259, autoria 10, tarefa 364 e estrutura 516.
- Split resultante: treino 513, validação 2 e teste 1; mínimo exigido: 26 em cada holdout.
- Resultado: blocked_insufficient_author_holdouts.

O relatório confirma sft_started=false, training_started=false, checkpoint_modified=false e no_sft_or_holdout_files_written=true. Portanto, o pacote preparado continua candidato em quarentena; nenhum SFT deve ser iniciado. O número de famílias de autoria (10) permanece abaixo do plano de coleta de 20 grupos independentes.

Run 51612465318 preservou o pacote Carolina no artifact 17779266452 (bach-carolina-review-candidates); a conclusão do workflow valida a preparação e a quarentena, não aprova automaticamente os documentos para treinamento.

### Proteção dos 31 casos

O run automático 51612308081, criado pelo antigo gatilho de PR, falhou ao tentar baixar o relatório independente que não existia naquela execução. O passo de validação do gate, o download do checkpoint e a execução dos 31 casos foram ignorados; não houve nova avaliação desses casos.

Para impedir recorrência, o workflow .github/workflows/avaliar-bachgpt-bpe-fixed-baseline.yml voltou a aceitar apenas workflow_dispatch, exigindo generalization_run_id e generalization_report_sha256. O gate verifica a evidência neural e a proveniência antes de permitir baixar o checkpoint. O relatório atual, com neural pendente, não satisfaz esse requisito.

Estado desta revalidação: CI principal e runtime independente passaram; generalização neural continua pendente; SFT segue bloqueado por holdouts/autoria; Carolina e novos textos continuam em quarentena; nenhum peso ou checkpoint foi modificado; nenhuma avaliação nova dos 31 casos foi executada.