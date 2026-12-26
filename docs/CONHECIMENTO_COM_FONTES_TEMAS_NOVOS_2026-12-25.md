# BACH: conceito controlado para os temas novos do corpus de 57

Frente separada de conhecimento com fontes, empilhada sobre o pull
request 373. Pilha em rascunho sem merge, sombra fora do site
publicado, sem resposta com fonte no fluxo, sem Kaggle, sem treino,
sem comando e sem frase pronta. Avaliação de 200 só no fim e casos
congelados fora.

## Desenvolvimento separado

Conjunto próprio em scripts/casos_desenvolvimento_temas_novos_fontes.json,
com 36 casos diferentes dos 60 medidos: 20 de conceito dos temas
novos, 10 de recusa e 6 de conversa. Foi nele que o conceito e o
desempate foram calibrados, sem ajustar nos 60 casos medidos e sem
afrouxar a recusa por ambiguidade virando chute.

Conceito controlado ampliado em lista fechada e auditável para os
temas que entraram no corpus de 57: maior oceano aponta oceano
Pacífico, montanha mais alta aponta monte Everest, rio do
Mediterrâneo aponta rio Nilo, maior deserto quente aponta Saara,
agente infeccioso aponta vírus, microrganismo procarionte aponta
bactéria, tremor de terra aponta terremoto, expele magma aponta
vulcão, Lua oculta o Sol aponta eclipse, floresta da costa aponta
Mata Atlântica, mata branca aponta caatinga, campos do sul apontam
pampa, espaço-tempo aponta relatividade, texto cifrado aponta
criptografia, robôs apontam robótica, remédio contra bactéria aponta
antibiótico, relações de trabalho apontam Consolidação das Leis do
Trabalho, violência doméstica aponta Lei Maria da Penha, ordem civil
aponta Código Civil e diretrizes da educação apontam Lei de
Diretrizes e Bases.

Desempate entre vizinhos reforçado por sinais auditáveis: conceito
controlado apontando o título pelo primeiro termo vale mais que termo
do título solto na pergunta, título completo na pergunta vale sinal
forte e todos os termos do título presentes valem sinal médio.
Recusa por ambiguidade continua em empate sem desempate.

Escopo de lugar: superlativo, língua oficial ou capital de lugar fora
da lista coberta do manifesto, Brasil e África, recusa honestamente
em vez de responder com documento vizinho de outro lugar.

Desenvolvimento fechou com acerto de 100 por cento, recusa de 100 por
cento, citação de 100 por cento e latência percentil 95 de 5,106
milissegundos.

## Medição nova

Conjunto novo em scripts/casos_fontes_temas_novos_20261225.json, com
60 perguntas rotuladas antes de rodar: 20 literais, 20 paráfrases e
20 sem cobertura. Ressalva: parte das perguntas sem cobertura repete
temas do desenvolvimento, o que enfraquece essa categoria como
medição totalmente nova. Comando:
node scripts/medir_fontes_temas_novos.mjs. Sem ajustar depois.

Resultado geral: acerto de fonte no topo 1 de 82,5 por cento, 33 de
40. Acerto no topo 5 de 87,5 por cento. Citação correta de 100 por
cento, 79 citações. Recusa correta de 90 por cento exatos, 18 de 20.
Falsas recusas: 4. Latência mediana de 1,99 milissegundos e percentil
95 de 3,687 milissegundos.

Portas: acerto acima de 90 reprovou. Citação de 100 sem exceção
passou. Recusa acima de 90 reprovou, porque 90 exatos não é acima de
90. Latência dentro de 300 milissegundos passou. Melhorou em relação
à medição anterior do corpus de 57, acerto de 67,5 para 82,5 por
cento e paráfrase de 40 para 65 por cento, mas ainda não passa nas
quatro portas.

Por categoria: literal com acerto de 100 por cento. Paráfrase com
acerto de 65 por cento. Sem cobertura com recusa de 90 por cento
exatos.

Erros relatados: agente com DNA ou RNA aceito com documento DNA;
microrganismo sem núcleo recusado; bioma de campos do sul gaúcho
recusado; estudo de mensagem cifrada recusado; norma de relação de
trabalho recusada; maior planeta do sistema solar aceito com Sistema
Solar; velocidade da luz aceita com fotossíntese.

Leitura honesta: conceito controlado ajudou, mas paráfrase fora das
frases previstas continua fraca nos temas novos e pergunta de dado
ausente com termo do título ainda passa. Os 60 casos agora estão
vistos e não servem como medição limpa de versão ajustada neles.
Próximo passo para decisão do proprietário: atacar paráfrase por
sinônimo e embedding com desenvolvimento separado maior, ou conferir
dado pedido também em pergunta de superlativo e velocidade, sempre
medindo depois em conjunto novo.
