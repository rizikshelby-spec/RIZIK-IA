# BACH — préflight real de SFT e vinculação ao checkpoint-base
**Data da reauditoria:** 23/12/2026  
**Estado:** `BLOCKED`; auditoria somente leitura. Nenhum SFT iniciado, nenhum checkpoint alterado e nenhuma publicação aprovada.

## 1. Conjunto conversacional OASST fixado

Artefato imutável `bach-openassistant-ptbr-candidate` recebido e verificado:

- Workflow de origem: `50837345500`.
- Artifact ID: `17454505434`.
- SHA-256 do ZIP: `ebff93c186ecef100c8f5f9f6d7caf9a413d3cc39962a836f5638f4900565d0d`.
- SHA-256 de `conversas.jsonl`: `c351be8fd921be17f21a9b5a7fd972176b9cb3126ed7288ce26f416687a921de`.
- Fontes: OASST1 e OASST2, revisões imutáveis registradas no manifesto. As duas revisões têm licença Apache-2.0 e flags de treino/uso comercial/revisão do proprietário documentadas para aquelas revisões exatas; isso não equivale a parecer jurídico independente.

Contagens do arquivo recebido:
- 411 conversas/caminhos;
- sete categorias;
- duas fontes;
- o conjunto já existia: não é nova coleta de diálogos.

## 2. Reexecução audit-only da separação e dos tokens

A separação foi reproduzida com a semente `20261223`, a regra de componentes conectados por pergunta normalizada e famílias de origem, autoria, tarefa e estrutura, seguindo a lógica do workflow atual. Foi usado o tokenizer preservado `byte-bpe-v2`, vocabulário 2.048 e EOS 2.047.

| Partição | Conversas |
|---|---:|
| Entrada OASST | 411 |
| Treino externo | 333 |
| Validação externa | 39 |
| Teste externo | 39 |
| Treino interno efetivo do SFT | **266** |
| Validação interna | 33 |
| Teste interno | 34 |

A codificação das mensagens assistant no treino interno, incluindo newline e EOS conforme o pipeline, totalizou **152.176 tokens-alvo BPE**.

Verificações adicionais:
- sete categorias presentes;
- duas fontes autorizadas representadas no treino;
- holdouts externos de 39/39, acima do mínimo de 25;
- holdouts internos de 33/34, acima do mínimo de 25;
- zero colisões exatas entre as perguntas de usuário do OASST e os 31 prompts congelados;
- zero sobreposição de source IDs com a base de pré-treino auditada;
- os 31 prompts foram consultados somente como verificação de integridade, não como dados de treino, RAG, geração de exemplos ou ajuste.

**Nota de reprodução:** esta etapa foi uma reprodução audit-only dos artefatos reais e das regras/algoritmos do validador. Não foi iniciado treinamento e não se declara que o script de preflight tenha executado um SFT.

## 3. Gates de SFT

| Gate | Resultado real | Decisão |
|---|---:|---|
| Pelo menos 500 conversas no treino interno | 266; faltam 234 | **FAIL** |
| Pelo menos 500.000 tokens assistant no treino interno | 152.176; faltam 347.824 | **FAIL** |
| Pelo menos cinco categorias | 7 | PASS |
| Pelo menos duas fontes autorizadas | 2 | PASS |
| Holdout externo de validação >=25 | 39 | PASS |
| Holdout externo de teste >=25 | 39 | PASS |
| Holdout interno de validação >=25 | 33 | PASS |
| Holdout interno de teste >=25 | 34 | PASS |
| Colisão exata com os 31 prompts congelados | 0 | PASS |

Não se compensa a falta de volume duplicando conversas, quebrando famílias, relaxando filtros ou usando os 31 casos congelados.

## 4. Checkpoint-base e escala do pré-treino

O checkpoint-base histórico vinculado ao workflow de SFT continua sendo o artefato `bachgpt-v2-gutenberg-base-candidate` (run `50875349309`, artifact `17471332421`). O pacote foi preservado e seu checkpoint não deve ser confundido com uma nova base aprovada.

A reauditoria confirmou que os SHA-256 de `bach_core.pt` e do corpus-base são idênticos aos do experimento SFT anteriormente reprovado. O manifesto-base também não registra `train_tokens`, `train_tokens_per_parameter` nem `minimum_train_scale_gate_passed=true`. Portanto, não é permitido reutilizá-lo como se fosse uma nova base aprovada.

