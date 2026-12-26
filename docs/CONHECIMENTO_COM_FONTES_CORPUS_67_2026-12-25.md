# BACH: corpus cresce para 67 documentos com trechos ricos

Frente separada de conhecimento com fontes, empilhada sobre o pull
request 379. Pilha em rascunho sem merge, sombra fora do site
publicado, sem resposta com fonte no fluxo, sem Kaggle, sem treino,
sem comando e sem frase pronta. Avaliação de 200 só no fim e casos
congelados fora. Sem ajustar nos 60 casos medidos.

## Rodada maior pelo manifesto solo

Corpus de 57 para 67 documentos, documento por documento com fonte,
endereço, licença e atribuição conferidos. Entraram 9 documentos da
Wikipédia em português sob CC BY-SA 4.0 com atribuição: Marte, oceano
Atlântico, rio São Francisco, Júpiter, coração, cérebro, anéis de
Saturno, pulmão e água. Entrou 1 ato oficial: Código Penal,
Decreto-Lei número 2.848, de 7 de dezembro de 1940. Trechos ricos,
com vocabulário de entidade e atributo. Nenhum documento recusado
pelo manifesto.

Conceito controlado ganhou os temas novos em lista fechada, com
desenvolvimento separado em
scripts/casos_desenvolvimento_corpus_67_fontes.json, 25 casos, sem
usar os 60 casos medidos. Fechou com acerto de 80 por cento, recusa
de 100 por cento, citação de 100 por cento e percentil 95 de 13,653
milissegundos. Travas mantidas, embedding só ordenando candidatos e
recusa por ambiguidade sem chute.

## Medição nova

Conjunto novo em scripts/casos_fontes_corpus_67_20261225.json, com 60
perguntas rotuladas antes de rodar: 20 literais, 20 paráfrases e 20
sem cobertura. Ressalva: as paráfrases repetem a mesma pergunta em
duas formas, o que enfraquece a variedade dessa categoria. Comando:
node scripts/medir_fontes_corpus_67.mjs. Sem ajustar depois.

Resultado geral: acerto de fonte no topo 1 de 90 por cento exatos, 36
de 40. Acerto no topo 5 de 95 por cento. Citação correta de 100 por
cento, 92 citações. Recusa correta de 100 por cento, 20 de 20. Falsas
recusas: 2. Latência mediana de 3,902 milissegundos e percentil 95 de
21,457 milissegundos.

Portas: acerto acima de 90 reprovou por um fio, porque 90 exatos não
é acima de 90. Citação de 100 sem exceção passou. Recusa acima de 90
passou com 100 por cento. Latência dentro de 300 milissegundos
passou. Não passou nas quatro portas.

Por categoria: literal com acerto de 100 por cento. Paráfrase com
acerto de 80 por cento. Sem cobertura com recusa de 100 por cento.

Erro relatado, nas duas formas da mesma pergunta: gigante gasoso que
lidera em massa recusado, esperado Júpiter.

Leitura honesta: corpus maior com tema novo volta a custar paráfrase,
e a latência subiu com o corpus, ainda muito abaixo da porta. Os 60
casos agora estão vistos e não servem como medição limpa de versão
ajustada neles. Próximo passo para decisão do proprietário: conceito
controlado e trechos ricos para gigante gasoso e temas vizinhos, com
desenvolvimento separado e medição nova, ou manter em rascunho e
preparar roteiro de merge seguro da pilha inteira para decisão, sem
fazer merge ainda.
