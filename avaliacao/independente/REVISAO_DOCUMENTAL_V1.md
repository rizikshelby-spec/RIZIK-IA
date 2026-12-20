# Revisão documental e de consistência — Benchmark de domínios v1

**Data:** 20/12/2026  
**Benchmark:** `BACH-DOMAIN-CORE-001`, schema `1.1`  
**Estado:** revisão técnica parcial concluída; revisão humana independente pendente.

## Escopo desta revisão

- Conferência estrutural dos 150 itens: 50 de Matemática, 50 de Ciências e 50 de História.
- Conferência de presença de resposta esperada, etapas, rubrica e referência catalogada.
- Revisão de consistência aritmética dos 50 gabaritos de Matemática.
- Triagem factual dos 50 itens de Ciências e dos 50 itens de História.
- Correção de associações de fontes que eram genéricas ou pouco específicas.

## Resultado estrutural

- 150 casos presentes, com cobertura exata de 50 por domínio.
- Todos os casos têm resposta esperada, etapas, rubrica e pelo menos uma fonte.
- Todas as referências usadas pelos casos existem no catálogo.
- Nenhuma referência ausente foi encontrada na verificação final.
- O catálogo passou a conter 62 fontes.

## Correções de fontes e formulações

Foram acrescentadas referências específicas e reatribuídas 29 associações de fontes. Entre as melhorias:

- Derivadas: capítulo de regras de diferenciação do OpenStax Calculus Volume 1.
- Velocidade média: capítulo de velocidade e rapidez do OpenStax College Physics 2e.
- Estações do ano e fases da Lua: páginas educativas da NASA.
- Terremotos e placas tectônicas: USGS.
- Clima: normais climatológicas do INMET.
- Cabanagem, Balaiada, Farroupilha, Guerra do Paraguai, Canudos, Chibata e Contestado: fontes históricas mais diretamente relacionadas aos respectivos temas.
- Capitanias, expedição de Martim Afonso e Governo-Geral: Arquivo Nacional.
- Leis Eusébio de Queirós, Ventre Livre e CLT: textos legais primários.
- Constituição de 1824: texto constitucional no Planalto.
- Pós-abolição: contextualização do Arquivo Nacional, além do texto legal da Lei Áurea.

A pergunta sobre o Governo-Geral foi ajustada para distinguir a instalação da administração em 1549 da criação formal do cargo em 1548.

## Consistência matemática

Os 50 gabaritos foram examinados quanto a operações, fórmulas, unidades e resultados. Não foi identificada divergência aritmética nesta passagem. Isso não substitui uma segunda correção independente nem valida, por si só, a qualidade pedagógica ou o nível de dificuldade de cada questão.

## Limitações e pendências

Esta é uma revisão técnica assistida, não uma aprovação humana ou acadêmica. Ainda precisam de revisão humana, item a item:

1. precisão e suficiência das fontes para cada afirmação;
2. ambiguidade dos enunciados e existência de mais de uma resposta defensável;
3. correção conceitual, datas e contexto histórico;
4. adequação dos níveis de dificuldade;
5. rubricas, critérios de pontuação e armadilhas;
6. equilíbrio de cobertura dentro de cada disciplina.

Fontes catalogadas são referências para verificação; sua inclusão não significa que o conteúdo tenha sido copiado para o corpus, RAG ou treinamento.

## Salvaguardas mantidas

- `status=draft_pending_human_review`
- `human_review_status=pending`
- `training_allowed=false`
- `sft_allowed=false`
- `rag_allowed=false`
- `pretraining_allowed=false`
- As perguntas e respostas não podem ser reutilizadas em treinamento.
- O gabarito deve permanecer oculto durante a avaliação cega.
- Nenhum treino, SFT, indexação RAG, alteração de pesos, checkpoint ou publicação foi realizado nesta revisão.

**Conclusão:** o benchmark está estruturalmente íntegro e teve suas referências mais frágeis melhoradas. Ele continua sendo um piloto em revisão; não está aprovado para avaliação oficial de candidatos até a revisão humana independente e o congelamento da versão.
