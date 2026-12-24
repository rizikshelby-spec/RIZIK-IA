# Auditoria geral da BACH AI — 2026-12-24

## Escopo e regra de segurança

Auditoria de código, CI, manifests, conjuntos de dados, proveniência, hashes, tokenizer, checkpoints, exportação ONNX, SFT e benchmark. Nenhum checkpoint foi promovido, substituído ou publicado durante esta auditoria. Um job verde de CI significa que os testes daquele job passaram; não significa que o modelo conversacional esteja aprovado.

## Achados confirmados

### 1. O candidato conversacional legado OASST não é uma base confiável

O artefato legado `bachgpt-v2-oasst-candidate` (run 50815117936, artifact 17445900135) registrou:
- 2.215.296 parâmetros, vocab 2.048, contexto 220.
- 497 conversas train, 66 validation, 61 test.
- Benchmark: 0/31 casos aprovados, 7/83 verificações, EOS em 1/31 casos; prévias 0/10 com EOS.
- Respostas com texto quebrado, repetições e sequências sem sentido.
- O manifesto declara base checkpoint SHA-256 `06928b5e...`, que não corresponde ao checkpoint Gutenberg v2 preservado (SHA-256 `49db9a73...`). O tokenizer desse legado também tem SHA-256 `762b857a...`, diferente do tokenizer Gutenberg v2 `cc5e4299...`.
- Portanto, esse artefato legado não pode ser reutilizado como se tivesse sido treinado sobre a base Gutenberg v2 atual.

### 2. O experimento SFT pareado mais recente preservou os hashes, mas falhou em qualidade

O artefato `bachgpt-v2-eos-matched-sft-experiment` (run 50885333622, artifact 17474672248) foi inspecionado diretamente:
- Os dois candidatos usam a mesma base Gutenberg v2: checkpoint SHA-256 `49db9a73...` e tokenizer SHA-256 `cc5e4299...`.
- Dataset SFT SHA-256 `27d04345...`; 411 conversas de entrada, 329 no pool de treino e holdouts externos de 37/45.
- Split interno: 263 treino, 31 validação, 35 teste; 141.237 tokens assistant de treino.
- Controle EOS 1.0: loss validação 4,75417; 0/31 casos; 7/83 verificações; EOS 3/31.
- EOS 4.0: loss validação 4,75597; 0/31 casos; 6/83 verificações; EOS 14/31.
- Aumentar EOS melhorou somente a frequência de parada, não a qualidade. As prévias continuam incoerentes. Nenhum candidato foi publicado.

### 3. O SFT histórico ocorreu antes dos gates atuais de escala

O código atual de `treinar_conversas.py` exige, antes do otimizador:
- pelo menos 500 conversas internas de treino;
- pelo menos 500.000 tokens-alvo assistant;
- holdouts internos mínimos;
- pelo menos cinco categorias e duas fontes;
- famílias de origem/autoria/tarefa/estrutura sem cruzamento;
- ausência de colisão com os 31 prompts congelados;
- preflight estrito e hashes da base/tokenizer conferidos.

O experimento histórico de 263 conversas e 141.237 tokens não satisfaz esses mínimos. O código atual bloqueia esse cenário; não reduzir os limites para permitir repetir o mesmo SFT.

### 4. Base Gutenberg e escala

A base Gutenberg v2 foi exportada e passou pela comparação numérica PyTorch/ONNX, inclusive KV cache. Isso valida a equivalência do runtime, não a qualidade conversacional. O corpus de 10 obras de treino é muito pequeno para sustentar sozinho um assistente de 2,2 milhões de parâmetros. O documento de causa raiz já registrava que 3.462.230 caracteres/bytes do treino eram insuficientes até como teto de escala. A expansão de obras permanece em quarentena até revisão e autorização item a item; candidatos com permissões falsas não podem entrar no treino.

### 5. Dados legados e holdouts

- `dataset_neural.json`: 282 exemplos de treino; `dataset_holdout.json`: 72 validação e 72 teste. A checagem independente encontrou zero duplicatas em cada split e zero interseções textuais entre os três splits. A acurácia registrada é 1,0 treino e 0,8333 validação/teste; isso é desempenho do classificador/roteador, não prova de qualidade do gerador neural.
- `corpus_conversas/conversas.jsonl`: 232 linhas históricas, fonte `BACH-ORIGINAL-001`, explicitamente marcada sem permissão de treinamento. Deve continuar excluída de pré-treino, SFT, embeddings, RAG e avaliação independente.
- As 30 coortes humanas reservadas ainda não têm autores/contribuidores atribuídos nem conversas coletadas. Reserva não é dado disponível.

## Correções nesta rodada

