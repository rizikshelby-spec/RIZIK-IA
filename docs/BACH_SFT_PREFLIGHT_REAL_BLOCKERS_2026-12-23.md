# BACH — resultado do preflight real de prontidão SFT

## Atualização da reexecução mais recente — run 51280749502

A importação OASST1/OASST2 passou e preservou o candidato em quarentena. O preparador aplicou novamente as famílias de origem, autoria, tarefa e estrutura, usando o mesmo agrupamento por autores das respostas assistant escolhidas.

- 411 caminhos de conversa humanos PT-BR exportados.
- 724 pares de preferência com rank humano explícito observados.
- 105 exemplos novos `chosen` adicionados ao conjunto candidato; 609 pares foram deduplicados contra conversas existentes e 10 rejeitados.
- Total preparado para a divisão: 516 registros (411 conversas + 105 respostas escolhidas).
- 408 árvores elegíveis e 10 componentes independentes de autoria.
- O maior componente reúne 386/408 árvores (94,61%) e 400/411 caminhos de conversa (97,32%).
- São 55 autores de respostas assistant; o autor mais frequente aparece em 239 árvores (58,58%). Os autores de prompts não são usados para conectar famílias de alvos assistant.
- As famílias de origem/autoria/tarefa/estrutura permanecem disjuntas entre as partições; não houve divisão do maior componente de autoria.

O split externo real produziu `train=513`, `validation=2`, `test=1`. Para 516 registros, o piso operacional do projeto é 26 exemplos em cada holdout externo (`max(5, ceil(5% × 516))`). Como validação e teste ficaram abaixo do mínimo, o preparador retornou `blocked_insufficient_author_holdouts`, com `training_started=false`, `checkpoint_modified=false` e `no_sft_or_holdout_files_written=true`. A etapa terminou antes de gravar `sft/conversas.jsonl` ou qualquer holdout. Este é o resultado atual; não há SFT novo.

A cópia OASST mantém `training_permission=true` e `commercial_use_allowed=true` apenas para as revisões Apache-2.0 imutáveis já autorizadas e com IDs individuais omitidos. Os pares `rejected` nunca são adicionados ao SFT; somente `chosen` rank 0, depois de deduplicação, pode entrar.

## Reavaliação dos 31 casos — baseline BPE, sem treinamento

A execução `51280749482` repetiu os 31 casos congelados com a correção das fronteiras BPE, exclusivamente como baseline. Verificou o mesmo checkpoint, ONNX, tokenizer, seed e o mesmo blob dos 31 casos. Nenhum peso foi atualizado e `training_started=false`.

| Medida | Antes | Após correção BPE |
|---|---:|---:|
| Casos aprovados | 0/31 | 0/31 |
| Verificações aprovadas | 8/83 (9,64%) | 6/83 (7,23%) |
| Gate de qualidade | reprovado | reprovado |

A mudança de tokenização, isolada, não melhorou a qualidade; houve redução de duas verificações. Isso não é um teste pós-SFT nem evidência de aprendizagem. O relatório comparativo foi preservado no artefato `bachgpt-bpe-fixed-baseline-31`, ID `17640451343`. Nenhuma resposta dos 31 casos foi incorporada ao treino ou usada para ajustar regras específicas.

## Resultado da nova triagem de texto — Corpus Carolina

A execução `51280749608` validou os hashes do pacote e preservou as amostras para revisão. A taxonomia de domínio público contém 15 candidatos, mas cada item permanece `Public-Domain-Candidate` e exige verificação humana de direitos, edição, tradução e elementos de terceiros. As taxonomias que exigem licença explícita não tiveram documentos aprovados; 1.088 registros da coleção wiki foram rejeitados por `missing_source_license`. O manifesto permanece com `training_permission=false` e `training_started=false`. Os 15 itens são candidatos para revisão, não textos autorizados para pré-treino.

## Estado da expansão humana e das permissões

A rotina de expansão de autores e consentimento passou nos testes estruturais (`51280749605`), mas mantém todas as permissões de novas fontes como false até que participantes, escopo de uso, hashes de conteúdo e quatro revisões independentes requeridas sejam registrados. Não existe ainda um lote novo de diálogos humanos aprovado por essa rotina.

Data: 23/12/2026  
Estado: **BLOQUEADO — não iniciar treinamento**

Este relatório usa o pacote OASST preparado na execução de importação e separação por famílias. O resultado `prepared_and_validated` confirma integridade da preparação; não significa aprovação no preflight SFT.

## Artefatos conferidos

