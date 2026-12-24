# Diagnóstico independente de checkpoints da BACH — 20 tarefas novas

**Estado:** diagnóstico exploratório concluído; não é aprovação de checkpoint.

## Escopo e isolamento

Foram comparados, em CPU, o checkpoint-base preservado e um candidato SFT que já estava reprovado e não publicado. Os dois foram executados com o mesmo tokenizer BPE v2, mesma semente por tarefa, mesmo limite de geração e sem treinamento. As 20 tarefas foram criadas para este diagnóstico e não derivam do benchmark congelado de 31 casos.

O relatório bruto é produzido como artefato da execução “BACH — diagnóstico independente de checkpoints (20 tarefas)”. O script registra, por tarefa, a saída e métricas automáticas. Os campos semantic_quality ficam como unscored e human_review_status como pending: nenhuma revisão semântica humana foi simulada.

## Resultado agregado observado

| Métrica automática | Base preservada | Candidato SFT reprovado |
|---|---:|---:|
| Respostas não vazias | 20/20 | 20/20 |
| EOS alcançado | 0/20 | 2/20 |
| Marcadores lexicais esperados | 4/55 (7,27%) | 2/55 (3,64%) |
| Razão média de tokens únicos | 0,8686 | 0,8747 |

A heurística superficial de não degeneração não é evidência de compreensão. A inspeção das respostas mostrou texto frequentemente incoerente ou sem relação semântica suficiente com as perguntas, nos dois checkpoints. Portanto, a taxa de respostas não vazias e a razão de tokens únicos **não devem ser interpretadas como qualidade**.

O candidato SFT teve mais encerramentos EOS, porém menos marcadores lexicais esperados. Isso não prova regressão semântica mensurável — os marcadores são um indicador fraco — nem melhoria. Sem avaliação humana cega com rubrica e adjudicação, a qualidade semântica permanece **não pontuada**.

## Rubrica necessária para revisão humana

Cada resposta deve receber notas independentes para:
1. fidelidade à pergunta e às instruções;
2. exatidão factual ou matemática;
3. coerência, continuidade e completude;
4. naturalidade e correção do português brasileiro;
5. cumprimento do formato e das restrições;
6. honestidade sobre incerteza e ausência de conteúdo inventado.

A revisão deve ser cega quanto ao checkpoint, com identificação da tarefa e hash do checkpoint, e ao menos dois avaliadores independentes. Discordâncias relevantes precisam de adjudicação. A rubrica e os avaliadores não podem receber respostas dos 31 casos congelados.

## Decisão

- Diagnóstico concluído; qualidade semântica ainda não avaliada.
- Nenhum dos checkpoints está aprovado para publicação.
- Nenhum peso foi alterado e nenhum novo treinamento foi iniciado.
- O benchmark congelado de 31 casos não foi carregado, consultado ou usado.
- Os resultados deste diagnóstico ficam excluídos de treinamento, SFT, RAG e embeddings.

**Conclusão:** não há evidência suficiente para afirmar que o candidato SFT melhorou a capacidade de resposta da BACH. A próxima avaliação precisa ser humana, cega e independente; os indicadores automáticos atuais são apenas sinais de execução.