1. Corrigidos os fixtures/expectativas da auditoria de coortes: o teste que esperava autorização usava uma conversa `train` registrada como `validation`; o bloqueio estava correto e o fixture estava inconsistente.
2. Ajustada a assinatura estrutural para tolerar pequenas diferenças de comprimento sem transformar semelhança estrutural em duplicação semântica.
3. Adicionado `scripts/testar_treinar_conversas.py` com regressões para:
   - bloquear o cenário histórico 263 conversas/141.237 tokens antes do otimizador;
   - aceitar apenas o mínimo configurado com famílias disjuntas e prompts congelados sem colisão;
   - bloquear vazamento de famílias e colisões de prompts;
   - confirmar que EOS é alvo treinável apenas na resposta assistant.
4. Integrado o novo teste à workflow `.github/workflows/testar-treino-conversas.yml`.

## Estado de liberação

- Modelo conversacional: **não aprovado**.
- SFT legado e SFT EOS pareado: **preservados, não publicados**.
- ONNX: hashes conferidos nos artefatos inspecionados e equivalência numérica reportada como aprovada; isso não aprova a qualidade das respostas.
- Próximo bloqueio real: ampliar dados humanos PT-BR com autorização comercial explícita, diversidade real de autores/famílias e revisão de privacidade/direitos; atingir os mínimos do preflight; só então considerar novo SFT.
- Não mover holdouts para treino, não usar o benchmark congelado no treino, não importar candidatos com direitos pendentes e não promover checkpoint sem avaliação independente e revisão humana do hash exato.

## Atualização — orçamento e diversidade do candidato combinado (24/12/2026)

Workflow de preparação sem treinamento: run `51625341732`, artefato `17783889555` (`bach-approved-pretraining-corpus-candidate`). O job preparou e validou os arquivos, calculou o orçamento real BPE v2 e preservou o resultado. O próprio relatório registra `training_started=false`, `active_corpus_modified=false` e `checkpoint_modified=false`.

| Medida | Resultado |
|---|---:|
| Documentos / fontes | 23 / 23 |
| Obras Gutenberg / atos oficiais | 12 / 11 |
| Documentos train / validation / test | 19 / 2 / 2 |
| Caracteres de treino | 5.220.591 |
| Tokens BPE v2 de treino (com EOS por documento) | 1.676.586 |
| Tokens BPE v2 por parâmetro | 0,756823 |
| Referência operacional configurada | 44.305.920 tokens |
| Fração dessa referência | 3,7841% |
| Déficit para essa referência | 42.629.334 tokens |

A referência de 20 tokens por parâmetro é o piso operacional escolhido para este projeto, não uma lei universal de treinamento. O resultado medido fica muito abaixo dela e o relatório `meets_reference=false`. A preparação terminou verde porque mediu, validou integridade e preservou o candidato; não porque liberou o pré-treino.

### Bloqueios de revisão e autoria encontrados no manifesto exato

A leitura do artefato `fontes.json` encontrou 23 fontes com status de revisão de nível de proprietário ou verificação de texto normativo oficial, mas os blocos `content_review`, `independent_rights_review` e `commercial_review` estão sem pseudônimo, decisão, data, evidência e hash revisado. Isso representa 69 decisões independentes ausentes. O preflight estrito atual exige três revisores distintos por fonte, independentes do proprietário, vinculados ao SHA-256 exato; ele também exige escopo de privacidade/terceiros, jurisdição brasileira, adaptação e distribuição comercial de checkpoints. Portanto, `training_permission=true` no registro de preparação não substitui esses gates adicionais.

A distribuição literária também continua inadequada:
- Treino: nove obras de Machado de Assis, uma de Lima Barreto e nove atos normativos.
- Validation: uma obra de Machado de Assis e um ato normativo.
- Teste: uma obra de Machado de Assis e um ato normativo.
- A família autoral Machado de Assis atravessa os três splits. Não há autores literários inéditos em validation nem em test.

A separação por documento inteiro foi preservada, mas isso não resolve vazamento por autoria. Não é seguro iniciar pré-treino com este candidato até que o conteúdo passe pelas três revisões independentes e os splits sejam reconstruídos por autor/obra sem cruzamentos, além de atingir a diversidade e escala exigidas.

### OASST permanece bloqueado

O pacote de revisão independente `docs/REVISAO_INDEPENDENTE_OASST_2026-12-24.md` permanece documental. Os 411 caminhos elegíveis e 779 pares de preferência não são 411 conversas aprovadas para SFT. As seis revisões por fonte (conteúdo, direitos e escopo comercial/checkpoint para OASST1 e OASST2) ainda estão pendentes. Mesmo após aprovação jurídica, a autoria agregada precisa ser repartida por componentes indivisíveis e ampliada; o lote atual não alcança sozinho o mínimo de 500 conversas internas de treino.

**Decisão desta atualização:** manter pré-treino, SFT e DPO bloqueados; não modificar nem promover checkpoints; não mover holdouts; manter os 31 casos congelados fora de qualquer treino.
