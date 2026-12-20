# Benchmark independente por domínio — primeira versão

## Estado

**Rascunho — revisão humana pendente.** Não usar para declarar a BACH aprovada, promover um candidato ou comparar modelos publicamente antes da revisão.

Arquivo de casos: \`avaliacao/independente/benchmark_dominio_v1.json\`

## Cobertura inicial

- Matemática: 5 casos (álgebra, frações, velocidade média, geometria e derivadas).
- Ciências: 5 casos (dinâmica, fotossíntese, método científico, organelas e massa/peso).
- História: 5 casos (Independência, Lei Áurea, Constituição de 1988, Dia do Fico e Batalha do Jenipapo).

Os casos incluem respostas esperadas, etapas ou fatos obrigatórios, critérios de pontuação, erros comuns e fontes de referência. A seleção inicial é pequena e não representa cobertura suficiente de cada disciplina.

## Separação e proteção contra contaminação

- Uso exclusivo para avaliação.
- Não permitido em pré-treino, SFT, RAG ou geração de exemplos.
- Gabaritos devem permanecer fora do contexto do candidato durante a execução cega.
- Congelar uma versão revisada antes de testar candidatos.
- Não copiar perguntas ou respostas para o corpus de treinamento.
- Não transformar erros observados no benchmark em exemplos de treino sem criar uma avaliação nova e independente para a mesma habilidade.
- Guardar respostas do modelo, versão do candidato, parâmetros, data, hash do benchmark e avaliadores em um relatório separado.

## Protocolo de avaliação

1. Dois avaliadores revisam cada pergunta, gabarito, fonte e critério sem ver respostas de candidatos.
2. Corrigir ambiguidades e registrar divergências antes de congelar o benchmark.
3. Executar cada caso sem mostrar o gabarito ao candidato.
4. Registrar a resposta integral, latência, uso de ferramentas e fontes citadas.
5. Dois avaliadores pontuam cegamente por critério, usando escala de 0 a 4.
6. Resolver divergências e publicar métricas por domínio, habilidade e tipo de erro.
7. Repetir com perguntas inéditas de controle para verificar generalização.

Não definir limiar de aprovação nesta primeira versão. O limiar precisa ser acordado antes da avaliação e não pode ser alterado depois de ver os resultados.

## Limitações conhecidas

- Quinze questões são apenas um piloto estrutural, não um benchmark amplo.
- A avaliação automática verifica integridade, IDs, cobertura e gabaritos numéricos básicos; não substitui avaliação semântica humana.
- As fontes históricas são referências de conferência, não um corpus autorizado para treino.
- As fontes didáticas OpenStax são citadas para checagem factual; este commit não copia capítulos nem ingere seus conteúdos.
- Os critérios precisam ser revisados por pessoas com conhecimento adequado em cada área.

## Próxima expansão

Após revisão e congelamento, ampliar cada domínio com níveis básico/intermediário/avançado, questões abertas, adversariais, multidisciplinares e tarefas de continuidade. Criar conjuntos de treino somente a partir de fontes separadamente aprovadas, nunca reaproveitando itens deste benchmark.
