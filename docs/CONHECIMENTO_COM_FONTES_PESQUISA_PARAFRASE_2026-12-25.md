# BACH: pesquisa de paráfrase em busca local com fonte

Frente separada de conhecimento com fontes, empilhada sobre o pull
request 376. Pilha em rascunho sem merge, sombra fora do site
publicado, sem resposta com fonte no fluxo, sem Kaggle, sem treino,
sem comando e sem frase pronta. Avaliação de 200 só no fim e casos
congelados fora. Sem ajustar nos 60 casos medidos.

## Fontes pesquisadas

Expansão de consulta e deriva: Build with AI Today, Query Expansion,
https://buildwithaitoday.com/track/rag-knowledge/learn/rag-query_expansion
e Context Augmented LLM, Query expansion and how it drifts,
https://context-augmented-llm.com/blogs/query-expansion-and-how-it-drifts/
Expansão aumenta revocação em busca lexical curta e arrisca precisão;
sinônimo de lista curada é preciso e auditável; tesauro geral expande
para sentidos que o corpus não usa; termo expandido deve pesar menos
que termo original.

Radical do português: página do RSLP na UFRGS,
https://www.inf.ufrgs.br/~viviane/rslp/ e estudo CLEF de Orengo sobre
radicalização em português. RSLP é removedor de sufixos por regras,
sem dicionário, feito para revocação. O estudo mostra que a
estratégia mais segura foi a leve, reduzindo só plural; radicalização
pesada teve maior ganho e também maior queda por consulta.

Busca híbrida e reordenação: Hybrid Search in Practice,
https://firkaizentech.com/hybrid-search-bm25-vector-search-practice/
e Hybrid Search and Reranking, https://katkat.com/resources/ai-hybrid-search
BM25 acerta termo exato e nome; vetor acerta significado e paráfrase;
fusão por posição recíproca, RRF com constante 60, junta listas sem
calibrar escalas; reordenação lê pergunta e candidato juntos e ganha
precisão no topo, ao custo de modelo.

Retroalimentação pseudo-relevante: Query Expansion and
Pseudo-Relevance Feedback,
https://praveentn.live/learn/concepts/query-expansion-and-pseudo-relevance-feedback
RM3 e Rocchio assumem que os primeiros resultados são relevantes;
quando a primeira busca erra, a expansão colhe termo do tema errado e
amplifica o erro, a deriva da consulta. Mitigação é peso alto no
original, poucos termos e aplicar só com primeira busca confiante.

## O que serve para corpus pequeno em português sem modelo de terceiros

Serve expansão por sinônimo controlado de domínio, em lista fechada e
auditável, com termo original dominante e expansão pesando menos.
Serve radical leve do português, plural e forma, sem radicalização
pesada. Serve busca híbrida BM25 com vetor local próprio e fusão por
posição, que a BACH já tem. Serve reordenação de candidatos por
sinais auditáveis próprios: conceito estrutural, título, cobertura e
nota. Serve aceitação por conceito estrutural quando entidade e
atributo estão provados no trecho, com travas de dado e autoria antes,
para não derrubar recusa nem citação.

Não serve retroalimentação pseudo-relevante RM3 neste corpus pequeno,
porque a primeira busca fraca em paráfrase é justamente o caso em que
a deriva amplifica o erro. Não serve expansão por modelo de linguagem
de terceiros, nem reordenador cross-encoder de terceiros, pela regra
só BACH. Não serve tesauro geral, pela polissemia. Não serve
radicalização pesada completa, pelo risco de juntar palavra diferente
e derrubar precisão e recusa.

## O que foi implementado, só o que a pesquisa sustenta

Sinônimos controlados de verbo e objeto, como supera, embaralha,
balança, diante, patrão, vale, mora, possui, margeia, esbranquiça,
gaúchas, vence e lança. Conceitos estruturais de verbo com objeto,
como cume que supera em altura, tremor que balança o solo, Lua diante
do Sol, embaralha mensagem, empregado e patrão, norma que protege a
mulher e norma do ensino. Expansão com peso menor: a busca expandida
repete a consulta original, que fica dominante, e a expansão entra
uma vez. Aceitação por conceito estrutural: conceito controlado
aponta o título e a entidade está provada no trecho, com travas de
dado e autoria já passadas. Embedding só ordena candidatos; aceitação
é provada por entidade, atributo, dado e citação.

Desenvolvimento separado em
scripts/casos_desenvolvimento_pesquisa_parafrase_fontes.json, com 50
casos separando aceita, recusa e ambíguo, sem usar os 60 casos
medidos. Fechou com acerto de 93,33 por cento, recusa de 100 por
cento, citação de 100 por cento e latência percentil 95 de 4,774
milissegundos.

## Medição nova

Conjunto novo em scripts/casos_fontes_pesquisa_parafrase_20261225.json,
com 60 perguntas rotuladas antes de rodar: 20 literais, 20 paráfrases
e 20 sem cobertura. Comando:
node scripts/medir_fontes_pesquisa_parafrase.mjs. Sem ajustar depois.

Resultado geral: acerto de fonte no topo 1 de 82,5 por cento, 33 de
40. Acerto no topo 5 de 85 por cento. Citação correta de 100 por
cento, 57 citações. Recusa correta de 100 por cento, 20 de 20. Falsas
recusas: 5. Latência mediana de 2,058 milissegundos e percentil 95 de
2,827 milissegundos.

Portas: acerto acima de 90 reprovou. Citação de 100 sem exceção
passou. Recusa acima de 90 passou com 100 por cento. Latência dentro
de 300 milissegundos passou. Não passou nas quatro portas.

Por categoria: literal com acerto de 100 por cento. Paráfrase com
acerto de 65 por cento. Sem cobertura com recusa de 100 por cento.

Erros relatados, todos de paráfrase com verbo novo: cume que ganha em
altura recusado; tremor que estremece o solo recusado; fenômeno que
tapa a luz do Sol aceito com Lua; técnica que codifica mensagem
recusada; norma da relação de emprego recusada; norma que ampara
mulher recusada.

Leitura honesta: a pesquisa sustentou não derrubar recusa nem
citação, e elas seguraram em 100 por cento. Mas sinônimo controlado
continua atrás do verbo novo que a pessoa usa; cada rodada cobre o
verbo da rodada anterior e a medição nova traz outro. Os 60 casos
agora estão vistos e não servem como medição limpa de versão ajustada
neles. Próximo passo para decisão do proprietário: aceitar que
paráfrase lexical tem teto neste desenho e decidir entre crescer
corpus com trechos mais ricos, que dão mais vocabulário ao documento,
ou mudar a aceitação para estrutura de entidade e atributo sem verbo
específico, sempre com desenvolvimento separado e medição nova.
