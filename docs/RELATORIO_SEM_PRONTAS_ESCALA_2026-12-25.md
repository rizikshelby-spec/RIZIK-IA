# Relatório: sem mensagens prontas, modelo maior e medição 200

## Mensagens prontas removidas (PR 347, rascunho, sem merge)

- `conversa.js`: repertório pronto de conversa removido. Saudação,
  tristeza, identidade e demais conversa comum retornam `null` e seguem
  o caminho generativo próprio da BACH. Ficaram só proteções de
  segurança: crise/autolesão, dados pessoais de terceiros e emergência
  veterinária.
- `index.html`: atalho de saudação com texto pronto e frase pronta de
  identidade removidos.
- Teste local dos módulos novos: saudação retorna `null`, tristeza
  retorna `null`, crise retorna a proteção, conta 17 mais 25 retorna 42
  calculado, 20% de 50 retorna 10 calculado.
- Limitação registrada: o site completo clonado não foi executado nesta
  frente por trava de segurança do ambiente sobre o conteúdo clonado;
  a conferência foi por leitura do fluxo e teste dos módulos novos.
  Testes do site/chat do PR 348 devem ser aproveitados na junção.

## Coordenação com outras frentes

- PR 348 (ChatGPT): conversa natural sem comandos, 9 arquivos, sobrepõe
  `index.html` e `bach_capacidades.js`. Aproveitar: medição de conversa
  natural, testes de proteção de roteamento e do site. Não sobrescrever.
- PR 349 (ChatGPT): 2.000 pares em quarentena, reprovado pelo próprio
  autor por aberturas/frases repetidas e gramática quebrada; hashes
  divergentes informados (a115d3d7... e depois e77af6bf...). Não usado
  em treino. Guia de qualidade pode ser aproveitado com registro.

## Modelo maior treinado nesta VM

- Anterior: cerca de 1,02 milhão de parâmetros, contexto 256,
  vocabulário 1.536, perda de conversa 3,59, avaliação 200 com 15/200
  na medição anterior.
- Novo: 3.038.208 parâmetros, largura 192, 6 camadas, contexto 384,
  mesmo vocabulário 1.536 (treinar tokenizador maior estourou o tempo
  nesta VM e foi interrompido, registrado sem esconder).
- Dados licenciados já manifestados: Wikipédia PT CC BY-SA 4.0 e
  GigaVerbo SFT Apache-2.0 mais 500 diálogos Apache-2.0. Avaliação 200
  só para medir. Casos congelados fora de tudo. PR 349 fora do treino.
- Pré-treino 500 passos: perda de validação 4,74. SFT 500 passos:
  perda de validação de 5,59 para 4,68.
- Veredito honesto: o modelo maior, com poucos passos nesta CPU, ficou
  pior que o anterior mais treinado. Aumentar tamanho sem computação
  proporcional não melhora; piora.

## Avaliação 200 e decodificação (mesma pontuação simples)

- Modelo anterior, guloso com penalidade de repetição: 13/200.
- Modelo anterior, temperatura 0,7 com penalidade: 22/200.
- Modelo maior, guloso: 0/200.
- Modelo maior, temperatura 0,7: 8/200.
- Exemplo real anterior: pergunta de saudação, resposta começa
  "Vamos por partes" e perde o sentido. Exemplo real maior: repetição
  de aspas e asteriscos. Nenhum dos dois conversa normalmente ainda.
- Decodificação melhor medida: temperatura 0,7 com penalidade de
  repetição, não guloso puro, neste modelo pequeno.

## O que falta para conversar de verdade

- Computação: GPU modesta acelera dezenas de vezes; nesta CPU, treinar
  modelo de dezenas de milhões de parâmetros com bilhões de tokens
  levaria semanas a meses.
- Dados SFT curtos, naturais e variados, com licença clara e auditoria
  de repetição antes de entrar (o PR 349 mostra o risco).
- Vocabulário maior treinado com amostra eficiente, contexto 512 a
  1024, currículo pré-treino depois SFT, e avaliação contínua nas 200
  sem treinar nelas.
- RAG com fonte licenciada para fato, roteador só para computação
  conferível e segurança, conversa sempre do caminho generativo.
