# BACH: corpus de fontes em rodada maior, 57 documentos

Frente separada de conhecimento com fontes, empilhada sobre o pull
request 372. Pilha 363 a 372 mantida em rascunho sem merge, sombra não
ligada no site publicado, sem resposta com fonte no fluxo, sem Kaggle,
sem treino, sem comando e sem frase pronta. Avaliação de 200 só no fim
e casos congelados fora.

## Rodada maior do corpus

Corpus cresceu pelo manifesto solo de 37 para 57 documentos, documento
por documento com fonte, endereço, licença e atribuição conferidos.
Entraram 16 documentos da Wikipédia em português sob CC BY-SA 4.0 com
atribuição: oceano Pacífico, monte Everest, rio Nilo, deserto do
Saara, vírus, bactéria, terremoto, vulcão, eclipse, Mata Atlântica,
caatinga, pampa, teoria da relatividade, criptografia, robótica e
antibiótico. Entraram 4 atos oficiais: Consolidação das Leis do
Trabalho, Lei Maria da Penha, Código Civil e Lei de Diretrizes e Bases
da Educação. Nenhum documento novo foi recusado pelo manifesto.
Nenhum limiar, sinônimo ou conceito foi ajustado nesta rodada.

## Medição limpa nova

Conjunto novo em scripts/casos_fontes_corpus_57_20261225.json, com 60
perguntas rotuladas antes de rodar: 20 literais dos documentos novos,
20 paráfrases e 20 sem cobertura. Comando:
node scripts/medir_fontes_corpus_57.mjs. Sem ajustar nos casos
medidos depois do resultado.

Resultado geral: acerto de fonte no topo 1 de 67,5 por cento, 27 de
40. Acerto no topo 5 de 85 por cento. Citação correta de 100 por
cento, 80 citações. Recusa correta de 90 por cento exatos, 18 de 20.
Falsas recusas: 4. Latência mediana de 2,227 milissegundos e
percentil 95 de 3,693 milissegundos.

Portas: acerto acima de 90 reprovou. Citação de 100 sem exceção
passou. Recusa acima de 90 reprovou, porque 90 exatos não é acima de
90. Latência dentro de 300 milissegundos passou. Não passou nas
quatro portas com o corpus maior.

Por categoria: literal com acerto de 95 por cento. Paráfrase com
acerto de 40 por cento, ponto fraco claro nos temas novos. Sem
cobertura com recusa de 90 por cento exatos.

Erros relatados pela medição: rio Nilo literal recusado; montanha mais
alta aceita com documento Terra; agente infeccioso aceito com célula;
microrganismo procarionte recusado; bioma de campos do sul gaúcho
recusado; técnica de texto cifrado recusada; rio mais longo da Europa
aceito com rio Amazonas; língua oficial do Canadá aceita com português
brasileiro.

Leitura honesta: crescer o corpus sem ampliar conceito controlado para
os temas novos derrubou a paráfrase, porque vizinhos novos disputam e
o conceito controlado atual não cobre os temas que entraram. Citação
continua provada: quando emite, bate com o manifesto. Os 60 casos
agora estão vistos e não servem como medição limpa de versão ajustada
neles.

No conjunto antigo de desenvolvimento, com 57 documentos: acerto de
93,75 por cento, citação de 100 por cento, recusa de 91,67 por cento.
A pergunta do maior oceano, antes sem cobertura, agora tem documento
próprio e é aceita corretamente, embora o rótulo antigo esperasse
recusa. A capital federal do Brasil virou falsa recusa nesse conjunto.

Próximo passo para decisão do proprietário: ampliar conceito
controlado e desempate para os temas novos com desenvolvimento
separado, sem ajustar nestes 60 casos, e medir de novo em conjunto
novo. Manter a pilha em rascunho sem merge e a sombra fora do site
publicado até nova decisão.
