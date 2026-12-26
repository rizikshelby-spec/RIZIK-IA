# BACH: trechos ricos e conceito para vizinhos restantes

Frente separada de conhecimento com fontes, empilhada sobre o pull
request 383. Pilha em rascunho sem merge, sombra fora do site
publicado, sem resposta com fonte no fluxo, sem Kaggle, sem treino,
sem comando e sem frase pronta. Avaliação de 200 só no fim e casos
congelados fora. Sem ajustar nos 60 casos medidos.

## Trechos ricos e conceito

Cinco documentos ganharam trecho mais rico da mesma fonte já conferida
no manifesto, com fonte, endereço, licença e atribuição mantidos:
água, sangue, ferro, Júpiter e monte Everest. Conceito controlado em
lista fechada passou a apontar substância que cobre oceanos para água,
líquido vermelho que circula para sangue, metal que enferruja para
ferro e gasoso maior para Júpiter. Travas mantidas, embedding só
ordenando candidatos e recusa por ambiguidade sem chute.

Desenvolvimento separado em
scripts/casos_desenvolvimento_vizinhos_restantes_fontes.json, 16 casos,
sem usar os 60 casos medidos. Fechou com acerto, recusa e citação de
100 por cento e percentil 95 de 23,853 milissegundos.

## Medição nova

Conjunto novo em scripts/casos_fontes_vizinhos_restantes_20261225.json,
com 60 perguntas rotuladas antes de rodar: 20 literais, 20 paráfrases
variadas e 20 sem cobertura. Comando:
node scripts/medir_fontes_vizinhos_restantes.mjs. Sem ajustar depois.

Resultado geral: acerto de fonte no topo 1 de 95 por cento, 38 de 40.
Acerto no topo 5 de 97,5 por cento. Citação correta de 100 por cento,
107 citações. Recusa correta de 95 por cento, 19 de 20. Falsas
recusas: 1. Latência mediana de 3,088 milissegundos e percentil 95 de
13,992 milissegundos.

Portas: acerto acima de 90 passou. Citação de 100 sem exceção passou.
Recusa acima de 90 passou. Latência dentro de 300 milissegundos
passou. Passou nas quatro portas neste conjunto, sem promessa geral.

Por categoria: literal com acerto de 100 por cento. Paráfrase com
acerto de 90 por cento. Sem cobertura com recusa de 95 por cento.

Leitura honesta: corpus de 74 documentos e perguntas da mesma frente,
ainda que rotuladas antes, variadas e sem ajuste depois. Os 60 casos
agora estão vistos e não servem como medição limpa de versão ajustada
neles. Próximo passo para decisão do proprietário: manter em rascunho
e atualizar o roteiro de merge seguro da pilha inteira, sem fazer
merge ainda, ou crescer o corpus em outra rodada. Resposta com fonte
no fluxo continua fora até medição real em sombra e nova decisão.
