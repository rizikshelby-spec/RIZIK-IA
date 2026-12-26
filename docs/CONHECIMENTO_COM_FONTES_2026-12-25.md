# BACH: conhecimento com fontes, desenho mínimo e resultado medido

Frente separada. Sem Kaggle, sem treino de modelo, sem merge, sem tocar
nas branches da escala e sem tocar na pilha de sombra 358 a 362.
Pull request em rascunho, com base na main. Sem comando e sem frase
pronta como resposta. A avaliação de 200 só mede no fim. Casos congelados
fora de treino, de busca e de exemplos.

## Desenho mínimo

Primeiro, o manifesto manda. Só entra documento com identificador, título,
texto, fonte, endereço https, licença permitida e atribuição. As licenças
permitidas são duas: CC BY-SA 4.0 para a Wikipédia em português, com
atribuição, e ato oficial para leis e Constituição. Documento fora disso
é recusado na entrada, fica listado com o motivo e nunca aparece em
resultado nem em citação.

Segundo, a busca é local e reaproveita a busca híbrida que a BACH já tem:
BM25 para termo exato, vetor local para variação de forma e fusão RRF,
com explicação auditável de cada nota. Nenhuma outra IA e nenhuma chamada
de rede.

Terceiro, a saída é evidência estruturada, não resposta. Cada evidência
traz trecho, título, fonte, endereço, licença, atribuição, nota e
explicação. A citação sai separada e completa, para o gerador próprio da
BACH responder com as palavras dele citando a fonte. Este módulo não
produz frase pronta.

Quarto, a recusa é honesta e estruturada. Se nenhum documento passa do
limiar de cobertura e de nota, o retorno diz que não encontrou evidência
suficiente no manifesto, com listas vazias. Nunca inventa fonte, nunca
inventa trecho e nunca inventa endereço.

Quinto, citação correta é verificável. A função de verificação confere se
identificador, endereço, licença, atribuição e fonte batem exatamente com
o manifesto. Citação adulterada reprova.

## Corpus semente

Arquivo data/fontes_semente_20261225.json, com manifesto e oito
documentos: seis da Wikipédia em português sob CC BY-SA 4.0 com
atribuição, sobre fotossíntese, Santos Dumont, Amazônia, ciclo da água,
Brasília e Terra, e dois atos oficiais, o artigo 5º da Constituição e a
Lei de Acesso à Informação. Trechos curtos conferidos nas fontes em 25 de
dezembro de 2026. É semente para medir o mecanismo, não é o conhecimento
final da BACH. Crescer o corpus é trabalho de manifesto: cada documento
novo entra com fonte, endereço, licença e atribuição conferidos.

## Testes medíveis e resultado

Comando: node scripts/testar_bach_fontes_evidencia.mjs

Casos rotulados de desenvolvimento: 28 no total, sendo 16 perguntas com
fonte esperada no corpus semente e 12 perguntas que o manifesto não cobre
e devem ser recusadas. Não é a avaliação de 200 e não há caso congelado.

Resultado nesta máquina: acerto de fonte no topo 1 de 100 por cento, 16
de 16. Acerto de fonte no topo 5 de 100 por cento. Citação correta de
100 por cento, 20 citações emitidas e todas batendo com o manifesto.
Recusa correta de 91,67 por cento, 11 de 12. Falsas recusas: zero.
Latência mediana de 0,296 milissegundo e percentil 95 de 0,649
milissegundo.

O erro restante é instrutivo: qual é o maior oceano do planeta foi aceito
com evidência do documento Terra, por cobertura parcial de palavras, em
vez de recusar. Ou seja, o limiar atual ainda deixa passar pergunta
vizinha sem resposta no trecho. Ajustar limiar é decisão de medição com
conjunto maior, não chute: subir o limiar melhora a recusa e pode piorar
o acerto em paráfrase.

Leitura honesta: o corpus semente é pequeno e os casos nasceram junto
dele, então 100 por cento de acerto aqui não promete o mesmo em corpus
grande. O que está provado é o mecanismo: manifesto que recusa fonte sem
licença, evidência com citação verificável, recusa sem inventar e custo
baixo. A próxima medição que vale é corpus maior do manifesto solo, com
perguntas novas rotuladas antes de rodar, separando pergunta literal de
paráfrase e pergunta sem cobertura.

## Portas propostas para decisão do proprietário

Acerto de fonte no topo 1 acima de 90 por cento em perguntas novas com
cobertura. Citação correta de 100 por cento, sem exceção, porque citação
errada é fonte inventada na prática. Recusa correta acima de 90 por cento
em perguntas sem cobertura, com falsa recusa medida à parte. Latência
percentil 95 dentro de 300 milissegundos no aparelho. Só ligar ao fluxo
depois dessas portas em conjunto não visto, e mesmo assim a resposta
continua sendo gerada pela BACH com a evidência citada, nunca frase
pronta deste módulo.
