# BACH: corpus com fontes em rodada maior pelo manifesto

Frente separada de conhecimento com fontes, empilhada sobre o pull
request 365. Sem ligar ao fluxo, sem Kaggle, sem treino, sem merge, sem
comando e sem frase pronta. Avaliação de 200 só no fim, casos congelados
fora e sem ajustar nos 45 casos medidos antes.

## Rodada maior documento por documento

O corpus passou de 17 para 37 documentos, cada um conferido com fonte,
endereço, licença e atribuição antes de entrar. Entraram 17 documentos
da Wikipédia em português sob CC BY-SA 4.0 com atribuição: Sistema
Solar, Átomo, Célula, Vacina, Rio Amazonas, Pantanal, Cerrado,
Proclamação da República, Lei Áurea, Algoritmo, Computador, Gases de
efeito estufa, Energia solar, Reciclagem, Português brasileiro,
Matemática e Clima. Entraram três atos oficiais: Estatuto da Criança e
do Adolescente, Estatuto da Pessoa Idosa e a lei do Sistema Único de
Saúde. Nenhum documento foi recusado pelo manifesto e nenhum limiar,
sinônimo ou regra foi ajustado nesta rodada.

## Medição em conjunto novo

Arquivo scripts/casos_fontes_corpus_maior_20261225.json, com 60
perguntas novas rotuladas antes de rodar, sem ajuste depois: 20
literais, 20 paráfrases e 20 sem cobertura, cobrindo os documentos
novos. Comando: node scripts/medir_fontes_corpus_maior.mjs

Resultado geral: acerto de fonte no topo 1 de 100 por cento, 40 de 40.
Citação correta de 100 por cento, 54 citações emitidas e todas batendo
com o manifesto. Recusa correta de 100 por cento, 20 de 20. Falsas
recusas: zero. Latência mediana de 0,938 milissegundo e percentil 95 de
1,345 milissegundo. Literal, paráfrase e sem cobertura todos em 100 por
cento. As quatro portas passaram: acerto acima de 90, citação 100 sem
exceção, recusa acima de 90 e latência percentil 95 dentro de 300
milissegundos.

## Leitura honesta

O corpus mais que dobrou e as portas seguraram neste conjunto, mas 37
documentos ainda é pouco perto de conhecimento geral, e as perguntas
continuam escritas pela mesma frente, ainda que rotuladas antes de
rodar e sem ajuste depois. No conjunto antigo de desenvolvimento, o
acerto segue em 93,75 por cento e a recusa em 83,33 por cento, com os
dois aceites indevidos já conhecidos. Estes 60 casos agora estão vistos
e não servem como medição limpa de versão ajustada neles.

Próximos gargalos reais: perguntas ambíguas entre documentos vizinhos,
perguntas que pedem número ou data que o trecho não traz, e conversa
real com erro de digitação e contexto. Ligar ao fluxo continua decisão
separada do proprietário.
