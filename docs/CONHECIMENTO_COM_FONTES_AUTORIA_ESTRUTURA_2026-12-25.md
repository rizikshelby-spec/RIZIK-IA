# BACH: trava de autoria e descoberta e paráfrase por estrutura

Frente separada de conhecimento com fontes, empilhada sobre o pull
request 375. Pilha em rascunho sem merge, sombra fora do site
publicado, sem resposta com fonte no fluxo, sem Kaggle, sem treino,
sem comando e sem frase pronta. Avaliação de 200 só no fim e casos
congelados fora. Sem ajustar nos 60 casos medidos.

## Trava de autoria e descoberta

Pergunta de quem descobriu, escreveu, criou, inventou, pintou,
assinou, proclamou, liderou, fundou, propôs ou compôs só aceita com
pessoa, evento e entidade provados no trecho com citação. Pessoa é
nome próprio no trecho ou cargo com nome, como princesa regente
Isabel e marechal Deodoro. Evento é o verbo da pergunta ou sinônimo
controlado no trecho, como propostas para criou, projetou e construiu
para inventou, sancionada para assinou. Entidade é termo do título
presente no trecho ou na pergunta. Termo do título sozinho não passa.

A trava de superlativo também ficou mais fina: o substantivo depois
de maior ou menor precisa estar no trecho, com sinônimo controlado
para alto, longo e profundo. Maior animal não passa com documento de
oceano. A cláusula de contraste também sai depois de vírgula com
negação.

## Paráfrase por estrutura da pergunta

Conceitos estruturais com sinônimo controlado em desenvolvimento
separado: cume ou pico mais alto aponta monte Everest, dentro de
célula aponta vírus, Lua na frente do Sol aponta eclipse, cria robô
ou máquina automática aponta robótica, sacode o chão aponta
terremoto, joga lava aponta vulcão e rio do Egito aponta rio Nilo.
Embedding continua só ordenando candidatos, nunca provando aceitação.

Desenvolvimento separado em
scripts/casos_desenvolvimento_autoria_estrutura_fontes.json, com 50
casos separando aceita, recusa e ambíguo: 20 aceita, 20 recusa e 10
ambíguo. Fechou com acerto de 93,33 por cento, recusa de 100 por
cento, citação de 100 por cento e latência percentil 95 de 4,677
milissegundos.

## Medição nova

Conjunto novo em scripts/casos_fontes_autoria_estrutura_20261225.json,
com 60 perguntas rotuladas antes de rodar: 20 literais, 20 paráfrases
e 20 sem cobertura. Comando:
node scripts/medir_fontes_autoria_estrutura.mjs. Sem ajustar depois.

Resultado geral: acerto de fonte no topo 1 de 80 por cento, 32 de 40.
Acerto no topo 5 de 82,5 por cento. Citação correta de 100 por cento,
65 citações. Recusa correta de 100 por cento, 20 de 20. Falsas
recusas: 5. Latência mediana de 2,064 milissegundos e percentil 95 de
3,566 milissegundos.

Portas: acerto acima de 90 reprovou. Citação de 100 sem exceção
passou. Recusa acima de 90 passou, pela primeira vez nesta sequência
do corpus de 57, com 100 por cento. Latência dentro de 300
milissegundos passou. Não passou nas quatro portas.

Por categoria: literal com acerto de 100 por cento. Paráfrase com
acerto de 60 por cento. Sem cobertura com recusa de 100 por cento,
incluindo autoria e descoberta sem prova no trecho.

Erros relatados, todos de paráfrase: cume que supera em altura
recusado; tremor que balança o chão recusado; fenômeno que põe a Lua
diante do Sol aceito com Lua; técnica que embaralha mensagem recusada;
norma para empregado e patrão recusada; norma que protege a mulher
recusada; norma do ensino brasileiro aceita com português brasileiro.

Leitura honesta: a trava de autoria fechou a recusa, mas a paráfrase
por estrutura ainda não cobre verbo novo fora das frases previstas.
Os 60 casos agora estão vistos e não servem como medição limpa de
versão ajustada neles. Próximo passo para decisão do proprietário:
paráfrase por verbo e objeto com sinônimo controlado maior, ou
aceitação por conceito estrutural com menos exigência de cobertura,
sempre com desenvolvimento separado e medição nova depois.
