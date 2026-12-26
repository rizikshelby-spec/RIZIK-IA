# BACH: número atômico como atributo provado

Frente separada de conhecimento com fontes, empilhada sobre o pull
request 385. Pilha em rascunho sem merge, sombra fora do site
publicado, sem resposta com fonte no fluxo, sem Kaggle, sem treino,
sem comando e sem frase pronta. Avaliação de 200 só no fim e casos
congelados fora. Sem ajustar nos 60 casos medidos.

## Mudança

Seis documentos ganharam trecho mais rico da mesma fonte já conferida
no manifesto: prata, cobre, alumínio, zinco, estanho e água, com
fonte, endereço, licença e atribuição mantidos. Conceito controlado
aponta líquido dos oceanos e mares para água, metal precioso branco
para prata e cabos elétricos para cobre.

Número atômico virou atributo provado: entidade é o título do
documento, atributo e valor precisam estar juntos no texto do
manifesto, com fronteira de palavra para 1 não casar com 13, e a
citação continua verificável. Número solto em outro contexto não
aceita. Pergunta de número atômico amplia candidatos para o documento
certo não ficar fora da lista. Travas mantidas, embedding só
ordenando candidatos e recusa por ambiguidade sem chute.

Desenvolvimento separado em
scripts/casos_desenvolvimento_numero_atomico_fontes.json, 14 casos,
sem usar os casos medidos. Fechou com acerto, recusa e citação de 100
por cento e percentil 95 de 18,033 milissegundos.

## Medição nova

Conjunto novo em scripts/casos_fontes_numero_atomico_20261225.json,
com 60 perguntas rotuladas antes de rodar: 20 literais, 20 paráfrases
variadas e 20 sem cobertura. Comando:
node scripts/medir_fontes_numero_atomico.mjs. Sem ajustar depois.

Resultado geral: acerto de fonte no topo 1 de 97,5 por cento, 39 de
40. Acerto no topo 5 de 97,5 por cento. Citação correta de 100 por
cento, 87 citações. Recusa correta de 95 por cento, 19 de 20. Falsas
recusas: 1. Latência mediana de 3,523 milissegundos e percentil 95 de
10,32 milissegundos.

Portas: acerto acima de 90 passou. Citação de 100 sem exceção passou.
Recusa acima de 90 passou. Latência dentro de 300 milissegundos
passou. Passou nas quatro portas neste conjunto, sem promessa geral.

Por categoria: literal com acerto de 100 por cento. Paráfrase com
acerto de 95 por cento. Sem cobertura com recusa de 95 por cento.
Os 60 casos agora estão vistos e não servem como medição limpa de
versão ajustada neles. Próximo passo para decisão do proprietário:
manter em rascunho e atualizar o roteiro de merge seguro da pilha
inteira, ou crescer o corpus em outra rodada.