### Auditoria separada dos candidatos linguísticos

A análise de duplicação foi repetida em 37 documentos (23 documentos do corpus-base combinado + 14 textos Gutenberg candidatos):

- zero duplicatas de documento integral;
- zero parágrafos normalizados coincidentes com pelo menos 120 caracteres nos cruzamentos analisados;
- zero linhas/sentenças normalizadas coincidentes com pelo menos 60 caracteres nos cruzamentos analisados;
- nenhum resultado negativo prova ausência de paráfrases ou vazamento semântico.

A proposta de autoria/splits foi consolidada na PR #170, ainda como proposta em quarentena:
- treino candidato: *A Falência*, *Cantos*, *A Intrusa* e *Historias Brazileiras*;
- validação candidata: *A Pata da Gazella*, de José de Alencar;
- teste candidato: *O Cortiço*, de Aluísio Azevedo;
- oito obras em HOLD.

Todas as permissões das obras candidatas permanecem false. Nenhum desses textos foi promovido ao corpus ativo.

Medição diagnóstica com o tokenizer preservado:
- treino-base combinado: 1.862.704 tokens;
- quatro novas obras candidatas: 536.354 tokens;
- total projetado: 2.399.058 tokens para 2.215.296 parâmetros, ou 1,083 token/parâmetro;
- referência operacional interna: 20 tokens/parâmetro, equivalente a 44.305.920 tokens;
- déficit diagnóstico: 41.906.862 tokens;
- Machado de Assis concentra 60,58% dos caracteres literários e 58,79% dos tokens medidos, acima do limite interno de 50%.

Essa medição usa o tokenizer preservado e é diagnóstica. A medição definitiva deverá ser refeita com tokenizer treinado no corpus final, somente depois da revisão e autorização documental das fontes.

## 5. Direitos, fontes humanas e bloqueios

- OASST permanece a única base conversacional atualmente elegível, para as revisões exatas documentadas no manifesto.
- Nenhuma conversa humana original nova foi recebida ou aprovada nesta etapa.
- Pirá 2.0 continua em quarentena: a licença geral CC BY 4.0 não resolve, por si só, direitos das perguntas/respostas, autoria individual e relação com os textos-base Scopus/ONU. Não contar como conversa multi-turn nem como SFT.
- Common Voice 26.0 PT-BR é suplemento de sentenças lidas, não diálogo. O arquivo oficial do Mozilla Data Collective e o checksum publicado pelo fornecedor ainda não foram recebidos; não importar espelhos nem inventar hash.
- Duas fontes SciELO foram bloqueadas por licença CC BY-NC; quatro continuam pendentes de revisão humana integral e de direitos de figuras, tabelas, citações e PII.
- As obras literárias candidatas seguem sem aprovação item a item. Edições, elementos editoriais e terceiros precisam ser revisados; obras em HOLD continuam excluídas de treino, validação, teste, RAG e embeddings.

## 6. Condições obrigatórias antes de reabrir o preflight

1. Receber e conferir os arquivos oficiais e hashes de fornecedor que ainda faltam.
2. Concluir revisão humana independente, por documento/edição, de direitos, proveniência, privacidade e elementos de terceiros.
3. Coletar diálogos humanos originais com consentimento verificável para treinamento generativo comercial e distribuição de checkpoints; não fabricar nem sintetizar conversas.
4. Ampliar a diversidade de obras e autorias e corrigir a concentração de Machado sem relaxar os limites de split.
5. Criar um novo checkpoint-base somente a partir de corpus aprovado, em caminho separado, preservando os checkpoints anteriores.
6. Recalcular tokenizer, escala, duplicatas, famílias, autoria e holdouts nos arquivos finais com hashes fixados.
7. Reexecutar o preflight real. Qualquer gate falho mantém o SFT bloqueado.

Os 31 casos congelados permanecem exclusivamente na avaliação independente posterior.

## 7. Estado final

- SFT novo: **não iniciado**.
- Checkpoint novo: **não criado**.
- Checkpoints históricos: preservados.
- Publicação/aprovação: **false**.
- Pré-treino com os candidatos: **não autorizado**.
- Decisão: **BLOCKED**, por falta de escala conversacional, base nova aprovada e diversidade/escala linguística suficientes.

Nenhum treinamento deve ser iniciado neste estado.