- Dataset SFT preparado: SHA-256 `dc3bfee829c8af253d7970bade61089132f54fb0cee79c0849be409245911a9e`.
- Manifesto de fontes SFT: SHA-256 `ec9626fdafd579ce1464d583aeca10f2dfe19ad7d27f6444e6edd4184ee94fb3`.
- O hash do manifesto coincide com `sft_source_manifest_sha256` do relatório de preparação.
- OASST1/OASST2 permanecem limitados às revisões imutáveis Apache-2.0 já autorizadas pelo responsável do projeto. Pares de preferência são dados derivados distintos; não são contados como 724 conversas.
- Preparação: 516 registros após a composição; 513 no conjunto externo de treino, 2 em validação externa e 1 em teste externo. Nenhum treinamento foi iniciado.

## Resultado da separação interna por famílias

Foi aplicada a função `split_conversations` usada pelo pipeline de treino, com seed `20261223`, preservando perguntas repetidas e famílias `origin`, `authorship`, `task` e `structure`.

- Componentes independentes: 8.
- Tamanhos dos componentes: 504, 3, 1, 1, 1, 1, 1 e 1 conversas.
- Partição interna resultante: **8 treino / 504 validação / 1 teste**.
- Categorias presentes no treino interno: 4 (ciências, diálogo geral PT-BR, tecnologia e matemática).
- O maior componente não foi dividido, pois isso colocaria a mesma família de autoria/origem nos dois lados do split.

Esse resultado é uma falha de diversidade estrutural do conjunto, não um erro que deva ser contornado mudando a seed ou separando conversas do mesmo autor entre partições.

## Contagem BPE supervisionada

Com o tokenizer `byte-bpe-v2` preservado no artefato-base Gutenberg histórico, a contagem segue `encode(resposta + newline) + EOS` para cada mensagem assistant:

- Todos os 513 registros preparados: **289.888 tokens assistant**.
- Treino interno após separação: **3.385 tokens assistant**.

O primeiro total já está abaixo dos 500.000 exigidos. O número de 3.385 é a contagem efetiva da partição interna de treino com esse seed e tokenizer histórico. Como a próxima base ainda não foi treinada/aprovada, essas contagens são diagnósticas para o tokenizer BPE preservado, não uma declaração sobre um tokenizer futuro.

## Bloqueios de escala da base

O checkpoint histórico usado apenas para medir a compatibilidade do tokenizer tem SHA-256:

`49db9a7366b1d8824ffdb7d94a600c1dabeedf30d624a2279b02658518b14007`

Esse hash coincide com `OLD_FAILED_BASE_CHECKPOINT_SHA256`, explicitamente bloqueado pelo preflight. O manifesto-base também contém o corpus SHA-256 `086876b93b044ac8d331b408f6c1861fc27517adf92a90f7af57bdf9982c4b56`, igual ao corpus histórico reprovado.

Além disso, o manifesto não contém `train_tokens`, `train_tokens_per_parameter` nem `minimum_train_scale_gate_passed=true`. A auditoria real anterior mediu 1.676.586 tokens BPE de treino para os 2.215.296 parâmetros desta base, cerca de **0,76 token por parâmetro**, abaixo do mínimo de 20. A variante compacta de 68.928 parâmetros superou somente a relação numérica de tokens, mas continuou bloqueada por concentração de autoria e ausência de autores independentes nos holdouts. Portanto, nenhum desses artefatos pode ser apresentado como uma nova base aprovada.

## Gates exigidos pelo preflight

| Gate | Exigido | Resultado conferido |
|---|---:|---:|
| Conversas no treino interno | >= 500 | **8** |
| Tokens assistant no treino interno | >= 500.000 | **3.385** |
| Holdout externo de validação | >= 25 | **2** |
| Holdout externo de teste | >= 25 | **1** |
| Categorias no treino interno | >= 5 | **4** |
| Base BPE v2 com escala real verificada | obrigatório | **reprovado/sem métricas** |
| Reutilização do checkpoint/corpus reprovado | proibida | **hashes coincidem com os bloqueados** |

## Decisão

1. Não executar SFT com este pacote.
2. Não reduzir thresholds, alterar seed para forçar aprovação ou fragmentar o maior grupo de autoria.
3. Adquirir e revisar novas conversas humanas PT-BR com múltiplos autores independentes, consentimento explícito e papéis originais; aumentar também a escala dos alvos assistant.
4. Continuar ampliando o pré-treino somente com obras/fontes autorizadas, diversas e com escala verificada; gerar uma nova base apenas depois que a auditoria de corpus passar.
5. Somente então executar o preflight novamente; se todos os gates passarem, iniciar um SFT controlado.
6. Manter os 31 casos congelados fora do treino. Avaliá-los apenas no candidato treinado e com os gabaritos preservados.

**Integridade:** `training_started=false`; nenhum peso/checkpoint foi alterado; nenhuma aprovação de qualidade ou publicação foi concedida. O arquivo congelado `avaliacao/casos.jsonl` continua com 31 linhas e o mesmo blob SHA-1 `e74424f03eca511a10bb861268cf1e276631a006` em `main`, nesta branch e na branch de expansão de corpus. Nenhuma resposta específica foi adicionada ao treino.
