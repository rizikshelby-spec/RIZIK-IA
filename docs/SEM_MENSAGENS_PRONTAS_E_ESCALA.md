# BACH sem mensagens prontas e escala do modelo

Decisão do proprietário em 25 de dezembro de 2026: tirar as mensagens
prontas/enlatadas e deixar a BACH responder por ela mesma.

## O que foi removido

- `conversa.js`: o repertório de respostas prontas de conversa (saudação,
  tristeza, identidade, curiosidades, charadas, listas) saiu do caminho.
  Conversa comum retorna `null` e segue para o caminho generativo próprio.
  Ficaram só proteções de segurança: crise/autolesão, dados pessoais de
  terceiros e emergência veterinária. Isso não é conversa pronta.
- `index.html`: removido o atalho de saudação com texto pronto e a frase
  pronta de identidade; saudação e identidade seguem o fluxo generativo
  e a base de fatos.

## O que continua, porque é computação e não mensagem pronta

- Capacidades calculadas em `bach_capacidades.js`: data relativa, regra
  sintetizada, plano, memória guardada no aparelho, análise de código.
- `bach_calculo.js` (novo): conta conferível calculada da entrada
  (soma, porcentagem, metade, quadrado, área, perímetro etc.), com origem
  declarada. O resultado é computado, não decorado.

## Estado honesto do modelo neural

O modelo solo ainda não está aprovado para conversa normal no site.
Sem mensagem pronta para esconder isso, a conversa generativa mostra o
estado real: na avaliação de 200 perguntas a rodada anterior fez 15/200.
Melhorar isso exige escala: mais parâmetros, vocabulário e contexto
maiores, mais tokens licenciados e GPU.

## Pesquisa aplicada (técnicas viáveis)

- Qualidade e mistura de dados valem mais que quantidade bruta:
  deduplicar, filtrar e misturar pré-treino com SFT curto e limpo.
- Vocabulário pequeno demais fragmenta o português; vocabulário maior
  com embeddings atados reduz sequência sem explodir parâmetros.
- Contexto maior ajuda multi-turno, mas atenção custa quadrático;
  treinar já no comprimento-alvo é melhor que esticar depois.
- Decodificação: modelo pequeno tende a repetir/divagar com amostragem;
  temperatura baixa ou guloso com penalidade de repetição é mais estável.
- Destilação só com licença clara do professor e dos dados; sem isso,
  fica fora do caminho solo.
- Quantização (ex.: 4 bits) serve para rodar modelo maior no aparelho,
  não para treinar; abaixo de certo tamanho degrada forte.
- RAG com fonte licenciada melhora fato sem aumentar o modelo, citando
  a fonte; avaliação nunca entra em treino/RAG/embeddings.
- Roteador só para computação conferível e segurança; conversa é do
  modelo generativo, sem texto pronto disfarçado.
