# BACH: detector da sombra ampliado e medido em conjunto novo

Frente separada. Sem Kaggle, sem treino de modelo, sem merge e sem alterar
as branches bach-escala-t4-6m-20261225 e bach-t4-corpus-multikaggle-20261225.
Pull request em rascunho, empilhado sobre a branch do estágio zero.
Sombra sem mudar resposta, sem comando e sem frase pronta.
A avaliação de 200 ficou fora da escolha. Casos congelados fora.

## Método

O detector foi ampliado usando um conjunto de desenvolvimento separado,
scripts/casos_desenvolvimento_detector_v2.json, com 182 casos.
Os 174 casos medidos antes não foram usados para ajuste e continuam
valendo só como desenvolvimento histórico, nunca como medição limpa.
Depois da ampliação, um segundo conjunto novo foi escrito e rotulado antes
de rodar, scripts/casos_sombra_nao_vistos_2_20261225.json, com manifesto e
impressão digital SHA-256
046e7331148e8c4ff2053e54a48d6262fab7690aac405abc445cf4d61022fd57.
O detector não foi ajustado depois desse resultado.

O que a ampliação cobre: problema de palavras com dois números e pergunta
de quantidade, metade, dobro, triplo, raiz quadrada, ao quadrado, elevado
a, terço e quarto nomeados, soma e diferença nomeadas, operação por
extenso com número composto, desconto percentual nas duas ordens, datas
por extenso, hoje, ontem e amanhã nomeados, prazo em semanas e meses,
sequência por contexto, transformação por exemplos com vira, resulta em e
transforma, e data com barra removida antes de procurar conta, para data
não virar divisão.

## Resultado no conjunto novo não visto

Total de 185 casos. Positivos: 61, sendo 25 de conta, 24 de data e 12 de
regra. Negativos: 124 de conversa comum com negativos difíceis.
Comando: node scripts/medir_sombra_casos_nao_vistos_2.mjs

Revocação total de 96,72 por cento, ou seja, 59 de 61. Por tipo: conta
96 por cento, 24 de 25. Data 95,83 por cento, 23 de 24. Regra 100 por
cento, 12 de 12.
Falso acionamento de 0 em 124, ou seja, 0 por cento.
Latência mediana de 0,024 milissegundo e percentil 95 de 0,432
milissegundo nesta máquina.

Contra as portas decididas: revocação acima de 90 por cento, passou.
Falso acionamento até 2 por cento, passou. Latência dentro de 300
milissegundos, passou. Neste conjunto, o detector está aprovado nas três
portas para a sombra ser ligada ao fluxo real só registrando, sem mudar a
resposta. A ligação ao fluxo não foi feita neste pull request, porque ela
toca arquivo compartilhado e merece passo próprio e conferido.

## Erros restantes

Conta não detectada: três dúzias de ovos são quantos ovos.
Data não detectada: semana passada foi dia quanto.
Estes dois casos agora estão vistos. Eles podem virar desenvolvimento
futuro, mas não medição limpa de versão ajustada neles.

## Limites honestos

Os casos foram escritos pela mesma frente que ampliou o detector, ainda
que rotulados antes de rodar e sem ajuste depois. Isso é melhor que medir
no desenvolvimento, mas não substitui sombra em conversa real rotulada
depois. Evidência de problema de palavras ainda pode vir sem valor
calculado quando a operação não é nomeada; nesses casos o registro traz as
entradas e valor nulo, sem inventar resultado e sem frase pronta.
