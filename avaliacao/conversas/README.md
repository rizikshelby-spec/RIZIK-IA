# Avaliação conversacional BACH

Este benchmark avalia continuidade longa e curta, raciocínio, matemática, programação, português brasileiro e respostas fundamentadas em evidências.

## Uso

1. Gere as respostas do modelo para cada caso do arquivo `benchmark-ptbr.json`, mantendo o histórico indicado em cada caso.
2. Salve um JSON com objetos `{ "id": "id-do-caso", "answer": "resposta", "review": { "reasoning": 1, "math": 1, "programming": 1, "coherence": 1, "portuguese": 1, "helpfulness": 1, "grounding": 1 } }`.
3. Execute:
   `node scripts/avaliar_qualidade_conversacional.mjs avaliacao/conversas/benchmark-ptbr.json respostas.json relatorio.json`
4. Faça revisão humana. A saída automática mede cobertura dos critérios, repetição de n-gramas, sinais simples de idioma e fundamentação numérica/citações. Não declara sozinho que o modelo é inteligente ou livre de alucinações.

## Limites

- Não enviar respostas sintéticas ao treinamento: este pacote é apenas avaliação.
- A medição automática de fundamentação se aplica aos casos que têm evidências explícitas. Não é detector geral de alucinação.
- A correção do raciocínio, da matemática e do código deve ser julgada no resultado real do modelo, incluindo casos de borda.
- Compare versões com o mesmo benchmark, as mesmas configurações e revisão independente.
