# BACH: paráfrase em fontes com sinônimos próprios e embeddings dela

Frente separada de conhecimento com fontes, empilhada sobre o pull
request 364. Sem ligar ao fluxo, sem Kaggle, sem treino de modelo, sem
merge, sem comando e sem frase pronta. Avaliação de 200 só no fim e
casos congelados fora. Sem ajustar nos 40 casos medidos antes.

## Desenvolvimento separado

Conjunto de desenvolvimento próprio em
scripts/casos_desenvolvimento_parafrase_fontes.json, com 24 casos: 12
paráfrases e 12 sem cobertura, diferentes dos 40 medidos. Foi nele que
sinônimos, limiares e regra de aceite foram calibrados.

Sinônimos próprios da BACH: dicionário do projeto com 42 grupos de
palavras do mesmo campo, por exemplo planeta e Terra, guardar e
armazenar e carregar, código e instruções e informação, força e atração
e gravidade. A expansão da consulta é auditável: cada evidência registra
quais sinônimos foram usados.

Embeddings dela: PPMI mais SVD, os embeddings próprios que a BACH já
tinha, treinados só nos textos aceitos pelo manifesto. Sem modelo de
terceiros e sem rede. Com corpus pequeno, embedding é sinal auxiliar de
paráfrase, nunca fonte sozinho: evidência continua precisando de
documento do manifesto com citação verificável.

Regra de aceite calibrada no desenvolvimento: cobertura alta basta;
cobertura média exige vários termos casados e concordância dos
embeddings próprios. Isso foi necessário porque, na primeira versão, a
expansão por sinônimo derrubou a recusa do desenvolvimento para 75 por
cento, aceitando pergunta sem cobertura por palavra vizinha solta.
Depois da regra, o desenvolvimento fechou com acerto de 100 por cento,
recusa de 100 por cento e latência percentil 95 de 1,214 milissegundo.

## Medição em conjunto novo

Arquivo scripts/casos_fontes_parafrase_novos_20261225.json, com 45
perguntas novas rotuladas antes de rodar, sem ajuste depois: 15
literais, 15 paráfrases e 15 sem cobertura. Comando: node
scripts/medir_fontes_parafrase_novos.mjs

Resultado geral: acerto de fonte no topo 1 de 100 por cento, 30 de 30.
Citação correta de 100 por cento, 34 citações emitidas e todas batendo
com o manifesto. Recusa correta de 100 por cento, 15 de 15. Falsas
recusas: zero. Latência mediana de 0,495 milissegundo e percentil 95 de
0,710 milissegundo.

Por categoria: literal 100 por cento, paráfrase 100 por cento e sem
cobertura com recusa de 100 por cento. As quatro portas passaram:
acerto acima de 90, citação 100 sem exceção, recusa acima de 90 e
latência percentil 95 dentro de 300 milissegundos.

## Leitura honesta

Cem por cento aqui não é promessa geral. O corpus tem só 17 documentos,
as perguntas foram escritas pela mesma frente que fez os sinônimos,
ainda que rotuladas antes de rodar e sem ajuste depois, e paráfrase de
verdade em conversa real é mais variada. No conjunto antigo de
desenvolvimento, o acerto ficou em 93,75 por cento e a recusa em 83,33
por cento, com os dois aceites indevidos já conhecidos. Estes 45 casos
agora estão vistos e não servem como medição limpa de versão ajustada
neles.

O que está provado é o mecanismo: sinônimo próprio e embedding dela
ajudam a paráfrase sem quebrar citação nem recusa neste tamanho de
corpus, com custo baixo. Ligar ao fluxo continua decisão separada,
depois de corpus maior pelo manifesto e medição limpa nova.
