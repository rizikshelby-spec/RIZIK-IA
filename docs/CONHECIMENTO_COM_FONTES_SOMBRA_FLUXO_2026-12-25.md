# BACH: fontes em sombra no fluxo, só registrando

Frente separada de conhecimento com fontes, empilhada sobre o pull
request 371. Sem merge, sem Kaggle, sem treino, sem comando e sem frase
pronta. Avaliação de 200 só no fim e casos congelados fora.

## Medição que liberou a sombra

Conjunto novo dos três tipos difíceis em
scripts/casos_fontes_dificeis_coerente_20261225.json, com 60 perguntas
rotuladas antes de rodar e coerentes com a regra de data completa do
mesmo evento, sem ajustar código nesses casos. Comando:
node scripts/medir_fontes_dificeis_coerente.mjs

Resultado: acerto de fonte no topo 1 de 100 por cento, 40 de 40.
Citação correta de 100 por cento, 65 citações. Recusa correta de 95 por
cento, 19 de 20. Falsas recusas: zero. Latência mediana de 1,322
milissegundo e percentil 95 de 2,04 milissegundos. As quatro portas
passaram: acerto acima de 90, citação de 100 sem exceção, recusa acima
de 90 e percentil 95 dentro de 300 milissegundos. O único erro foi
aceitar quantos escravizados havia no Brasil com documento vizinho.

Ressalva honesta: corpus de 37 documentos e perguntas escritas pela
mesma frente, ainda que rotuladas antes e sem ajuste depois. Passar nas
portas libera sombra registrando, não resposta com fonte no fluxo.

## Ligação em sombra

Módulo novo bach_fontes_sombra_fluxo.js, carregado de forma opcional no
index.html com diff mínimo e aditivo. Se falhar, o site segue normal.
No roteador, a chamada é protegida e o resultado é ignorado: não muda
resposta da BACH, sem comando e sem frase pronta.

Registro local sem texto da mensagem: horário, decisão entre aceita com
citação, recusa por falta de correspondência e recusa por ambiguidade,
se encontrou, identificador da fonte, total de evidências, latência e
tamanho da mensagem. Até 500 registros. O corpus do manifesto é
carregado de forma opcional; falha de leitura não derruba o site.

Como desligar e medir depois, no console da página da BACH:
BACHFontesSombra.desligar() desliga neste navegador,
BACHFontesSombra.ligar() religa, BACHFontesSombra.resumo() mostra o
resumo, BACHFontesSombra.exportar() exporta os registros para rotular
depois por ordem e horário, sem olhar a decisão antes de rotular, e
BACHFontesSombra.limpar() apaga os registros.

Protocolo: usar normalmente por período combinado, sem ajustar código
no período, exportar e rotular depois, calcular acerto, recusa e
latência contra as mesmas portas. Só decidir resposta com fonte no
fluxo se a conversa real também passar. Em rascunho sem merge, a sombra
não registra no site publicado até o proprietário decidir mesclar a
pilha.
