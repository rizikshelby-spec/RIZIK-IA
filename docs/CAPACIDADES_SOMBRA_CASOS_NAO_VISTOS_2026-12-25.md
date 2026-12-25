# BACH: sombra medida em casos novos não vistos, resultado

Frente separada. Sem Kaggle, sem treino de modelo, sem merge e sem alterar
as branches bach-escala-t4-6m-20261225 e bach-t4-corpus-multikaggle-20261225.
Pull request em rascunho, empilhado sobre a branch do estágio zero.
Sombra sem mudar resposta, sem comando e sem frase pronta.
A avaliação de 200 ficou fora da escolha. Casos congelados fora.

## Método

Os casos foram escritos e rotulados antes de rodar, no arquivo
scripts/casos_sombra_nao_vistos_20261225.json, com manifesto de origem e
licença de texto próprio do projeto. A impressão digital SHA-256 do
arquivo é 721f7a5ab08e15303d4419265222da850175df04db957b5bfd13addb8dbcf1f5.
O detector não foi ajustado depois do resultado. Estes casos agora estão
vistos e não podem voltar como medição limpa de uma versão ajustada neles.

Total de 174 casos. Positivos: 50, sendo 20 de conta, 20 de data e 10 de
regra, em linguagem natural variada. Negativos: 124 de conversa comum,
incluindo negativos difíceis com número, data, conta e regra em sentido
comum. Comando de medição:
node scripts/medir_sombra_casos_nao_vistos.mjs

## Resultado

Revocação total de 40 por cento, ou seja, 20 de 50 pedidos claros
detectados. Por tipo: conta 20 por cento, 4 de 20. Data 50 por cento,
10 de 20. Regra 60 por cento, 6 de 10.
Falso acionamento de 0 em 124, ou seja, 0 por cento.
Latência mediana de 0,020 milissegundo e percentil 95 de 0,370
milissegundo nesta máquina.

Contra as portas decididas: falso acionamento passou, porque 0 é menor que
2 por cento. Orçamento passou, porque 0,370 milissegundo é menor que 300
milissegundos. Revocação reprovou, porque 40 por cento é menor que os 90
por cento pedidos. Portanto o estágio zero não está aprovado para ligar ao
fluxo real com este detector.

## Exemplos de erro

Conta não detectada: meu salário é 3000 e o aluguel é 1200, sobra quanto.
Conta não detectada: qual é a metade de 86.
Conta não detectada: um desconto de 20 por cento num produto de 350 deixa
ele por quanto.
Conta não detectada: soma aí, 128 mais 256.
Data não detectada: daqui a quinze dias é que dia.
Data não detectada: que data vai ser daqui a dois meses.
Data não detectada: qual dia da semana foi ontem.
Data detectada com tipo errado: quantas semanas faltam para as férias em
15/07 foi lida como conta, por causa da barra da data.
Regra não detectada: o que vem depois, 1, 1, 2, 3, 5, 8.
Regra não detectada: a máquina transforma 4 em 13 e 5 em 16, o que ela
faz com 6.

Leitura: o detector atual é estreito. Ele acerta pedido com expressão
escrita e pergunta de data no formato esperado, e quase não aciona à toa.
Mas pedido claro em linguagem natural comum, com problema de palavras,
número por extenso composto, metade, dobro, desconto, prazo em semanas ou
sequência sem a palavra regra, passa direto. A medição anterior de 100 por
cento era otimista porque os casos nasceram junto do detector, como foi
avisado.

## Próximo passo sugerido, sem executar aqui

Ampliar o detector usando um conjunto de desenvolvimento separado, com
problema de palavras, operações nomeadas, datas por extenso e sequência
por contexto, mantendo o falso acionamento sob controle. Depois medir de
novo em outro conjunto novo, rotulado antes e nunca usado para ajuste.
Estes 174 casos podem virar desenvolvimento, mas não medição limpa.
Ligar ao fluxo real e estágio um continuam sem justificativa até a
revocação passar de 90 por cento em casos não vistos, com falso
acionamento até 2 por cento e latência dentro de 300 milissegundos.
