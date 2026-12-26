# BACH: medição dos três tipos difíceis em fontes

Frente separada de conhecimento com fontes, empilhada sobre o pull
request 366. Sem ligar ao fluxo, sem Kaggle, sem treino, sem merge, sem
comando e sem frase pronta. Avaliação de 200 só no fim e casos
congelados fora. Sem ajustar limiar, sinônimo ou regra nestes casos.

## Conjunto

Arquivo scripts/casos_fontes_dificeis_20261225.json, com 60 perguntas
novas rotuladas antes de rodar: 20 ambíguas entre documentos vizinhos,
com fonte esperada pelo detalhe distintivo; 20 pedindo número ou data
que o trecho do manifesto não traz, com recusa esperada; e 20 de
conversa real com erro de digitação, abreviação e contexto, com fonte
esperada. Comando: node scripts/medir_fontes_dificeis.mjs

## Resultado

Geral: acerto de fonte no topo 1 de 65 por cento, 26 de 40. Citação
correta de 100 por cento, 53 citações emitidas e todas batendo com o
manifesto. Recusa correta de 60 por cento, 12 de 20. Falsas recusas:
10. Latência mediana de 1,021 milissegundo e percentil 95 de 1,434
milissegundo.

Duas portas reprovaram: acerto ficou abaixo de 90 e recusa ficou abaixo
de 90. Citação de 100 e latência dentro de 300 milissegundos passaram.

Por tipo: ambígua entre vizinhos teve acerto no topo 1 de 80 por cento
e no topo 5 de 95 por cento, ou seja, a fonte certa costuma estar entre
as primeiras, mas o vizinho ganha a primeira posição em parte dos
casos. Número ou data ausente teve recusa correta de só 60 por cento:
em 8 de 20, a busca aceitou o documento do tema mesmo sem o trecho
trazer o número ou a data pedidos, por exemplo ano de nascimento de
Santos Dumont, distância da Terra à Lua e quilômetros do rio Amazonas.
Conversa real com erro teve acerto de 50 por cento e 9 falsas recusas
em 20: abreviação e contexto diluem a cobertura, por exemplo pedir
fotossíntese com abreviação e dizer que a mãe quer saber se vacina
protege.

## Leitura honesta

Os 100 por cento dos conjuntos anteriores eram de pergunta limpa e
direta. Nos tipos difíceis, o mecanismo atual não passa nas portas e
não está pronto para ligar ao fluxo. O que continua provado é a citação:
quando emite, bate com o manifesto, sem inventar fonte. O que falta é
distinguir tema de resposta: pergunta que pede número ou data precisa
conferir se o trecho traz aquele dado, e conversa com erro precisa de
normalização própria de abreviação e de termo-chave, desenvolvida em
conjunto separado e medida depois em conjunto novo. Estes 60 casos
agora estão vistos e não servem como medição limpa de versão ajustada
neles.
