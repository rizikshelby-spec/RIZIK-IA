# BACH: conceito controlado e trechos ricos para gigante gasoso

Frente separada de conhecimento com fontes, empilhada sobre o pull
request 380. Pilha em rascunho sem merge, sombra fora do site
publicado, sem resposta com fonte no fluxo, sem Kaggle, sem treino,
sem comando e sem frase pronta. Avaliação de 200 só no fim e casos
congelados fora. Sem ajustar nos 60 casos medidos.

## Gigante gasoso e temas vizinhos

Seis documentos ganharam trecho mais rico da mesma fonte já conferida
no manifesto, com fonte, endereço, licença e atribuição mantidos:
Júpiter, com maior atmosfera planetária, hidrogênio, hélio, gigante
gasoso de maior diâmetro e massa; Marte, com planeta rochoso,
atmosfera fina, crateras, vulcões, vales, desertos e calotas polares;
coração, com cavidade torácica, mediastino, pericárdio, aurículas e
ventrículos; cérebro, com controle do comportamento, hormônios,
crânio e meninges; pulmão, com forma piramidal, pleura, brônquios,
bronquíolos e alvéolos; água, com dilatação ao congelar, calor
específico, dissolução e molécula polar.

Conceito controlado em lista fechada: gigante gasoso com massa,
diâmetro ou maior aponta Júpiter; gigante gasoso com anéis aponta
anéis de Saturno; planeta rochoso vermelho e calotas polares apontam
Marte; cavidade torácica, mediastino e pericárdio apontam coração;
meninges aponta cérebro; pleura, brônquios e alvéolos apontam pulmão.

Desenvolvimento separado em
scripts/casos_desenvolvimento_gigante_gasoso_fontes.json, com 25
casos, sem usar os 60 casos medidos. Fechou com acerto de 86,67 por
cento, recusa e citação de 100 por cento e percentil 95 de 24,527
milissegundos. Travas mantidas, embedding só ordenando candidatos e
recusa por ambiguidade sem chute.

## Medição nova

Conjunto novo em scripts/casos_fontes_gigante_gasoso_20261225.json,
com 60 perguntas rotuladas antes de rodar: 20 literais, 20 paráfrases
variadas sem repetir a mesma pergunta em duas formas e 20 sem
cobertura. Comando: node scripts/medir_fontes_gigante_gasoso.mjs. Sem
ajustar depois.

Resultado geral: acerto de fonte no topo 1 de 95 por cento, 38 de 40.
Acerto no topo 5 de 100 por cento. Citação correta de 100 por cento,
94 citações. Recusa correta de 100 por cento, 20 de 20. Falsas
recusas: 0. Latência mediana de 2,991 milissegundos e percentil 95 de
17,075 milissegundos.

Portas: acerto acima de 90 passou. Citação de 100 sem exceção passou.
Recusa acima de 90 passou. Latência dentro de 300 milissegundos
passou. Passou nas quatro portas neste conjunto.

Por categoria: literal com acerto de 100 por cento. Paráfrase com
acerto de 90 por cento. Sem cobertura com recusa de 100 por cento.

Leitura honesta: passar neste conjunto não é promessa geral; corpus
de 67 documentos e perguntas da mesma frente, ainda que rotuladas
antes, variadas e sem ajuste depois. Os 60 casos agora estão vistos e
não servem como medição limpa de versão ajustada neles. Próximo passo
para decisão do proprietário: manter em rascunho e preparar roteiro de
merge seguro da pilha inteira para decisão, sem fazer merge ainda, ou
crescer corpus em outra rodada. Resposta com fonte no fluxo continua
fora até medição real em sombra e nova decisão.
