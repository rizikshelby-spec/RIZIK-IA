# BACH: conceito controlado e trechos ricos para temas novos e vizinhos

Frente separada de conhecimento com fontes, empilhada sobre o pull
request 382. Pilha em rascunho sem merge, sombra fora do site
publicado, sem resposta com fonte no fluxo, sem Kaggle, sem treino,
sem comando e sem frase pronta. Avaliação de 200 só no fim e casos
congelados fora. Sem ajustar nos 60 casos medidos.

## Trechos ricos e conceito

Oito documentos ganharam trecho mais rico da mesma fonte já conferida
no manifesto, com fonte, endereço, licença e atribuição mantidos:
oceano Índico, osso, sangue, oxigênio, carbono, ferro, ouro e
Júpiter. Conceito controlado em lista fechada passou a apontar oceano
da Índia e terceiro oceano para oceano Índico, fêmur e estribo para
osso, fluido vermelho e hemoglobina para sangue, gás comburente para
oxigênio, carvão e compostos orgânicos para carbono, metal magnético
e que enferruja para ferro, metal amarelo e joia para ouro, e domina
em massa e mancha vermelha para Júpiter. Travas mantidas, embedding só
ordenando candidatos e recusa por ambiguidade sem chute.

Desenvolvimento separado em
scripts/casos_desenvolvimento_temas_novos74_fontes.json, 19 casos, sem
usar os 60 casos medidos. Fechou com acerto de 90,91 por cento, recusa
de 87,5 por cento, citação de 100 por cento e percentil 95 de 25,597
milissegundos.

## Medição nova

Conjunto novo em scripts/casos_fontes_temas_novos74_20261225.json, com
60 perguntas rotuladas antes de rodar: 20 literais, 20 paráfrases
variadas e 20 sem cobertura. Comando:
node scripts/medir_fontes_temas_novos74.mjs. Sem ajustar depois.

Resultado geral: acerto de fonte no topo 1 de 90 por cento exatos, 36
de 40. Acerto no topo 5 de 90 por cento. Citação correta de 100 por
cento, 105 citações. Recusa correta de 95 por cento, 19 de 20. Falsas
recusas: 3. Latência mediana de 3,492 milissegundos e percentil 95 de
12,534 milissegundos.

Portas: acerto acima de 90 reprovou por um fio, porque 90 exatos não
passa. Citação de 100 sem exceção passou. Recusa acima de 90 passou.
Latência dentro de 300 milissegundos passou. Não passou nas quatro
portas.

Por categoria: literal com acerto de 100 por cento. Paráfrase com
acerto de 80 por cento. Sem cobertura com recusa de 95 por cento.

Leitura honesta: melhorou de 85 para 90 por cento, mas ainda não
passa. Os 60 casos agora estão vistos e não servem como medição limpa
de versão ajustada neles. Próximo passo para decisão do proprietário:
trechos ricos e conceito para os vizinhos restantes, com
desenvolvimento separado e medição nova, ou manter em rascunho.
