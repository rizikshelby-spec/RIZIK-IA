# BACH: conceito controlado ampliado e desempate entre vizinhos

Frente separada de conhecimento com fontes, empilhada sobre o pull
request 370. Sem ligar ao fluxo, sem Kaggle, sem treino, sem merge, sem
comando e sem frase pronta. Avaliação de 200 só no fim e casos
congelados fora. Sem ajustar nos 60 casos medidos antes e sem afrouxar
recusa por ambiguidade virando chute.

## O que mudou

Conceito controlado ampliado em lista fechada e auditável: savana
aponta cerrado, floresta tropical da bacia aponta Amazônia, sessenta
anos ou mais aponta estatuto da pessoa idosa, painel solar e
fotovoltaico apontam energia solar, rio de maior vazão aponta rio
Amazonas, e outros conceitos dos temas do manifesto.

Desempate entre vizinhos por sinais auditáveis: conceito controlado
apontando o título, termo do título na pergunta, cobertura e nota. Os
documentos aceitos são ordenados por essa pontuação de desempate.
Recusa por ambiguidade continua existindo e só cai quando o desempate
separa de verdade; empate em nota, cobertura e desempate segue recusando,
sem chute.

## Desenvolvimento separado

Conjunto próprio em scripts/casos_desenvolvimento_conceito_fontes.json,
com 36 casos diferentes dos 60. Fechou com acerto de 100 por cento,
recusa de 100 por cento e citação de 100 por cento.

## Medição em conjunto novo dos três tipos

Arquivo scripts/casos_fontes_dificeis_conceito_20261225.json, com 60
perguntas novas rotuladas antes de rodar, sem ajuste depois. Comando:
node scripts/medir_fontes_dificeis_conceito.mjs

Resultado geral: acerto de fonte no topo 1 de 100 por cento, 40 de 40.
Citação correta de 100 por cento, 68 citações. Recusa correta de 90 por
cento exatos, 18 de 20. Falsas recusas: zero. Latência mediana de 1,219
milissegundo e percentil 95 de 2,066 milissegundos.

Acerto, citação e latência passaram nas portas. Recusa ficou em 90
exatos e a porta pede acima de 90, então ainda reprova por um fio nesta
medição como rotulada. Os 2 aceites contados contra a recusa são pedido
de dia da semana da Lei Áurea e da Independência, cujos trechos trazem
data completa do mesmo evento, aceite que a regra decidida permite.
O rótulo deste conjunto tratou os dois como recusa esperada, então a
medição ficou conservadora e não foi alterada depois de rodar.

Por tipo: ambígua teve acerto de 100 por cento. Número ou data ausente
teve recusa de 90 por cento como rotulado. Conversa real teve acerto de
100 por cento.

No conjunto antigo, acerto voltou a 93,75 por cento e recusa ficou em
100 por cento.

## Leitura honesta

O gargalo de falsa recusa em ambígua fechou neste conjunto, sem virar
chute. Mas, pela medição como rotulada, ainda não passa em todas as
portas, então não ligar ao fluxo ainda. O próximo passo limpo é medir
de novo com rótulo coerente com a regra de data completa, em conjunto
novo, ou crescer o corpus e repetir. Estes 60 casos agora estão vistos.
