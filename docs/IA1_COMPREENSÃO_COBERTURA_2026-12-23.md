# IA 1 — Compreensão, interpretação e cobertura de instruções

Data: 23/12/2026

## Escopo da melhoria

Esta camada melhora a interpretação explícita de pedidos em português brasileiro e confere alguns requisitos formais da resposta. Ela não altera os pesos do Transformer e não equivale a treinamento semântico.

### Decomposição de instruções

- Reconhece um vocabulário controlado de formas imperativas e de pedido.
- Decompõe tarefas coordenadas quando há fronteiras explícitas, como vírgula, ponto e vírgula, “e”, “também” e marcadores de sequência.
- Não transforma infinitivos dentro do objeto da tarefa em novas tarefas. Exemplo genérico: em “analise a proposta para desenvolver um protótipo e recomende prioridades”, “desenvolver” permanece parte do objeto da primeira tarefa.
- Preserva a ordem e limita a decomposição a 12 itens para conter entradas excessivas.

### Contratos formais de resposta

O validador consegue conferir:

- limite global de palavras e caracteres;
- quantidade exata de itens;
- exigência de itens numerados;
- limite máximo de palavras por item;
- formato de tabela Markdown;
- passos numerados, marcadores e checklists;
- bloco de código cercado;
- JSON sintaticamente válido.

Quando um modelo conversacional aprovado falha numa dessas verificações, há uma única tentativa de correção de formato. Se a segunda resposta não passar, for incoerente ou tiver sido truncada, a geração não é apresentada como concluída.

O núcleo experimental pré-treino não recebe essa capacidade por configuração: pedidos com várias tarefas, restrições ou formatos continuam bloqueados até existir SFT aprovado.

## Testes

A suíte `scripts/testar_compreensao_instrucoes.mjs` cobre tarefas simples, listas, sequências, restrições, formatos, idioma, tom, limites, referências de contexto, ações compostas, verbos no infinitivo dentro de objetos, quantidade exata, limites por item, tabelas, código e JSON. O teste também verifica a integração do validador com o orquestrador cognitivo.

Os workflows de CI e o teste real do site precisam ser executados sobre o commit final desta revisão antes de qualquer merge.

## Limitações conhecidas

- A decomposição é uma camada determinística de interpretação; não prova compreensão profunda de ambiguidade ou semântica.
- A validação formal não verifica se cada resposta está factualmente correta nem se executou com precisão o significado de cada tarefa.
- O reparo de formato não treina pesos nem garante que o conteúdo fique correto; só a validação independente e a revisão humana podem sustentar essa conclusão.
- A BACH ainda precisa de corpus humano autorizado maior e de SFT controlado antes de ser reavaliada como modelo conversacional.

## Isolamento do benchmark

Os 31 casos congelados em `avaliacao/casos.jsonl` e seus critérios permanecem fora do treino, RAG, geração de exemplos e ajustes específicos. Nenhum enunciado ou gabarito deles foi usado para desenvolver esta camada. Esta alteração não executa benchmark, SFT nem alteração de checkpoint.

## Artefatos

- `compreensao_instrucoes.js`: parser e validador formal.
- `bach_cognition.js`: integração com o caminho conversacional aprovado e uma tentativa controlada de reparo.
- `index.html`: atualização de versões em cache.
- `scripts/testar_compreensao_instrucoes.mjs`: testes independentes da camada.
