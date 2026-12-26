# BACH: aceitação por estrutura de entidade e atributo sem verbo

Frente separada de conhecimento com fontes, empilhada sobre o pull
request 377. Pilha em rascunho sem merge, sombra fora do site
publicado, sem resposta com fonte no fluxo, sem Kaggle, sem treino,
sem comando e sem frase pronta. Avaliação de 200 só no fim e casos
congelados fora. Sem ajustar nos 60 casos medidos.

## Mudança

A pergunta vira estrutura com entidade, atributo, relação e escopo,
extraídos por extrairEstruturaPergunta. O documento aceita quando o
trecho prova entidade e atributo com citação: dois termos de conteúdo
da pergunta provados no trecho ou título, por radical ou sinônimo
controlado. O verbo da pergunta não precisa casar. O desempate entre
vizinhos também pontua termos da estrutura provados no trecho.
Travas de dado, autoria e superlativo continuam antes da aceitação.
Embedding só ordena candidatos. Recusa por ambiguidade continua sem
chute.

Desenvolvimento separado em
scripts/casos_desenvolvimento_estrutura_sem_verbo_fontes.json, com 50
casos separando aceita, recusa e ambíguo, sem usar os 60 casos
medidos. Fechou com acerto de 90 por cento, recusa de 100 por cento,
citação de 100 por cento e latência percentil 95 de 6,444
milissegundos.

## Medição nova

Conjunto novo em scripts/casos_fontes_estrutura_sem_verbo_20261225.json,
com 60 perguntas rotuladas antes de rodar: 20 literais, 20 paráfrases
e 20 sem cobertura. Comando:
node scripts/medir_fontes_estrutura_sem_verbo.mjs. Sem ajustar depois.

Resultado geral: acerto de fonte no topo 1 de 90 por cento exatos, 36
de 40. Acerto no topo 5 de 90 por cento. Citação correta de 100 por
cento, 66 citações. Recusa correta de 100 por cento, 20 de 20. Falsas
recusas: 2. Latência mediana de 2,836 milissegundos e percentil 95 de
5,206 milissegundos.

Portas: acerto acima de 90 reprovou por um fio, porque 90 exatos não
é acima de 90. Citação de 100 sem exceção passou. Recusa acima de 90
passou com 100 por cento. Latência dentro de 300 milissegundos
passou. Não passou nas quatro portas.

Por categoria: literal com acerto de 100 por cento. Paráfrase com
acerto de 80 por cento, acima dos 65 da rodada anterior. Sem
cobertura com recusa de 100 por cento.

Erros relatados: cume que lidera em altura recusado; ser minúsculo
que dispensa núcleo aceito com átomo; fenômeno que bloqueia a luz do
Sol aceito com energia solar; vegetação que embranquece no sertão
recusada.

Leitura honesta: tirar o verbo da aceitação subiu a paráfrase de 65
para 80 por cento sem derrubar recusa nem citação. Ainda falta um
caso para passar da porta. Os 60 casos agora estão vistos e não
servem como medição limpa de versão ajustada neles. Próximo passo
para decisão do proprietário: trechos mais ricos no corpus pelo
manifesto, dando mais vocabulário de entidade e atributo ao documento,
ou desempate por atributo raro, sempre com desenvolvimento separado e
medição nova depois.
