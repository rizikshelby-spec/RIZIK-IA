# BACH: corpus cresce para 74 documentos

Frente separada de conhecimento com fontes, empilhada sobre o pull
request 381. Pilha de fontes 363 a 381 mantida em rascunho sem merge,
sombra fora do site publicado, sem resposta com fonte no fluxo, sem
Kaggle, sem treino, sem comando e sem frase pronta. Avaliação de 200
só no fim e casos congelados fora. Sem ajustar nos casos medidos.

## Rodada pelo manifesto

Corpus de 67 para 74 documentos, documento por documento com fonte,
endereço, licença e atribuição conferidos. Entraram 7 documentos da
Wikipédia em português sob CC BY-SA 4.0 com atribuição: oceano Índico,
osso, sangue, oxigênio, carbono, ferro e ouro, com trechos ricos de
entidade e atributo. Temas pesquisados sem endereço conferido da
Wikipédia em português não entraram. Nenhum documento recusado pelo
manifesto entre os que entraram.

Conceito controlado ganhou os temas novos em lista fechada, com
desenvolvimento separado em
scripts/casos_desenvolvimento_corpus_74_fontes.json, 18 casos, sem
usar os casos medidos. Fechou com acerto, recusa e citação de 100 por
cento e percentil 95 de 42,048 milissegundos. Travas mantidas,
embedding só ordenando candidatos e recusa por ambiguidade sem chute.

## Medição nova

Conjunto novo em scripts/casos_fontes_corpus_74_20261225.json, com 60
perguntas rotuladas antes de rodar: 20 literais, 20 paráfrases
variadas e 20 sem cobertura. Comando:
node scripts/medir_fontes_corpus_74.mjs. Sem ajustar depois.

Resultado geral: acerto de fonte no topo 1 de 85 por cento, 34 de 40.
Acerto no topo 5 de 95 por cento. Citação correta de 100 por cento,
107 citações. Recusa correta de 100 por cento, 20 de 20. Falsas
recusas: 2. Latência mediana de 3,527 milissegundos e percentil 95 de
25,517 milissegundos.

Portas: acerto acima de 90 reprovou. Citação de 100 sem exceção
passou. Recusa acima de 90 passou com 100 por cento. Latência dentro
de 300 milissegundos passou. Não passou nas quatro portas.

Por categoria: literal com acerto de 100 por cento. Paráfrase com
acerto de 70 por cento. Sem cobertura com recusa de 100 por cento.

Leitura honesta: corpus maior com tema novo volta a custar paráfrase,
e a latência segue subindo com o corpus, ainda muito abaixo da porta.
Os 60 casos agora estão vistos e não servem como medição limpa de
versão ajustada neles. Próximo passo para decisão do proprietário:
conceito controlado e trechos ricos para os temas novos e vizinhos,
com desenvolvimento separado e medição nova, ou manter em rascunho.
