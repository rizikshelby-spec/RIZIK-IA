# Auditoria real de arquivos, diversidade, contaminação e prontidão — BACH
**Data:** 2026-12-23  
**Escopo:** leitura somente dos artefatos reais de corpus recebidos; não altera corpus ativo, pesos, checkpoints, permissões ou publicação.

## 1. Artefatos reais recebidos e integridade

| Artefato | Run / ID | SHA-256 do ZIP | Verificação |
|---|---|---|---|
| Pacote Gutenberg de revisão (14 obras) | run 50898524396 / artifact 17480671278 | `c439037179e0dac304d9af28a500a647acec5320b01457aeb404fac40d7a77f7` | O SHA-256 local coincide com o digest do GitHub Actions. |
| Corpus combinado já revisado (12 obras + 11 textos oficiais) | artifact 17634343600 | `99ffc692e9876af40432651f8460a147465459b0dfa16a0f9fb23f91b5eac6db` | O SHA-256 local coincide com o digest do GitHub Actions. |
| Base BACH v2 preservada (checkpoint, ONNX, tokenizer e manifests) | artifact 17471332421 | `9e7ddfcf945445c7ddafd8cfca639ac601c5d80408e43b8eab006bbb4753f5e5` | O SHA-256 local coincide com o digest do GitHub Actions. |

No pacote Gutenberg de revisão:
- 14 de 14 arquivos de texto limpo foram lidos e seus SHA-256 recalculados.
- Todos os hashes recalculados coincidem com `fontes.json` e `relatorio_importacao.json`.
- Os hashes SHA-256 dos downloads-fonte originais estão registrados pelo importador para cada URL oficial Project Gutenberg; os bytes-fonte originais não estão dentro do ZIP recebido, portanto esses hashes não foram recalculados independentemente nesta sessão.
- Todos os 14 itens continuam `training_permission=false`, `commercial_use_allowed=false`, `checkpoint_distribution_permission=false` e `legal_reviewed=false`.

O pacote de corpus combinado contém 23 documentos e 23 fontes. Todos os hashes dos textos lidos conferem com o manifesto. A fonte registra as permissões previamente revisadas do lote base; esta auditoria não as estende às 14 obras candidatas.

## 2. Partição única aplicada somente para diagnóstico

A proposta canônica da PR #170 foi aplicada aos 14 textos reais de revisão. Os oito itens em HOLD não foram incluídos nos cálculos de treino/validação/teste:

