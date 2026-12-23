# Prioridade de resposta determinística da BACH — 23/12/2026

## Problema corrigido

O aplicativo calculava resultados com módulos locais, mas ainda chamava o Transformer experimental para reescrever a saída. Isso permitia que uma geração neural não aprovada substituísse um resultado numérico já calculado.

## Política nova

A BACH agora só pula a geração neural quando todas as condições abaixo são verdadeiras:

1. O plano cognitivo classificou a solicitação como `deterministic`.
2. Um módulo local reconhecido retornou texto não vazio.
3. A origem é uma das ferramentas verificadas: calculadora, conversão de unidades, fórmulas de ciências ou finanças.

Se não houver saída local válida, a aplicação mantém o caminho anterior e não inventa um resultado. Conversões e expressões aritméticas isoladas são reconhecidas pela rota determinística. Comparação de frações usa produto cruzado com inteiros, sem depender de ponto flutuante para decidir qual fração é maior. Contas de juros com capital, taxa e prazo fornecidos são resolvidas localmente; pedidos de taxas atuais continuam exigindo pesquisa.

## Verificações adicionadas

Os casos novos são independentes do benchmark oficial e cobrem:
- porcentagens;
- expressão com parênteses;
- comparação de frações;
- aritmética isolada;
- conversão de unidades;
- velocidade média;
- juros compostos.

Os testes também confirmam que conversa geral e pesquisa não são sequestradas pela regra determinística.

## Limites e avaliação

Esta alteração melhora a aplicação completa da BACH nos domínios servidos pelas ferramentas locais. Não modifica pesos, não executa SFT e não usa os 31 casos congelados na implementação ou nos testes. O benchmark neural direto é uma medição diferente da experiência completa do aplicativo: ele executa o checkpoint sem as ferramentas do roteador.

A PR deve passar por CI antes do merge. Só depois da revisão desta alteração será apropriado executar uma nova avaliação independente dos 31 casos, sem treinamento, prompts, limiares ou respostas ajustados a partir deles.
