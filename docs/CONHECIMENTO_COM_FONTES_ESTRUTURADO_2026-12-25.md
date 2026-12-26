# BACH: dado estruturado, conceito controlado e dia da semana

Frente separada de conhecimento com fontes, empilhada sobre o pull
request 369. Implementado, não só desenho. Sem ligar ao fluxo, sem
Kaggle, sem treino, sem merge, sem comando e sem frase pronta.
Avaliação de 200 só no fim e casos congelados fora. Sem ajustar nos 60
casos medidos antes.

## O que foi implementado

Dado pedido estruturado: entidade, atributo, unidade esperada, escopo e
evento, extraídos da pergunta. Dado do trecho estruturado: valor,
unidade, atributo e escopo, extraídos do trecho e do título, incluindo
dia da semana nomeado e data completa. Comparação por entidade,
atributo, valor, unidade e escopo, com conversão explícita e testável
entre quilômetros e metros, hectares e quilômetros quadrados, milhões
e unidade, toneladas e quilos. Conversão incompatível retorna nulo.

Decisão em três saídas, no campo decisao do resultado: aceita com
citação, recusa por falta de correspondência e recusa por ambiguidade,
quando dois documentos aceitos empatam em nota e cobertura sem termo
que desempate.

Pedido de dia da semana não é respondido só com ano: exige dia da
semana nomeado ou data completa no trecho, e o evento pedido precisa
estar no trecho, com equivalência controlada entre assinada, sancionada
e promulgada. Data completa de outro evento não responde nascimento.

Pergunta ambígua sem termo do título ganha sinônimo de conceito
controlado e auditável: planta com luz aponta fotossíntese, padrão do
tempo aponta clima, força que puxa aponta gravidade, unidade básica
aponta célula, e assim por diante, em lista fechada do projeto.
Termo-chave segue com variação controlada por radical.

## Desenvolvimento separado

Conjunto próprio em scripts/casos_desenvolvimento_estruturado_fontes.json,
com 36 casos diferentes dos 60. Fechou com acerto de 92,31 por cento,
recusa de 100 por cento e citação de 100 por cento. No caminho, o
desenvolvimento corrigiu rótulo próprio: dia da semana com data
completa do mesmo evento no trecho é aceite correto, pela regra
decidida.

## Medição em conjunto novo dos três tipos

Arquivo scripts/casos_fontes_dificeis_estruturado_20261225.json, com 60
perguntas novas rotuladas antes de rodar, sem ajuste depois. Comando:
node scripts/medir_fontes_dificeis_estruturado.mjs

Resultado geral: acerto de fonte no topo 1 de 90 por cento exatos, 36
de 40. Citação correta de 100 por cento, 58 citações. Recusa correta de
100 por cento, 20 de 20. Falsas recusas: 4. Latência mediana de 1,137
milissegundo e percentil 95 de 1,655 milissegundo.

A porta de acerto pede acima de 90, então 90 exatos ainda reprova por
um fio. Recusa, citação e latência passaram, com recusa perfeita nesta
rodada. Por tipo: ambígua teve acerto de 85 por cento, com 3 falsas
recusas. Número ou data ausente teve recusa de 100 por cento. Conversa
real teve acerto de 95 por cento.

No conjunto antigo de desenvolvimento, acerto caiu para 87,5 por cento
e recusa subiu para 100 por cento, efeito da recusa por ambiguidade e
do dado estruturado. Isso ficou registrado no teste, sem esconder.

## Leitura honesta

A recusa ficou forte e a citação segue perfeita, mas o acerto continua
em 90 exatos, abaixo da porta de acima de 90. Não está pronto para
ligar ao fluxo. O gargalo agora é falsa recusa em ambígua sem termo do
título e sem conceito na lista, como savana segunda maior e floresta da
bacia. Estes 60 casos agora estão vistos e não servem como medição
limpa de versão ajustada neles.
