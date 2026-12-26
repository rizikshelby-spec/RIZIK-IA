# BACH: ataque aos dois gargalos em fontes

Frente separada de conhecimento com fontes, empilhada sobre o pull
request 367. Sem ligar ao fluxo, sem Kaggle, sem treino, sem merge, sem
comando e sem frase pronta. Avaliação de 200 só no fim e casos
congelados fora. Sem ajustar nos 60 casos medidos antes.

## Desenvolvimento separado

Conjunto próprio em scripts/casos_desenvolvimento_dificeis_fontes.json,
com 32 casos diferentes dos 60: número ou data ausente, número ou data
presente no trecho, conversa real e ambígua. Foi nele que as regras
foram calibradas, fechando com acerto de 90 por cento, recusa de 100
por cento e citação de 100 por cento.

Primeiro gargalo, tema não é resposta: quando a pergunta pede número ou
data, a evidência só é aceita se o trecho traz dígito ou número por
extenso e a cobertura da pergunta é alta. Na primeira versão, dígito
solto no trecho ainda aceitava pergunta sem o dado pedido; a exigência
de cobertura alta junto do dado corrigiu isso no desenvolvimento.

Segundo gargalo, conversa real: normalização própria de abreviação do
português informal, como oq, q, pra, pc e hj, remoção de contexto que
dilui a cobertura, remoção da cláusula de contraste com negação que
nomeia o vizinho errado, e termo-chave do título como sinal forte de
aceite.

## Medição em conjunto novo dos três tipos

Arquivo scripts/casos_fontes_dificeis_novos_20261225.json, com 60
perguntas novas rotuladas antes de rodar, sem ajuste depois: 20
ambíguas, 20 de número ou data ausente e 20 de conversa real. Comando:
node scripts/medir_fontes_dificeis_novos.mjs

Resultado geral: acerto de fonte no topo 1 de 87,5 por cento, 35 de
40. Citação correta de 100 por cento, 55 citações. Recusa correta de 85
por cento, 17 de 20. Falsas recusas: 3. Latência mediana de 1,024
milissegundo e percentil 95 de 1,462 milissegundo.

Comparando com a medição anterior dos três tipos, acerto subiu de 65
para 87,5 por cento e recusa subiu de 60 para 85 por cento. Mesmo
assim, as duas portas de 90 por cento ainda reprovaram, agora por
pouco. Citação e latência passaram.

Por tipo: ambígua teve acerto de 90 por cento, com 2 falsas recusas.
Número ou data ausente teve recusa de 85 por cento, com 3 aceites
indevidos em que o trecho trazia dígito de outro dado, como área da
floresta e quilômetros de outro rio. Conversa real teve acerto de 85
por cento, com 1 falsa recusa.

## Leitura honesta

Melhorou muito, mas ainda não passa nas portas e não está pronto para
ligar ao fluxo. O próximo passo técnico é conferir o dado pedido com o
dado do trecho por unidade e entidade, não só presença de dígito, e
tratar termo-chave com variação de forma, como reciclar e reciclagem,
com desenvolvimento separado e medição nova. Estes 60 casos agora estão
vistos e não servem como medição limpa de versão ajustada neles.
