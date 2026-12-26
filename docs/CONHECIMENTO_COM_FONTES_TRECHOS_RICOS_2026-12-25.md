# BACH: trechos mais ricos e desempate por atributo raro

Frente separada de conhecimento com fontes, empilhada sobre o pull
request 378. Pilha em rascunho sem merge, sombra fora do site
publicado, sem resposta com fonte no fluxo, sem Kaggle, sem treino,
sem comando e sem frase pronta. Avaliação de 200 só no fim e casos
congelados fora. Sem ajustar nos 60 casos medidos.

## Trechos mais ricos pelo manifesto solo

Quatro documentos ganharam trecho mais rico da mesma fonte já
conferida no manifesto, com fonte, endereço, licença CC BY-SA 4.0 e
atribuição mantidos: monte Everest, com pico, cume, altitude e
Himalaias; bactéria, com núcleo celular, organelas e procariontes
microscópicos; eclipse, com Lua ocultada pela sombra da Terra,
alinhamento e luz do Sol bloqueada; caatinga, com paisagem
esbranquiçada, vegetação, folhas, troncos secos e sertão semiárido.
Mais vocabulário de entidade e atributo no documento, sem inventar
fonte nova.

Desempate por atributo raro: termo da estrutura da pergunta provado
neste documento e raro no manifesto inteiro, aparecendo em no máximo
dois documentos, pontua mais no desempate entre vizinhos, sem chute.
Travas de dado, autoria e superlativo mantidas. Embedding só ordena
candidatos. Recusa por ambiguidade continua sem chute.

Desenvolvimento separado em
scripts/casos_desenvolvimento_trechos_ricos_fontes.json, com 50 casos
separando aceita, recusa e ambíguo, sem usar os 60 casos medidos.
Fechou com acerto de 90 por cento, recusa de 100 por cento, citação
de 100 por cento e latência percentil 95 de 11,534 milissegundos.

## Medição nova

Conjunto novo em scripts/casos_fontes_trechos_ricos_20261225.json, com
60 perguntas rotuladas antes de rodar: 20 literais, 20 paráfrases e
20 sem cobertura. Comando: node scripts/medir_fontes_trechos_ricos.mjs.
Sem ajustar depois.

Resultado geral: acerto de fonte no topo 1 de 97,5 por cento, 39 de
40. Acerto no topo 5 de 97,5 por cento. Citação correta de 100 por
cento, 68 citações. Recusa correta de 95 por cento, 19 de 20. Falsas
recusas: 0. Latência mediana de 2,247 milissegundos e percentil 95 de
10,82 milissegundos.

Portas: acerto acima de 90 passou. Citação de 100 sem exceção passou.
Recusa acima de 90 passou. Latência dentro de 300 milissegundos
passou. Passou nas quatro portas neste conjunto.

Por categoria: literal com acerto de 100 por cento. Paráfrase com
acerto de 95 por cento. Sem cobertura com recusa de 95 por cento.

Erros relatados: agente que se aloja em célula aceito com célula, e
rio mais longo da África do Sul aceito com rio Amazonas em vez de
recusar.

Leitura honesta: passar nas quatro portas neste conjunto não é
promessa geral. Corpus de 57 documentos, perguntas da mesma frente,
ainda que rotuladas antes e sem ajuste depois. Os 60 casos agora
estão vistos e não servem como medição limpa de versão ajustada
neles. Próximo passo para decisão do proprietário: manter em rascunho
e crescer corpus e trechos ricos em rodada maior, ou preparar
roteiro de merge seguro da pilha inteira para decisão, sem fazer
merge ainda. Resposta com fonte no fluxo continua fora até medição
real em sombra e nova decisão.
