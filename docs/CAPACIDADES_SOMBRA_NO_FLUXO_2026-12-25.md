# BACH: sombra ligada ao fluxo real, só registrando

Frente separada. Sem Kaggle, sem treino de modelo, sem merge e sem alterar
as branches bach-escala-t4-6m-20261225 e bach-t4-corpus-multikaggle-20261225.
Pull request em rascunho, empilhado sobre a branch do detector ampliado.
Sem comando, sem frase pronta e sem estágio um. A avaliação de 200 ficou
fora da escolha. Casos congelados fora.

## O que foi ligado

Arquivo novo bach_sombra_fluxo.js, carregado no index.html como módulo
opcional, no mesmo padrão da ponte de capacidades. O diff no arquivo
compartilhado é mínimo: um nome na lista de módulos, uma linha de carga
opcional, duas linhas de exposição com reserva vazia e uma chamada
protegida no roteador, antes do solucionador determinístico. O resultado
da chamada é ignorado. A resposta da BACH não passa pela sombra.
Se o módulo falhar ao carregar, a reserva vazia entra e o site segue
normal. Se registrar falhar, o erro é contido e o fluxo segue normal.

Cada mensagem do fluxo real gera um registro local com horário, se teria
acionado, tipo principal, tipos detectados, sinais genéricos do detector,
latência em milissegundos, se ficou dentro do orçamento de 300
milissegundos e tamanho da mensagem. Não guarda o texto da mensagem, não
guarda valor calculado e não guarda dado pessoal desnecessário. Os
registros ficam no armazenamento local do navegador, na chave
bach_sombra_registros_v1, limitados aos 500 mais recentes.

## Como desligar, religar, apagar e exportar

No console do navegador, na página da BACH:
BACHSombraFluxo.desligar() desliga o registro e grava a chave
bach_sombra_desligada_v1 com valor 1. Desligada, a sombra não registra
nada e o site segue igual.
BACHSombraFluxo.ligar() religa.
BACHSombraFluxo.limpar() apaga os registros guardados.
BACHSombraFluxo.resumo() mostra total, acionamentos, contagem por tipo e
latências mediana e percentil 95.
BACHSombraFluxo.exportar() devolve o JSON dos registros para rotular
depois. Como o registro não tem texto, a rotulação casa ordem e horário
com a conversa que a pessoa teve.

## Testes

Comando: node scripts/testar_bach_sombra_fluxo.mjs
O teste confere registro de conta e de data com tipo e latência, conversa
comum sem acionamento, ausência do texto da mensagem no armazenamento,
mensagem vazia sem registro, resumo e exportação, limite de registros,
desligar e religar, limpar, armazenamento quebrado sem lançar erro,
auditoria da regra só BACH e presença da carga opcional e da chamada
protegida no index.html. A validação estática do repositório também roda.
A medição do detector no conjunto novo não visto continua a mesma do
pull request anterior, porque o detector não mudou aqui.

## Como medir em conversa real rotulada depois

Primeiro, usar a BACH normalmente por um período combinado, por exemplo
uma semana ou até juntar pelo menos 200 mensagens registradas, o que vier
depois. Não ajustar o detector durante esse período.
Segundo, exportar os registros com BACHSombraFluxo.exportar() e rotular
cada um depois, casando ordem e horário com a conversa: pedido claro de
conta, data ou regra, ou conversa comum. Rotular sem olhar se acionou,
para não enviesar. Se der, outra pessoa rotula, ou a mesma pessoa rotula
em dia diferente.
Terceiro, calcular revocação nos pedidos claros, falso acionamento na
conversa comum e latência percentil 95, e comparar com as portas:
revocação acima de 90 por cento, falso acionamento até 2 por cento e
latência dentro de 300 milissegundos.
Quarto, só decidir estágio um se as portas passarem também nessa conversa
real. Se reprovar, os erros viram desenvolvimento e uma nova medição
limpa precisa de período novo, sem ajustar no mesmo material medido.
A avaliação de 200 continua fora dessa escolha, medindo só no fim, e
casos congelados continuam fora.
