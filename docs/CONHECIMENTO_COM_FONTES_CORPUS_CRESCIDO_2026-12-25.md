# BACH: corpus com fontes crescido pelo manifesto e medição nova

Frente separada de conhecimento com fontes, empilhada sobre o pull
request 363. Sem Kaggle, sem treino, sem merge, sem comando e sem frase
pronta. Avaliação de 200 só no fim e casos congelados fora. Nenhuma
ligação ao fluxo nesta etapa.

## Crescimento documento por documento

O corpus passou de 8 para 17 documentos, cada um conferido com fonte,
endereço, licença e atribuição antes de entrar. Entraram sete documentos
da Wikipédia em português sob CC BY-SA 4.0 com atribuição: Lua,
Gravidade, Ácido desoxirribonucleico, Independência do Brasil, Internet,
Evolução e Eletricidade. Entraram dois atos oficiais: a Lei Geral de
Proteção de Dados Pessoais, Lei nº 13.709 de 2018, e o Código de Defesa
do Consumidor, Lei nº 8.078 de 1990. Nenhum documento foi recusado pelo
manifesto nesta rodada.

## Medição nova rotulada antes de rodar

Arquivo scripts/casos_fontes_novos_20261225.json, com 40 perguntas novas
rotuladas antes de rodar e sem ajuste de limiar depois do resultado.
Separação: 12 literais, 12 paráfrases e 16 sem cobertura no manifesto.
Comando: node scripts/medir_fontes_casos_novos.mjs

Resultado geral: acerto de fonte no topo 1 de 91,67 por cento, 22 de 24.
Citação correta de 100 por cento, 23 citações emitidas e todas batendo
com o manifesto. Recusa correta de 93,75 por cento, 15 de 16. Latência
mediana de 0,228 milissegundo e percentil 95 de 0,482 milissegundo na
medição geral.

Por categoria: literal com acerto de 100 por cento, 12 de 12. Paráfrase
com acerto de 83,33 por cento, 10 de 12, com duas falsas recusas. Sem
cobertura com recusa correta de 93,75 por cento, 15 de 16.

## Portas decididas

Acerto de fonte acima de 90 por cento: passou, com 91,67 por cento.
Citação correta de 100 por cento sem exceção: passou. Recusa correta
acima de 90 por cento: passou, com 93,75 por cento. Latência percentil
95 dentro de 300 milissegundos: passou, com 0,482 milissegundo. As
quatro portas passaram neste conjunto novo.

## Erros e leitura honesta

Falsas recusas em paráfrase: qual é o satélite que gira em torno do nosso
planeta, e onde ficam guardadas as instruções genéticas dos seres vivos.
A busca lexical não ligou planeta a Terra nem guardadas a carrega
instruções com cobertura suficiente. Aceite indevido sem cobertura: qual
é o rio mais longo da África foi aceito com evidência de Brasília, por
cobertura parcial de palavras.

Regressão registrada: no conjunto antigo de desenvolvimento, a recusa
correta caiu de 91,67 para 83,33 por cento depois do crescimento do
corpus, porque mais documentos vizinhos aumentam o aceite indevido. O
teste antigo foi atualizado para registrar essa regressão em vez de
escondê-la. Não houve ajuste de limiar nos casos medidos.

Leitura: as portas passaram no conjunto novo, mas a margem é curta e a
paráfrase é o ponto fraco, com 83,33 por cento. Corpus de 17 documentos
ainda é pequeno. Ligar ao fluxo continua sendo decisão separada do
proprietário, depois de corpus maior e nova medição limpa, porque estes
40 casos agora estão vistos e não servem como medição limpa de versão
ajustada neles.
