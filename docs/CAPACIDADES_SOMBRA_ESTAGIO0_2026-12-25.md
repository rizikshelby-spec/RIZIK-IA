# BACH: estágio zero em sombra, resultado medido

Frente separada. Sem Kaggle, sem treino de modelo, sem merge e sem alterar
as branches bach-escala-t4-6m-20261225 e bach-t4-corpus-multikaggle-20261225.
Pull request em rascunho.

## O que foi implementado

Arquivo novo bach_evidencia_sombra.js. Ele não muda a resposta da BACH.
Ele não usa comando. Ele não produz frase pronta. Ele só detecta sinal
claro de conta, data ou regra durante o raciocínio, calcula a evidência em
formato estruturado e registra o que teria feito. A evidência traz tipo,
entradas, valor calculado ou data calculada e os sinais do detector.
Não traz texto para exibir.

Também há registro local limitado que guarda só tipo, acionamento e
latência. Ele não guarda a conversa.

Este estágio ainda não está ligado ao chat. Ligar ao fluxo é passo seguinte
e separado, porque aqui a ordem foi medir em sombra sem mudar resposta.

## Portas decididas pelo proprietário

Falso acionamento em conversa comum de no máximo 2 por cento.
Revocação mínima de 90 por cento em pedidos claros de conta, data ou regra.
Orçamento de até 300 milissegundos extras antes de gerar.

## Medição feita

Comando: node scripts/testar_bach_evidencia_sombra.mjs

Casos rotulados de desenvolvimento: 166 no total. Positivos: 56, sendo
23 de conta, 22 de data e 11 de regra, incluindo paráfrases e número por
extenso. Negativos: 110 de conversa comum, incluindo negativos difíceis
como prova amanhã, conta de luz, regra da casa e placar de jogo.
Não é a avaliação de 200. Casos congelados não entraram.

Resultado nesta máquina: revocação de 100 por cento no total e em cada
tipo. Falso acionamento de 0 em 110, ou seja, 0 por cento. Latência
mediana de 0,011 milissegundo e percentil 95 de 0,376 milissegundo.
As três portas passaram neste conjunto.

Leitura honesta: os casos foram escritos para desenvolvimento, junto do
detector. Cem por cento aqui não prova o mesmo desempenho em conversa real
nova. A próxima medição que vale é rodar a sombra em mensagens reais
rotuladas depois, sem ajustar o detector nesses mesmos casos, e só então
decidir o estágio um. A avaliação de 200 continua só medindo no fim, sem
treinar e sem escolher configuração.

## O que o teste também confere

A análise em sombra declara que não alterou a resposta. Ela não tem campo
de texto nem de resposta. Conta de exemplo devolve valor 42 como número.
Data de exemplo devolve 2027-01-04 e prazo de 10 dias a partir da
referência fixa do teste. Regra de exemplo é sintetizada e confere todos
os exemplos. Conversa comum de exemplo não aciona. A auditoria da regra
só BACH roda sobre o módulo novo.

## Próximo passo

Decisão do proprietário: ligar a sombra ao fluxo real só registrando, sem
mudar resposta, para medir em conversa de verdade; ou antes ampliar o
conjunto rotulado com casos novos que o detector ainda não viu. Sem essa
medição nova, o estágio um não se justifica.
