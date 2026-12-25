# BACH Etapa 1, rodada de escala: conversa medida

Data: 25 de dezembro de 2026. Texto simples, para leitor de tela.

## Dados licenciados, mais que dobrou

Wikipédia em português, CC BY-SA 4.0: 4.422 para 12.868 artigos aceitos.
GigaVerbo v3 SFT, Apache-2.0: 28.354 para 79.201 conversas aceitas.
Entraram rewriting, summarization e translation, todos sem raciocínio.
Instruct e system esgotaram nas fontes; os novos subconjuntos compensaram.
Diálogos originais PT-BR do PR 345: 500 pares, Apache-2.0 confirmada pelo proprietário Rizik, hash original conferido fc549856301fc1de6d72202108a6a8a286e62db2c5de30c81c729a8fd4458e24. Integrados ao manifesto solo e ao SFT.
Avaliação de 200 perguntas do PR 346: usada somente para medir, nunca para treinar. Hash conferido 379889f4aaecd41c2e816517e9e8b779307a275d2a0bb1899d40162b035035db.
Multi-turno de 300 do PR 346: mantido em quarentena. Conferência de naturalidade da versão refeita, hash 5ddc10b4ccb219d3e1782b156e2b1f49d67fd0de47288639cc34a8c6834d905b: 1.350 respostas do assistente com só 75 únicas, a mais repetida aparece 115 vezes. Padronizado demais; não entrou no treino.
Os 31 casos congelados não foram usados em nada.

## Treino

Modelo: 1.022.720 parâmetros, vocabulário 1.536, contexto 256.
Tokens de pré-treino: 22.652.832, contra 9.326.782 antes, 2,43 vezes. Tokens por parâmetro: 22,15.
Pré-treino: 3.000 passos. Perda de validação de 6,03 para 3,92. Antes era 6,15 para 4,22.
SFT: 27.184 exemplos utilizáveis de treino, 3.000 passos. Perda de validação de 4,98 para 3,59. Antes terminava em 3,81.
SFT extra nos 500 diálogos originais: 600 passos, perda de validação deles de 3,31 para 0,68. Isso é decorar conjunto pequeno, não prova de conversa boa.
Checkpoint retomável a cada 250 passos, com modelo, otimizador, passo e histórico, gravado de forma atômica. Foi usado de verdade: o serviço reiniciou no meio do SFT e o treino retomou do pré-treino salvo sem perder a etapa.

## Conversa medida, exemplos reais

Pergunta: Oi, tudo bem?
Resposta depois do SFT principal: Vamos algo extratamentamente, JanSe quiser, posso ajudar que você não está mesmo que eu ender um contexto de forma que você tenha o que você esquiser, posso te ajudar a que você já se quiser, posso ajudar a m
Depois dos diálogos originais: Fião em pequenos pequenos e próximos cótes.

Pergunta: Quanto é 17 mais 25?
Resposta depois do SFT principal: Claro! Apeso de Placar: 1. Turaco de Santé (2005). 2, 20) eram Lupos (50).
Depois dos diálogos originais: 108 + 1385 = 21.

Pergunta: Me explica o que é fotossíntese em uma frase.
Resposta depois do SFT principal: Poso aber.

Avaliação de 200 perguntas, pontuação simples por palavra esperada presente, sem repetição forte e sem caractere quebrado: 15 de 200 pontos. Sentimentos 5 de 20, saudação 3 de 20, capacidades 3 de 20, apresentação 2 de 20, estudo 1 de 20, receita 1 de 20, Brasil, ciência, dia a dia e matemática 0 de 20.

## Veredito honesto

A conversa ainda não está normal. Não aprovado.
Melhorou a perda e a forma de português em trechos, mas o modelo inventa palavras, perde o sentido e não responde ao que foi perguntado.
O gargalo agora é tamanho de modelo e vocabulário: 1 milhão de parâmetros e vocabulário de 1.536 são pequenos demais para conversa normal em português. Dados já passaram de 20 tokens por parâmetro; falta capacidade.
Estimativa: conversa simples e coerente pede modelo de dezenas a centenas de milhões de parâmetros, vocabulário maior, contexto maior e bilhões de tokens licenciados, com GPU. Nesta VM de CPU, treinar isso levaria semanas a meses. O caminho executável aqui é continuar o pipeline retomável em rodadas, crescer vocabulário e largura aos poucos e medir sempre. Fora da VM, uma GPU modesta acelera de 20 a 100 vezes.
Próximo passo executável: rodada com vocabulário maior e modelo mais largo usando o mesmo pipeline e checkpoint, ou treino em GPU externa com os manifestos já prontos.
