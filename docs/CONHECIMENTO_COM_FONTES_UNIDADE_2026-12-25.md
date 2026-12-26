# BACH: dado por unidade e entidade, termo-chave com variação

Frente separada de conhecimento com fontes, empilhada sobre o pull
request 368. Sem ligar ao fluxo, sem Kaggle, sem treino, sem merge, sem
comando e sem frase pronta. Avaliação de 200 só no fim e casos
congelados fora. Sem ajustar nos 60 casos medidos antes.

## Desenvolvimento separado

Conjunto próprio em scripts/casos_desenvolvimento_unidade_fontes.json,
com 32 casos diferentes dos 60. Foi nele que as regras foram
calibradas, fechando com acerto de 95 por cento, recusa de 100 por
cento e citação de 100 por cento.

Dado por unidade e entidade: presença de dígito não basta. A pergunta
pede um tipo de dado e o trecho precisa trazer unidade compatível junto
de número, como quilômetros para distância, habitantes para população,
ano para data e espécies para contagem de espécies. A entidade nomeada
na pergunta também precisa estar no trecho ou no título, conferida por
radical.

Termo-chave com variação de forma: radical leve próprio do português,
repetido até estabilizar, ligando reciclar e reciclagem, vacinar e
vacina, algoritmos e algoritmo. Quando o radical de um termo da
pergunta bate com o radical de um termo de título do manifesto, a forma
do título entra na consulta para a busca lexical encontrar o documento.

## Medição em conjunto novo dos três tipos

Arquivo scripts/casos_fontes_dificeis_unidade_20261225.json, com 60
perguntas novas rotuladas antes de rodar, sem ajuste depois. Comando:
node scripts/medir_fontes_dificeis_unidade.mjs

Resultado geral: acerto de fonte no topo 1 de 90 por cento exatos, 36
de 40. Citação correta de 100 por cento, 59 citações. Recusa correta de
95 por cento, 19 de 20. Falsas recusas: 2. Latência mediana de 1,211
milissegundo e percentil 95 de 1,95 milissegundo.

A porta de acerto pede acima de 90, então 90 exatos ainda reprova por
um fio. Recusa, citação e latência passaram. Comparando as rodadas dos
três tipos: acerto foi de 65 para 87,5 e agora 90 por cento; recusa foi
de 60 para 85 e agora 95 por cento.

Por tipo: ambígua teve acerto de 90 por cento, com 2 falsas recusas em
perguntas sem termo-chave do título, como planta com luz e padrão do
tempo. Número ou data ausente teve recusa de 95 por cento, com 1 aceite
indevido de dia da semana da Independência, porque o trecho traz ano e
a conferência de data aceitou ano como resposta de dia da semana.
Conversa real teve acerto de 90 por cento no topo 1 e 100 por cento no
topo 5, sem falsa recusa.

## Leitura honesta

Quase lá, mas ainda não passa em todas as portas e não está pronto para
ligar ao fluxo. O que falta é pequeno e nomeado: pergunta ambígua sem
termo do título precisa de sinônimo de conceito, e pedido de dia da
semana não pode ser respondido só com ano. Estes 60 casos agora estão
vistos e não servem como medição limpa de versão ajustada neles.
