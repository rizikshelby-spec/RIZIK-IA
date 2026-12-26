# BACH: trava de dado pedido e paráfrase por sinônimo controlado

Frente separada de conhecimento com fontes, empilhada sobre o pull
request 374. Pilha em rascunho sem merge, sombra fora do site
publicado, sem resposta com fonte no fluxo, sem Kaggle, sem treino,
sem comando e sem frase pronta. Avaliação de 200 só no fim e casos
congelados fora. Sem ajustar nos 60 casos medidos.

## Ordem seguida

Primeiro, trava de dado pedido para superlativo, velocidade, medida,
constante e atributo quantitativo, exigindo entidade, atributo,
valor, unidade, critério e escopo provados no trecho com citação.
Superlativo exige critério de maior, menor ou mais no trecho, com
entidade e atributo presentes. Velocidade, constante e medida exigem
atributo provado, valor numérico e unidade compatível no trecho.
Pergunta de evento, como quem venceu ou ganhou, recusa por estar fora
do manifesto.

Depois, paráfrase por sinônimo controlado em desenvolvimento separado
maior: grupos novos de sinônimos próprios e conceitos genéricos para
sem núcleo, sul gaúcho, mensagem cifrada, relação de trabalho, genoma
em célula, maior montanha, tampa o Sol, abalo de placas, robô,
remédio contra infecção, lei do ensino e lei do trabalho. A cláusula
de contraste só sai quando a negação nomeia vizinho; negação de
atributo, como não tem núcleo, fica na consulta.

Embedding só ordena candidatos, nunca prova aceitação: a regra de
aceite por cobertura média não exige mais similaridade de embedding;
aceitação é provada por cobertura, termos casados, conceito, título
e trava de dado. A similaridade continua na explicação e na ordem.

## Lista de desenvolvimento separado

Arquivo scripts/casos_desenvolvimento_trava_parafrase_fontes.json, com
60 casos separando aceita, recusa e ambíguo: 30 aceita, 20 recusa e
10 ambíguo com fonte esperada pelo detalhe distintivo. Sem usar os 60
casos medidos. Desenvolvimento fechou com acerto de 95 por cento,
recusa de 100 por cento, citação de 100 por cento e latência
percentil 95 de 4,301 milissegundos. Erros restantes no
desenvolvimento: robô trabalhando sozinho e lei do trabalho contra
consumidor, ambos falsa recusa.

## Medição nova

Conjunto novo em scripts/casos_fontes_trava_parafrase_20261225.json,
com 60 perguntas rotuladas antes de rodar: 20 literais, 20 paráfrases
e 20 sem cobertura, sem reaproveitar tema do desenvolvimento novo na
categoria sem cobertura. Comando:
node scripts/medir_fontes_trava_parafrase.mjs. Sem ajustar depois.

Resultado geral: acerto de fonte no topo 1 de 82,5 por cento, 33 de
40. Acerto no topo 5 de 90 por cento. Citação correta de 100 por
cento, 85 citações. Recusa correta de 90 por cento exatos, 18 de 20.
Falsas recusas: 2. Latência mediana de 2,161 milissegundos e
percentil 95 de 2,773 milissegundos.

Portas: acerto acima de 90 reprovou. Citação de 100 sem exceção
passou. Recusa acima de 90 reprovou, porque 90 exatos não é acima de
90. Latência dentro de 300 milissegundos passou. A trava segurou
velocidade, medida e constante sem dado no trecho nesta medição, mas
o acerto geral ficou igual ao da rodada anterior.

Por categoria: literal com acerto de 100 por cento. Paráfrase com
acerto de 65 por cento. Sem cobertura com recusa de 90 por cento
exatos.

Erros relatados: pico mais alto recusado; agente dentro de célula
aceito com célula; fenômeno que esconde o Sol aceito com Lua; área
que cria robô recusada; maior animal do oceano aceito com oceano
Pacífico; quem descobriu a eletricidade aceito com eletricidade.

Leitura honesta: a trava de dado funcionou para velocidade e medida,
mas paráfrase fora das frases previstas continua em 65 por cento e
pergunta de autoria ou descoberta com termo do título ainda passa.
Os 60 casos agora estão vistos e não servem como medição limpa de
versão ajustada neles. Próximo passo para decisão do proprietário:
trava de autoria e descoberta, e paráfrase por estrutura da pergunta,
sempre com desenvolvimento separado e medição nova depois.
