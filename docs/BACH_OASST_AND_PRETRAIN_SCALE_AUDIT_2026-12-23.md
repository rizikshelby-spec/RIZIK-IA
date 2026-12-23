# BACH — auditoria de escala e holdouts independentes (2026-12-23)

## Resultado da preparação OASST

O pacote candidato preservado usa somente as revisões fixadas de OASST1 e OASST2 sob Apache-2.0, com autorização do proprietário registrada em 2026-12-21, filtros de privacidade e IDs individuais não exportados.

- 224.012 mensagens-fonte examinadas.
- 411 caminhos de conversa PT-BR elegíveis e 1.038 mensagens exportáveis.
- 779 pares de preferência humana com rank explícito.
- 433 árvores com resposta supervisionada escolhida.
- 5 componentes independentes de autoria após aplicar a seleção real por rank/qualidade.
- O maior componente contém 425 árvores e 407 dos 411 caminhos de conversa.
- Os quatro componentes restantes contêm, juntos, apenas quatro caminhos de conversa.
- Dos 779 pares de preferência, 773 pertencem ao componente dominante; os seis restantes se distribuem pelos componentes pequenos.

O pacote é útil como fonte humana inicial, mas não fornece diversidade de autoria suficiente para holdouts externos. Separar os 407 caminhos do componente dominante entre treino/validação/teste produziria vazamento de autoria. Manter o componente intacto no treino deixa menos de 50 exemplos independentes para dividir entre validação e teste.

## Regra de bloqueio implementada

O preparador agora calcula, antes de criar qualquer dataset SFT:
- número de famílias independentes de autoria;
- tamanho do maior componente e sua participação;
- quantidade máxima de linhas que poderia ficar fora desse componente;
- volume realizado nos holdouts depois do split por pergunta e todas as famílias.

A preparação retorna um estado `blocked_*` com diagnóstico legível e `training_started=false` quando os dois holdouts não podem alcançar 25 exemplos cada. Não grava `sft/conversas.jsonl`, não reduz o mínimo e não transforma esse bloqueio em aprovação. A CI preserva o relatório como artefato de auditoria em vez de interromper com uma exceção genérica.

## Escala do corpus textual aprovado

Medição com o tokenizador BACH byte-BPE v2, vocabulário 2.048 e 2.215.296 parâmetros:

| Métrica | Valor |
|---|---:|
| Tokens BPE no treino | 1.676.586 |
| Referência configurada (20 tokens/parâmetro) | 44.305.920 |
| Cobertura da referência | 3,784% |
| Déficit | 42.629.334 tokens |
| Tokens por parâmetro atuais | 0,7568 |

A referência de 20 tokens/parâmetro é o gate operacional configurado no projeto; não é uma garantia universal de qualidade. Mesmo assim, o corpus não deve ser usado para outro pré-treino enquanto estiver abaixo desse gate. Os splits de validação/teste permanecem separados e a Lei 11.340/2006 continua excluída.

## Próximos requisitos antes de SFT

1. Incorporar novas fontes humanas com permissão explícita de treinamento e uso comercial, revisão de licença e privacidade por fonte/revisão.
2. Aumentar o número de autores de respostas independentes; não basta aumentar o número de exemplos se todos pertencem ao mesmo componente de autoria.
3. Conseguir pelo menos 25 conversas em validação e 25 em teste sem compartilhar autores, perguntas, origem, tarefa ou estrutura com treino.
4. Passar o preflight completo: mínimo de 500 conversas e 500.000 tokens assistant no treino interno, cinco categorias, duas fontes aprovadas e hashes íntegros.
5. Só então executar um único SFT controlado e avaliar de forma independente.

Os 31 casos congelados continuam exclusivos da avaliação posterior. Nenhum deles foi usado para treinamento, escolha de splits, ajuste de regra ou construção de exemplos. Nenhum SFT foi iniciado por esta auditoria.