| Partição diagnóstica | Obras | Quantidade |
|---|---|---:|
| Treino candidato | A Falência (#69229), Cantos (#74854), A Intrusa (#67594), Historias Brazileiras (#62525) | 4 |
| Validação por autor inédito | A Pata da Gazella (#67831), José de Alencar | 1 |
| Teste por autor inédito | O Cortiço (#69187), Aluísio Azevedo | 1 |
| HOLD | O Atheneu, Innocencia, A Escrava Isaura, Ao Entardecer, Gregório de Matos, Ubirajara e os dois volumes de O Guarany | 8 |

A proposta preserva obras inteiras e não divide volumes do mesmo livro. Os autores dos dois novos holdouts (José de Alencar e Aluísio Azevedo) não aparecem entre os autores literários de treino propostos. Os holdouts históricos de Machado de Assis do experimento-base permanecem como artefatos legados e não são apresentados como autores inéditos do novo split.

## 3. Auditoria de contaminação e duplicação exata

A auditoria cruzou os 23 documentos do corpus combinado com os 14 textos Gutenberg em quarentena, mantendo os splits propostos:

| Verificação | Resultado |
|---|---:|
| Documentos integrais com SHA-256 idêntico entre os 37 arquivos | 0 grupos |
| Parágrafos normalizados idênticos com pelo menos 120 caracteres, entre treino-base e novas obras de treino | 0 |
| Parágrafos normalizados idênticos com pelo menos 120 caracteres, entre novo treino e holdouts novos | 0 |
| Parágrafos normalizados idênticos com pelo menos 120 caracteres, entre treino-base e holdouts novos | 0 |
| Linhas/sentenças normalizadas idênticas com pelo menos 60 caracteres, em todos os cruzamentos de split examinados | 0 |

O teste de autoria também encontrou:
- autores literários no treino-base: Machado de Assis e Lima Barreto;
- autores literários adicionais propostos no treino: Júlia Lopes de Almeida, Gonçalves Dias e Visconde de Taunay;
- autores inéditos nos novos holdouts: José de Alencar (validação) e Aluísio Azevedo (teste).

**Limite:** estes resultados cobrem hash integral, igualdade exata de parágrafos e de linhas/sentenças após normalização Unicode/whitespace/casefold. Não são uma prova de ausência de paráfrases, citações curtas, semelhança semântica, material derivado ou contaminação por conteúdo que não esteja nos artefatos recebidos. A verificação jurídica e a revisão humana do texto integral permanecem obrigatórias.

## 4. Diversidade autoral — bloqueio confirmado

A base literária de treino tem 3.397.461 caracteres. Os quatro novos textos de treino acrescentam 1.552.077 caracteres. O total literário projetado é 4.949.538 caracteres.

| Autor | Caracteres literários no treino projetado |
|---|---:|
| Machado de Assis | 2.998.523 |
| Lima Barreto | 398.938 |
| Júlia Lopes de Almeida | 757.947 |
| Antônio Gonçalves Dias | 525.383 |
| Visconde de Taunay | 268.747 |

Machado de Assis continua com **60,58%** dos caracteres literários do treino proposto, acima do teto interno de 50%. Na contagem com o tokenizer BPE preservado, sua participação é **58,79%** dos tokens literários medidos. Assim, a diversidade continua **BLOQUEADA**, mesmo com cinco autores no treino e novos autores nos holdouts. É necessário acrescentar obras de outras autorias verificadas antes de considerar o gate de diversidade aprovado.

## 5. Escala — medição diagnóstica com tokenizer preservado

Tokenizer utilizado para esta comparação: `byte-bpe-v2`, vocabulário 2.048, 1.791 merges, EOS 2.047, SHA-256 `cc5e429974654155394e510108e40c7088b74796d0964fc961f28e7cb87dc163`.

Cada arquivo foi codificado isoladamente e recebeu um EOS, conforme o encoder do checkpoint preservado. A implementação de contagem foi conferida contra o encoder Python de referência em 104 strings de teste.

| Grupo | Documentos | Tokens BPE + EOS |
|---|---:|---:|
| Corpus combinado existente, split train | 19 | 1.862.704 |
| Quatro novos textos propostos para treino | 4 | 536.354 |
| Total diagnóstico com tokenizer preservado | 23 | 2.399.058 |

Para 2.215.296 parâmetros, a referência operacional do projeto de 20 tokens por parâmetro corresponde a 44.305.920 tokens. A medição diagnóstica com o tokenizer preservado equivale a **1,083 token/parâmetro**, cerca de **5,41%** da referência, ainda muito abaixo do limite.

O artefato de orçamento anterior mediu 1.676.586 tokens para o corpus combinado usando um tokenizer BPE treinado somente no split de treino. Essa contagem usa um tokenizer diferente do checkpoint preservado e, portanto, não foi somada aos 536.354 tokens adicionais. A medição final do orçamento deverá ser refeita com o tokenizer aprendido exclusivamente no split de treino do corpus **final e legalmente aprovado**.

A referência de 20 tokens/parâmetro é um gate operacional interno, não uma garantia universal de qualidade.

## 6. Preflight SFT — bloqueado; nenhum treino iniciado

A execução do preflight final com o pacote expandido não é válida neste estado: não existem novas conversas humanas revisadas e autorizadas nem obras novas aprovadas para treino. Os bloqueios observáveis no artefato-base preservado já são suficientes:

- O SHA-256 de `bach_core.pt` é `49db9a7366b1d8824ffdb7d94a600c1dabeedf30d624a2279b02658518b14007`, igual ao checkpoint-base do SFT anteriormente reprovado.
- O `corpus_sha256` do manifesto-base é `086876b93b044ac8d331b408f6c1861fc27517adf92a90f7af57bdf9982c4b56`, igual ao corpus-base do experimento anteriormente reprovado.
- O manifesto da base preservada não registra `minimum_train_scale_gate_passed=true`, `train_tokens` nem `train_tokens_per_parameter`; a validação do preflight rejeita esses campos ausentes.
- O pacote OASST anteriormente auditado tem 411 conversas de entrada, 329 na partição externa de treino, 37 de validação e 45 de teste. No treino interno anterior, havia 263 conversas e 141.237 tokens de respostas assistant — abaixo dos mínimos de 500 conversas e 500.000 tokens assistant do preflight atual.
- O Common Voice 26.0 não conta como diálogo; as quatro obras SciELO ainda candidatas também não estão autorizadas.

Por esses motivos, **o preflight final permanece BLOQUEADO**. Não foi disparado workflow de SFT, não foram alterados pesos/checkpoints e a publicação continua desabilitada.

## 7. Pendências para reabrir os gates

1. Resolver direitos e edição de cada obra individualmente; manter todos os candidatos com permissões false até revisão humana documentada e independente.
2. Acrescentar obras de autores adicionais, com direitos e edição comprovados, até a concentração literária ficar abaixo do teto interno.
3. Receber o arquivo Common Voice 26.0 diretamente do Mozilla Data Collective e o SHA-256 oficial retornado pela API autenticada; conferir o arquivo local antes de importar texto. O dataset é sentenças lidas, não diálogo.
4. Coletar diálogos originais humanos novos com consentimento documentado, revisão humana, privacidade e separação por famílias.
5. Reexecutar a medição BPE final, auditorias de escala/diversidade/duplicação/contaminação e o preflight usando os artefatos aprovados e hashes finais.
6. Só iniciar SFT se todas as verificações passarem; depois comparar o candidato com baseline e executar os 31 casos exclusivamente como avaliação final.

## Integridade final

`training_started=false` · `sft_started=false` · `weights_modified=false` · `checkpoints_modified=false` · `publication_approved=false`.


## 8. Resultado do preflight OASST audit-only com artefatos reais

**Artefato OASST recebido:** run `50837345500`, artifact `17454505434`, ZIP SHA-256 `ebff93c186ecef100c8f5f6f9d7caf9a413d3cc39962a836f3f5638f4900565d0d`. O hash local confere com o digest do GitHub Actions. O arquivo contém 411 conversas e o manifesto fixado das duas revisões OASST.

A divisão foi reproduzida com as sementes declaradas no workflow atual (`20261223`) e o mesmo algoritmo de componentes conectados por pergunta e famílias:
- entrada: 411 conversas, 259 famílias conectadas;
- partição externa: 333 treino, 39 validação, 39 teste;
- divisão interna SFT: 266 treino, 33 validação, 34 teste;
- respostas assistant no treino interno: **152.176 tokens BPE + EOS**, medidos com o tokenizer v2 preservado e regra de codificação `assistant content + newline + EOS`;
- categorias no treino externo: 7;
- fontes distintas: 2;
- holdouts externos: 39/39;
- colisões exatas com os 31 prompts congelados: 0;
- sobreposição de source_id com as fontes do pré-treino: 0.

### Decisão do gate

`passed=false` — o preflight não libera SFT.

Bloqueios efetivos:
1. SHA-256 do checkpoint-base `49db9a7366b1d8824ffdb7d94a600c1dabeedf30d624a2279b02658518b14007` coincide com o checkpoint do SFT anteriormente reprovado.
2. `corpus_sha256` `086876b93b044ac8d331b408f6c1861fc27517adf92a90f7af57bdf9982c4b56` coincide com o corpus que gerou a base reprovada.
3. 266 conversas de treino interno < 500 exigidas.
4. 152.176 tokens assistant < 500.000 exigidos.
5. O manifesto da base não contém `train_tokens_per_parameter`.
6. O manifesto da base não registra `minimum_train_scale_gate_passed=true`.
7. O manifesto da base não contém contagem real `train_tokens`.

Checks que passaram: divisão externa de validação/teste, 7 categorias, 2 fontes autorizadas e disjuntas, nenhuma colisão literal com os 31 prompts congelados.

**Nota de reprodução:** as contagens 329/37/45 e 263/31/35 em relatórios históricos usaram uma semente anterior. Esta medição usa a semente `20261223` do workflow de aquisição/preparação e do preflight atual, por isso resulta em 333/39/39 e 266/33/34. Nenhuma das duas configurações alcança os mínimos de 500 conversas/500.000 tokens; a conclusão permanece bloqueada.

Este preflight foi executado como auditoria de dados apenas. Nenhum comando de treinamento foi chamado. Nenhum peso/checkpoint foi alterado. O arquivo de autorização/publicação permanece false.
